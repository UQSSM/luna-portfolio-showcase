# Luna 2.9.2 独立账号版 Production 部署报告

**独立账号版已发布，正式站实机验收 6/6 通过。** 访客可直接使用基础功能，账号用户可通过邮箱 OTP 登录并跨设备同步。 [正式 Demo](https://luna-portfolio-demo.pages.dev/)

## 部署记录

| 项目 | 结果 |
| --- | --- |
| Cloudflare Pages | `luna-portfolio-demo` · `Production` · `main` · Wrangler 4.173.0 Direct Upload |
| Deployment ID | `c9a75953-1d46-4058-af83-43e735971216` |
| 部署完成时间 | 2026-12-13 05:17:45（北京时间，Wrangler 完成时记录） |
| 构建 | Luna 2.9.2，源提交 `9ed24b0`，`portfolio-demo-cloud` 模式，PWA 版本 `c6500cf2f378e68d55af` |
| 正式 HTTPS | [luna-portfolio-demo.pages.dev](https://luna-portfolio-demo.pages.dev/) |
| 独立 Dexie Cloud | `https://z4kr77ui8.dexie.cloud` |

Cloudflare 回读确认该部署位于指定项目的 `Production` 和 `main`。上传前逐文件复核了 82 个产物的 SHA-256。Wrangler 上传了 20 个有变化的文件，其余 62 个复用了已经上传的文件。已有 OAuth 会话验证成功，项目无 Git 集成。 [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## 部署前检查与安全审计

- 工作区为 `UQSSM/luna-portfolio-showcase` 的 `main`。GitHub 元数据确认仓库为 Private。`package.json` 与锁文件的应用版本均为 2.9.2。待部署的源码、锁文件和公开素材与该提交一致，工作区中已有的变更是文档。
- `portfolio-demo-cloud` 从被 Git 忽略的 `.env.portfolio-demo-cloud.local` 读取 `LUNA_DEMO_DATABASE_URL` 和 `LUNA_PROTECTED_DATABASE_IDS`，通过 Vite 将新库 URL 注入 `VITE_DEXIE_CLOUD_DATABASE_URL`。受保护 ID 只参与构建检查。已本地核对原项目的两个配置来源，新旧数据库 ID 不同。 [构建配置](../vite.config.ts) · [隔离库接入记录](DEMO_CLOUD_ACCOUNT_INTEGRATION.md)
- 独立库白名单回读只有 `https://luna-portfolio-demo.pages.dev` 和 `http://localhost:3000`。工作区没有发现管理配置文件或密钥文件。已核对 `.gitignore` 和空值模板 `.env.example`，管理密钥留在仓库外的本机凭证目录。 [忽略规则](../.gitignore) · [Dexie Origin 配置](https://dexie.org/docs/cloud/cli#whitelist)
- `dist/` 共 82 个文件、36,745,452 字节。静态资源与仓库的公开文件逐字节比较，生成文件与构建入口和 Service Worker 清单核对。产物只匹配新库主机，未发现受保护库 ID、凭证文件、凭证格式、本地日志、测试备份或环境文件。Manifest、三个 PWA 图标、Service Worker 的 63 个预缓存入口及 11 段录音均齐全。
- 产品功能、数据模型和测试代码没有改动。未触碰原版 Pages 项目、原生产库及已验收的本地数据，未执行 Git push。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| `npm ci` | Node.js 24.22.3 下通过。首次因现有本地 Vite 占用 Windows 原生依赖文件而失败，暂停该进程后重新安装成功。测试和构建完成后恢复本地服务，`localhost:3000` 返回 HTTP 200。 |
| TypeScript | `npm run check` 通过。 |
| Vitest | 22 个文件，159/159 通过。 |
| Playwright | 使用 Edge Chromium，76/76 通过。 |
| `npm run build -- --mode portfolio-demo-cloud` | 通过。Vite 仍提示第三方依赖注解和大分块，构建正常完成。 |
| 本地人工验收 | 项目方确认访客、真实邮箱 OTP、日志同步、退出重登后的持久化、测试账号删除和重新登录检查全部通过。 |
| 正式站 HTTP 与资源 | 首页及 `/relax`、`/sounds`、`/journal`、`/insights`、`/settings`、`/privacy` 均返回 HTTP 200。HTML、入口 JS/CSS、首页图、Manifest、图标及 Service Worker 与审核产物逐字节一致。11 段录音均可访问。 |
| 正式站浏览器验收 | Edge 桌面与 Pixel 7 模拟的全新会话均通过中英文切换、访客入口、邮箱表单、七条主路由和新版 Service Worker 控制。未观察到 JavaScript 错误、失败 HTTP 响应或意外请求域名。两个会话的未登录 `POST /sync` 均由独立库返回 HTTP 200。 |

## 正式站实机验收

以下六项根据项目方对独立账号版正式 HTTPS 站点的验收记录汇总。

| 检查 | 结果 |
| --- | --- |
| 真实邮箱 OTP 登录 | 通过 |
| 电脑创建日志后同步到手机 | 通过 |
| 手机创建日志后同步到电脑 | 通过 |
| 刷新后记录仍可读取 | 通过 |
| 退出后重登仍可读取记录 | 通过 |
| 账号删除 | 通过 |

项目方另外确认，账号之间的数据隔离及手机 PWA 安装均已通过人工验证。以上六项仍按原验收口径计数。 [展示截图与验收证据](portfolio/PORTFOLIO_COPY.md#截图与验收证据)

### 复验流程

1. 在电脑和真实手机上打开正式 URL。使用干净的浏览器配置或此前没有 Luna 访客日志的浏览器。已安装旧访客版 PWA 的设备可先应用页面提示的更新，再打开账号入口。
2. 两端用同一个专用测试邮箱分别完成 OTP。先在电脑创建一条合成日志，在手机确认相同日期及内容。需要时用账号面板的同步按钮再次拉取。
3. 在手机选择另一个空白日期写入不同的合成日志，再回电脑确认两条记录都存在。退出并重新登录一端，复查两条记录仍可读取。
4. 记录手机系统与浏览器、两个方向的结果及重登结果。验收记录只需包含样本日期和结果，验证码留在设备上。

实机结果来自项目方人工操作。保留结果即可，真实邮箱、验证码和私人日志留在测试设备。
