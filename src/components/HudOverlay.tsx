import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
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
  onOpenStorage: (focusId?: string) => void;
  meta: DatasetMeta | null;
  featuredStars: FeaturedStar[];
  onFlyToFeatured: (star: FeaturedStar) => void;
}

const LAYER_ORDER: LayerMode[] = ['all', 'variable', 'nss', 'rv'];

const LAYER_EDITORIAL: Record<
  LayerMode,
  {
    tab: string;
    dr4Headline: string;
    dr3Headline: string;
    dr4Body: string;
    dr3Body: string;
  }
> = {
  all: {
    tab: '全部天体',
    dr4Headline: '28 亿天体',
    dr3Headline: '18.1 亿天体',
    dr4Body: '', // dynamically computed with exact live sample ratio
    dr3Body: '',
  },
  variable: {
    tab: '变星脉冲',
    dr4Headline: '2.9 亿变星',
    dr3Headline: '1,050 万变星',
    dr4Body:
      '覆盖 36 类变星，较 DR3 扩容 27.6 倍。另含 1.12 亿颗候选变星，全源公开 66 个月历元光变曲线。',
    dr3Body:
      'DR3 时期仅对约 1,050 万颗变星发布光变曲线，尚无全源历元测光时间序列。',
  },
  nss: {
    tab: '双星与多星',
    dr4Headline: '2,800 万+ 系统',
    dr3Headline: '80 万系统',
    dr4Body:
      '非单星轨道解较 DR3 激增 35 倍，含 430 万+ 双星质量解、数千颗系外行星候选体与数十个休眠黑洞。',
    dr3Body:
      'DR3 时期非单星目录仅约 80 万个系统，绝大多数源默认按单星模型拟合。',
  },
  rv: {
    tab: '视向速度',
    dr4Headline: '3.12 亿恒星',
    dr3Headline: '3,300 万恒星',
    dr4Body:
      'RVS 视向速度样本较 DR3 增长 9.5 倍，并首次公开 69.1 亿条单次过境高分辨率历元光谱。',
    dr3Body:
      'DR3 仅提供约 3,300 万颗恒星的平均视向速度与约 100 万条叠加平均 RVS 光谱。',
  },
};

