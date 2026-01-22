/**
 * World Labs Marble API Type Definitions
 * Based on https://docs.worldlabs.ai/api
 */

// ============================================================================
// Models
// ============================================================================

export type WorldModel = "Marble 0.1-plus" | "Marble 0.1-mini";

// ============================================================================
// World Prompt Types
// ============================================================================

export type WorldPromptType = "text" | "image" | "multi-image" | "video";

export interface TextPrompt {
  type: "text";
  text_prompt: string;
  disable_recaption?: boolean;
}

export interface ImageSource {
  /** Use for publicly accessible URLs */
  source: "uri";
  uri: string;
  is_pano?: boolean;
}

export interface ImageSourceBase64 {
  /** Use for direct base64 encoded image data */
  source: "data_base64";
  data_base64: string;
  is_pano?: boolean;
}

export interface ImageSourceMediaAsset {
  /** Use for images uploaded via prepare_upload flow */
  source: "media_asset";
  media_asset_id: string;
  is_pano?: boolean;
}

export type ImagePromptSource =
  | ImageSource
  | ImageSourceBase64
  | ImageSourceMediaAsset;

export interface ImagePrompt {
  type: "image";
  text_prompt?: string | null;
  disable_recaption?: boolean;
  image_prompt: ImagePromptSource;
}

export interface MultiImageItem {
  /** Azimuth angle in degrees: 0=front, 90=right, 180=back, 270=left */
  azimuth: number;
  image: ImagePromptSource;
}

export interface MultiImagePrompt {
  type: "multi-image";
  text_prompt?: string | null;
  disable_recaption?: boolean;
  multi_image_prompt: MultiImageItem[];
}

export interface VideoSource {
  source: "uri";
  uri: string;
}

export interface VideoSourceMediaAsset {
  source: "media_asset";
  media_asset_id: string;
}

export interface VideoPrompt {
  type: "video";
  text_prompt?: string | null;
  disable_recaption?: boolean;
  video_prompt: VideoSource | VideoSourceMediaAsset;
}

export type WorldPrompt =
  | TextPrompt
  | ImagePrompt
  | MultiImagePrompt
  | VideoPrompt;

// ============================================================================
// Operation Types
// ============================================================================

export interface OperationProgress {
  status: string;
  /** Progress percentage 0-100, if available */
  percent_complete?: number;
}

export interface OperationMetadata {
  progress?: OperationProgress;
  world_id?: string;
}

export interface OperationError {
  code: number;
  message: string;
  details?: unknown[];
}

export interface OperationResponse {
  world_id: string;
}

export interface Operation {
  operation_id: string;
  done: boolean;
  error?: OperationError | null;
  metadata?: OperationMetadata;
  response?: OperationResponse | null;
}

// ============================================================================
// World & Assets Types
// ============================================================================

export interface SplatUrls {
  /** Low resolution - ~100k splats */
  "100k": string;
  /** Medium resolution - ~500k splats */
  "500k": string;
  /** Full resolution */
  full_res: string;
}

export interface SplatAssets {
  /** SPZ format Gaussian splat files at different resolutions */
  spz_urls: SplatUrls;
}

export interface MeshAssets {
  /** GLB format collision mesh for physics simulation */
  collider_mesh_url: string;
}

export interface ImageryAssets {
  /** Panoramic image of the scene */
  pano_url: string;
}

export interface WorldAssets {
  /** Gaussian splat files */
  splats: SplatAssets;
  /** Collision mesh for physics engines like Isaac Sim */
  mesh?: MeshAssets;
  /** Panoramic imagery */
  imagery?: ImageryAssets;
  /** Thumbnail preview image */
  thumbnail_url: string;
  /** AI-generated caption describing the scene */
  caption?: string;
}

export interface World {
  /** Unique world identifier */
  world_id: string;
  /** User-provided display name */
  display_name?: string;
  /** Generated assets */
  assets: WorldAssets;
  /** Model used for generation */
  model: WorldModel;
  /** Original prompt used to generate */
  world_prompt?: WorldPrompt;
  /** URL to view in Marble web viewer */
  world_marble_url: string;
  /** ISO 8601 creation timestamp */
  created_at: string;
}

// ============================================================================
// API Request Types
// ============================================================================

export interface GenerateWorldRequest {
  /** The prompt for world generation */
  world_prompt: WorldPrompt;
  /** Model to use for generation */
  model?: WorldModel;
  /** Optional display name for the world */
  display_name?: string;
  /** Optional seed for reproducible generation */
  seed?: number;
}

export interface PrepareUploadRequest {
  /** MIME type of the file (e.g., "image/png", "video/mp4") */
  content_type: string;
  /** Original filename */
  filename?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface GenerateWorldResponse {
  /** Operation ID for polling status */
  operation_id: string;
}

export interface PrepareUploadResponse {
  /** ID to reference this asset in generation requests */
  media_asset_id: string;
  /** Signed URL to upload the file via PUT */
  upload_url: string;
  /** Headers to include in the PUT request */
  upload_headers: Record<string, string>;
  /** Expiration time for the upload URL */
  expires_at: string;
}

export interface MediaAsset {
  /** Unique media asset identifier */
  media_asset_id: string;
  /** Upload status */
  status: "pending" | "uploaded" | "processing" | "ready" | "failed";
  /** MIME type */
  content_type: string;
  /** Original filename */
  filename?: string;
  /** Creation timestamp */
  created_at: string;
}

export interface ListWorldsResponse {
  worlds: World[];
  /** Pagination token for next page */
  next_page_token?: string;
}

// ============================================================================
// Error Types
// ============================================================================

export class WorldLabsApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "WorldLabsApiError";
  }
}

export class WorldLabsTimeoutError extends Error {
  constructor(
    message: string,
    public readonly operationId: string
  ) {
    super(message);
    this.name = "WorldLabsTimeoutError";
  }
}

// ============================================================================
// Utility Types
// ============================================================================

export type SplatResolution = keyof SplatUrls;

export interface GenerationOptions {
  /** Model to use: 'Marble 0.1-plus' (high quality) or 'Marble 0.1-mini' (fast draft) */
  model?: WorldModel;
  /** Display name for the generated world */
  displayName?: string;
  /** Seed for reproducible results */
  seed?: number;
  /** Whether to auto-enhance the prompt (default: true) */
  autoEnhance?: boolean;
}

export interface ImageGenerationOptions extends GenerationOptions {
  /** Additional text prompt to guide image-based generation */
  textPrompt?: string;
  /** Whether the input image is a panorama */
  isPano?: boolean;
}

export interface WaitForCompletionOptions {
  /** Polling interval in milliseconds (default: 5000) */
  pollInterval?: number;
  /** Timeout in milliseconds (default: 600000 = 10 minutes) */
  timeout?: number;
  /** Callback for progress updates */
  onProgress?: (status: string, percentComplete?: number) => void;
}
