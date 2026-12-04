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
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [featuredStars, setFeaturedStars] = useState<FeaturedStar[]>([]);
  const [selectedStar, setSelectedStar] = useState<SelectedStar | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Initialize Three.js scene and fetch binary DR4 datasets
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
    <div className="relative w-full h-full overflow-hidden bg-[#03060f]">
      {/* Full-viewport 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Loading / Error Overlay */}
      {loading && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#03060f]/90 backdrop-blur-sm">
          <div className="w-10 h-10 rounded-full border-2 border-sky-400/30 border-t-sky-400 animate-spin" />
          <p className="mt-3 text-sm text-sky-200 font-medium">
            正在载入 Gaia DR4 真实三维星表与小行星轨道...
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            Float32 WebGL Buffer · ESA gaiadr4.gaia_source
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#03060f]/95 p-6">
          <div className="glass-panel rounded-2xl p-6 max-w-md text-center space-y-2">
            <h2 className="text-base font-bold text-rose-400">数据加载失败</h2>
            <p className="text-xs text-slate-300">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Top HUD & Left Control Sidebar */}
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
        meta={meta}
        featuredStars={featuredStars}
        onFlyToFeatured={handleFlyToFeatured}
      />

      {/* Right Floating Single-Star Inspector */}
      {selectedStar && viewMode === 'galaxy' && (
        <div className="pointer-events-none fixed top-[116px] sm:top-[68px] right-3 z-20">
          <StarInspector
            star={selectedStar}
            release={release}
            onClose={handleCloseInspector}
          />
        </div>
      )}

      {/* Subtle Interaction Hint when no star is selected */}
      {!selectedStar && !drawerOpen && !loading && (
        <div className="pointer-events-none hidden md:flex fixed top-[70px] right-4 z-10 items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/65 border border-slate-800/80 text-[11px] text-slate-400">
          <span>左键拖拽旋转 · 滚轮缩放 · 点击任意恒星查看 DR3/DR4 历元解剖</span>
        </div>
      )}

      {/* Bottom Collapsible 400 TB Storage Breakdown & Scale Converter */}
      <div className={`pointer-events-none fixed bottom-3 left-3 right-3 ${drawerOpen ? 'z-30' : 'z-20'}`}>
        <StorageDrawer
          release={release}
          open={drawerOpen}
          onToggle={() => setDrawerOpen((o) => !o)}
        />
      </div>
    </div>
  );
}

export default App;
