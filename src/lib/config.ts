/**
 * Centralized configuration for the application
 * All environment variables and constants in one place
 */

// ============================================================================
// World Labs API Configuration
// ============================================================================

export const WORLD_LABS_CONFIG = {
  /** Base URL for the Marble API */
  apiBaseUrl: process.env.WORLD_LABS_API_URL || "https://api.worldlabs.ai/marble/v1",

  /** API key environment variable name */
  apiKeyEnvVar: "WLT_API_KEY",

  /** Default polling interval for operations (ms) */
  defaultPollInterval: 5000,

  /** Default timeout for operations (ms) - 10 minutes */
  defaultTimeout: 600000,

  /** Maximum retries for transient failures */
  maxRetries: 3,

  /** Base delay for exponential backoff (ms) */
  retryBaseDelay: 1000,
} as const;

// ============================================================================
// Model Configuration
// ============================================================================

export const MODELS = {
  /** Fast draft generation (~30s) - preview only, no physics mesh */
  draft: "Marble 0.1-mini",

  /** Full quality generation (~5min) - includes physics mesh */
  full: "Marble 0.1-plus",
} as const;

export type ModelType = typeof MODELS[keyof typeof MODELS];

// ============================================================================
// Asset Configuration
// ============================================================================

export const SUPPORTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
] as const;

export const SPLAT_RESOLUTIONS = ["100k", "500k", "full_res"] as const;

export type SplatResolution = typeof SPLAT_RESOLUTIONS[number];

// ============================================================================
// Helpers
// ============================================================================

/**
 * Get the World Labs API key from environment
 * @throws Error if API key is not configured
 */
export function getApiKey(): string {
  const apiKey = process.env[WORLD_LABS_CONFIG.apiKeyEnvVar];
  if (!apiKey) {
    throw new Error(
      `${WORLD_LABS_CONFIG.apiKeyEnvVar} environment variable is not set. ` +
      "Get your API key at https://platform.worldlabs.ai/api-keys"
    );
  }
  return apiKey;
}

/**
 * Check if a content type is a supported image type
 */
export function isSupportedImageType(contentType: string): boolean {
  return SUPPORTED_IMAGE_TYPES.includes(contentType as typeof SUPPORTED_IMAGE_TYPES[number]);
}
