import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BANDWIDTH_PRESETS,
  formatDownloadDuration,
  STORAGE_SEGMENTS,
  type ReleaseVersion,
  type StorageSegment,
} from '../data/dr4Stats';

interface StorageDrawerProps {
  release: ReleaseVersion;
  open: boolean;
  initialFocusId?: string | null;
  onClose: () => void;
}

export const StorageDrawer: React.FC<StorageDrawerProps> = ({
  release,
  open,
  initialFocusId,
  onClose,
}) => {
  const [selectedSeg, setSelectedSeg] = useState<StorageSegment>(STORAGE_SEGMENTS[0]);
  const [bandwidthMbps, setBandwidthMbps] = useState<number>(1000);

  useEffect(() => {
    if (initialFocusId) {
      const found = STORAGE_SEGMENTS.find((s) => s.id === initialFocusId);
      if (found) setSelectedSeg(found);
    }
  }, [initialFocusId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const dr4DownloadTime = formatDownloadDuration(400, bandwidthMbps);
  const mainTableDownloadTime = formatDownloadDuration(0.586, bandwidthMbps);
  const dr3DownloadTime = formatDownloadDuration(10, bandwidthMbps);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-black/75 backdrop-blur-md pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="ms-surface rounded-[24px] w-full max-w-[920px] max-h-[90vh] overflow-y-auto ms-scroll p-6 sm:p-10 space-y-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[12px] tracking-[0.08em] uppercase text-white/40">
              Storage Architecture · DR3 vs DR4
            </div>
            <h2 className="text-[28px] sm:text-[34px] font-light tracking-[-0.03em] text-white mt-1">
              400 TB 的真实构成
            </h2>
            <p className="text-[13px] text-white/52 mt-1">
              较 DR3（10 TB）膨胀 40 倍。超过 85% 的空间来自首次公开的底层历元时间序列与 CCD 切片，常用主星表仅占 0.15%。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white/55 hover:text-white hover:border-white/45 transition cursor-pointer shrink-0"
            aria-label="关闭 400 TB 面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Scale Bars: DR3 (2.5%) vs DR4 (100%) */}
        <div className="space-y-3">
          {/* DR3 10 TB */}
          <div className="flex items-center gap-4">
            <span className="text-[12px] text-white/45 tabular-num w-14 shrink-0">DR3</span>
            <div className="flex-1 h-2.5 rounded-full bg-white/[0.05] overflow-hidden flex items-center">
              <div
                className="h-full bg-white/55 rounded-full"
                style={{ width: '2.5%' }}
                title="Gaia DR3 总量：~10 TB"
              />
            </div>
            <span className="text-[12px] text-white/45 tabular-num w-24 text-right shrink-0">
              10 TB (2.5%)
            </span>
          </div>

          {/* DR4 400 TB Interactive Monochrome Proportional Bar */}
          <div className="flex items-center gap-4">
            <span className="text-[12px] text-white font-medium tabular-num w-14 shrink-0">DR4</span>
            <div className="flex-1 h-9 rounded-lg bg-black border border-white/15 overflow-hidden flex">
              {STORAGE_SEGMENTS.map((seg) => {
                const pct = (seg.sizeTB / 400) * 100;
                const isActive = selectedSeg.id === seg.id;
                const isLight = seg.id === 'xp_epoch' || seg.id === 'epoch_image';
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onMouseEnter={() => setSelectedSeg(seg)}
                    onClick={() => setSelectedSeg(seg)}
                    style={{
                      width: `${Math.max(pct, seg.highlight ? 1.5 : 0.9)}%`,
                      backgroundColor: seg.color,
                      opacity: isActive ? 1 : 0.78,
                    }}
                    className={`h-full relative transition-opacity cursor-pointer border-r border-black/70 flex items-center justify-center overflow-hidden ${
                      isActive ? 'ring-1 ring-inset ring-white z-10' : 'hover:opacity-100'
                    }`}
                    title={`${seg.label}: ${seg.sizeTB} TB`}
                  >
                    {pct >= 12 && (
                      <span
                        className={`text-[11px] font-medium tabular-num px-1 truncate ${
                          isLight ? 'text-black/85' : 'text-white/90'
                        }`}
                      >
                        {seg.sizeTB} TB
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <span className="text-[12px] text-white font-medium tabular-num w-24 text-right shrink-0">
              400 TB (100%)
            </span>
          </div>
        </div>

        {/* Clean 2-Column Segment Index + Active Segment Detail */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            {STORAGE_SEGMENTS.map((seg) => {
              const isActive = selectedSeg.id === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onMouseEnter={() => setSelectedSeg(seg)}
                  onClick={() => setSelectedSeg(seg)}
                  className={`py-2 px-2.5 rounded-lg flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                    isActive ? 'bg-white/[0.08] text-white' : 'text-white/58 hover:text-white hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0 text-[12px]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="text-[12px] tabular-num shrink-0 text-white/75">
                    {seg.sizeTB < 1 ? `${Math.round(seg.sizeTB * 1000)} GB` : `${seg.sizeTB} TB`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-5 rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-white">{selectedSeg.label}</span>
              <span className="text-[13px] tabular-num text-white/85">
                {selectedSeg.sizeTB < 1
                  ? `${Math.round(selectedSeg.sizeTB * 1000)} GB`
                  : `${selectedSeg.sizeTB} TB`}
              </span>
            </div>
            <div className="text-[11px] text-white/42 tabular-num">
              {selectedSeg.table} · 占全库 {((selectedSeg.sizeTB / 400) * 100).toFixed(2)}%
            </div>
            <p className="text-[12px] text-white/62 leading-relaxed pt-1">
              {selectedSeg.description}
            </p>
            <div className="text-[11px] text-white/40 pt-2 border-t border-white/8">
              记录规模：{selectedSeg.records}
            </div>
          </div>
        </div>

        {/* Reality Scale & Download Speed Converter */}
        <div className="pt-6 border-t border-white/10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[14px] font-medium text-white">现实尺度换算</div>
              <div className="text-[12px] text-white/45 mt-0.5">
                选择网络带宽，直观感受下载全量与仅下载主星表的差距
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {BANDWIDTH_PRESETS.map((preset) => {
                const active = bandwidthMbps === preset.mbps;
                return (
                  <button
                    key={preset.mbps}
                    type="button"
                    onClick={() => setBandwidthMbps(preset.mbps)}
                    className={`h-8 px-3.5 text-[12px] cursor-pointer ms-pill ${
                      active ? 'ms-pill-active' : ''
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-1">
            <div>
              <div className="text-[11px] text-white/42">下载全量 400 TB</div>
              <div className="text-[24px] font-light tracking-[-0.02em] text-white tabular-num mt-1">
                {dr4DownloadTime}
              </div>
              <div className="text-[11px] text-white/35 mt-0.5">DR3 (10 TB) 需 {dr3DownloadTime}</div>
            </div>

            <div>
              <div className="text-[11px] text-white/42">仅下主表 586 GB</div>
              <div className="text-[24px] font-light tracking-[-0.02em] text-white tabular-num mt-1">
                {mainTableDownloadTime}
              </div>
              <div className="text-[11px] text-white/35 mt-0.5">含 20 亿高质量天体</div>
            </div>

            <div>
              <div className="text-[11px] text-white/42">20 TB 企业硬盘</div>
              <div className="text-[24px] font-light tracking-[-0.02em] text-white tabular-num mt-1">
                {release === 'dr4' ? '20 块' : '0.5 块'}
              </div>
              <div className="text-[11px] text-white/35 mt-0.5">约 ~10 万部高清电影</div>
            </div>

            <div>
              <div className="text-[11px] text-white/42">每秒看 1 颗星</div>
              <div className="text-[24px] font-light tracking-[-0.02em] text-white tabular-num mt-1">
                {release === 'dr4' ? '88.8 年' : '57.4 年'}
              </div>
              <div className="text-[11px] text-white/35 mt-0.5">
                {release === 'dr4' ? '28 亿颗不眠不休' : '18.1 亿颗不眠不休'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
