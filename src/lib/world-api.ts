/**
 * World Labs Marble API Client
 *
 * A clean, type-safe client for the World Labs Marble API.
 * Handles world generation, file uploads, operation polling, and world retrieval.
 *
 * @see https://docs.worldlabs.ai/api
 *
 * @example
 * ```typescript
 * // Generate a world from text
 * const { operationId } = await generateWorldFromText("A cozy warehouse");
 *
 * // Wait for completion with progress updates
 * const world = await waitForCompletion(operationId, {
 *   onProgress: (status, percent) => console.log(`${percent}% - ${status}`)
 * });
 *
 * // Access assets
 * console.log(world.assets.splats.spz_urls.full_res);
 * console.log(world.assets.mesh?.collider_mesh_url);
 * ```
 */

import {
  Operation,
  World,
  WorldPrompt,
  GenerateWorldRequest,
  GenerateWorldResponse,
  PrepareUploadRequest,
  PrepareUploadResponse,
  ListWorldsResponse,
  WorldLabsApiError,
  WorldLabsTimeoutError,
  GenerationOptions,
  ImageGenerationOptions,
  WaitForCompletionOptions,
  ImagePromptSource,
} from "./types";
import { WORLD_LABS_CONFIG, getApiKey } from "./config";

// ============================================================================
// Internal Utilities
// ============================================================================

/**
 * Sleep for a given number of milliseconds
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retry a function with exponential backoff
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  options: { maxRetries?: number; baseDelay?: number; context?: string } = {}
): Promise<T> {
  const {
    maxRetries = WORLD_LABS_CONFIG.maxRetries,
    baseDelay = WORLD_LABS_CONFIG.retryBaseDelay,
    context = "API request",
  } = options;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry client errors (4xx) or if we've exhausted retries
      if (error instanceof WorldLabsApiError && error.statusCode < 500) {
        throw error;
      }

      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt);
        console.warn(`${context} failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }
  }

  throw lastError;
}

// ============================================================================
// Core API Client
// ============================================================================

/**
 * Make an authenticated API request to World Labs
 * Includes automatic retry for transient failures
 */
async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  return withRetry(
    async () => {
      const apiKey = getApiKey();

      const response = await fetch(`${WORLD_LABS_CONFIG.apiBaseUrl}/${path}`, {
        ...options,
        headers: {
          "WLT-Api-Key": apiKey,
          "Content-Type": "application/json",
          ...options.headers,
        },
      });

      const body = await response.json();

      if (!response.ok) {
        throw new WorldLabsApiError(
          body.error?.message || `API request failed: ${response.status}`,
          response.status,
          body
        );
      }

      return body as T;
    },
    { context: `API fetch ${path}` }
  );
}

// ============================================================================
// World Generation
// ============================================================================

/**
 * Internal helper to execute a world generation request
 */
async function executeGeneration(
  worldPrompt: WorldPrompt,
  options: GenerationOptions = {}
): Promise<{ operationId: string; worldId: string }> {
  const { model = "Marble 0.1-mini", displayName, seed } = options;

  const request: GenerateWorldRequest = {
    world_prompt: worldPrompt,
    model,
    display_name: displayName,
    seed,
  };

  const response = await apiFetch<GenerateWorldResponse>("worlds:generate", {
    method: "POST",
    body: JSON.stringify(request),
  });

  // Get the world_id from the operation metadata
  const operation = await pollOperation(response.operation_id);
  const worldId = operation.metadata?.world_id || "";

  return {
    operationId: response.operation_id,
    worldId,
  };
}

/**
 * Generate a world from a text prompt
 *
 * @param prompt - Text description of the desired environment
 * @param options - Generation options (model, displayName, seed, autoEnhance)
 * @returns Operation and world IDs for tracking
 *
 * @example
 * ```typescript
 * const { operationId, worldId } = await generateWorldFromText(
 *   "Industrial warehouse with metal shelving racks",
 *   { model: "Marble 0.1-mini" }
 * );
 * ```
 */
export async function generateWorldFromText(
  prompt: string,
  options: GenerationOptions = {}
): Promise<{ operationId: string; worldId: string }> {
  const { autoEnhance = true } = options;

  const worldPrompt: WorldPrompt = {
    type: "text",
    text_prompt: prompt,
    disable_recaption: !autoEnhance,
  };

  return executeGeneration(worldPrompt, options);
}

/**
 * Determine the image source type from an input string
 */
