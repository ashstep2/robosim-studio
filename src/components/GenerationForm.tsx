"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { PromptTips } from "./PromptTips";

interface GenerationFormProps {
  onGenerationStart: (operationId: string) => void;
  onGenerationComplete: (worldId: string) => void;
  onError: (error: string) => void;
  disabled?: boolean;
}

const ROBOTICS_TEMPLATES = [
  { name: "Warehouse", prompt: "Industrial warehouse interior with metal shelving racks, concrete floors, high ceilings with fluorescent lighting, pallets and boxes scattered around, loading dock area visible" },
  { name: "Factory", prompt: "Modern factory floor with assembly line conveyor belts, robotic arms, safety markings on the floor, industrial equipment, bright overhead lighting" },
  { name: "Hospital", prompt: "Clean hospital hallway with white walls, linoleum floors, medical equipment carts, room doors along the sides, fluorescent ceiling lights, handrails" },
  { name: "Office", prompt: "Open plan office with desks, chairs, computer monitors, glass partition walls, carpeted floor, potted plants, ceiling lights" },
  { name: "Kitchen", prompt: "Modern commercial kitchen with stainless steel counters, cooking equipment, tiled floors, overhead ventilation hoods, storage shelves" },
  { name: "Garage", prompt: "Multi-level parking garage with concrete pillars, parking space markings, fluorescent lights, ramps, parked vehicles, exit signs" },
];

/**
 * Format API status to user-friendly text
 * Converts "IN_PROGRESS" -> "In Progress", "GENERATING_SPLAT" -> "Generating Splat", etc.
 */
