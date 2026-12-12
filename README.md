# Luna — Sleep & Wellbeing

**2.9.2** · [中文案例](docs/portfolio/CASE_STUDY.zh-CN.md) · [English case study](docs/portfolio/CASE_STUDY.en.md) · [演示视频脚本 / Demo script](docs/portfolio/DEMO_VIDEO_SCRIPT.md)

Luna 是一款面向学生和希望建立睡前放松习惯的用户的跨设备 Web 应用。用户可以跟随呼吸练习，搭配环境声放松，并用简短日志回顾睡眠质量和专注感受。

Luna is a cross-device web app for winding down, building ambient sound mixes and reflecting on sleep quality and focus. It brings breathing exercises, a sleep journal and insights into one installable experience.

## 在线体验 / Online demo

独立公开 Demo 尚未部署。本地启动后，选择欢迎页的 **Demo** 即可免登录体验，日志和洞察页预置 14 天合成数据。

The standalone public demo is awaiting deployment. Run Luna locally and choose **Demo** on the welcome screen to explore 14 days of synthetic journal entries and insights without an account.

## 核心功能 / Features

| 功能 | Features |
| --- | --- |
| 跟随呼吸节奏放松，设置睡眠定时和淡出。 | Follow a breathing exercise and set a sleep timer with a configurable fade-out. |
| 混合最多四轨，独立控制音量和静音。声音库包括合成声景和 11 段真实环境录音。 | Layer up to four synthesized or recorded sounds with independent volume and mute. |
| 补记或编辑日志，分别回顾睡眠质量与专注趋势。 | Log or edit past check-ins and review separate sleep-quality and focus trends. |
| 访客记录保存在设备上并支持 JSON 备份。配置云端后可通过邮箱验证码登录、跨设备同步和删除账号。 | Keep records on-device, export a JSON backup, or use email-code sign-in, cross-device sync and account deletion on a cloud-enabled build. |
| 在兼容浏览器安装 PWA，离线打开已缓存的页面、记录和录音。 | Install in a compatible browser and reopen cached pages, local records and cached recordings offline. |
| 支持八种语言。背景可随本地时间或天气变化，并展示附有来源的城市照片。 | Switch among eight languages and personalize the appearance with local time, optional weather and credited city images. |

## 产品截图 / Screenshots

![Luna 2.9.2 desktop home in Demo mode](docs/portfolio/assets/01-home-desktop.png)

| 界面 / Screen | 截图 / Capture |
| --- | --- |
| 首页 / Home | [桌面 / Desktop](docs/portfolio/assets/01-home-desktop.png) · [移动端 / Mobile](docs/portfolio/assets/02-home-mobile.png) |
| 声音与放松 / Sound and relaxation | [呼吸练习 / Breathing guide](docs/portfolio/assets/03-relax.png) · [声音库与混音器 / Library and mixer](docs/portfolio/assets/04-sound-mixer.png) |
| 记录与分析 / Journal and insights | [睡眠日志 / Sleep journal](docs/portfolio/assets/05-journal.png) · [趋势 / Insights](docs/portfolio/assets/06-insights.png) |
| 设置、账号与 PWA / Settings, account and PWA | [设置 / Settings](docs/portfolio/assets/07-settings.png) · [移动端安装 / Mobile installation](docs/portfolio/assets/08-pwa-mobile.png) |

## 技术架构 / Architecture

React、TypeScript、React Router 和 Tailwind CSS 构成界面。Dexie 使用 IndexedDB 保存访客记录和独立的账号空间，Dexie Cloud 提供可选同步。Web Audio 驱动多轨混音，Recharts 渲染洞察。

Vite builds the frontend, PWA manifest and service worker for static hosting such as Cloudflare Pages. Vitest covers logic and components, and Playwright exercises user journeys and the production PWA in Chromium. [Architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Test plan](docs/TEST_PLAN.md)

## 本地运行 / Run locally

使用 [.node-version](.node-version) 指定的 Node.js 版本。环境变量留空即可使用访客模式和内置 Demo。

```sh
npm ci
npm run dev
```

For a browser-test run, install Playwright Chromium, then run the same checks used by CI.

```sh
npm run check
npm test
npx playwright install chromium
npm run test:e2e
npm run build -- --mode portfolio-demo
npm run preview
```

`portfolio-demo` builds a guest-only PWA. Optional account testing and cloud Demo setup require separate databases and environment settings. [Environment template](.env.example) · [Deployment and database isolation](docs/USER_AND_DEPLOYMENT_GUIDE.md#deploy)

## 项目资料 / Project documents

- [作品集与简历 / Portfolio and résumé copy](docs/portfolio/PORTFOLIO_COPY.md)
- [发布验收 / Release validation](docs/RELEASE_VALIDATION.md) · [最终发布报告 / Final release report](docs/FINAL_RELEASE_REPORT.md) · [公开检查清单 / Publication checklist](docs/PUBLICATION_CHECKLIST.md)
- [更新日志 / Changelog](CHANGELOG.md) · [MIT 许可证 / License](LICENSE) · [素材授权 / Asset credits](docs/ASSET_LICENSES.md)