function parseImageSource(imageSource: string, isPano: boolean): ImagePromptSource {
  // URL source
  if (imageSource.startsWith("http://") || imageSource.startsWith("https://")) {
    return { source: "uri", uri: imageSource, is_pano: isPano };
  }

  // Data URL or explicit base64 prefix
  if (imageSource.startsWith("data:") || imageSource.startsWith("base64:")) {
    const base64Data = imageSource.includes(",")
      ? imageSource.split(",")[1]
      : imageSource.replace("base64:", "");
    return { source: "data_base64", data_base64: base64Data, is_pano: isPano };
  }

  // Long string = assume raw base64
  if (imageSource.length > 100) {
    return { source: "data_base64", data_base64: imageSource, is_pano: isPano };
  }

  // Short string = assume media_asset_id
  return { source: "media_asset", media_asset_id: imageSource, is_pano: isPano };
}

/**
 * Generate a world from an image
 *
 * Supports multiple image source types:
 * - URL: Pass a publicly accessible image URL
 * - Base64: Pass a base64-encoded image (with or without data URL prefix)
 * - Media Asset: Pass a media_asset_id from uploadImage()
 *
 * @param imageSource - Image URL, base64 data, or media asset ID
 * @param options - Generation options including optional text prompt
 *
 * @example
 * ```typescript
 * // From URL
 * await generateWorldFromImage("https://example.com/room.jpg");
 *
 * // From uploaded file
 * const mediaAssetId = await uploadImage(file);
 * await generateWorldFromImage(mediaAssetId, { textPrompt: "Make it cozy" });
 * ```
 */
export async function generateWorldFromImage(
  imageSource: string,
  options: ImageGenerationOptions = {}
): Promise<{ operationId: string; worldId: string }> {
  const { textPrompt, autoEnhance = true, isPano = false } = options;

  const worldPrompt: WorldPrompt = {
    type: "image",
    text_prompt: textPrompt || null,
    disable_recaption: !autoEnhance,
    image_prompt: parseImageSource(imageSource, isPano),
  };

  return executeGeneration(worldPrompt, options);
}

/**
 * Generate a world from raw base64 image data
 *
 * Convenience function for direct base64 input without auto-detection.
 *
 * @param imageBase64 - Raw base64 encoded image data (no prefix)
 * @param options - Generation options
 *
 * @example
 * ```typescript
 * const imageBytes = await fs.readFile('image.png');
 * const base64 = imageBytes.toString('base64');
 * const result = await generateWorldFromImageBase64(base64);
 * ```
 */
export async function generateWorldFromImageBase64(
  imageBase64: string,
  options: ImageGenerationOptions = {}
): Promise<{ operationId: string; worldId: string }> {
  const { textPrompt, autoEnhance = true, isPano = false } = options;

  const worldPrompt: WorldPrompt = {
    type: "image",
    text_prompt: textPrompt || null,
    disable_recaption: !autoEnhance,
    image_prompt: {
      source: "data_base64",
      data_base64: imageBase64,
      is_pano: isPano,
    },
  };

  return executeGeneration(worldPrompt, options);
}

// ============================================================================
// File Upload
// ============================================================================

/**
 * Prepare and execute a file upload to World Labs
 */
async function executeUpload(
  body: Blob | File,
  contentType: string,
  filename: string
): Promise<string> {
  // Step 1: Get signed upload URL
  const prepareRequest: PrepareUploadRequest = {
    content_type: contentType,
    filename,
  };

  const prepareResponse = await apiFetch<PrepareUploadResponse>(
    "media-assets:prepare_upload",
    { method: "POST", body: JSON.stringify(prepareRequest) }
  );

  // Step 2: Upload to signed URL (no retry - S3 handles this)
  const uploadResponse = await fetch(prepareResponse.upload_url, {
    method: "PUT",
    headers: prepareResponse.upload_headers,
    body,
  });

  if (!uploadResponse.ok) {
    throw new WorldLabsApiError(
      `Failed to upload file: ${uploadResponse.status}`,
      uploadResponse.status
    );
  }

  return prepareResponse.media_asset_id;
}

/**
 * Upload an image file for use in generation
 *
 * @param file - File object from file input
 * @returns media_asset_id for use with generateWorldFromImage
 *
 * @example
 * ```typescript
 * const input = document.querySelector('input[type="file"]');
 * const mediaAssetId = await uploadImage(input.files[0]);
 * await generateWorldFromImage(mediaAssetId);
 * ```
 */
export async function uploadImage(file: File): Promise<string> {
  return executeUpload(file, file.type || "image/png", file.name);
}

/**
 * Upload image data from a buffer (server-side)
 *
 * @param buffer - Image data as ArrayBuffer or Uint8Array
 * @param options - Content type and filename
 * @returns media_asset_id for use with generateWorldFromImage
 */
