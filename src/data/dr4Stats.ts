export type ReleaseVersion = 'dr3' | 'dr4';
export type ViewMode = 'galaxy' | 'solar';
export type LayerMode = 'all' | 'variable' | 'nss' | 'rv';

export interface StorageSegment {
  id: string;
  table: string;
  label: string;
  sizeTB: number;
  records: string;
  color: string;
  highlight?: boolean;
  description: string;
  category: 'epoch' | 'sampling' | 'summary';
}

export interface ComparisonMetric {
  id: string;
  layer?: LayerMode;
  label: string;
  dr3Value: number;
  dr4Value: number;
  dr3Display: string;
  dr4Display: string;
  multiplier: string;
  unit: string;
  note: string;
}

export interface FeaturedStar {
  index: number;
  tag: string;
  subtitle: string;
  sourceId: string;
  designation: string;
  ra: number;
  dec: number;
  xPc: number;
  yPc: number;
  zPc: number;
  distancePc: number;
  distanceLy: number;
  gMag: number;
  bpRp: number;
  teff: number | null;
  radialVelocity: number | null;
  rvNbTransits: number;
  astroTransits: number;
  photGObs: number;
  varFlag: string;
  varClass: string | null;
  astrometryOrigin: string;
}

export interface SelectedStar {
  index: number;
  xPc: number;
  yPc: number;
  zPc: number;
  distancePc: number;
  distanceLy: number;
  gMag: number;
  bpRp: number;
  flags: number;
  astroTransits: number;
  photGObs: number;
  featured?: FeaturedStar;
}

export interface DatasetMeta {
  source: string;
  fetchedAt: string;
  starCount: number;
  asteroidCount: number;
  stars: {
    total: number;
    variable: number;
    possibleVariable: number;
    nss: number;
    hasRV: number;
    bright2D: number;
  };
  asteroids: {
    total: number;
    withSpectra: number;
    nonAsteroidType: number;
  };
}

export const RELEASE_SUMMARY = {
  dr3: {
    name: 'Gaia DR3',
    date: '2022年6月13日',
    baselineMonths: 34,
    baselineLabel: '34 个月 (2.8 年)',
    totalTB: 10,
    totalSources: 1_811_709_771,
    totalSourcesLabel: '约 18.1 亿',
    epochLabel: '仅 ~1,200 万颗变星有光变曲线，无全源历元天体测量/光谱',
  },
  dr4: {
    name: 'Gaia DR4',
    date: '2026年12月2日',
    baselineMonths: 66,
    baselineLabel: '66 个月 (5.5 年)',
    totalTB: 400,
    totalSources: 2_800_000_000,
    totalSourcesLabel: '约 28 亿（核心高质量主表 ~20 亿）',
    epochLabel: '全源历元天体测量、测光、BP/RP 与 RVS 光谱 + 单次 CCD 切片',
  },
} as const;

