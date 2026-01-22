/**
 * Shared API utilities for Next.js API routes
 * Provides consistent error handling and response formatting
 */

import { NextResponse } from "next/server";
import { WorldLabsApiError, WorldLabsTimeoutError } from "./types";

// ============================================================================
// Response Types
// ============================================================================

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  code?: number;
  details?: unknown;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================================================
// Response Helpers
// ============================================================================

/**
 * Create a successful JSON response
 */
export function successResponse<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

/**
 * Create an error JSON response
 */
export function errorResponse(
  message: string,
  status = 500,
  details?: unknown
): NextResponse {
  const body: { error: string; details?: unknown } = { error: message };
  if (details !== undefined) {
    body.details = details;
  }
  return NextResponse.json(body, { status });
}

// ============================================================================
// Error Handler
// ============================================================================

/**
 * Standard error handler for API routes
 * Converts known error types to appropriate HTTP responses
 *
 * @example
 * ```typescript
 * export async function GET() {
 *   try {
 *     const data = await fetchSomething();
 *     return successResponse({ data });
 *   } catch (error) {
 *     return handleApiError(error, "fetching data");
 *   }
 * }
 * ```
 */
export function handleApiError(
  error: unknown,
  context?: string
): NextResponse {
  const contextPrefix = context ? `Error ${context}: ` : "";

  // World Labs API errors - preserve status code
  if (error instanceof WorldLabsApiError) {
    console.error(`${contextPrefix}WorldLabsApiError:`, {
      message: error.message,
      statusCode: error.statusCode,
      details: error.details,
    });

    return errorResponse(
      error.message,
      error.statusCode,
      error.details
    );
  }

  // Timeout errors
  if (error instanceof WorldLabsTimeoutError) {
    console.error(`${contextPrefix}TimeoutError:`, {
      message: error.message,
      operationId: error.operationId,
    });

    return errorResponse(
      error.message,
      504 // Gateway Timeout
    );
  }

  // Standard JS errors
  if (error instanceof Error) {
    console.error(`${contextPrefix}Error:`, error.message);
    return errorResponse(error.message, 500);
  }

  // Unknown error type
  console.error(`${contextPrefix}Unknown error:`, error);
  return errorResponse("An unexpected error occurred", 500);
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate that required fields are present in request body
 */
export function validateRequired<T, K extends keyof T>(
  body: T,
  requiredFields: K[]
): { valid: true } | { valid: false; missing: string[] } {
  const missing = requiredFields.filter(
    (field) => body[field] === undefined || body[field] === null
  );

  if (missing.length > 0) {
    return { valid: false, missing: missing.map(String) };
  }

  return { valid: true };
}

/**
 * Validate that at least one of the specified fields is present
 */
export function validateAtLeastOne<T, K extends keyof T>(
  body: T,
  fields: K[]
): { valid: true; presentField: K } | { valid: false } {
  for (const field of fields) {
    const value = body[field];
    if (value !== undefined && value !== null && value !== "") {
      return { valid: true, presentField: field };
    }
  }
  return { valid: false };
}

// ============================================================================
// Request Parsing
// ============================================================================

/**
 * Safely parse JSON from request body
 */
export async function parseJsonBody<T = unknown>(
  request: Request
): Promise<{ success: true; data: T } | { success: false; error: string }> {
  try {
    const data = await request.json();
    return { success: true, data: data as T };
  } catch {
    return { success: false, error: "Invalid JSON in request body" };
  }
}
