# VNESR_HTML — 纯网页端卡带游玩器

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-0.2.0--alpha-blue" />
  <img alt="license" src="https://img.shields.io/badge/license-AGPL--3.0--only-green" />
  <img alt="runtime" src="https://img.shields.io/badge/runtime-CardSDK%201.0-orange" />
</p>

`VNESR_HTML` 是 [VNES_CP](https://github.com/GhostFox9102/VNES_CP) 虚拟复古主机的**纯网页端播放器**：剥离了桌面工作台的全部开发/调试功能（MCP Server、开发工作台、HexGenEditor、芯片音乐编辑器），只保留「插入卡带 → 开玩」的核心体验，可直接静态托管于 **GitHub Pages** 或 **Cloudflare Pages**，无需任何后端。

## 在线体验

| 站点 | 地址 | 说明 |
| --- | --- | --- |
| **主站（Cloudflare Pages）** | https://vnesr.ghostfoxdev.top/ | 自定义子域名，全球 CDN 加速 |
| 镜像（Cloudflare Pages） | https://vnesr-html.pages.dev/ | pages.dev 默认域名 |
| 镜像（GitHub Pages） | https://ghostfox9102.github.io/VNESR_HTML/ | GitHub Actions 自动部署 |

三个站点内容保持同步，打开即有《霓虹避弹 · Neon Dodge》示范卡带可试玩，支持键盘 / 手柄 / 触屏虚拟手柄操作。

## 项目生态

| 项目 | 说明 |
| --- | --- |
| [VNES_CP](https://github.com/GhostFox9102/VNES_CP) | 主项目：CardSDK 运行时（TypeScript + WebGL2 + Web Audio）、VNESR_PC 桌面工作台、HexGenEditor 程序化世界生成器、MCP Server。定义 `.card` / `.extracard` 卡带规范 |
| [VNESR_Cards_Collection](https://github.com/GhostFox9102/VNESR_Cards_Collection) | 卡带合集仓库：收录社区开发的卡带作品（含源码与打包产物），本播放器内置的示范卡带《霓虹避弹 · Neon Dodge》即来源于此 |
| **VNESR_HTML**（本仓库） | 纯网页端播放器：同一张卡带无需修改即可在浏览器中运行 |

> 同一张 `.card` 卡带可在 VNESR_PC（Windows 桌面端）与 VNESR_HTML（网页端）之间通用运行。

## 特性

- 🎮 **拖入即玩**：将 `.card` 卡带（可同时附带 `.extracard` 扩展包）拖入窗口，或点击「插入卡带」选择文件
- 📦 **扩展包叠加**：`.extracard` DLC 经覆盖式 VFS 合并进主卡带，支持多扩展包同时挂载
- 🎨 **CardSDK 完整运行时**：WebGL2 渲染、芯片音乐合成器、Rapier2D 物理、确定性 RNG
- 💾 **跨端存档**：IndexedDB 存档（按卡带 `manifest.id` 隔离），与桌面端同构
- ⌨️ **按键自定义**：键盘映射可视化重绑定（localStorage 持久化），手柄即插即用
- 📱 **触屏虚拟手柄**：移动端浏览器自动显示虚拟方向键 + AB 按键
- 🛡️ **玩家友好报错**：卡带无法运行时弹出可读的错误说明，而非白屏

## 内置示范卡带

仓库内置《**霓虹避弹 · Neon Dodge**》作为在线试玩示范（`public/cards/`）：

- 经典避弹生存 × CRT 扫描线滤镜 × 本地最高分存档
- 「立即试玩」按钮一键加载，可勾选同时挂载「异变飞弹 DLC」扩展包（`.extracard`）

## 本地开发与构建

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run build    # 类型检查并构建纯静态产物到 dist/
npm run preview  # 本地预览构建产物
```

构建产物为 `dist/` 纯静态文件，可部署到任意静态托管服务。

## 部署

Vite 已配置 `base: './'` 相对路径，天然适配子路径部署。

### GitHub Pages

1. 仓库设置 → Pages → Source 选择 **GitHub Actions**
2. 使用如下工作流（`.github/workflows/deploy.yml`）：

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

### Cloudflare Pages

当前生产站点 https://vnesr.ghostfoxdev.top/ 由 GitHub Actions 统一部署（见上方工作流），步骤要点：

- 仓库 Secret `CLOUDFLARE_API_TOKEN`：自定义令牌，权限 **Account → Cloudflare Pages → Edit**
- `wrangler pages deploy dist --project-name=vnesr-html`（项目名 `vnesr-html`）
- 自定义域名 `vnesr.ghostfoxdev.top`：Pages 项目绑定该域名，并在 DNS 添加 CNAME 记录 `vnesr → vnesr-html.pages.dev`（开启代理）

若想改用 Cloudflare 控制台的 Git 集成方案：

- **Build command**：`npm run build`
- **Build output directory**：`dist`
- **Root directory**：留空（仓库根目录）
- Node 版本：22（环境变量 `NODE_VERSION = 22`）

## 卡带格式简介

`.card` / `.extracard` 本质是 zip 包：

- `manifest.json`：卡带元数据（id、版本、分辨率、入口、CID 防伪段、允许的扩展包列表）
- `game.js`：游戏入口
- `assets/`：资源文件（扩展包经覆盖 VFS 合并）

详见 [VNES_CP](https://github.com/GhostFox9102/VNES_CP) 的 CardSDK 规范文档；制作与提交卡带请前往 [VNESR_Cards_Collection](https://github.com/GhostFox9102/VNESR_Cards_Collection)。

## 许可证

- 本项目运行时：[AGPL-3.0-only](https://www.gnu.org/licenses/agpl-3.0.html)
- 内置字体 `fusion-pixel-12px.woff2`（`VNESPixel`）：[OFL-1.1](public/assets/fonts/OFL.txt)
- 内置示范卡带《霓虹避弹》：MIT（独立作品，随 [VNESR_Cards_Collection](https://github.com/GhostFox9102/VNESR_Cards_Collection) 分发）
