# Luna 2.9.2 — Sleep & Wellbeing

[正式 Demo / Live demo](https://luna-portfolio-demo.pages.dev/) · [中文案例](docs/portfolio/CASE_STUDY.zh-CN.md) · [English case study](docs/portfolio/CASE_STUDY.en.md)

Luna 是一款面向学生和希望建立睡前放松习惯的用户的跨设备 Web App。用户可以听环境声、跟随呼吸练习，并用简短日志回顾睡眠质量与日间专注。源代码仓库为 Private。

Luna is a cross-device web app for students and anyone building a wind-down routine. It combines ambient sound mixing, guided breathing, a short sleep journal and personal trends in an installable PWA. The source repository is private.

## 在线体验 / Online demo

在欢迎页选择 **体验演示模式**，可免登录浏览 14 天合成日志与洞察。选择访客使用可把自己的记录保存在本机，也可以通过邮箱验证码登录并同步账号数据。

Choose **Explore Demo Mode** on the welcome screen to browse 14 days of synthetic journal entries and insights. Use the guest workspace to keep your own records locally, or sign in with an email code to sync account data.

## 核心功能 / Features

| 功能 | Features |
| --- | --- |
| 环境声音库包括合成声景和 11 段真实环境录音，支持浏览、搜索、试听和收藏。 | Browse, search, preview and favorite synthesized soundscapes and 11 field recordings. |
| 混合最多四轨，独立控制音量与静音，保存和恢复最近混音。 | Layer up to four tracks, control volume and mute independently, and save or resume recent mixes. |
| 跟随呼吸练习，或通过跨页播放器设置睡眠定时与淡出。 | Follow a breathing exercise or set a sleep timer and fade-out using the persistent player. |
| 补记和编辑睡眠日志，分别回顾睡眠质量与专注趋势。 | Backdate or edit journal entries and review separate sleep-quality and focus trends. |
| 本机访客、内置样例、邮箱 OTP 登录、跨设备同步和自主账号删除。 | Use a local guest workspace, try sample data, sign in with email OTP, sync across devices and delete your account. |
| 支持八种语言及移动端布局。在兼容浏览器安装 PWA，离线使用已缓存页面、本机记录和已缓存录音。 | Switch among eight languages, use the mobile layout, and install the PWA in a compatible browser to revisit cached pages, local records and cached recordings offline. |

## 产品截图 / Screenshots

![Luna 2.9.2 desktop home in Demo mode](docs/portfolio/assets/01-home-desktop.png)

| 界面 / Screen | 截图 / Capture |
| --- | --- |
| 首页 / Home | [桌面 / Desktop](docs/portfolio/assets/01-home-desktop.png) · [手机 / Mobile](docs/portfolio/assets/02-home-mobile.png) |
| 声音探索与混音 / Sound exploration and mixing | [精选混音与筛选 / Featured mixes and filters](docs/portfolio/assets/sound-exploration-desktop-top.png) · [声音库 / Sound library](docs/portfolio/assets/sound-exploration-desktop-library.png) · [混音器 / Mixer](docs/portfolio/assets/04-sound-mixer.png) · [呼吸练习 / Breathing guide](docs/portfolio/assets/03-relax.png) |
| 记录与趋势 / Journal and trends | [睡眠日志 / Sleep journal](docs/portfolio/assets/05-journal.png) · [趋势 / Insights](docs/portfolio/assets/06-insights.png) |
| 访客与账号 / Guest and accounts | [欢迎与登录 / Welcome and sign-in](docs/portfolio/assets/account-login-welcome-desktop.png) · [邮箱 OTP 表单 / Email OTP form](docs/portfolio/assets/account-email-otp-desktop.png) · [设置 / Settings](docs/portfolio/assets/07-settings.png) |
| Android 与 PWA / Android and PWA | [Android 安装提示 / Android installation prompt](docs/portfolio/assets/pwa-install-prompt-mobile.jpg) · [Android 浏览器首页 / Home in an Android browser](docs/portfolio/assets/mobile-homepage-browser-view.jpg) · [应用内安装指引 / In-app installation guide](docs/portfolio/assets/08-pwa-mobile.png) |

日志与趋势使用内置合成数据。 / Journal and trend captures use built-in synthetic data.

## 技术架构 / Architecture

React、TypeScript、React Router 和 Tailwind CSS 构成界面。Dexie / IndexedDB 保存本机记录，独立的 Dexie Cloud 实例提供邮箱验证码与账号同步。Web Audio API 驱动多轨混音，Recharts 绘制趋势。Vite 构建静态应用与 PWA，Cloudflare Pages 提供正式 HTTPS Demo。

React, TypeScript, React Router and Tailwind CSS power the UI. Dexie / IndexedDB stores on-device records, and a separate Dexie Cloud instance provides email-code authentication and account sync. Web Audio handles mixing, Recharts renders trends, and Vite builds the static app and PWA for Cloudflare Pages. [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md)

## 本地运行 / Run locally

安装 [.node-version](.node-version) 指定的 Node.js 版本。空白环境配置支持本地访客和内置 Demo。 / Use the Node.js version in [.node-version](.node-version). A blank environment configuration supports local guest access and the built-in demo.

```sh
npm ci
npm run dev
```

本地账号测试使用独立开发数据库。访客构建禁用云端账号。 / Use a dedicated development database for local account testing. The guest build disables cloud accounts. [Environment template](.env.example) · [Deployment guide](docs/USER_AND_DEPLOYMENT_GUIDE.md#deploy)

## 测试与验收 / Testing and acceptance

2.9.2 的 Vitest **159/159**、Playwright **76/76**，TypeScript、锁定依赖安装和 Production 构建通过。独立账号版七条正式路由均返回 **HTTP 200**。正式站实机验收 **6/6**，覆盖邮箱 OTP、双向同步、刷新持久化、退出重登与账号删除。项目方也确认账号隔离及手机 PWA 安装通过。

Release 2.9.2 passed **159/159** Vitest tests, **76/76** Playwright tests, TypeScript, locked dependency installation and the production build. All seven live routes on the standalone account-enabled site returned **HTTP 200**. The project owner passed **6/6** manual checks on physical devices covering email OTP, sync in both directions, persistence after refresh, signing out and back in, and account deletion. Account data isolation and mobile PWA installation also passed manual validation. [Release validation](docs/RELEASE_VALIDATION.md)

复现自动化和访客生产构建。 / Reproduce the automated checks and the guest production build.

```sh
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npm run build -- --mode portfolio-demo
npm run preview
```

## 项目结构 / Project structure

| 路径 / Path | 内容 / Contents |
| --- | --- |
| [src/pages/](src/pages/) · [src/components/](src/components/) · [src/i18n/](src/i18n/) | 页面、共享界面与多语言 / Screens, shared UI and locales |
| [src/audio/](src/audio/) · [src/sounds/](src/sounds/) | 音频引擎、声音库与混音 / Audio engine, library and mixer |
| [src/data/](src/data/) · [src/cloud/](src/cloud/) | 本地数据、账号与同步 / Local data, accounts and sync |
| [src/pwa/](src/pwa/) · [vite/](vite/) · [public/](public/) | PWA、构建集成与静态资源 / PWA, build integration and static assets |
| [e2e/](e2e/) · [docs/](docs/) | 浏览器测试与文档 / Browser tests and documentation |

## 隐私与安全 / Privacy and security

访客记录保存在当前浏览器，按账号同步的数据使用独立展示库。在同一浏览器首次验证账号时，可将一份访客记录合入该账号。实时位置、运行中的定时器和媒体缓存留在设备。应用支持导出记录和删除账号。本地管理凭证与导出的备份应由使用者单独保管。

Guest records stay in the current browser. Account sync uses the separate showcase database. The first verified account in a browser can receive a copy of guest records. Device location, the active timer and media caches stay on-device. The app offers data export and account deletion. Keep management credentials and exported backups private. [Privacy notice](https://luna-portfolio-demo.pages.dev/privacy) · [Privacy and browser limits](docs/USER_AND_DEPLOYMENT_GUIDE.md#privacy-and-browser-limits)

## 项目资料 / Project documents

- [作品集文案 / Portfolio copy](docs/portfolio/PORTFOLIO_COPY.md) · [中文简历要点](docs/portfolio/RESUME_BULLETS.zh-CN.md) · [可选演示脚本 / Optional demo script](docs/portfolio/DEMO_VIDEO_SCRIPT.md)
- [测试计划 / Test plan](docs/TEST_PLAN.md) · [更新日志 / Changelog](CHANGELOG.md) · [许可证 / License](LICENSE) · [素材与署名 / Asset credits](docs/ASSET_LICENSES.md)
