import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Grid,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  COMPARISON_METRICS,
  LAYER_CONFIG,
  RELEASE_SUMMARY,
  SOLAR_STATS,
  type DatasetMeta,
  type FeaturedStar,
  type LayerMode,
  type ReleaseVersion,
  type ViewMode,
} from '../data/dr4Stats';

interface HudOverlayProps {
  release: ReleaseVersion;
  onReleaseChange: (v: ReleaseVersion) => void;
  viewMode: ViewMode;
  onViewModeChange: (v: ViewMode) => void;
  layerMode: LayerMode;
  onLayerModeChange: (l: LayerMode) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  onResetCamera: () => void;
  meta: DatasetMeta | null;
  featuredStars: FeaturedStar[];
  onFlyToFeatured: (star: FeaturedStar) => void;
}

const LAYER_ORDER: LayerMode[] = ['all', 'variable', 'nss', 'rv'];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  release,
  onReleaseChange,
  viewMode,
  onViewModeChange,
  layerMode,
  onLayerModeChange,
  autoRotate,
  onToggleAutoRotate,
  showGrid,
  onToggleGrid,
  onResetCamera,
  meta,
  featuredStars,
  onFlyToFeatured,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const renderedStars = meta?.starCount ?? 100_000;
  const renderedAsteroids = meta?.asteroidCount ?? 20_000;

  const totalUniverse = release === 'dr4' ? 2_800_000_000 : 1_811_709_771;
  const visibleSampleCount =
    viewMode === 'galaxy'
      ? release === 'dr4'
        ? renderedStars
        : Math.round(renderedStars * 0.643)
      : release === 'dr4'
        ? renderedAsteroids
        : Math.round(renderedAsteroids * 0.355);

  const fullDomainTotal =
    viewMode === 'galaxy'
      ? totalUniverse
      : release === 'dr4'
        ? 434_237
        : 154_154;

  const samplePct = (visibleSampleCount / fullDomainTotal) * 100;
  const copyMultiplier = Math.round(fullDomainTotal / Math.max(visibleSampleCount, 1));

  const relInfo = RELEASE_SUMMARY[release];

  return (
    <>
      {/* TOP BAR: Title + Sampling Scale HUD + DR3/DR4 Primary Toggle */}
      <header className="pointer-events-none fixed top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left Brand + Sampling Scale Badge */}
        <div className="glass-panel pointer-events-auto rounded-2xl px-3.5 py-2 flex items-center gap-3 max-w-full">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-400/25 to-indigo-500/30 border border-sky-400/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-wide text-white leading-tight">
                GAIA DR4 · 数据规模 3D 控制台
              </div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                ESA 2026年12月2日发布 · 真实 TAP 抽样星表
              </div>
            </div>
          </div>

          <div className="hidden xl:block h-7 w-px bg-slate-700/60" />

          {/* Live Scale Proportion Callout */}
          <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-300">
            <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-300 font-mono-num font-semibold">
              屏幕实渲 {visibleSampleCount.toLocaleString()} {viewMode === 'galaxy' ? '颗真实恒星' : '颗真实小天体'}
            </span>
            <span className="text-slate-400">仅占 {relInfo.name} 全部的</span>
            <span className="font-mono-num font-bold text-amber-300">
              {samplePct < 0.01 ? `${samplePct.toFixed(4)}%` : `${samplePct.toFixed(2)}%`}
            </span>
            <span className="text-slate-500 hidden 2xl:inline">
              （需复制眼前空间 <strong className="text-slate-200 font-mono-num">×{copyMultiplier.toLocaleString()}</strong> 份）
            </span>
          </div>
        </div>

        {/* Center/Right: DR3 <-> DR4 Switch Pill + Camera Quick Controls */}
        <div className="flex items-center gap-2 pointer-events-auto ml-auto">
          <div
            className="glass-panel rounded-2xl p-1 flex items-center gap-1"
            role="group"
            aria-label="切换 Gaia 数据版本"
          >
            <button
              type="button"
              onClick={() => onReleaseChange('dr3')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                release === 'dr3'
                  ? 'bg-slate-200 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span>DR3</span>
              <span className="text-[10px] font-mono-num opacity-75">10 TB</span>
            </button>
            <button
              type="button"
              onClick={() => onReleaseChange('dr4')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                release === 'dr4'
                  ? 'bg-gradient-to-r from-sky-400 to-indigo-400 text-slate-950 shadow-[0_0_18px_rgba(56,189,248,0.45)]'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <span>DR4</span>
              <span className="text-[10px] font-mono-num font-bold opacity-85">400 TB · 40×</span>
            </button>
          </div>

          {/* Mini 3D Scene Controls */}
          <div className="glass-panel rounded-2xl p-1 flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleAutoRotate}
              className={`p-2 rounded-xl transition cursor-pointer ${
                autoRotate ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:text-white'
              }`}
              title={autoRotate ? '暂停自动旋转' : '开启自动旋转'}
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleGrid}
              className={`p-2 rounded-xl transition cursor-pointer ${
                showGrid ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:text-white'
              }`}
              title="切换银道距离参考环"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="p-2 rounded-xl text-slate-400 hover:text-white transition cursor-pointer"
              title="重置视角"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* LEFT SIDEBAR: View Switch + Layer Focus + Live DR3/DR4 Counters + Featured DR4 Stars */}
      <div className="pointer-events-none fixed top-[116px] sm:top-[68px] left-3 bottom-[76px] z-20 flex items-start gap-1.5">
        {sidebarOpen && (
          <aside className="glass-panel pointer-events-auto rounded-2xl w-[288px] max-h-full flex flex-col overflow-hidden">
            <div className="p-3 space-y-3 overflow-y-auto obs-scroll">
              {/* Mobile/Small screen compact proportion note */}
              <div className="lg:hidden rounded-xl bg-sky-500/10 border border-sky-400/25 px-2.5 py-2 text-[11px] text-slate-200">
                实渲 <strong className="font-mono-num text-sky-300">{visibleSampleCount.toLocaleString()}</strong> 颗真实天体，仅占全库{' '}
                <strong className="font-mono-num text-amber-300">
                  {samplePct < 0.01 ? `${samplePct.toFixed(4)}%` : `${samplePct.toFixed(2)}%`}
                </strong>
              </div>

              {/* 1. Space Domain Toggle: Milky Way vs Solar System */}
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  空间视图切换
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onViewModeChange('galaxy')}
                    className={`px-2.5 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'galaxy'
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>银河系 3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewModeChange('solar')}
                    className={`px-2.5 py-2 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      viewMode === 'solar'
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                        : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>太阳系小行星</span>
                  </button>
                </div>
              </div>

              {/* 2. Layer Selector (Galaxy Mode) OR Solar System Summary (Solar Mode) */}
              {viewMode === 'galaxy' ? (
                <div>
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    <span>星表图层聚焦</span>
                    <span className="text-sky-400/80 normal-case">点击任意星点可解剖</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LAYER_ORDER.map((key) => {
                      const cfg = LAYER_CONFIG[key];
                      const active = layerMode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onLayerModeChange(key)}
                          className={`p-2 rounded-xl text-left border transition cursor-pointer ${
                            active
                              ? 'bg-slate-800/90 border-sky-400/60 shadow-[0_0_12px_rgba(56,189,248,0.16)]'
                              : 'bg-slate-900/55 border-slate-800/90 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: cfg.accent }}
                              />
                              {cfg.shortName}
                            </span>
                            <span
                              className="text-[10px] font-mono-num font-bold px-1 rounded"
                              style={{
                                color: cfg.accent,
                                backgroundColor: `${cfg.accent}1f`,
                              }}
                            >
                              {cfg.multiplier}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-300 mt-1">
                            {release === 'dr4' ? cfg.dr4Count : cfg.dr3Count}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed mt-2">
                    {LAYER_CONFIG[layerMode].description}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                      <Orbit className="w-3.5 h-3.5 text-amber-400" />
                      {relInfo.name} 太阳系小天体
                    </span>
                    <span className="text-[10px] font-mono-num text-amber-300 font-bold">
                      {release === 'dr4' ? '2.8× 扩容' : '2022 基线'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
                      <div className="text-[10px] text-slate-400">追踪小行星</div>
                      <div className="font-mono-num font-bold text-white">
                        {SOLAR_STATS[release].asteroids}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
                      <div className="text-[10px] text-slate-400">反射光谱</div>
                      <div className="font-mono-num font-bold text-amber-300">
                        {SOLAR_STATS[release].spectra}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
                      <div className="text-[10px] text-slate-400">专项彗星</div>
                      <div className="font-mono-num font-bold text-cyan-300">
                        {SOLAR_STATS[release].comets}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/60 px-2 py-1.5">
                      <div className="text-[10px] text-slate-400">双小行星候选</div>
                      <div className="font-mono-num font-bold text-indigo-300">
                        {SOLAR_STATS[release].binaryAsteroids}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400 pt-1 border-t border-slate-800/70">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-300" /> 金色 = 含反射光谱
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-cyan-300" /> 青色 = 彗星/特殊天体
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-400" /> 蓝环 = 地球轨道 (1 AU)
                    </span>
                  </div>
                </div>
              )}

              {/* 3. Live DR3 vs DR4 Global Scale Scorecard */}
              <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>全局规模对照（{relInfo.baselineLabel}）</span>
                  <span className="font-mono-num text-slate-500">{relInfo.date}</span>
                </div>

                <div className="space-y-1.5">
                  {COMPARISON_METRICS.map((m) => {
                    const ratio =
                      release === 'dr4'
                        ? 100
                        : Math.max(3, (m.dr3Value / m.dr4Value) * 100);
                    return (
                      <div
                        key={m.id}
                        className="rounded-lg bg-slate-900/60 border border-slate-800/80 px-2.5 py-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300">{m.label}</span>
                          <div className="flex items-center gap-1.5 font-mono-num">
                            <span className="font-bold text-white">
                              {release === 'dr4' ? m.dr4Display : m.dr3Display}
                            </span>
                            {release === 'dr4' ? (
                              <span className="text-[10px] text-sky-400 bg-sky-500/10 px-1 rounded">
                                {m.multiplier}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 bg-slate-800/80 px-1 rounded">
                                基准
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              release === 'dr4'
                                ? 'bg-gradient-to-r from-sky-400 to-indigo-400'
                                : 'bg-slate-400'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. Curated Real DR4 Stars Quick-Fly List */}
              {viewMode === 'galaxy' && featuredStars.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    飞向真实 DR4 代表天体（点击定位）
                  </div>
                  <div className="space-y-1">
                    {featuredStars.slice(0, 6).map((f) => (
                      <button
                        key={f.sourceId}
                        type="button"
                        onClick={() => onFlyToFeatured(f)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900/55 hover:bg-sky-500/15 border border-slate-800/80 hover:border-sky-400/40 transition cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
                              {f.tag}
                            </span>
                            <span className="text-[11px] font-mono-num text-slate-200 truncate">
                              {f.distanceLy.toFixed(0)} ly · G={f.gMag.toFixed(1)}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                          {f.astroTransits}历元
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Sidebar Collapse Toggle Button */}
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className="glass-panel pointer-events-auto p-1.5 rounded-xl text-slate-300 hover:text-white transition cursor-pointer mt-2"
          title={sidebarOpen ? '收起控制栏' : '展开控制栏'}
        >
          {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>
    </>
  );
};
