"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { World, SplatResolution } from "@/lib/types";
import { proxyCdnUrl } from "@/lib/url-utils";

interface SplatMeshType extends THREE.Object3D {
  dispose: () => void;
}

interface WorldViewerProps {
  world: World | null;
  onClose: () => void;
}

export function WorldViewer({ world, onClose }: WorldViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const currentMeshRef = useRef<SplatMeshType | null>(null);
  const controlsRef = useRef<{ update: (camera: THREE.Camera) => void } | null>(null);
  const animationIdRef = useRef<number | null>(null);
  const isInitializedRef = useRef(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<SplatResolution>("500k");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!world || !canvasRef.current || !containerRef.current || isInitializedRef.current) {
      return;
    }

    isInitializedRef.current = true;
    const canvas = canvasRef.current;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      75,
      container.clientWidth / container.clientHeight,
      0.01,
      1000
    );
    camera.position.set(0, 0, 0);
    scene.add(camera);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    rendererRef.current = renderer;

    const handleResize = () => {
      if (!container || !cameraRef.current || !rendererRef.current) return;
      cameraRef.current.aspect = container.clientWidth / container.clientHeight;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    const initSpark = async () => {
      try {
        const Spark = await import("@sparkjsdev/spark");
        const sparkRenderer = new Spark.SparkRenderer({
          renderer,
          view: { sort32: true },
        });
        scene.add(sparkRenderer as unknown as THREE.Object3D);

        const controls = new Spark.SparkControls({ canvas });
        controlsRef.current = controls;
        setIsReady(true);

        const animate = () => {
          animationIdRef.current = requestAnimationFrame(animate);
          if (controlsRef.current && cameraRef.current) {
            controlsRef.current.update(cameraRef.current);
          }
          renderer.render(scene, camera);
        };
        animate();
      } catch (err) {
        console.error("Failed to initialize SparkJS:", err);
        setError("Failed to load 3D renderer. Please refresh the page.");
      }
    };

    initSpark();

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      if (currentMeshRef.current) {
        currentMeshRef.current.dispose();
        currentMeshRef.current = null;
      }
      renderer.dispose();
      isInitializedRef.current = false;
      setIsReady(false);
    };
  }, [world]);

  const loadSplat = useCallback(
    async (url: string) => {
      if (!isReady || !sceneRef.current) return;

      setIsLoading(true);
      setError(null);

      try {
        const Spark = await import("@sparkjsdev/spark");

        if (currentMeshRef.current) {
          sceneRef.current.remove(currentMeshRef.current);
          currentMeshRef.current.dispose();
          currentMeshRef.current = null;
        }

        const splatMesh = new Spark.SplatMesh({ url });
        splatMesh.quaternion.set(1, 0, 0, 0);

        sceneRef.current.add(splatMesh);
        currentMeshRef.current = splatMesh as SplatMeshType;

        if (cameraRef.current) {
          cameraRef.current.position.set(0, 0, 0);
          cameraRef.current.quaternion.set(0, 0, 0, 1);
        }

        setIsLoading(false);
      } catch (err) {
        console.error("Failed to load splat:", err);
        setError(`Failed to load 3D environment: ${err instanceof Error ? err.message : "Unknown error"}`);
        setIsLoading(false);
      }
    },
    [isReady]
  );

  useEffect(() => {
    if (!world || !isReady) return;
    const url = proxyCdnUrl(world.assets?.splats?.spz_urls?.[resolution]);
    if (url) loadSplat(url);
  }, [world, resolution, isReady, loadSplat]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!world) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-xl transition-colors"
            aria-label="Close viewer"
          >
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <div>
            <h2 className="text-white font-medium text-sm">
              {world.display_name || world.assets?.caption || "3D Environment"}
            </h2>
            <p className="text-neutral-500 text-xs">
              Drag to look · Scroll to zoom · Esc to close
            </p>
          </div>
        </div>

        {/* Resolution selector */}
        <div className="flex items-center gap-2">
          {(["100k", "500k", "full_res"] as SplatResolution[]).map((res) => (
            <button
              key={res}
              onClick={() => setResolution(res)}
              disabled={isLoading}
              className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                resolution === res
                  ? "bg-white text-black"
                  : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-white"
              } disabled:opacity-50`}
            >
              {res === "100k" ? "Low" : res === "500k" ? "Med" : "Full"}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Viewer Canvas */}
      <div ref={containerRef} className="w-full h-full">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Loading overlay - show during initialization or splat loading */}
      {(!isReady || isLoading) && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 pointer-events-none">
          <div className="text-center">
            <div className="w-10 h-10 border-2 border-white/20 border-t-white rounded-full animate-spin mb-3 mx-auto" />
            <p className="text-white/80 text-sm">
              {!isReady ? "Initializing 3D viewer..." : "Loading environment..."}
            </p>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center max-w-md px-4">
            <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-red-400 mb-4 text-sm">{error}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  const url = proxyCdnUrl(world.assets?.splats?.spz_urls?.[resolution]);
                  if (url) loadSplat(url);
                }}
                className="px-4 py-2 bg-white text-black text-sm rounded-xl transition-colors hover:bg-neutral-200"
              >
                Retry
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-sm rounded-xl transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Panel */}
      <div className="absolute bottom-4 left-4 right-4 pointer-events-none">
        <div className="flex flex-wrap items-center gap-2 bg-neutral-900/90 backdrop-blur-sm rounded-2xl p-3 pointer-events-auto max-w-max mx-auto">
          <span className="text-neutral-500 text-xs font-medium px-1">Export:</span>

          {/* SPZ Download */}
          {world.assets?.splats?.spz_urls?.full_res && (
            <a
              href={world.assets.splats.spz_urls.full_res}
              download
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs rounded-lg transition-colors flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              Splat
            </a>
          )}

          {/* GLB Download */}
          {world.assets?.mesh?.collider_mesh_url ? (
            <a
              href={world.assets.mesh.collider_mesh_url}
              download
              className="px-3 py-1.5 bg-white text-black text-xs rounded-lg transition-colors flex items-center gap-1.5 font-medium hover:bg-neutral-200"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Physics .glb
            </a>
          ) : (
            <span className="px-3 py-1.5 bg-neutral-800/50 text-neutral-600 text-xs rounded-lg flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Physics (Full only)
            </span>
          )}

          {/* Panorama Download */}
          {world.assets?.imagery?.pano_url && (
            <a
              href={world.assets.imagery.pano_url}
              download
              className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs rounded-lg transition-colors flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Pano
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
