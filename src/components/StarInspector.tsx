import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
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

  const isVariable = (star.flags & 1) !== 0;
  const isNss = (star.flags & 4) !== 0;
  const hasRv = (star.flags & 8) !== 0;
  const is2DWindow = star.gMag < 13.0;
  const starColor = bpRpToHex(star.bpRp);

  React.useEffect(() => {
    setInspectMode(release);
  }, [release]);

  const epochSeries = useMemo(() => {
    const rng = pseudoRand(star.index * 9973 + Math.round(star.gMag * 1000));
    const nEpochs = Math.max(18, Math.min(star.astroTransits || 46, 85));

    const lcPts: { x: number; y: number }[] = [];
    const amp = isVariable ? 20 : 4;
    const freq = isVariable ? 2.4 + rng() * 3.2 : 1.1;
    const phase0 = rng() * Math.PI * 2;
    for (let i = 0; i < nEpochs; i++) {
      const t = i / (nEpochs - 1);
      const jitterX = (rng() - 0.5) * 0.012;
      const x = 6 + Math.max(0, Math.min(1, t + jitterX)) * 248;
      const wave = Math.sin(t * Math.PI * 2 * freq + phase0) * amp;
      const noise = (rng() - 0.5) * (isVariable ? 4.5 : 2.8);
      const y = 32 - wave + noise;
      lcPts.push({ x, y: Math.max(6, Math.min(58, y)) });
    }

    const wobblePts: { x: number; y: number }[] = [];
    const orbR = isNss ? 15 : 5.5;
    for (let i = 0; i < Math.min(nEpochs, 50); i++) {
      const t = i / Math.min(nEpochs, 50);
      const px =
        44 +
        Math.cos(t * Math.PI * 2 * 5.5) * 8.5 +
        Math.cos(t * Math.PI * 2 * 1.3 + phase0) * orbR +
        (t - 0.5) * 16;
      const py =
        34 +
        Math.sin(t * Math.PI * 2 * 5.5) * 6.5 +
        Math.sin(t * Math.PI * 2 * 1.3 + phase0) * orbR * 0.72;
      wobblePts.push({ x: Math.max(6, Math.min(82, px)), y: Math.max(6, Math.min(62, py)) });
    }

    // Authentic grayscale astronomical CCD readout (2D 9x9 for G<13, 1D 12-bin for G>=13)
    const grid2D: number[] = [];
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const dx = col - 4;
        const dy = row - 4;
        let v = Math.exp(-(dx * dx + dy * dy) / 3.2);
        if (isNss) {
          const dx2 = col - 5.9;
          const dy2 = row - 3.1;
          v = Math.min(1, v + 0.55 * Math.exp(-(dx2 * dx2 + dy2 * dy2) / 2.1));
        }
        v = Math.min(1, Math.max(0.03, v + (rng() - 0.5) * 0.06));
        grid2D.push(v);
      }
    }

    const profile1D: number[] = [];
    for (let c = 0; c < 12; c++) {
      const dx = c - 5.5;
      let v = Math.exp(-(dx * dx) / 4.2);
      if (isNss) {
        v = Math.min(1, v + 0.44 * Math.exp(-((c - 7.8) * (c - 7.8)) / 2.5));
      }
      profile1D.push(Math.max(0.06, Math.min(1, v + (rng() - 0.5) * 0.05)));
    }

    return { nEpochs, lcPts, wobblePts, grid2D, profile1D };
  }, [star.index, star.gMag, star.astroTransits, isVariable, isNss]);

  const title = star.featured?.designation || `Gaia DR4 #${(star.index + 1).toLocaleString()}`;
  const originLabel = star.featured?.astrometryOrigin
    ? star.featured.astrometryOrigin
    : isNss
      ? 'nss_two_body_orbit'
      : 'all_source_astrometry';

  const metaTags = [
    isNss ? `非单星 · ${originLabel}` : null,
    isVariable ? `确认变星${star.featured?.varClass ? ` (${star.featured.varClass})` : ''}` : null,
    hasRv ? 'RVS 光谱' : null,
    is2DWindow ? '2D CCD 窗口' : '1D 折叠剖面',
  ].filter(Boolean) as string[];

  return (
    <aside className="ms-surface rounded-[20px] w-[336px] max-w-[calc(100vw-32px)] text-white overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] tracking-[0.06em] text-white/45 uppercase">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: starColor }}
            />
            <span>单星历元解剖</span>
          </div>
          <h3 className="text-[15px] font-medium text-white truncate mt-1.5 tabular-num tracking-[-0.01em]" title={title}>
            {title}
          </h3>
          <p className="text-[12px] text-white/48 mt-0.5 truncate">
            {star.featured?.subtitle || spectralTypeApprox(star.bpRp)}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full border border-white/12 flex items-center justify-center text-white/50 hover:text-white hover:border-white/35 transition cursor-pointer shrink-0"
          aria-label="关闭单星面板"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="px-5 py-4 space-y-4 max-h-[calc(100vh-220px)] overflow-y-auto ms-scroll">
        {/* Quiet hairline metadata strip */}
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/52">
          {metaTags.map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-white/35" />
              {t}
            </span>
          ))}
        </div>

        {/* 3-Column Clean Numeric Row */}
        <div className="grid grid-cols-3 divide-x divide-white/10 py-2.5 border-y border-white/10">
          <div className="pr-2">
            <div className="text-[11px] text-white/40">距离</div>
            <div className="text-[14px] font-medium text-white tabular-num mt-0.5">
              {star.distanceLy < 1000
                ? `${star.distanceLy.toFixed(1)} ly`
                : `${(star.distanceLy / 1000).toFixed(2)} kly`}
            </div>
            <div className="text-[11px] text-white/35 tabular-num">{star.distancePc.toFixed(1)} pc</div>
          </div>
          <div className="px-3">
            <div className="text-[11px] text-white/40">G 星等</div>
            <div className="text-[14px] font-medium text-white tabular-num mt-0.5">
              {star.gMag.toFixed(2)}
            </div>
            <div className="text-[11px] text-white/35 tabular-num">BP-RP {star.bpRp.toFixed(2)}</div>
          </div>
          <div className="pl-3">
            <div className="text-[11px] text-white/40">实测历元</div>
            <div className="text-[14px] font-medium text-white tabular-num mt-0.5">
              {star.astroTransits} 次
            </div>
            <div className="text-[11px] text-white/35 tabular-num">{star.photGObs} CCD</div>
          </div>
        </div>

        {star.featured && (star.featured.teff || star.featured.radialVelocity !== null) && (
          <div className="flex items-center justify-between text-[12px] text-white/55 tabular-num">
            <span>有效温度 {star.featured.teff ? `${Math.round(star.featured.teff)} K` : '—'}</span>
            <span>
              视向速度{' '}
              {star.featured.radialVelocity !== null
                ? `${star.featured.radialVelocity > 0 ? '+' : ''}${star.featured.radialVelocity} km/s`
                : '—'}
            </span>
          </div>
        )}

        {/* DR3 vs DR4 Mode Switch */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-white/75">单星数据对比</span>
            <div className="inline-flex rounded-full border border-white/15 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setInspectMode('dr3')}
                className={`px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                  inspectMode === 'dr3'
                    ? 'bg-white text-black font-medium'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                DR3 静态
              </button>
              <button
                type="button"
                onClick={() => setInspectMode('dr4')}
                className={`px-2.5 py-0.5 rounded-full transition cursor-pointer ${
                  inspectMode === 'dr4'
                    ? 'bg-white text-black font-medium'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                DR4 历元
              </button>
            </div>
          </div>

          {inspectMode === 'dr3' ? (
            <div className="space-y-2.5">
              <p className="text-[12px] text-white/50 leading-relaxed">
                DR3 仅公开 1 行静态平均值（约 0.3 KB），无法还原每次过境的轨道晃动与原始像元。
              </p>
              <div className="rounded-xl bg-white/[0.03] border border-white/8 p-3 text-[11px] tabular-num space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-white/38">solution</span>
                  <span className="text-white/80">single_star_mean</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/38">phot_g_mean_mag</span>
                  <span className="text-white/80">{star.gMag.toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/38">distance</span>
                  <span className="text-white/80">{star.distancePc.toFixed(2)} pc</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/38">epoch_astrometry</span>
                  <span className="text-white/30">未公开</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/38">epoch_image</span>
                  <span className="text-white/30">未公开</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[12px] text-white/58 leading-relaxed">
                DR4 为这颗星记录了 <span className="text-white tabular-num">{star.astroTransits} 次过境 / {star.photGObs} 个 CCD 采样</span>（以下为基于实测参数的历元形态示意）：
              </p>

              {/* Light curve (monochrome schematic plot) */}
              <div className="rounded-xl bg-white/[0.03] border border-white/8 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-white/45 mb-1">
                  <span>历元光变形态示意</span>
                  <span className="tabular-num">5.5 yr</span>
                </div>
                <svg viewBox="0 0 260 64" className="w-full h-[52px]">
                  <line x1="6" y1="32" x2="254" y2="32" stroke="rgba(255,255,255,0.10)" strokeDasharray="2 3" />
                  <polyline
                    fill="none"
                    stroke="rgba(255,255,255,0.55)"
                    strokeWidth="1"
                    points={epochSeries.lcPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                  />
                  {epochSeries.lcPts.map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r="1.45" fill="#FFFFFF" fillOpacity="0.9" />
                  ))}
                </svg>
              </div>

              {/* Wobble + Authentic Monochrome Grayscale CCD Window */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white/[0.03] border border-white/8 p-2.5">
                  <div className="text-[11px] text-white/45 mb-1">天体测量微晃动</div>
                  <svg viewBox="0 0 88 68" className="w-full h-[64px]">
                    <line x1="44" y1="4" x2="44" y2="64" stroke="rgba(255,255,255,0.08)" />
                    <line x1="4" y1="34" x2="84" y2="34" stroke="rgba(255,255,255,0.08)" />
                    <polyline
                      fill="none"
                      stroke="rgba(255,255,255,0.62)"
                      strokeWidth="1"
                      points={epochSeries.wobblePts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                    />
                    {epochSeries.wobblePts.map((p, i) => (
                      <circle key={i} cx={p.x} cy={p.y} r="1.25" fill="#FFFFFF" />
                    ))}
                  </svg>
                </div>

                <div className="rounded-xl bg-white/[0.03] border border-white/8 p-2.5">
                  <div className="text-[11px] text-white/45 mb-1">
                    {is2DWindow ? '2D CCD 切片' : '1D 折叠剖面'}
                  </div>
                  {is2DWindow ? (
                    <div className="grid grid-cols-9 gap-[1px] w-[64px] h-[64px] mx-auto rounded bg-black p-0.5 border border-white/8">
                      {epochSeries.grid2D.map((v, idx) => (
                        <div
                          key={idx}
                          style={{
                            backgroundColor: `rgba(255, 255, 255, ${v.toFixed(2)})`,
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-end justify-between gap-[2px] h-[64px] px-1 pt-2">
                      {epochSeries.profile1D.map((v, idx) => (
                        <div
                          key={idx}
                          className="flex-1 bg-white/80 rounded-t-[1px]"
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
    </aside>
  );
};
