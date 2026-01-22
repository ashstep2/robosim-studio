"use client";

import { useState } from "react";

export function RoboticsContext() {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-neutral-900/50 rounded-2xl overflow-hidden">
      {/* Header - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-neutral-800/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-medium text-white">Why Robotics Teams Need This</span>
        </div>
        <svg
          className={`w-4 h-4 text-neutral-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Expandable Content */}
      <div
        className={`grid transition-all duration-300 ease-in-out ${
          isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-4 pb-4 space-y-4">
            {/* Problem Statement */}
            <div className="text-sm text-neutral-400 leading-relaxed">
              Training robots in simulation requires diverse, realistic 3D environments.
              <span className="text-neutral-500"> Traditional workflow:</span> weeks of manual 3D modeling.
              <span className="text-white"> With Marble:</span> minutes from text prompt to simulation-ready world.
            </div>

            {/* What You Get */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide">What you get</div>
              <div className="grid gap-2">
                <div className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-400 mt-1.5 flex-shrink-0" />
                  <div className="text-sm">
                    <span className="text-white font-medium">Gaussian Splat (.spz)</span>
                    <span className="text-neutral-500"> — Photorealistic visuals for perception training</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 flex-shrink-0" />
                  <div className="text-sm">
                    <span className="text-white font-medium">Collider Mesh (.glb)</span>
                    <span className="text-neutral-500"> — Physics geometry for Isaac Sim, MuJoCo, PyBullet</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                  <div className="text-sm">
                    <span className="text-white font-medium">Diverse environments</span>
                    <span className="text-neutral-500"> — Domain randomization at scale</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Workflow */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Workflow</div>
              <div className="flex items-center gap-2 text-sm text-neutral-400">
                <span className="px-2 py-0.5 bg-neutral-800 rounded text-neutral-300">1. Generate</span>
                <svg className="w-3 h-3 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="px-2 py-0.5 bg-neutral-800 rounded text-neutral-300">2. Export .glb</span>
                <svg className="w-3 h-3 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="px-2 py-0.5 bg-neutral-800 rounded text-neutral-300">3. Simulate</span>
              </div>
            </div>

            {/* CTA Link */}
            <a
              href="https://www.worldlabs.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 transition-colors"
            >
              Learn more about World Labs
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
