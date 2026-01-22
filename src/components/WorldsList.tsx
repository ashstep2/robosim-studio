"use client";

import { World } from "@/lib/types";
import { useState } from "react";

interface WorldsListProps {
  worlds: World[];
  selectedWorldId: string | null;
  onSelectWorld: (world: World) => void;
  isLoading?: boolean;
}

export function WorldsList({
  worlds,
  onSelectWorld,
  isLoading,
}: WorldsListProps) {
  // Static heights for skeleton loading (avoids hydration mismatch from Math.random)
  const skeletonHeights = [75, 85, 70, 90, 80, 65, 95, 72];

  if (isLoading) {
    return (
      <div className="masonry-grid">
        {skeletonHeights.map((height, i) => (
          <div key={i} className="masonry-item">
            <div
              className="img-loading rounded-xl"
              style={{ paddingBottom: `${height}%` }}
            />
          </div>
        ))}
      </div>
    );
  }

  if (worlds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-12 max-w-lg mx-auto">
        {/* Value Proposition */}
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center mb-5">
          <svg className="w-7 h-7 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>

        <h3 className="text-white text-lg font-medium mb-2">Generate 3D Simulation Environments</h3>
        <p className="text-neutral-500 text-sm mb-6 leading-relaxed">
          Create photorealistic environments for robotics training in minutes, not weeks.
          Export physics-ready meshes.
        </p>

        {/* How it works */}
        <div className="grid grid-cols-3 gap-4 w-full mb-6">
          <div className="text-center">
            <div className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center mx-auto mb-2 text-neutral-400 text-sm font-medium">1</div>
            <p className="text-neutral-500 text-xs">Pick a preset or describe your environment</p>
          </div>
          <div className="text-center">
            <div className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center mx-auto mb-2 text-neutral-400 text-sm font-medium">2</div>
            <p className="text-neutral-500 text-xs">AI generates photorealistic 3D world</p>
          </div>
          <div className="text-center">
            <div className="w-8 h-8 rounded-full bg-neutral-900 flex items-center justify-center mx-auto mb-2 text-neutral-400 text-sm font-medium">3</div>
            <p className="text-neutral-500 text-xs">Export .glb physics mesh for simulation</p>
          </div>
        </div>

        {/* CTA hint */}
        <p className="text-neutral-600 text-xs">
          Try clicking <span className="text-neutral-400">Warehouse</span> or <span className="text-neutral-400">Factory</span> above to get started
        </p>
      </div>
    );
  }

  return (
    <div className="masonry-grid">
      {worlds.map((world) => (
        <WorldCard
          key={world.world_id}
          world={world}
          onSelect={() => onSelectWorld(world)}
        />
      ))}
    </div>
  );
}

interface WorldCardProps {
  world: World;
  onSelect: () => void;
}

function WorldCard({ world, onSelect }: WorldCardProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <div
      onClick={onSelect}
      className="masonry-item group cursor-pointer"
    >
      <div className="relative overflow-hidden rounded-xl bg-neutral-900">
        {/* Image */}
        {world.assets?.thumbnail_url && !imageError ? (
          <>
            {!imageLoaded && (
              <div className="img-loading w-full" style={{ paddingBottom: "75%" }} />
            )}
            <img
              src={world.assets.thumbnail_url}
              alt={world.display_name || "World thumbnail"}
              className={`w-full h-auto block transition-transform duration-300 group-hover:scale-105 ${
                imageLoaded ? "" : "absolute inset-0 opacity-0"
              }`}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
          </>
        ) : (
          <div className="w-full relative bg-neutral-900" style={{ paddingBottom: "75%" }}>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3">
              <svg className="w-6 h-6 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              <span className="text-neutral-500 text-xs text-center line-clamp-2">
                {world.display_name || world.assets?.caption || "New environment"}
              </span>
              <span className="text-neutral-600 text-xs">Thumbnail loading...</span>
            </div>
          </div>
        )}

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <span className="px-4 py-2 bg-white text-black text-sm font-medium rounded-full">
            View in 3D
          </span>
        </div>

        {/* Model Badge */}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <span
            className={`px-2 py-1 text-xs font-medium rounded-full backdrop-blur-sm ${
              world.model === "Marble 0.1-mini"
                ? "bg-yellow-500/20 text-yellow-300"
                : "bg-green-500/20 text-green-300"
            }`}
          >
            {world.model === "Marble 0.1-mini" ? "Draft" : "Full"}
          </span>
        </div>

        {/* GLB Download (if available) */}
        {world.assets?.mesh?.collider_mesh_url && (
          <a
            href={world.assets.mesh.collider_mesh_url}
            download
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-2 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-lg"
            title="Download physics mesh (.glb)"
          >
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </a>
        )}
      </div>
    </div>
  );
}
