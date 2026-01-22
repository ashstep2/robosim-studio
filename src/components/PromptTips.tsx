"use client";

import { useState } from "react";

const PROMPT_TIPS = [
  {
    icon: "cube",
    tip: "Include specific objects robots will interact with",
    example: "shelving racks, pallets, boxes, carts",
  },
  {
    icon: "sun",
    tip: "Mention lighting conditions",
    example: "bright fluorescent, dim ambient, mixed natural",
  },
  {
    icon: "floor",
    tip: "Describe floor materials for locomotion",
    example: "concrete, polished tile, industrial carpet",
  },
  {
    icon: "obstacles",
    tip: "Add clutter/obstacles for navigation",
    example: "scattered equipment, narrow aisles, debris",
  },
];

function TipIcon({ type }: { type: string }) {
  switch (type) {
    case "cube":
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      );
    case "sun":
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      );
    case "floor":
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
        </svg>
      );
    case "obstacles":
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      );
    default:
      return null;
  }
}

export function PromptTips() {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        Prompt tips
      </button>

      {isExpanded && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsExpanded(false)}
          />

          {/* Tooltip - positioned below and to the left so it stays on screen */}
          <div className="absolute top-full right-0 mt-2 z-50 w-72 bg-neutral-900 border border-neutral-800 rounded-xl shadow-xl p-3 space-y-2">
            <div className="text-xs font-medium text-neutral-400 mb-2">
              Tips for simulation-ready environments
            </div>
            {PROMPT_TIPS.map((item, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="text-neutral-500 mt-0.5">
                  <TipIcon type={item.icon} />
                </div>
                <div>
                  <div className="text-xs text-neutral-300">{item.tip}</div>
                  <div className="text-xs text-neutral-600 italic">{item.example}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
