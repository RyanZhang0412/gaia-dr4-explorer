import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  HardDrive,
  Info,
  Wifi,
} from 'lucide-react';
import {
  BANDWIDTH_PRESETS,
  formatDownloadDuration,
  RELEASE_SUMMARY,
  STORAGE_SEGMENTS,
  type ReleaseVersion,
  type StorageSegment,
} from '../data/dr4Stats';

interface StorageDrawerProps {
  release: ReleaseVersion;
  open: boolean;
  onToggle: () => void;
}

export const StorageDrawer: React.FC<StorageDrawerProps> = ({
  release,
  open,
  onToggle,
}) => {
  const [selectedSeg, setSelectedSeg] = useState<StorageSegment>(STORAGE_SEGMENTS[0]);
  const [bandwidthMbps, setBandwidthMbps] = useState<number>(1000);

  const activeTB = release === 'dr4' ? 400 : 10;
  const dr4DownloadTime = formatDownloadDuration(400, bandwidthMbps);
  const mainTableDownloadTime = formatDownloadDuration(0.586, bandwidthMbps);
  const dr3DownloadTime = formatDownloadDuration(10, bandwidthMbps);

  return (
    <div className="pointer-events-auto w-full max-w-[1160px] mx-auto">
      <div className="glass-panel rounded-2xl overflow-hidden transition-all">
        {/* Compact Collapsed / Header Bar */}
        <button
          type="button"
          onClick={onToggle}
          className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-800/40 transition cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 text-sky-400 font-semibold text-xs shrink-0">
              <HardDrive className="w-4 h-4" />
              <span>400 TB 体量透视</span>
            </div>

            {/* Mini preview stacked bar right inside the collapsed bar */}
            <div className="hidden sm:flex items-center gap-0.5 w-[240px] md:w-[360px] h-2.5 rounded-full overflow-hidden bg-slate-900 border border-slate-700/60">
              {STORAGE_SEGMENTS.map((seg) => (
                <div
                  key={seg.id}
                  style={{
                    width: `${Math.max((seg.sizeTB / 400) * 100, seg.highlight ? 1.2 : 0.5)}%`,
                    backgroundColor: seg.color,
                  }}
                  className="h-full"
                  title={`${seg.label}: ${seg.sizeTB} TB`}
                />
              ))}
            </div>

            <span className="text-[11px] text-slate-300 truncate">
              <span className="font-mono-num text-amber-300 font-semibold">gaia_source</span> 主表仅{' '}
              <span className="font-mono-num text-white">586 GB (0.15%)</span> · 千兆宽带下载全量需{' '}
              <span className="font-mono-num text-sky-300">{formatDownloadDuration(400, 1000)}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
            <span>{open ? '收起换算面板' : '展开 400 TB 拆解与现实换算'}</span>
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </div>
        </button>

        {/* Expanded Interactive Drawer */}
        {open && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-700/40 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 7 cols: 400 TB Proportional Breakdown + DR3 10 TB visual compare */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Gaia DR4 全库结构（总计 <span className="font-mono-num text-sky-300">400 TB</span> · 悬停或点击查看明细）
                </span>
                <span className="text-[11px] text-slate-400 font-mono-num">
                  DR3 总量 10 TB = DR4 的 2.5%
                </span>
              </div>

              {/* DR3 10 TB Reference Bar vs DR4 400 TB Full Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono-num text-slate-400 w-12 shrink-0">DR3</span>
                  <div className="flex-1 h-3 rounded bg-slate-900/90 border border-slate-800 overflow-hidden flex items-center">
                    <div
                      className="h-full bg-slate-400/80 rounded-l"
                      style={{ width: '2.5%' }}
                      title="Gaia DR3 总量: ~10 TB"
                    />
                    <span className="text-[10px] text-slate-400 font-mono-num ml-2">
                      ~10 TB（2022 年，仅占下条的 1/40）
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono-num text-sky-300 font-semibold w-12 shrink-0">DR4</span>
                  <div className="flex-1 h-8 rounded-lg bg-slate-950 border border-slate-700/70 overflow-hidden flex">
                    {STORAGE_SEGMENTS.map((seg) => {
                      const pct = (seg.sizeTB / 400) * 100;
                      const isActive = selectedSeg.id === seg.id;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onMouseEnter={() => setSelectedSeg(seg)}
                          onClick={() => setSelectedSeg(seg)}
                          style={{
                            width: `${Math.max(pct, seg.highlight ? 1.4 : 0.8)}%`,
                            backgroundColor: seg.color,
                            opacity: isActive ? 1 : 0.78,
                          }}
                          className={`h-full relative transition-all cursor-pointer border-r border-slate-950/60 flex items-center justify-center overflow-hidden ${
                            isActive ? 'ring-2 ring-inset ring-white/90 z-10' : 'hover:opacity-100'
                          }`}
                          title={`${seg.label}: ${seg.sizeTB} TB (${pct.toFixed(2)}%)`}
                        >
                          {pct >= 11 && (
                            <span className="text-[10px] font-bold text-slate-950/90 font-mono-num px-1 truncate">
                              {seg.sizeTB} TB
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quick legend pills including clickable gaia_source callout */}
              <div className="flex flex-wrap gap-1.5">
                {STORAGE_SEGMENTS.map((seg) => {
                  const isActive = selectedSeg.id === seg.id;
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => setSelectedSeg(seg)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] border transition cursor-pointer ${
                        isActive
                          ? 'bg-slate-800 text-white border-sky-400/60'
                          : 'bg-slate-900/60 text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-sm shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>{seg.label}</span>
                      <span className="font-mono-num text-slate-400">
                        {seg.sizeTB < 1 ? `${Math.round(seg.sizeTB * 1000)} GB` : `${seg.sizeTB} TB`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Segment Detail Card */}
              <div className="rounded-xl bg-slate-900/75 border border-slate-800/90 p-3 flex items-start gap-3">
                <div
                  className="w-2.5 h-10 rounded-full shrink-0 mt-0.5"
                  style={{ backgroundColor: selectedSeg.color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span className="text-xs font-semibold text-white">{selectedSeg.label}</span>
                    <code className="text-[11px] font-mono-num text-sky-300 bg-sky-500/10 px-1.5 py-0.5 rounded">
                      {selectedSeg.table}
                    </code>
                    <span className="text-xs font-mono-num font-bold text-amber-300 ml-auto">
                      {selectedSeg.sizeTB < 1
                        ? `${Math.round(selectedSeg.sizeTB * 1000)} GB`
                        : `${selectedSeg.sizeTB} TB`}{' '}
                      ({((selectedSeg.sizeTB / 400) * 100).toFixed(2)}%)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {selectedSeg.description}
                  </p>
                  <div className="text-[10px] text-slate-400 font-mono-num mt-1 flex items-center gap-1">
                    <Info className="w-3 h-3 text-slate-500" />
                    记录规模：{selectedSeg.records}
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 cols: Real-world Scale & Bandwidth Calculator */}
            <div className="lg:col-span-5 rounded-xl bg-slate-900/70 border border-slate-800/90 p-3.5 flex flex-col justify-between space-y-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5 text-sky-400" />
                    现实尺度换算器
                  </span>
                  <span className="text-[11px] font-mono-num text-sky-300">
                    当前对比：{activeTB} TB ({RELEASE_SUMMARY[release].name})
                  </span>
                </div>

                {/* Bandwidth Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
                  {BANDWIDTH_PRESETS.map((preset) => {
                    const active = bandwidthMbps === preset.mbps;
                    return (
                      <button
                        key={preset.mbps}
                        type="button"
                        onClick={() => setBandwidthMbps(preset.mbps)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 text-sky-200 border-sky-400/60'
                            : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Download Time Outputs */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-lg bg-slate-950/80 border border-sky-500/30 p-2 text-center">
                    <div className="text-[10px] text-slate-400">DR4 全量 400 TB</div>
                    <div className="text-xs font-bold text-sky-300 font-mono-num mt-0.5">
                      {dr4DownloadTime}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/80 border border-amber-500/30 p-2 text-center">
                    <div className="text-[10px] text-slate-400">仅主表 586 GB</div>
                    <div className="text-xs font-bold text-amber-300 font-mono-num mt-0.5">
                      {mainTableDownloadTime}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2 text-center">
                    <div className="text-[10px] text-slate-400">DR3 全量 10 TB</div>
                    <div className="text-xs font-bold text-slate-300 font-mono-num mt-0.5">
                      {dr3DownloadTime}
                    </div>
                  </div>
                </div>
              </div>

              {/* Physical Intuition Cards */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <HardDrive className="w-3 h-3 text-indigo-400" />
                    20 TB 企业盘
                  </span>
                  <span className="text-xs font-bold text-white font-mono-num">
                    {release === 'dr4' ? '20 块' : '0.5 块'}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {release === 'dr4' ? '或 400 块 1TB 盘' : '单盘装不下两份'}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Film className="w-3 h-3 text-rose-400" />
                    1080p 电影
                  </span>
                  <span className="text-xs font-bold text-white font-mono-num">
                    {release === 'dr4' ? '~10 万部' : '~2,500 部'}
                  </span>
                  <span className="text-[10px] text-slate-500">按每部 4 GB 估算</span>
                </div>

                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-400" />
                    每秒看 1 颗星
                  </span>
                  <span className="text-xs font-bold text-white font-mono-num">
                    {release === 'dr4' ? '88.8 年' : '57.4 年'}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {release === 'dr4' ? '28 亿颗不眠不休' : '18.1 亿颗天体'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
