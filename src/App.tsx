import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type DatasetMeta,
  type FeaturedStar,
  type LayerMode,
  type ReleaseVersion,
  type SelectedStar,
  type ViewMode,
} from './data/dr4Stats';
import { CosmosScene } from './scene/CosmosScene';
import { HudOverlay } from './components/HudOverlay';
import { StorageDrawer } from './components/StorageDrawer';
import { StarInspector } from './components/StarInspector';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CosmosScene | null>(null);

  const [release, setRelease] = useState<ReleaseVersion>('dr4');
  const [viewMode, setViewMode] = useState<ViewMode>('galaxy');
  const [layerMode, setLayerMode] = useState<LayerMode>('all');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);

  const [storageOpen, setStorageOpen] = useState<boolean>(false);
  const [storageFocusId, setStorageFocusId] = useState<string | null>(null);

  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [featuredStars, setFeaturedStars] = useState<FeaturedStar[]>([]);
  const [selectedStar, setSelectedStar] = useState<SelectedStar | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const cosmos = new CosmosScene(container, (star) => {
      setSelectedStar(star);
    });
    sceneRef.current = cosmos;

    let cancelled = false;
    const base = import.meta.env.BASE_URL;

    async function loadAll() {
      try {
        const [starsRes, astRes, featRes, metaRes] = await Promise.all([
          fetch(`${base}data/stars.bin`),
          fetch(`${base}data/asteroids.bin`),
          fetch(`${base}data/featured_stars.json`),
          fetch(`${base}data/meta.json`),
        ]);

        if (!starsRes.ok || !astRes.ok) {
          throw new Error('无法加载 Gaia DR4 二进制星表数据，请先运行抓取脚本。');
        }

        const [starsBuf, astBuf, featJson, metaJson] = await Promise.all([
          starsRes.arrayBuffer(),
          astRes.arrayBuffer(),
          featRes.ok ? (featRes.json() as Promise<FeaturedStar[]>) : Promise.resolve([]),
          metaRes.ok ? (metaRes.json() as Promise<DatasetMeta>) : Promise.resolve(null),
        ]);

        if (cancelled) return;
        cosmos.loadStars(starsBuf, featJson);
        cosmos.loadAsteroids(astBuf);
        setFeaturedStars(featJson);
        setMeta(metaJson);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : '加载星表数据时发生错误');
          setLoading(false);
        }
      }
    }

    loadAll();

    return () => {
      cancelled = true;
      cosmos.dispose();
      sceneRef.current = null;
    };
  }, []);

  const handleReleaseChange = useCallback((v: ReleaseVersion) => {
    setRelease(v);
    sceneRef.current?.setRelease(v);
  }, []);

  const handleViewModeChange = useCallback((v: ViewMode) => {
    setViewMode(v);
    if (v === 'solar') {
      setSelectedStar(null);
    }
    sceneRef.current?.setViewMode(v);
  }, []);

  const handleLayerModeChange = useCallback((l: LayerMode) => {
    setLayerMode(l);
    sceneRef.current?.setLayerMode(l);
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => {
      const next = !prev;
      sceneRef.current?.setAutoRotate(next);
      return next;
    });
  }, []);

  const handleToggleGrid = useCallback(() => {
    setShowGrid((prev) => {
      const next = !prev;
      sceneRef.current?.setShowGrid(next);
      return next;
    });
  }, []);

  const handleResetCamera = useCallback(() => {
    setSelectedStar(null);
    sceneRef.current?.resetCamera();
  }, []);

  const handleOpenStorage = useCallback((focusId?: string) => {
    setStorageFocusId(focusId ?? null);
    setStorageOpen(true);
  }, []);

  const handleFlyToFeatured = useCallback((f: FeaturedStar) => {
    setViewMode('galaxy');
    setAutoRotate(false);
    const star = sceneRef.current?.flyToStar(f.index);
    if (star) {
      setSelectedStar(star);
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    setSelectedStar(null);
    sceneRef.current?.clearSelection();
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">
      {/* Full-bleed Pure Black 3D WebGL Cosmos */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Minimalist Loading Screen */}
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black">
          <div className="w-7 h-7 rounded-full border border-white/15 border-t-white animate-spin" />
          <p className="mt-4 text-[13px] font-light tracking-[0.04em] text-white/65">
            正在载入 Gaia DR4 三维星表
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-6">
          <div className="ms-surface rounded-[20px] p-6 max-w-md text-center space-y-2">
            <h2 className="text-sm font-medium text-white">数据加载失败</h2>
            <p className="text-xs text-white/55">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Unboxed Editorial Navigation, Showcase Column & Bottom Metric Strip */}
      <HudOverlay
        release={release}
        onReleaseChange={handleReleaseChange}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        layerMode={layerMode}
        onLayerModeChange={handleLayerModeChange}
        autoRotate={autoRotate}
        onToggleAutoRotate={handleToggleAutoRotate}
        showGrid={showGrid}
        onToggleGrid={handleToggleGrid}
        onResetCamera={handleResetCamera}
        onOpenStorage={handleOpenStorage}
        meta={meta}
        featuredStars={featuredStars}
        onFlyToFeatured={handleFlyToFeatured}
      />

      {/* Right Floating Single-Star Inspector (only shown on click) */}
      {selectedStar && viewMode === 'galaxy' && (
        <div className="pointer-events-none fixed top-[84px] right-6 sm:right-10 lg:right-14 z-20">
          <StarInspector
            star={selectedStar}
            release={release}
            onClose={handleCloseInspector}
          />
        </div>
      )}

      {/* On-Demand 400 TB Architectural Breakdown & Scale Converter Sheet */}
      <StorageDrawer
        release={release}
        open={storageOpen}
        initialFocusId={storageFocusId}
        onClose={() => setStorageOpen(false)}
      />
    </div>
  );
}

export default App;