export const STORAGE_SEGMENTS: StorageSegment[] = [
  {
    id: 'xp_epoch',
    table: 'xp_epoch_spectrum',
    label: '历元 BP/RP 光谱',
    sizeTB: 119,
    records: '1,210.7 亿条',
    color: '#38bdf8',
    description: '单次过境低分辨率蓝/红测光光谱时间序列，首次全量公开，占全库近 30%。',
    category: 'epoch',
  },
  {
    id: 'epoch_image',
    table: 'epoch_image',
    label: '单次 CCD 窗口图像切片',
    sizeTB: 113,
    records: '1,297.5 亿条',
    color: '#818cf8',
    description: '预处理并投影到天球的逐次 CCD 采样窗口（亮于 13 等为 2D 小图，暗于 13 等为 1D 轮廓）。',
    category: 'epoch',
  },
  {
    id: 'epoch_astro',
    table: 'epoch_astrometry',
    label: '历元天体测量时间序列',
    sizeTB: 62,
    records: '1,296.3 亿条',
    color: '#2dd4bf',
    description: '每颗星平均 ~46 次逐次位置测量，可直接重新拟合双星、系外行星与休眠黑洞轨道。',
    category: 'epoch',
  },
  {
    id: 'rvs_epoch',
    table: 'rvs_epoch_spectrum',
    label: '历元 RVS 视向速度光谱',
    sizeTB: 49,
    records: '69.1 亿条',
    color: '#f59e0b',
    description: '单次视场过境合并的高分辨率 RVS 光谱，追踪分光双星与恒星视向速度变化。',
    category: 'epoch',
  },
  {
    id: 'epoch_phot',
    table: 'epoch_photometry (CCD + FoV)',
    label: '历元测光光变曲线',
    sizeTB: 30.2,
    records: '1,218 亿次亮度测量',
    color: '#fb7185',
    description: 'CCD 级（23 TB）+ 视场级（7.2 TB）完整亮度时间序列，支撑 2.9 亿颗确认变星分析。',
    category: 'epoch',
  },
  {
    id: 'mcmc',
    table: 'MCMC 恒星参数采样',
    label: 'MCMC 恒星参数采样',
    sizeTB: 9.3,
    records: '后验概率采样链',
    color: '#c084fc',
    description: '恒星有效温度、消光、质量与距离的马尔可夫链蒙特卡洛（MCMC）采样分布。',
    category: 'sampling',
  },
  {
    id: 'other_tables',
    table: '其他核心/双星/太阳系/辅助表',
    label: '汇总与专题扩展表',
    sizeTB: 16.914,
    records: '28 亿源基础流水线 + NSS + SSO',
    color: '#64748b',
    description: '包含 all_source_*、2,800 万非单星表、43.4 万太阳系小天体与微引力透镜目录。',
    category: 'summary',
  },
  {
    id: 'gaia_source',
    table: 'gaiadr4.gaia_source',
    label: 'gaia_source 核心主表',
    sizeTB: 0.586,
    records: '20.0003 亿颗高质量天体',
    color: '#facc15',
    highlight: true,
    description: '绝大多数研究者最常用的综合主星表仅占 586 GB（不到全库的 0.15%），单块消费级 SSD 就能装下。',
    category: 'summary',
  },
];

export const COMPARISON_METRICS: ComparisonMetric[] = [
  {
    id: 'volume',
    label: '总数据体积',
    dr3Value: 10,
    dr4Value: 400,
    dr3Display: '10 TB',
    dr4Display: '400 TB',
    multiplier: '40×',
    unit: 'TB',
    note: '历元时间序列与 CCD 切片占 85% 以上',
  },
  {
    id: 'sources',
    layer: 'all',
    label: '处理天体总数',
    dr3Value: 1.81,
    dr4Value: 2.8,
    dr3Display: '18.1 亿',
    dr4Display: '28.0 亿',
    multiplier: '1.55×',
    unit: '亿源',
    note: '高质量主表 gaia_source 含 20.0 亿颗',
  },
  {
    id: 'variables',
    layer: 'variable',
    label: '确认变星数量',
    dr3Value: 10.5,
    dr4Value: 290,
    dr3Display: '1,050 万',
    dr4Display: '2.9 亿',
    multiplier: '27.6×',
    unit: '万颗',
    note: '另含 1.12 亿颗候选变星，覆盖 36 类变星',
  },
  {
    id: 'nss',
    layer: 'nss',
    label: '双星与多星系统',
    dr3Value: 0.8,
    dr4Value: 28,
    dr3Display: '80 万',
    dr4Display: '2,800 万+',
    multiplier: '35×',
    unit: '万系统',
    note: '含 430 万+ 双星质量解、数千系外行星与数十休眠黑洞',
  },
  {
    id: 'rv',
    layer: 'rv',
    label: 'RVS 视向速度星数',
    dr3Value: 33,
    dr4Value: 312,
    dr3Display: '3,300 万',
    dr4Display: '3.12 亿',
    multiplier: '9.5×',
    unit: '万颗',
    note: '几乎覆盖太阳邻域至银河系盘面的中亮恒星',
  },
  {
    id: 'asteroids',
    label: '太阳系小天体',
    dr3Value: 15.4,
    dr4Value: 43.4,
    dr3Display: '15.4 万',
    dr4Display: '43.4 万+',
    multiplier: '2.8×',
    unit: '万颗',
    note: '首次收录 314 颗彗星、718 对双小行星与 10 万+ 反射光谱',
  },
];

export const LAYER_CONFIG: Record<
  LayerMode,
  {
    name: string;
    shortName: string;
    dr3Count: string;
    dr4Count: string;
    multiplier: string;
    accent: string;
    description: string;
  }
