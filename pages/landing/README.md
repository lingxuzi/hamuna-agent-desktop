# HamunaAgent Landing Page

HamunaAgent 的独立静态营销站：一个滚动叙事页，整体介绍产品（是什么 → 怎么干活 → 能做什么 → 内容运营 → 关灯之后 → 怎么装）。

**与桌面 App 完全独立**：`pages/landing/` 不进 Vite / Tauri 构建链（`src/renderer/` 才是 App 本体）。这一页可以单独部署到任意静态托管。

## 启动

```bash
cd pages/landing
python3 -m http.server 4180
# 浏览器打开 http://127.0.0.1:4180/
```

## 目录结构

```
landing/
├── index.html        # 页面结构（语义标签 + 真实界面图的 alt 文案）
├── styles.css        # 设计 token + 版式 + 响应式
├── main.js           # GSAP ScrollTrigger + Lenis 的滚动叙事
├── vendor/           # GSAP 3.15.1 / ScrollTrigger / Lenis 1.3.30（本地 vendored，离线可用）
├── README.md
└── assets/           # 全部为真实运行的产品界面截图
```

## 设计语言

视觉直接借自产品自身的 hamuna-default 主题：暖纸 `#faf6ee` / 墨 `#1c1612` / 陶土 `#a2522a` / 夜墨 `#1a1614`。

整页的装饰刻意压到最少 —— 靠字号对比、细线和留白说话，不靠卡片阴影和渐变堆叠。页面里每一张界面图都是这个应用真实跑起来时截的，没有一张是生成或仿制的。

## 滚动叙事

- **区块出场**：`[data-reveal]` 的子元素按内容顺序错峰淡入上移，触发一次就不再复位（`once: true`）。
- **一镜到底**（`#flow`）：3 个站点在 pin 住的视口里横向推进，滚动距离与站点数 1:1（2880px = 2 × 1440px），文案与界面图各自有独立的时间线。
- **动效库**：GSAP 3.15.1 + ScrollTrigger + Lenis 1.3.30，全部 vendored 在 `vendor/` 下，不依赖 CDN。
- **Lenis 与 GSAP 共用时钟**：`lenis.on('scroll', ScrollTrigger.update)` + `gsap.ticker.add((t) => lenis.raf(t * 1000))` + `gsap.ticker.lagSmoothing(0)`。
- **减弱动效**：`gsap.matchMedia()` 在 `prefers-reduced-motion: reduce` 下把横向推进降级为静态堆叠，所有内容直接可见。
- **内容运营段（`#ops`）**：面板五个域上方有一道自己往前走的扫光（7s 一轮，从「方向」走到「复盘」），用来表达「不用你催，它自己跑」。`prefers-reduced-motion` 下这条扫光被彻底关掉 —— 减弱动效那条规则把 `animation-duration` 压到 0.001ms，对 infinite 动画等于一秒转一千圈，必须单独 `animation: none`。

## 真实内容

- 产品能力只写实际存在的：Telegram 与钉钉（没有飞书）、Claude Code / Codex / Gemini 外部 Runtime、每标签独立运行时、MiniApp 仅本地市场。
- 下载区给的是**当前真的能下的**那一份：Windows x64 `1.0.54`（安装包 + 免安装版）。macOS 目前只能从仓库源码构建。
- 不写任何编造的数据、客户评价或使用指标。
- 运营面板那张图（`assets/ops-panel.jpg`）是**真组件渲染出来的**：`OpsPanel` + 产品的 `hamuna-default` 主题 + 真实 tab 结构。里面的账号名、选题、播放量是**编造的演示台账**（`.oil-ui/ops-panel/demo-state.ts`，不进生产），截图上没有任何真实客户数据或真实流量数据。

## 可访问性

- 顶栏有「跳到主要内容」skip link；`section[id]` 设了 `scroll-margin-top`。
- 所有信息图都带描述性 alt；横向推进段有「跳过这段」出口。
- 文字对比度按 WCAG AA 校验（截图工具 `shoot.mjs` 的 lint 规则：正文 ≥3:1、大字 ≥2.5:1）。