function formatChineseCount(valWan: number, suffixPlus = false): string {
  if (valWan >= 10000) {
    const yi = valWan / 10000;
    const text = yi >= 10 ? yi.toFixed(1).replace(/\.0$/, '') : yi.toFixed(2).replace(/0$/, '').replace(/\.0$/, '');
    return `${text} 亿`;
  }
  const rounded = valWan >= 100 ? Math.round(valWan) : Number(valWan.toFixed(1));
  return `${rounded.toLocaleString()} 万${suffixPlus ? '+' : ''}`;
}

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
  onOpenStorage,
  meta,
  featuredStars,
  onFlyToFeatured,
}) => {
  const [featuredOpen, setFeaturedOpen] = useState(false);

  // Synchronized numeric roll-up (0 = DR3, 1 = DR4) + ephemeral optical transition cue
  const [animMix, setAnimMix] = useState<number>(release === 'dr4' ? 1 : 0);
  const animMixRef = useRef<number>(release === 'dr4' ? 1 : 0);
  const prevReleaseRef = useRef<ReleaseVersion>(release);
  const [pulseState, setPulseState] = useState<{ key: number; dir: 'expand' | 'collapse' } | null>(null);

  useEffect(() => {
    if (prevReleaseRef.current === release) return;
    prevReleaseRef.current = release;

    const target = release === 'dr4' ? 1 : 0;
    const startVal = animMixRef.current;
    const duration = release === 'dr4' ? 1180 : 760;
    const t0 = performance.now();
    const dir: 'expand' | 'collapse' = release === 'dr4' ? 'expand' : 'collapse';
    setPulseState({ key: t0, dir });

    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const next = startVal + (target - startVal) * ease;
      animMixRef.current = next;
      setAnimMix(next);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);

    const clearTimer = window.setTimeout(() => {
      setPulseState((cur) => (cur?.key === t0 ? null : cur));
    }, release === 'dr4' ? 1420 : 950);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(clearTimer);
    };
  }, [release]);

  const renderedStars = meta?.starCount ?? 100_191;
  const renderedAsteroids = meta?.asteroidCount ?? 20_000;

  const isTransitioning = animMix > 0.005 && animMix < 0.995;

  const visibleSampleCount = Math.round(
    viewMode === 'galaxy'
      ? renderedStars * (0.643 + (1 - 0.643) * animMix)
      : renderedAsteroids * (0.355 + (1 - 0.355) * animMix),
  );

  const fullDomainTotal =
    viewMode === 'galaxy'
      ? 1_811_709_771 + (2_800_000_000 - 1_811_709_771) * animMix
      : 154_154 + (434_237 - 154_154) * animMix;

  const samplePct = (visibleSampleCount / fullDomainTotal) * 100;
  const copyMultiplier = Math.round(fullDomainTotal / Math.max(visibleSampleCount, 1));
  const relInfo = RELEASE_SUMMARY[release];

  // Smoothly animated headline & bottom strip numbers
  const animTotalTB = Math.round(10 + 390 * animMix);
  const animSourcesYi = 18.1 + (28.0 - 18.1) * animMix;
  const animVarWan = 1050 + (29000 - 1050) * animMix;
  const animNssWan = 80 + (2800 - 80) * animMix;
  const animRvWan = 3300 + (31200 - 3300) * animMix;
  const animSolarWan = 15.4 + (43.4 - 15.4) * animMix;

  const heroHeadline =
    viewMode === 'solar'
      ? `${animSolarWan.toFixed(1)} 万小天体`
      : layerMode === 'all'
        ? `${isTransitioning ? animSourcesYi.toFixed(1) : release === 'dr4' ? '28' : '18.1'} 亿天体`
        : layerMode === 'variable'
          ? `${formatChineseCount(animVarWan)}变星`
          : layerMode === 'nss'
            ? `${formatChineseCount(animNssWan, animMix > 0.92)} 系统`
            : `${formatChineseCount(animRvWan)}恒星`;

  const heroDescription =
    viewMode === 'solar'
      ? release === 'dr4'
        ? `当前渲染 ${visibleSampleCount.toLocaleString()} 颗真实 DR4 小行星轨道（占全库 ${samplePct.toFixed(1)}%）。DR4 追踪 434,237 颗小行星、100,648 条反射光谱，首次专项收录 314 颗彗星与 718 对双小行星候选。`
        : `当前按 DR3 比例展示 ${visibleSampleCount.toLocaleString()} 颗小行星轨道。DR3 覆盖 154,154 颗小行星与约 6 万条反射光谱，尚未专项发布彗星目录。`
      : layerMode === 'all'
        ? `屏幕中这 ${visibleSampleCount.toLocaleString()} 颗真实恒星，仅占 ${relInfo.name} 全部天体的 ${samplePct.toFixed(4)}%。完整呈现这片星图，需要将眼前宇宙复制 ${copyMultiplier.toLocaleString()} 份。`
        : release === 'dr4'
          ? LAYER_EDITORIAL[layerMode].dr4Body
          : LAYER_EDITORIAL[layerMode].dr3Body;

  return (
    <>
      {/* Subtle Top & Left & Bottom edge scrims (zero visible card boundaries) */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 h-28 scrim-top z-10" />
      <div className="pointer-events-none fixed top-0 bottom-0 left-0 w-[560px] max-w-[90vw] scrim-left z-10" />
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 h-32 scrim-bottom z-10" />

      {/* Ephemeral Optical Transition Overlay (only renders ~1.3s when switching DR3 <-> DR4) */}
      {pulseState && (
        <div
          key={pulseState.key}
          className="pointer-events-none fixed inset-0 z-[25] overflow-hidden flex items-center justify-center"
        >
          {/* Soft center radial starlight wash */}
          {pulseState.dir === 'expand' && (
            <div
              className="w-[62vw] h-[62vw] rounded-full animate-ms-wash"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(220,235,255,0.08) 38%, rgba(0,0,0,0) 70%)',
              }}
            />
          )}

          {/* Razor-thin optical horizon flare line */}
          <div
            className="fixed left-0 right-0 top-[72px] h-px animate-ms-horizon"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0) 100%)',
            }}
          />

          {/* Quiet centered monochrome telemetry whisper */}
          <div className="fixed top-[88px] left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full border border-white/18 bg-black/65 backdrop-blur-md text-[11px] uppercase text-white/90 tabular-num whitespace-nowrap animate-ms-cue">
            {pulseState.dir === 'expand'
              ? 'GAIA DR4 · 10 TB → 400 TB · ×40 EXPANSION'
              : 'GAIA DR3 · 2022 BASELINE · 10 TB'}
          </div>
        </div>
      )}

      {/* TOP NAVIGATION — Moonshot AI style: 72px transparent bar, flat unboxed text links, hairline controls */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 h-[72px] px-6 sm:px-10 lg:px-14 z-30 flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-8 lg:gap-11">
          {/* Geometric Eclipse / Gaia Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              onViewModeChange('galaxy');
              onLayerModeChange('all');
              onResetCamera();
            }}
            className="flex items-center gap-2.5 text-white cursor-pointer group"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="none" stroke="white" strokeWidth="1.2" strokeOpacity="0.85" />
              <circle cx="10.2" cy="12" r="7.4" fill="black" />
              <circle cx="15.4" cy="12" r="1.4" fill="white" />
            </svg>
            <span className="text-[15px] font-medium tracking-[0.06em]">GAIA DR4</span>
          </button>

          {/* Unboxed Editorial Text Links */}
          <nav className="hidden md:flex items-center gap-7 text-[13px]" aria-label="主导航">
            <button
              type="button"
              onClick={() => {
                setFeaturedOpen(false);
                onViewModeChange('galaxy');
              }}
              className={`transition cursor-pointer ${
                viewMode === 'galaxy' ? 'text-white' : 'text-white/50 hover:text-white'
              }`}
            >
              银河系
            </button>
            <button
              type="button"
              onClick={() => {
                setFeaturedOpen(false);
                onViewModeChange('solar');
              }}
              className={`transition cursor-pointer ${
                viewMode === 'solar' ? 'text-white' : 'text-white/50 hover:text-white'
              }`}
            >
              太阳系
            </button>
            <button
              type="button"
              onClick={() => {
                setFeaturedOpen(false);
                onOpenStorage();
              }}
              className="text-white/50 hover:text-white transition cursor-pointer"
            >
              400 TB 体量
            </button>
            <button
              type="button"
              onClick={() => setFeaturedOpen((v) => !v)}
              className={`transition cursor-pointer ${
                featuredOpen ? 'text-white' : 'text-white/50 hover:text-white'
              }`}
            >
              代表天体
            </button>
          </nav>
        </div>

        {/* Right Controls: Minimal DR3 / DR4 Switch + Quiet Scene Links */}
        <div className="pointer-events-auto flex items-center gap-5">
          <div className="hidden xl:flex items-center gap-4 text-[12px] text-white/45">
            <button
              type="button"
              onClick={onToggleAutoRotate}
              className="hover:text-white transition cursor-pointer"
            >
              {autoRotate ? '暂停旋转' : '自动旋转'}
            </button>
            {viewMode === 'galaxy' && (
              <button
                type="button"
                onClick={onToggleGrid}
                className="hover:text-white transition cursor-pointer"
              >
                {showGrid ? '隐藏距离环' : '显示距离环'}
              </button>
            )}
            <button
              type="button"
              onClick={onResetCamera}
              className="hover:text-white transition cursor-pointer"
            >
              重置视角
            </button>
          </div>

          <div
            className="inline-flex items-center rounded-full border border-white/18 bg-black/50 backdrop-blur-md p-0.5 text-[12px] tabular-num"
            role="group"
            aria-label="切换 Gaia 数据版本"
          >
            <button
              type="button"
              onClick={() => onReleaseChange('dr3')}
              className={`px-3 py-1 rounded-full transition cursor-pointer ${
                release === 'dr3'
                  ? 'bg-white text-black font-medium'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              DR3
            </button>
            <button
              type="button"
              onClick={() => onReleaseChange('dr4')}
              className={`px-3.5 py-1 rounded-full transition cursor-pointer ${
                release === 'dr4'
                  ? 'bg-white text-black font-medium'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              DR4
            </button>
          </div>
        </div>
      </header>

      {/* CURATED FEATURED DR4 STARS POPOVER (On demand only — zero permanent clutter) */}
      {featuredOpen && (
        <div className="fixed top-[76px] left-6 sm:left-10 lg:left-[260px] z-30 w-[340px] max-w-[calc(100vw-32px)] ms-surface rounded-[20px] p-4 pointer-events-auto">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <div className="text-[13px] font-medium text-white">精选真实 DR4 天体</div>
              <div className="text-[11px] text-white/42 mt-0.5">点击将 3D 镜头飞向该恒星并展开历元</div>
            </div>
            <button
              type="button"
              onClick={() => setFeaturedOpen(false)}
              className="w-7 h-7 rounded-full border border-white/12 flex items-center justify-center text-white/50 hover:text-white transition cursor-pointer"
              aria-label="关闭代表天体列表"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1 max-h-[340px] overflow-y-auto ms-scroll">
            {featuredStars.map((f) => (
              <button
                key={f.sourceId}
                type="button"
                onClick={() => {
                  setFeaturedOpen(false);
                  onFlyToFeatured(f);
                }}
                className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-white/[0.06] transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[12px] text-white font-medium truncate tabular-num">
                    {f.tag} · {f.distanceLy.toFixed(0)} ly · G {f.gMag.toFixed(1)}
                  </div>
                  <div className="text-[11px] text-white/42 truncate tabular-num mt-0.5">
                    {f.designation}
                  </div>
                </div>
                <span className="text-[11px] text-white/55 tabular-num shrink-0">
                  {f.astroTransits} 历元
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* LEFT EDITORIAL SHOWCASE AXIS — Directly inspired by Moonshot AI's Showcase column */}
      <section className="pointer-events-none fixed left-6 sm:left-10 lg:left-14 top-1/2 -translate-y-1/2 z-20 flex items-center gap-5 sm:gap-6 max-w-[430px]">
        {/* Vertical Capsule Progress Ticks (Galaxy layers) */}
        {viewMode === 'galaxy' && (
          <div className="pointer-events-auto flex flex-col items-center gap-2.5" aria-label="图层切换刻度">
            {LAYER_ORDER.map((key) => {
              const active = layerMode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onLayerModeChange(key)}
                  title={LAYER_EDITORIAL[key].tab}
                  className={`w-[3px] rounded-full transition-all duration-300 cursor-pointer ${
                    active ? 'h-9 bg-white' : 'h-4 bg-white/22 hover:bg-white/55'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Unboxed Editorial Typography & Ghost Pill CTAs */}
        <div className="pointer-events-auto space-y-4">
          <div className="text-[12px] tracking-[0.06em] text-white/55 tabular-num">
            ESA {relInfo.name} · {relInfo.date} · {relInfo.baselineLabel}
          </div>

          <h1
            key={pulseState?.dir === 'expand' ? pulseState.key : 'steady'}
            className={`text-[40px] sm:text-[54px] font-light tracking-[-0.035em] leading-[1.06] text-white tabular-num ${
              pulseState?.dir === 'expand' ? 'animate-ms-headline-surge' : ''
            }`}
          >
            {heroHeadline}
          </h1>

          <p className="text-[13px] sm:text-[14px] font-light leading-[1.75] text-white/75 max-w-[360px]">
            {heroDescription}
          </p>

          {/* Subtle Inline Layer Tabs (Galaxy mode) OR Solar Legend */}
          {viewMode === 'galaxy' ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[12px]">
              {LAYER_ORDER.map((key) => {
                const active = layerMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onLayerModeChange(key)}
                    className={`pb-1 transition cursor-pointer border-b ${
                      active
                        ? 'text-white border-white/80'
                        : 'text-white/42 border-transparent hover:text-white/80'
                    }`}
                  >
                    {LAYER_EDITORIAL[key].tab}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[12px] text-white/48 tabular-num">
              <span>金色 = 含反射光谱 ({SOLAR_STATS[release].spectra})</span>
              <span>蓝环 = 地球 1 AU</span>
              <span>彗星 {SOLAR_STATS[release].comets}</span>
            </div>
          )}

          {/* Twin Ghost Pill CTAs — Signature Moonshot AI hairline pills */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenStorage()}
              className="ms-pill h-[40px] px-5 text-[13px] cursor-pointer"
            >
              拆解 400 TB 体量
            </button>
            <button
              type="button"
              onClick={() => onReleaseChange(release === 'dr4' ? 'dr3' : 'dr4')}
              className="ms-pill h-[40px] px-5 text-[13px] cursor-pointer"
            >
              {release === 'dr4' ? '切换至 DR3 对比' : '切回 DR4 全量'}
            </button>
            {/* Mobile-only shortcut to Solar/Galaxy */}
            <button
              type="button"
              onClick={() => onViewModeChange(viewMode === 'galaxy' ? 'solar' : 'galaxy')}
              className="md:hidden ms-pill h-[40px] px-4 text-[13px] cursor-pointer"
            >
              {viewMode === 'galaxy' ? '太阳系视图' : '银河系视图'}
            </button>
          </div>
        </div>
      </section>

      {/* BOTTOM ARCHITECTURAL METRIC STRIP — Unboxed, quiet hairlines, zero card clutter */}
      <footer className="pointer-events-none fixed bottom-0 left-0 right-0 px-6 sm:px-10 lg:px-14 pb-6 pt-4 z-20 flex flex-wrap items-end justify-between gap-6">
        <div className="pointer-events-auto flex flex-wrap items-center gap-y-3 divide-x divide-white/12">
          <button
            type="button"
            onClick={() => onOpenStorage('xp_epoch')}
            className="pr-5 sm:pr-7 text-left group cursor-pointer"
          >
            <div className="text-[11px] text-white/40 group-hover:text-white/65 transition">数据总量</div>
            <div className="text-[16px] sm:text-[18px] font-light text-white tabular-num mt-0.5 flex items-baseline gap-1.5">
              <span>{animTotalTB} TB</span>
              {animMix > 0.5 && <span className="text-[11px] text-white/40">40×</span>}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenStorage('gaia_source')}
            className="px-5 sm:px-7 text-left group cursor-pointer"
          >
            <div className="text-[11px] text-white/40 group-hover:text-white/65 transition">主星表</div>
            <div className="text-[16px] sm:text-[18px] font-light text-white tabular-num mt-0.5 flex items-baseline gap-1.5">
              <span>586 GB</span>
              <span className="text-[11px] text-white/40">仅 0.15%</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onViewModeChange('galaxy');
              onLayerModeChange('variable');
            }}
            className="hidden sm:block px-5 sm:px-7 text-left group cursor-pointer"
          >
            <div className="text-[11px] text-white/40 group-hover:text-white/65 transition">确认变星</div>
            <div className="text-[16px] sm:text-[18px] font-light text-white tabular-num mt-0.5 flex items-baseline gap-1.5">
              <span>{formatChineseCount(animVarWan)}</span>
              {animMix > 0.5 && <span className="text-[11px] text-white/40">27.6×</span>}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onViewModeChange('galaxy');
              onLayerModeChange('nss');
            }}
            className="hidden md:block px-5 sm:px-7 text-left group cursor-pointer"
          >
            <div className="text-[11px] text-white/40 group-hover:text-white/65 transition">双星与多星</div>
            <div className="text-[16px] sm:text-[18px] font-light text-white tabular-num mt-0.5 flex items-baseline gap-1.5">
              <span>{formatChineseCount(animNssWan, animMix > 0.92)}</span>
              {animMix > 0.5 && <span className="text-[11px] text-white/40">35×</span>}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange('solar')}
            className="hidden lg:block pl-5 sm:pl-7 text-left group cursor-pointer"
          >
            <div className="text-[11px] text-white/40 group-hover:text-white/65 transition">太阳系小行星</div>
            <div className="text-[16px] sm:text-[18px] font-light text-white tabular-num mt-0.5 flex items-baseline gap-1.5">
              <span>{animSolarWan.toFixed(1)} 万</span>
              {animMix > 0.5 && <span className="text-[11px] text-white/40">2.8×</span>}
            </div>
          </button>
        </div>

        <div className="hidden xl:block text-[11px] text-white/32 tracking-[0.02em]">
          拖拽旋转 · 滚轮缩放 · 点击任意星点查看历元解剖
        </div>
      </footer>
    </>
  );
};