> = {
  all: {
    name: '全部恒星总览',
    shortName: '全部天体',
    dr3Count: '18.1 亿',
    dr4Count: '28.0 亿',
    multiplier: '1.55×',
    accent: '#38bdf8',
    description: '按真实银道三维坐标与 BP-RP 色温渲染的太阳邻域及银河盘面亮星。',
  },
  variable: {
    name: '变星脉冲层',
    shortName: '变星脉冲',
    dr3Count: '1,050 万',
    dr4Count: '2.9 亿',
    multiplier: '27.6×',
    accent: '#fb7185',
    description: '高亮真实 DR4 标记为 VARIABLE 的脉动/食变/活动恒星；切换 DR3 ⇄ DR4 可直观感受 28 倍增长。',
  },
  nss: {
    name: '双星与多星轨道层',
    shortName: '双星/多星',
    dr3Count: '80 万',
    dr4Count: '2,800 万+',
    multiplier: '35×',
    accent: '#fbbf24',
    description: '高亮真实采用 nss_two_body_orbit / nss_multiple_orbits 轨道解的非单星系统。',
  },
  rv: {
    name: 'RVS 视向速度层',
    shortName: '视向速度',
    dr3Count: '3,300 万',
    dr4Count: '3.12 亿',
    multiplier: '9.5×',
    accent: '#34d399',
    description: '高亮拥有真实 Gaia DR4 RVS 视向速度与历元光谱观测的恒星样本。',
  },
};

export const SOLAR_STATS = {
  dr3: {
    asteroids: '154,154',
    orbits: '154,154',
    spectra: '~60,518',
    comets: '0（未专项发布）',
    binaryAsteroids: '0',
    moons: '31',
  },
  dr4: {
    asteroids: '434,237',
    orbits: '270,000+',
    spectra: '100,648',
    comets: '314（首次专项发布）',
    binaryAsteroids: '718 对候选',
    moons: '42',
  },
};

export const BANDWIDTH_PRESETS = [
  { label: '100M 家宽', mbps: 100 },
  { label: '1G 千兆宽带', mbps: 1000 },
  { label: '10G 校园万兆', mbps: 10000 },
  { label: '100G 科研骨干网', mbps: 100000 },
];

export function formatDownloadDuration(sizeTB: number, mbps: number): string {
  // Using decimal TB (1 TB = 10^12 bytes = 8 * 10^12 bits)
  const totalSeconds = (sizeTB * 8_000_000) / mbps;
  if (totalSeconds < 60) return `${totalSeconds.toFixed(1)} 秒`;
  const minutes = totalSeconds / 60;
  if (minutes < 60) return `${minutes.toFixed(1)} 分钟`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(1)} 小时`;
  const days = hours / 24;
  if (days < 365) return `${days.toFixed(1)} 天`;
  const years = Math.floor(days / 365);
  const remDays = Math.round(days % 365);
  return `${years} 年 ${remDays} 天`;
}

/** Map Gaia BP-RP color index to a realistic CSS hex star color */
export function bpRpToHex(bpRp: number): string {
  const t = Math.max(-0.5, Math.min(3.8, bpRp));
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.3) {
    const k = (t + 0.5) / 0.8;
    r = 155 + k * 75;
    g = 190 + k * 55;
    b = 255;
  } else if (t < 1.1) {
    const k = (t - 0.3) / 0.8;
    r = 230 + k * 25;
    g = 245 - k * 15;
    b = 255 - k * 65;
  } else if (t < 2.2) {
    const k = (t - 1.1) / 1.1;
    r = 255;
    g = 230 - k * 80;
    b = 190 - k * 115;
  } else {
    const k = (t - 2.2) / 1.6;
    r = 255 - k * 20;
    g = 150 - k * 65;
    b = 75 - k * 30;
  }
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function spectralTypeApprox(bpRp: number): string {
  if (bpRp < -0.1) return 'O / B 型蓝巨星';
  if (bpRp < 0.35) return 'A 型蓝白星';
  if (bpRp < 0.78) return 'F 型黄白星';
  if (bpRp < 1.15) return 'G 型类太阳星';
  if (bpRp < 1.85) return 'K 型橙矮星 / 巨星';
  return 'M 型红矮星 / 红巨星';
}
