import React, { useMemo, useState } from 'react';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  GitBranch,
  Layers,
  Orbit,
  Sparkles,
  X,
} from 'lucide-react';
import {
  bpRpToHex,
  type ReleaseVersion,
  type SelectedStar,
  spectralTypeApprox,
} from '../data/dr4Stats';

interface StarInspectorProps {
  star: SelectedStar;
  release: ReleaseVersion;
  onClose: () => void;
}

function pseudoRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const StarInspector: React.FC<StarInspectorProps> = ({
  star,
  release,
  onClose,
}) => {
  const [inspectMode, setInspectMode] = useState<'dr4' | 'dr3'>(release);
  const [collapsed, setCollapsed] = useState(false);

  const isVariable = (star.flags & 1) !== 0;
  const isNss = (star.flags & 4) !== 0;
  const hasRv = (star.flags & 8) !== 0;
  const is2DWindow = star.gMag < 13.0;
  const starColor = bpRpToHex(star.bpRp);

  // Sync tab when user switches global DR3/DR4 pill
  React.useEffect(() => {
    setInspectMode(release);
  }, [release]);

  const epochSeries = useMemo(() => {
    const rng = pseudoRand(star.index * 9973 + Math.round(star.gMag * 1000));
    const nEpochs = Math.max(18, Math.min(star.astroTransits || 46, 85));

    // Light curve points (SVG coords: width 260, height 68)
    const lcPts: { x: number; y: number }[] = [];
    const amp = isVariable ? 22 : 4.5;
    const freq = isVariable ? 2.4 + rng() * 3.2 : 1.1;
    const phase0 = rng() * Math.PI * 2;
    for (let i = 0; i < nEpochs; i++) {
      const t = i / (nEpochs - 1);
      const jitterX = (rng() - 0.5) * 0.014;
      const x = 8 + Math.max(0, Math.min(1, t + jitterX)) * 244;
      const wave = Math.sin(t * Math.PI * 2 * freq + phase0) * amp;
      const noise = (rng() - 0.5) * (isVariable ? 5 : 3.2);
      const y = 34 - wave + noise;
      lcPts.push({ x, y: Math.max(6, Math.min(62, y)) });
    }

    // Astrometric wobble track (parallax + orbital loop if NSS)
    const wobblePts: { x: number; y: number }[] = [];
    const orbR = isNss ? 16 : 6;
    for (let i = 0; i < Math.min(nEpochs, 52); i++) {
      const t = i / Math.min(nEpochs, 52);
      const px = 42 + Math.cos(t * Math.PI * 2 * 5.5) * 9 + Math.cos(t * Math.PI * 2 * 1.3 + phase0) * orbR + (t - 0.5) * 18;
      const py = 36 + Math.sin(t * Math.PI * 2 * 5.5) * 7 + Math.sin(t * Math.PI * 2 * 1.3 + phase0) * orbR * 0.72;
      wobblePts.push({ x: Math.max(6, Math.min(82, px)), y: Math.max(6, Math.min(66, py)) });
    }

    // 2D 9x9 CCD cutout pixels (bright G < 13) OR 1D 12-sample collapsed profile (G >= 13)
    const grid2D: number[] = [];
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const dx = col - 4;
        const dy = row - 4;
        let v = Math.exp(-(dx * dx + dy * dy) / 3.4);
        if (isNss) {
          const dx2 = col - 5.9;
          const dy2 = row - 3.1;
          v = Math.min(1, v + 0.58 * Math.exp(-(dx2 * dx2 + dy2 * dy2) / 2.2));
        }
        v = Math.min(1, Math.max(0.05, v + (rng() - 0.5) * 0.08));
        grid2D.push(v);
      }
    }

    const profile1D: number[] = [];
    for (let c = 0; c < 12; c++) {
      const dx = c - 5.5;
      let v = Math.exp(-(dx * dx) / 4.2);
      if (isNss) {
        v = Math.min(1, v + 0.45 * Math.exp(-((c - 7.8) * (c - 7.8)) / 2.6));
      }
      profile1D.push(Math.max(0.08, Math.min(1, v + (rng() - 0.5) * 0.06)));
    }

    return { nEpochs, lcPts, wobblePts, grid2D, profile1D };
  }, [star.index, star.gMag, star.astroTransits, isVariable, isNss]);

  const title = star.featured?.designation || `Gaia DR4 样本源 #${(star.index + 1).toLocaleString()}`;
  const originLabel = star.featured?.astrometryOrigin
    ? star.featured.astrometryOrigin
    : isNss
      ? 'nss_two_body_orbit'
      : 'all_source_astrometry';

  return (
    <aside className="glass-panel rounded-2xl w-[340px] max-w-[calc(100vw-24px)] text-slate-100 overflow-hidden pointer-events-auto transition-all">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-700/40 flex items-start justify-between gap-2 bg-slate-900/45">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_10px_currentColor]"
              style={{ backgroundColor: starColor, color: starColor }}
            />
            <span className="text-[11px] font-semibold tracking-wider uppercase text-sky-400">
              单星数据解剖 · 真实 DR4 源
            </span>
          </div>
          <h3 className="text-sm font-semibold text-white truncate mt-1 font-mono-num" title={title}>
            {title}
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {star.featured?.subtitle || spectralTypeApprox(star.bpRp)}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition cursor-pointer"
            title={collapsed ? '展开详情' : '收起详情'}
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition cursor-pointer"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 space-y-3.5 max-h-[calc(100vh-230px)] overflow-y-auto obs-scroll">
          {/* Badges */}
          <div className="flex flex-wrap gap-1.5">
            {isNss && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <GitBranch className="w-3 h-3" />
                非单星轨道 ({originLabel})
              </span>
            )}
            {isVariable && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30">
                <Activity className="w-3 h-3" />
                确认变星{star.featured?.varClass ? ` · ${star.featured.varClass}` : ''}
              </span>
            )}
            {hasRv && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Sparkles className="w-3 h-3" />
                含 RVS 光谱
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              <Camera className="w-3 h-3" />
              {is2DWindow ? '2D CCD 窗口 (G<13)' : '1D 折叠剖面 (G≥13)'}
            </span>
          </div>

          {/* Real Gaia DR4 Physical Parameters */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 px-2 py-2">
              <div className="text-[10px] text-slate-400">真实距离</div>
              <div className="text-xs font-semibold text-white font-mono-num mt-0.5">
                {star.distanceLy < 1000
                  ? `${star.distanceLy.toFixed(1)} ly`
                  : `${(star.distanceLy / 1000).toFixed(2)} kly`}
              </div>
              <div className="text-[10px] text-slate-500 font-mono-num">{star.distancePc.toFixed(1)} pc</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 px-2 py-2">
              <div className="text-[10px] text-slate-400">G 波段星等</div>
              <div className="text-xs font-semibold text-white font-mono-num mt-0.5">
                {star.gMag.toFixed(2)} mag
              </div>
              <div className="text-[10px] text-slate-500 font-mono-num">BP-RP {star.bpRp.toFixed(2)}</div>
            </div>
            <div className="rounded-xl bg-slate-900/70 border border-slate-800/80 px-2 py-2">
              <div className="text-[10px] text-slate-400">实测历元数</div>
              <div className="text-xs font-semibold text-sky-300 font-mono-num mt-0.5">
                {star.astroTransits} 过境
              </div>
              <div className="text-[10px] text-slate-500 font-mono-num">{star.photGObs} CCD点</div>
            </div>
          </div>

          {star.featured && (star.featured.teff || star.featured.radialVelocity !== null) && (
            <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-900/50 border border-slate-800/70 text-slate-300 font-mono-num">
              <span>温度: {star.featured.teff ? `${Math.round(star.featured.teff)} K` : '—'}</span>
              <span>
                视向速度:{' '}
                {star.featured.radialVelocity !== null
                  ? `${star.featured.radialVelocity > 0 ? '+' : ''}${star.featured.radialVelocity} km/s`
                  : '—'}
              </span>
            </div>
          )}

          {/* DR3 vs DR4 Single-Star Anatomy Switch */}
          <div className="rounded-xl bg-slate-950/75 border border-slate-800/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-sky-400" />
                为何体积涨 40 倍？
              </span>
              <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-700/60 text-[11px]">
                <button
                  type="button"
                  onClick={() => setInspectMode('dr3')}
                  className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                    inspectMode === 'dr3'
                      ? 'bg-slate-700 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  DR3 静态
                </button>
                <button
                  type="button"
                  onClick={() => setInspectMode('dr4')}
                  className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                    inspectMode === 'dr4'
                      ? 'bg-sky-500/25 text-sky-300 font-semibold border border-sky-400/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  DR4 历元
                </button>
              </div>
            </div>

            {inspectMode === 'dr3' ? (
              <div className="space-y-2">
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  在 DR3 中，这颗星主要以<strong className="text-slate-200"> 1 行静态平均值</strong>呈现（约 0.3 KB），看不到每次过境的原始轨迹与单次图像：
                </div>
                <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 font-mono-num text-[10px] text-slate-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">model</span>
                    <span>single_star_mean (静态平均)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">mean_g_mag</span>
                    <span>{star.gMag.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">distance_pc</span>
                    <span>{star.distancePc.toFixed(2)} pc</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">epoch_astrometry</span>
                    <span className="text-slate-500">未公开</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">epoch_image</span>
                    <span className="text-slate-500">未公开</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="text-[11px] text-sky-200/90 leading-relaxed">
                  在 DR4 中，这颗星展开成 <strong className="text-sky-300 font-mono-num">{star.astroTransits} 次过境 / {star.photGObs} 个 CCD 采样</strong> 的“动态胶片”（单星数据量暴增数十倍）：
                </div>

                {/* 1. Epoch Photometry Light Curve */}
                <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3 text-rose-400" />
                      历元测光光变曲线 ({star.photGObs} 点示意)
                    </span>
                    <span className="font-mono-num text-rose-300">5.5 年基线</span>
                  </div>
                  <svg viewBox="0 0 260 68" className="w-full h-[54px] overflow-visible">
                    <line x1="8" y1="34" x2="252" y2="34" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 3" />
                    <polyline
                      fill="none"
                      stroke={isVariable ? '#fb7185' : '#38bdf8'}
                      strokeWidth="1.2"
                      strokeOpacity="0.65"
                      points={epochSeries.lcPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                    />
                    {epochSeries.lcPts.map((p, i) => (
                      <circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={1.7}
                        fill={isVariable ? '#fda4af' : '#7dd3fc'}
                      />
                    ))}
                  </svg>
                </div>

                {/* 2. Astrometric Wobble + 1D/2D CCD Epoch Image Window */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                      <Orbit className="w-3 h-3 text-teal-400" />
                      历元天体测量晃动
                    </div>
                    <svg viewBox="0 0 88 72" className="w-full h-[64px]">
                      <line x1="44" y1="4" x2="44" y2="68" stroke="rgba(148,163,184,0.15)" />
                      <line x1="4" y1="36" x2="84" y2="36" stroke="rgba(148,163,184,0.15)" />
                      <polyline
                        fill="none"
                        stroke={isNss ? '#fbbf24' : '#2dd4bf'}
                        strokeWidth="1.1"
                        strokeOpacity="0.8"
                        points={epochSeries.wobblePts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                      />
                      {epochSeries.wobblePts.map((p, i) => (
                        <circle key={i} cx={p.x} cy={p.y} r="1.4" fill={isNss ? '#fde68a' : '#5eead4'} />
                      ))}
                    </svg>
                  </div>

                  <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
                    <div className="text-[10px] text-slate-400 flex items-center gap-1 mb-1">
                      <Eye className="w-3 h-3 text-indigo-400" />
                      {is2DWindow ? '2D CCD 小切片' : '1D 折叠剖面'}
                    </div>
                    {is2DWindow ? (
                      <div className="grid grid-cols-9 gap-[1px] w-[64px] h-[64px] mx-auto rounded overflow-hidden bg-slate-950 p-0.5">
                        {epochSeries.grid2D.map((v, idx) => (
                          <div
                            key={idx}
                            style={{
                              backgroundColor: `rgba(129, 140, 248, ${v.toFixed(2)})`,
                              boxShadow: v > 0.78 ? 'inset 0 0 3px #fff' : undefined,
                            }}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-end justify-between gap-[2px] h-[64px] px-1 pt-2">
                        {epochSeries.profile1D.map((v, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-t bg-indigo-400/80"
                            style={{ height: `${Math.round(v * 100)}%` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
