export const dynamic = 'force-dynamic';

import { NextRequest } from "next/server";
import {
  generateWorldFromText,
  generateWorldFromImageBase64,
  listWorlds,
} from "@/lib/world-api";
import {
  successResponse,
  errorResponse,
  handleApiError,
  parseJsonBody,
  validateAtLeastOne,
} from "@/lib/api-utils";
import { MODELS } from "@/lib/config";

// ============================================================================
// Types
// ============================================================================

interface GenerateWorldBody {
  textPrompt?: string;
  imageBase64?: string;
  autoEnhance?: boolean;
  draft?: boolean;
  seed?: number;
}

// ============================================================================
// POST /api/worlds - Generate a new world
// ============================================================================

export async function POST(request: NextRequest) {
  // Parse request body
  const parseResult = await parseJsonBody<GenerateWorldBody>(request);
  if (!parseResult.success) {
    return errorResponse(parseResult.error, 400);
  }

  const { textPrompt, imageBase64, autoEnhance = true, draft = true, seed } = parseResult.data;

  // Validate input - need either text or image
  const validation = validateAtLeastOne(parseResult.data, ["textPrompt", "imageBase64"]);
  if (!validation.valid) {
    return errorResponse("Either textPrompt or imageBase64 is required", 400);
  }

  try {
    const model = draft ? MODELS.draft : MODELS.full;

    // Route to appropriate generation method
    const result = imageBase64
      ? await generateWorldFromImageBase64(imageBase64, {
          textPrompt: textPrompt || undefined,
          model,
          autoEnhance,
          seed,
        })
      : await generateWorldFromText(textPrompt!, {
          model,
          autoEnhance,
          seed,
        });

    return successResponse({
      operationId: result.operationId,
      worldId: result.worldId,
    });
  } catch (error) {
    return handleApiError(error, "generating world");
  }
}

// ============================================================================
// GET /api/worlds - List all worlds
// ============================================================================

export async function GET() {
  try {
    const worlds = await listWorlds();
    return successResponse({ worlds });
  } catch (error) {
    return handleApiError(error, "listing worlds");
  }
}
