export const dynamic = 'force-dynamic';

import { NextRequest } from "next/server";
import { pollOperation } from "@/lib/world-api";
import { successResponse, handleApiError } from "@/lib/api-utils";

// ============================================================================
// GET /api/operations/[id] - Get operation status
// ============================================================================

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const operation = await pollOperation(id);

    return successResponse({ operation });
  } catch (error) {
    return handleApiError(error, "fetching operation status");
  }
}
