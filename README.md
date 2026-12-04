# Gaia DR4 · 400 TB 银河系数据规模 3D 控制台

一个基于 **真实 ESA Gaia Data Release 4（2026年12月2日发布）** 抽样数据的纯前端 WebGL / Three.js 交互式可视化项目，旨在用直观的尺度对照展现 DR4 约 **400 TB / 28 亿天体 / 1,300 亿条历元记录** 的庞大规模。

## 核心亮点

- **106,016 颗真实 Gaia DR4 恒星 3D 点云**：直接从 ESA Gaia Archive TAP (`gaiadr4.gaia_source`) 全天 360° 拉取太阳邻域、银河盘面亮星与非单星轨道源，按真实银道三维坐标与 `bp_rp` 色温着色，打包为约 3.24 MB 紧凑 `Float32Array` 二进制流。
- **20,000 颗真实 Gaia DR4 太阳系小天体**：直接从 `gaiadr4.sso_source` 拉取真实三维日心状态矢量，一键切换至太阳系视角查看小行星带与含反射光谱样本。
- **实时抽样比例尺 HUD**：时刻提醒访问者，眼前满屏 10 万+ 颗真实恒星仅占 DR4 全部 28 亿天体的 **0.0037%**。
- **一键切换 DR3 ⇄ DR4**：在 3D 场景与计数器中同步呈现总体积（10 TB → 400 TB）、变星（1,050 万 → 2.9 亿，28×）、双星/多星（80 万 → 2,800 万+，35×）与 RVS 视向速度（3,300 万 → 3.12 亿，9.5×）的爆发式增长。
- **单星解剖卡（DR3 静态 1 行 vs DR4 历元动态胶片）**：点击任意恒星即可查看其真实过境历元数、CCD 观测点数、光变曲线、天体测量晃动以及 2D/1D CCD 窗口示意。
- **400 TB 体量透视与现实换算器**：直观对比 586 GB 主表（仅 0.15%）与 343 TB+ 历元大表，并按宽带速率实时估算下载时长与硬盘数量。

## 本地运行

```bash
npm install
npm run dev
```

如需重新从 ESA 官方 TAP 抓取最新抽样数据：

```bash
python scripts/fetch_gaia_dr4.py
```

## 部署到 GitHub Pages

本项目已内置 `.github/workflows/deploy.yml` 与 `base: './'` 配置：

1. 将代码推送到你的 GitHub 公开仓库（主分支 `main`）。
2. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 等待约 1 分钟即可通过 `https://<username>.github.io/<repo>/` 访问。

## 数据致谢

本可视化使用欧洲航天局（ESA）Gaia 任务的真实公开抽样数据（[Gaia Archive](https://gea.esac.esa.int/archive/)），由 Gaia 数据处理与分析联盟（DPAC）处理。
