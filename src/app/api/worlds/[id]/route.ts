export const dynamic = 'force-dynamic';

import { NextRequest } from "next/server";
import { getWorld } from "@/lib/world-api";
import { successResponse, handleApiError } from "@/lib/api-utils";

// ============================================================================
// GET /api/worlds/[id] - Get a specific world by ID
// ============================================================================

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const world = await getWorld(id);

    return successResponse({ world });
  } catch (error) {
    return handleApiError(error, "fetching world");
  }
}
