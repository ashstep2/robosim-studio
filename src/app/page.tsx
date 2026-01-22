"use client";

import { useState, useEffect, useCallback } from "react";
import { GenerationForm } from "@/components/GenerationForm";
import { WorldsList } from "@/components/WorldsList";
import { WorldViewer } from "@/components/WorldViewer";
import { RoboticsContext } from "@/components/RoboticsContext";
import { World } from "@/lib/types";

// World Labs Logo - W shape
function WorldLabsLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 32"
      fill="currentColor"
      className={className}
    >
      {/* W shape: two peaks forming a W */}
      <path d="M0 6 L8 6 L14 22 L24 6 L34 22 L40 6 L48 6 L36 32 L28 32 L24 24 L20 32 L12 32 Z" />
    </svg>
  );
}

export default function Home() {
  const [worlds, setWorlds] = useState<World[]>([]);
  const [selectedWorld, setSelectedWorld] = useState<World | null>(null);
  const [isLoadingWorlds, setIsLoadingWorlds] = useState(true);
  const [isLoadingSelectedWorld, setIsLoadingSelectedWorld] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOperationId, setActiveOperationId] = useState<string | null>(null);

  const loadWorlds = useCallback(async () => {
    try {
      setIsLoadingWorlds(true);
      const response = await fetch("/api/worlds");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load worlds");
      }

      const apiWorlds: World[] = data.worlds || [];

      // Preserve any optimistically-added worlds not yet in the API response
      setWorlds(prev => {
        const apiIds = new Set(apiWorlds.map(w => w.world_id));
        const optimistic = prev.filter(w => !apiIds.has(w.world_id));
        return [...optimistic, ...apiWorlds];
      });
    } catch (err) {
      console.error("Error loading worlds:", err);
      if (err instanceof Error && !err.message.includes("WLT_API_KEY")) {
        setError(err.message);
      }
    } finally {
      setIsLoadingWorlds(false);
    }
  }, []);

  useEffect(() => {
    loadWorlds().then(() => {
      // Fetch any recently-generated worlds that the list API may not have indexed yet
      try {
        const stored: string[] = JSON.parse(localStorage.getItem('recentWorldIds') || '[]');
        if (stored.length === 0) return;

        Promise.all(
          stored.map(id =>
            fetch(`/api/worlds/${id}`)
              .then(r => r.json())
              .then(d => ({ id, world: d.world as World | undefined }))
              .catch(() => ({ id, world: null }))
          )
        ).then(results => {
          const recentWorlds = results
            .filter((r): r is { id: string; world: World } => r.world != null)
            .map(r => r.world);

          if (recentWorlds.length > 0) {
            setWorlds(prev => {
              const existingIds = new Set(prev.map(w => w.world_id));
              const missing = recentWorlds.filter(w => !existingIds.has(w.world_id));
              return [...missing, ...prev];
            });
          }

          // Remove IDs that failed to fetch (deleted or invalid)
          const validIds = results.filter(r => r.world != null).map(r => r.id);
          localStorage.setItem('recentWorldIds', JSON.stringify(validIds));
        });
      } catch {}
    });
  }, [loadWorlds]);

  const handleGenerationStart = useCallback((operationId: string) => {
    setActiveOperationId(operationId);
    setError(null);
  }, []);

  const handleGenerationComplete = useCallback(async (worldId: string) => {
    setActiveOperationId(null);

    // Persist the new world ID so it survives page refreshes
    try {
      const stored = JSON.parse(localStorage.getItem('recentWorldIds') || '[]');
      if (!stored.includes(worldId)) {
        stored.unshift(worldId);
        localStorage.setItem('recentWorldIds', JSON.stringify(stored.slice(0, 10)));
      }
    } catch {}

    // Auto-open the newly generated world in the viewer
    try {
      const response = await fetch(`/api/worlds/${worldId}`);
      const data = await response.json();
      if (response.ok && data.world) {
        setSelectedWorld(data.world);
        // Add to gallery immediately so it's visible when viewer is closed
        setWorlds(prev =>
          prev.some(w => w.world_id === worldId) ? prev : [data.world, ...prev]
        );
      }
    } catch {
      // If fetching the new world fails, just refresh the gallery
    }

    // Delay gallery refresh to avoid overwriting the optimistic update above.
    // The API list endpoint may not have indexed the new world yet.
    setTimeout(() => loadWorlds(), 5000);
    setTimeout(() => loadWorlds(), 15000);
  }, [loadWorlds]);

  const handleError = useCallback((errorMessage: string) => {
    setError(errorMessage);
    setActiveOperationId(null);
  }, []);

  const handleSelectWorld = useCallback(async (world: World) => {
    setIsLoadingSelectedWorld(true);
    try {
      const response = await fetch(`/api/worlds/${world.world_id}`);
      const data = await response.json();
      if (response.ok && data.world) {
        setSelectedWorld(data.world);
      } else {
        setSelectedWorld(world);
      }
    } catch {
      setSelectedWorld(world);
    } finally {
      setIsLoadingSelectedWorld(false);
    }
  }, []);

  const handleCloseViewer = useCallback(() => {
    setSelectedWorld(null);
  }, []);

  return (
    <div className="h-screen w-screen flex bg-black overflow-hidden">
      {/* Minimal Sidebar - Logo Only */}
      <aside className="w-16 flex flex-col items-center py-4 flex-shrink-0">
        <div className="mb-4">
          <WorldLabsLogo className="w-8 h-6 text-white" />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Scrollable content area (header + grid scroll together, footer stays pinned) */}
        <div className="flex-1 overflow-y-auto hide-scrollbar smooth-scroll">
          {/* Header with Value Prop */}
          <header className="px-6 pt-6 pb-4">
            {/* Title & Value Prop */}
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-white mb-2">
                Robotics Simulation Environments
              </h1>
              <p className="text-neutral-400 text-sm">
                Generate photorealistic 3D environments for robot training in minutes. Export physics-ready meshes.
              </p>
            </div>

            {/* Generation Form */}
            <GenerationForm
              onGenerationStart={handleGenerationStart}
              onGenerationComplete={handleGenerationComplete}
              onError={handleError}
              disabled={!!activeOperationId}
            />

            {/* Robotics Context - Expandable Info */}
            <div className="max-w-2xl mx-auto mt-3">
              <RoboticsContext />
            </div>
          </header>

          {/* Error Toast */}
          {error && (
            <div className="mx-6 mb-3 px-4 py-3 bg-red-500/10 rounded-lg flex items-center gap-3">
              <svg className="w-5 h-5 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-red-400 text-sm flex-1">{error}</span>
              <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300 p-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* Worlds Grid */}
          <div className="px-6 pb-4">
            <WorldsList
              worlds={worlds}
              selectedWorldId={selectedWorld?.world_id || null}
              onSelectWorld={handleSelectWorld}
              isLoading={isLoadingWorlds}
            />
          </div>
        </div>

        {/* Footer */}
        <footer className="flex-shrink-0 px-6 py-3 border-t border-neutral-900">
          <div className="max-w-2xl mx-auto space-y-2">
            <p className="text-xs text-neutral-500 text-center leading-relaxed">
              Generates simulation-ready environments for robotics research.
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-neutral-600">
              <span>Built by <span className="text-neutral-400">Ashka Stephen</span></span>
              <span className="text-neutral-700">·</span>
              <a href="https://github.com/ashstep2/robosim-studio" target="_blank" rel="noopener noreferrer" className="hover:text-neutral-400 transition-colors">GitHub</a>
              <span className="text-neutral-700">·</span>
              <a href="https://www.linkedin.com/in/ashka-stephen/" target="_blank" rel="noopener noreferrer" className="hover:text-neutral-400 transition-colors">LinkedIn</a>
            </div>
          </div>
        </footer>
      </main>

      {/* Loading overlay for world selection */}
      {isLoadingSelectedWorld && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            <span className="text-white/60 text-sm">Loading environment...</span>
          </div>
        </div>
      )}

      {/* 3D Viewer Modal */}
      <WorldViewer world={selectedWorld} onClose={handleCloseViewer} />
    </div>
  );
}
