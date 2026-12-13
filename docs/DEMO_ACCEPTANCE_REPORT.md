# Luna 2.9.2 独立 Demo 验收报告

此页记录早期访客版验收。当前正式站已切换到独立账号版，项目方完成了正式站实机 6/6。 [当前部署与验收](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md)

本地验收于 2026-12-12 完成，生产部署与 HTTPS 验收于 2026-12-13 完成（北京时间）。应用基线为独立仓库的 `9ed24b0`。GitHub 仓库可见性经元数据确认是 Private，默认分支为 `main`。

**发布结论。独立访客版已通过本地及生产 HTTPS 验收，可作为公开作品集入口。云端账号版待单独验收。** [Live Demo](https://luna-portfolio-demo.pages.dev/)

| 验收项 | 本轮结果 |
| --- | --- |
| 独立 Dexie Cloud 数据库 | 访客版使用浏览器本地存储。本轮范围为访客版，独立云库、权限和 Origin 白名单留待账号阶段。 |
| 与原库隔离 | 访客构建将数据库地址置空，静态扫描无托管 Dexie Cloud 主机、模拟继承值或凭证匹配。线上浏览只请求独立 Demo 主机。原库未接收本轮的读、写或删除请求。 |
| 独立 Cloudflare Pages | 已创建 `luna-portfolio-demo`，通过 Wrangler 4.173.0 Direct Upload 部署到 `Production` / `main`。Cloudflare 确认无 Git 集成。部署 ID 为 `b539f34d-1510-4fe0-a3df-766e2db5201e`。 |
| Wrangler 账号验证 | `whoami` 确认当前账号的既有 OAuth 会话含 `account:read`、`user:read`、`pages:write` 和 `offline_access`。本轮沿用该会话。 |
| 正式 Demo HTTPS | 已验证 [luna-portfolio-demo.pages.dev](https://luna-portfolio-demo.pages.dev/)。本地 README 已更新为正式地址。 |
| 手机首次访问及访客体验 | Edge 的 Pixel 7 模拟通过线上首次访问、中英切换、合成日志与洞察入口、七条路由直达、刷新及宽度检查。既有 Playwright 验收覆盖 320–430 px 布局、声音混音、日志和演示数据隔离。 |
| PWA、静态资源与 Network | 生产域名七条路由均为 HTTP 200。线上 HTML、Manifest、Service Worker、入口 JS/CSS、三个图标及首页图片与审计产物逐字节相同。11 段录音资源均返回 200，抽测的录音 GET 与本地文件一致。Service Worker 可控制站点并在断网后返回 Journal，浏览器可安装性检查无报错。验收浏览未观察到控制台或网络错误。物理手机实际安装及独立启动未执行。 |
| 测试账号注册、登录、OTP | 未执行真实验收。待新库和专用邮箱。已有单元测试覆盖邮箱校验、OTP 提示取消、请求冷却、会话恢复和过期。 |
| 新建日志、重登与双设备同步 | 本地访客日志新增、刷新与离线读取通过。账号日志持久化、退出后重登及手机与电脑双向云同步待真实验收。 |
| 删除账号、重登和清理 | 单元测试覆盖当前账号清理、访客保留、重新注册、待同步数据隔离及失败分支。未调用真实账号删除端点。待用专用测试账号确认双端清理、重登为空和其他账号数据完整。 |

## 自动化与产物

| 检查 | 结果 |
| --- | --- |
| `npm ci` | 使用项目指定的 Node.js 24.22.3 安装锁文件依赖，npm 审计报告 0 个漏洞。 |
| `npm run check` | 通过。 |
| Vitest | 使用 `.node-version` 指定的 Node.js 24.22.3，22 个文件、159/159 通过。系统 Node.js 26.14.0 的首次运行遇到 `localStorage` 测试环境不兼容。 |
| Playwright | 使用 Node.js 24.22.3 和本机 Edge Chromium，76/76 通过。包含生产访客构建抵抗继承云地址、Pages 风格重定向、离线和更新检查。Windows 命令沙箱内的首次尝试未能启动浏览器，允许浏览器启动后通过。 |
| `npm run build` | 通过。Vite 输出既有的大分块提示及第三方依赖注解提示。 |
| `npm run build -- --mode portfolio-demo` | 通过。构建时注入了合成的继承云地址，扫描 `dist/` 未找到它，也未找到托管 Dexie 数据库 URL。82 个文件，共 36,745,423 字节，最大单文件 6,455,852 字节。 |
| Demo 模式配置检查 | 6/6 合成配置检查通过。覆盖访客屏蔽继承值、两种地址冲突、缺少受保护清单、无效地址路径及合法独立地址。未连接测试域名。 |

本轮修改仅涉及本地 README 与两份报告。浏览器验收覆盖独立 Demo 本地构建和正式 HTTPS 地址。自动化测试使用此前通过的同一应用基线，部署阶段重新执行了依赖安装、类型检查和访客构建。

## 待完成的人工操作与公开条件

访客版可以通过正式地址公开访问，部署无需额外人工操作。日志保存在当前设备，合成样本编辑随页面会话重置。安卓 Chrome 与 iOS Safari 的真机安装和独立启动仍待实际设备确认。README 的更新保留在本地工作区。

账号阶段需要管理员完成新库的建库邮箱验证，并在受限 Preview 用两个专用账号验收真实 OTP、重登、双设备同步、隔离和删号。账号公开前需确认服务端注册、额度和滥用控制。 [建库与账号验收](INDEPENDENT_DEMO_DEPLOYMENT.md#独立-dexie-cloud-与账号验收)