function formatStatus(status: string): string {
  if (!status) return "Processing";

  // Handle common status values
  const statusMap: Record<string, string> = {
    "QUEUED": "Queued",
    "IN_PROGRESS": "In Progress",
    "PROCESSING": "Processing",
    "GENERATING": "Generating",
    "GENERATING_SPLAT": "Generating 3D",
    "GENERATING_MESH": "Creating Mesh",
    "FINALIZING": "Finalizing",
    "COMPLETE": "Complete",
    "COMPLETED": "Complete",
  };

  // Check for exact match first
  const upperStatus = status.toUpperCase();
  if (statusMap[upperStatus]) {
    return statusMap[upperStatus];
  }

  // Otherwise, convert SNAKE_CASE to Title Case
  return status
    .toLowerCase()
    .split("_")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function GenerationForm({
  onGenerationStart,
  onGenerationComplete,
  onError,
  disabled,
}: GenerationFormProps) {
  const [textPrompt, setTextPrompt] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState(true);
  const [roboticsMode, setRoboticsMode] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [progress, setProgress] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea - default to 72px (3 lines) to fit longest preset, expand if needed
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = '72px';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = Math.max(72, Math.min(scrollHeight, 120)) + 'px';
    }
  }, [textPrompt]);

  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setImagePreview(result);
      const base64 = result.split(",")[1];
      setImageBase64(base64);
    };
    reader.readAsDataURL(file);
  }, []);

  const clearImage = useCallback(() => {
    setImagePreview(null);
    setImageBase64(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleTemplateClick = useCallback((prompt: string) => {
    setTextPrompt(prompt);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!textPrompt && !imageBase64) {
      onError("Please enter a prompt or select an image");
      return;
    }

    setIsGenerating(true);
    setStatus("Starting...");
    setProgress(0);

    try {
      // Append robotics-specific context if enabled
      const finalPrompt = textPrompt
        ? roboticsMode
          ? `${textPrompt}, suitable for robot navigation and manipulation simulation`
          : textPrompt
        : null;

      const response = await fetch("/api/worlds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textPrompt: finalPrompt,
          imageBase64,
          autoEnhance: true,
          draft: draftMode,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      const operationId = data.operationId;
      const worldId = data.worldId;
      onGenerationStart(operationId);

      setStatus("Initializing...");
      setProgress(5);

      // Track start time for fallback progress estimation
      const startTime = Date.now();
      const estimatedDuration = draftMode ? 30000 : 300000; // 30s for draft, 5min for full
      let lastProgress = 5;

      let operation;
      while (true) {
        await new Promise((resolve) => setTimeout(resolve, 3000));

        const pollResponse = await fetch(`/api/operations/${operationId}`);
        const pollData = await pollResponse.json();
        if (!pollResponse.ok) throw new Error(pollData.error);

        operation = pollData.operation;

        // Get progress from API or calculate fallback
        const apiProgress = operation.metadata?.progress?.percent_complete;
        if (apiProgress !== undefined && apiProgress > 0) {
          lastProgress = apiProgress;
          setProgress(apiProgress);
        } else {
          // Fallback: estimate progress based on elapsed time (max 90% until done)
          const elapsed = Date.now() - startTime;
          const estimatedProgress = Math.min(90, 5 + (elapsed / estimatedDuration) * 85);
          // Only increase progress, never decrease
          if (estimatedProgress > lastProgress) {
            lastProgress = estimatedProgress;
            setProgress(Math.round(estimatedProgress));
          }
        }

        // Format status for display
        const rawStatus = operation.metadata?.progress?.status || "Processing";
        setStatus(formatStatus(rawStatus));

        if (operation.done) break;
      }

      if (operation.error) {
        throw new Error(operation.error.message);
      }

      setStatus("Complete!");
      setProgress(100);

      await new Promise((resolve) => setTimeout(resolve, 500));

      onGenerationComplete(worldId);
      setTextPrompt("");
      clearImage();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setIsGenerating(false);
      setStatus("");
      setProgress(0);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Template Pills & Prompt Tips - First so users know what to click */}
        {!isGenerating && (
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pr-6">
                <span className="text-neutral-400 text-xs font-semibold whitespace-nowrap">Quick start:</span>
                {ROBOTICS_TEMPLATES.map((template) => (
                  <button
                    key={template.name}
                    type="button"
                    onClick={() => handleTemplateClick(template.prompt)}
                    disabled={isGenerating || disabled}
                    className="px-3 py-1.5 text-xs bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {template.name}
                  </button>
                ))}
              </div>
              <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-black to-transparent pointer-events-none" />
            </div>
            <div className="flex-shrink-0">
              <PromptTips />
            </div>
          </div>
        )}

        {/* Search Bar Container */}
        <div className={`bg-neutral-900 rounded-2xl px-4 py-3 ${isGenerating ? '' : ''}`}>
          <div className="flex items-start gap-3">
            {/* Image Preview (if selected) */}
            {imagePreview && (
              <div className="relative flex-shrink-0 mt-1">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-10 w-10 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            )}

            {/* Input Field - Auto-expanding textarea */}
            <textarea
              ref={textareaRef}
              value={textPrompt}
              onChange={(e) => setTextPrompt(e.target.value)}
              placeholder="Describe your simulation environment..."
              disabled={isGenerating || disabled}
              rows={3}
              className="flex-1 bg-transparent text-white placeholder-neutral-500 focus:outline-none disabled:opacity-50 text-sm resize-none leading-relaxed"
            />

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {/* Image Upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                onChange={handleImageSelect}
                disabled={isGenerating || disabled}
                className="hidden"
                id="image-upload"
              />
              <label
                htmlFor="image-upload"
                className={`p-2 rounded-lg transition-colors ${
                  isGenerating || disabled
                    ? "text-neutral-600 cursor-not-allowed"
                    : "text-neutral-400 hover:text-white hover:bg-white/5 cursor-pointer"
                }`}
                title="Add reference image"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </label>

              {/* Generate Button */}
              <button
                type="submit"
                disabled={isGenerating || disabled || (!textPrompt && !imageBase64)}
                className="px-4 py-2 bg-white text-black font-medium rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:bg-neutral-200 text-sm"
              >
                {isGenerating ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                    <span>Creating</span>
                  </div>
                ) : (
                  "Generate"
                )}
              </button>
            </div>
          </div>

          {/* Progress Bar - Shows during generation */}
          {isGenerating && (
            <div className="mt-3 pt-3 border-t border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-xs text-neutral-400 min-w-[80px] text-right">
                  {progress > 0 ? `${Math.round(progress)}%` : ''} {status}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Mode Toggles */}
        <div className="bg-neutral-900 rounded-xl px-4 py-3 space-y-3">
          {/* Robotics Mode Toggle */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
              </svg>
              <div>
                <div className="text-sm font-medium text-white">Robotics Mode</div>
                <div className="text-xs text-neutral-500">
                  Appends "for robot navigation" to prompts
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRoboticsMode(!roboticsMode)}
              disabled={isGenerating}
              className={`relative w-12 h-6 rounded-full transition-colors disabled:opacity-50 ${
                roboticsMode ? "bg-blue-500" : "bg-neutral-700"
              }`}
            >
              <div
                className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  roboticsMode ? "left-7" : "left-1"
                }`}
              />
            </button>
          </div>

          <div className="border-t border-neutral-800" />

          {/* Quality Mode Toggle */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
              </svg>
              <div>
                <div className="text-sm font-medium text-white">Full Quality</div>
                <div className="text-xs text-neutral-500">
                  {draftMode ? "Draft (~30s) — preview only" : "Full (~5min) — includes physics .glb mesh"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDraftMode(!draftMode)}
              disabled={isGenerating}
              className={`relative w-12 h-6 rounded-full transition-colors disabled:opacity-50 ${
                draftMode ? "bg-neutral-700" : "bg-green-500"
              }`}
            >
              <div
                className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${
                  draftMode ? "left-1" : "left-7"
                }`}
              />
            </button>
          </div>
        </div>

      </form>
    </div>
  );
}