export async function uploadImageBuffer(
  buffer: ArrayBuffer | Uint8Array,
  options: { contentType?: string; filename?: string } = {}
): Promise<string> {
  const { contentType = "image/png", filename = "image.png" } = options;

  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const blob = new Blob([bytes as BlobPart], { type: contentType });

  return executeUpload(blob, contentType, filename);
}

// ============================================================================
// Operation Polling
// ============================================================================

/**
 * Poll an operation's status once
 *
 * @param operationId - ID from generation response
 * @returns Current operation state
 */
export async function pollOperation(operationId: string): Promise<Operation> {
  return apiFetch<Operation>(`operations/${operationId}`);
}

/**
 * Wait for a generation operation to complete
 *
 * Polls operation status with configurable interval until done or timeout.
 *
 * @param operationId - Operation ID to monitor
 * @param options - Polling configuration and progress callback
 * @returns Completed World with all assets
 *
 * @example
 * ```typescript
 * const world = await waitForCompletion(operationId, {
 *   pollInterval: 5000,
 *   timeout: 300000,
 *   onProgress: (status, percent) => {
 *     console.log(`${percent}% - ${status}`);
 *   }
 * });
 * ```
 */
export async function waitForCompletion(
  operationId: string,
  options: WaitForCompletionOptions = {}
): Promise<World> {
  const {
    pollInterval = WORLD_LABS_CONFIG.defaultPollInterval,
    timeout = WORLD_LABS_CONFIG.defaultTimeout,
    onProgress,
  } = options;

  const startTime = Date.now();

  while (true) {
    // Check timeout
    if (Date.now() - startTime > timeout) {
      throw new WorldLabsTimeoutError(
        `Operation ${operationId} timed out after ${timeout}ms`,
        operationId
      );
    }

    // Poll the operation
    const operation = await pollOperation(operationId);

    // Report progress
    if (onProgress) {
      const status = operation.metadata?.progress?.status || "Processing";
      const percentComplete = operation.metadata?.progress?.percent_complete;
      onProgress(status, percentComplete);
    }

    // Check if done
    if (operation.done) {
      if (operation.error) {
        throw new WorldLabsApiError(
          operation.error.message,
          operation.error.code,
          operation.error.details
        );
      }

      const worldId = operation.response?.world_id;
      if (!worldId) {
        throw new WorldLabsApiError(
          "Operation completed but no world_id in response",
          500
        );
      }

      return getWorld(worldId);
    }

    await sleep(pollInterval);
  }
}

// ============================================================================
// World Retrieval
// ============================================================================

/**
 * Get a world by ID
 *
 * @param worldId - World ID from generation response
 * @returns World with all assets
 *
 * @example
 * ```typescript
 * const world = await getWorld(worldId);
 * console.log(world.assets.splats.spz_urls.full_res);
 * console.log(world.assets.mesh?.collider_mesh_url);
 * ```
 */
export async function getWorld(worldId: string): Promise<World> {
  return apiFetch<World>(`worlds/${worldId}`);
}

/**
 * List all worlds for the authenticated account
 *
 * @returns Array of all worlds with their assets
 *
 * @example
 * ```typescript
 * const worlds = await listWorlds();
 * worlds.forEach(w => console.log(w.display_name));
 * ```
 */
export async function listWorlds(): Promise<World[]> {
  const response = await apiFetch<ListWorldsResponse>("worlds:list", {
    method: "POST",
    body: JSON.stringify({}),
  });
  return response.worlds;
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Generate a world from text and wait for completion
 *
 * Combines generateWorldFromText + waitForCompletion for simple use cases.
 */
export async function generateAndWait(
  prompt: string,
  options: GenerationOptions & WaitForCompletionOptions = {}
): Promise<World> {
  const { pollInterval, timeout, onProgress, ...genOptions } = options;
  const { operationId } = await generateWorldFromText(prompt, genOptions);
  return waitForCompletion(operationId, { pollInterval, timeout, onProgress });
}

/**
 * Generate a world from an image and wait for completion
 *
 * Combines generateWorldFromImage + waitForCompletion for simple use cases.
 */
export async function generateFromImageAndWait(
  imageSource: string,
  options: ImageGenerationOptions & WaitForCompletionOptions = {}
): Promise<World> {
  const { pollInterval, timeout, onProgress, ...genOptions } = options;
  const { operationId } = await generateWorldFromImage(imageSource, genOptions);
  return waitForCompletion(operationId, { pollInterval, timeout, onProgress });
}

// ============================================================================
// Re-exports
// ============================================================================

export type {
  Operation,
  World,
  WorldAssets,
  WorldPrompt,
  GenerationOptions,
  ImageGenerationOptions,
  WaitForCompletionOptions,
} from "./types";

export { WorldLabsApiError, WorldLabsTimeoutError } from "./types";
