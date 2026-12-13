# Luna 2.9.2 独立 Demo 部署

此页保留独立 Demo 的部署设计和上线前流程。当前正式站已上线账号版并完成实机验收。 [正式站部署记录](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md)

部署源为私有仓库 `UQSSM/luna-portfolio-showcase`，应用基线为 `9ed24b0`。2026-12-13（北京时间），审核过的访客版 `dist/` 通过 Wrangler Direct Upload 发布到独立 Cloudflare Pages 项目 `luna-portfolio-demo` 的 `main` 生产环境。访客可以免登录体验合成日志和洞察。云端账号留待独立数据库和受限 Preview 单独验收。 [正式 Demo](https://luna-portfolio-demo.pages.dev/) · [验收报告](DEMO_ACCEPTANCE_REPORT.md)

## 数据库隔离审阅

| 入口 | 审阅结果 |
| --- | --- |
| 普通开发与构建 | `CloudAccountProvider` 默认从 `VITE_DEXIE_CLOUD_DATABASE_URL` 读取可选 HTTPS 地址，Vite 可以从进程环境及相应 `.env` 文件加载。仓库目前只有空值模板。原项目的 `.env.local` 与 Dexie CLI 配置指向同一原库，本次只在本机比较地址，未向原库发送请求。 |
| `portfolio-demo` | Vite 把浏览器读取的云地址固定为空字符串，禁用默认的 `VITE_` 变量暴露。即使进程意外继承云地址，Provider 也不会创建云端控制器或打开 Dexie Cloud 副本。 |
| `portfolio-demo-cloud` | 仅将 `LUNA_DEMO_DATABASE_URL` 选出的标准 HTTPS Dexie Cloud 主机注入浏览器。缺少或格式错误的输入、命中 `LUNA_PROTECTED_DATABASE_IDS`、以及与普通环境云地址冲突均会中止构建。受保护清单必须由部署方完整填写。 |
| 访客和样本数据 | 访客记录保存在当前浏览器的 IndexedDB。新的站点 Origin 天然分隔原站浏览器存储。Demo 日志和洞察由代码生成，预填 14 天合成记录，编辑写入内存。 |
| OTP 和注册 | 云端模式在配置主机上使用 Dexie Cloud 邮箱 OTP。首次通过 OTP 会注册账号。前端检查邮箱格式并加发送冷却，服务端注册限制和额度需在新库核实。 |
| 日志和同步 | 云端副本按数据库 URL 命名，账号工作区按 URL 和用户 ID 分区。读写需要活动用户、`owner` 与 `realmId` 相符。Luna 使用用户私有 realm，真实的服务端账户隔离仍需在新库用两个测试账号验证。 |
| 账号删除 | 浏览器用当前用户的有效 access token 请求配置主机的 `DELETE /users/{当前用户 ID}`。服务器返回 200 或 204 后清理该账号的本地分区和会话。SDK 服务端对删除其他用户要求额外的管理权限。 |

[Vite 构建配置](../vite.config.ts) · [云端传输](../src/cloud/transport.ts) · [账号控制器](../src/cloud/controller.ts) · [Dexie Cloud 认证](https://dexie.org/docs/cloud/authentication) · [访问控制](https://dexie.org/docs/cloud/access-control) · [删除 API](https://dexie.org/docs/cloud/rest-api)

## Cloudflare Pages 部署配置

使用账户内全新的 **Pages / Direct Upload** 项目。Production 使用 `main`，Preview 使用独立分支名，例如 `demo-preview`。项目资源只包含独立仓库生成的静态 `dist/`。Direct Upload 在本地进行 Vite 构建，因此下表的变量在各自的构建进程中设置，Pages 的运行时变量不会改变已打包的 JS。无需把 Cloudflare GitHub App 授权给私有仓库。

| 配置 | Production | Preview |
| --- | --- | --- |
| 首次构建模式 | `portfolio-demo` | `portfolio-demo` |
| `VITE_DEXIE_CLOUD_DATABASE_URL` | 空 | 空 |
| `LUNA_DEMO_DATABASE_URL` | 空 | 访客验收为空。账号验收启用后只填新建测试库 URL。 |
| `LUNA_PROTECTED_DATABASE_IDS` | 空 | 账号验收启用后填全部原生产和其他非 Demo 库的 ID，保存在构建配置中。 |
| 输出 | `dist/` | `dist/` |

在独立仓库使用 `.node-version` 指定的 Node.js 运行 `npm ci` 和 `npm run build -- --mode portfolio-demo`。上传前扫描 `dist/` 中的 HTML、JS、Manifest 和文件名，确认没有真实 Dexie Cloud 数据库地址、`.env`、管理密钥、备份和个人数据。只将 `dist/` 交给 Cloudflare。Pages 的静态 SPA 回退负责深层路由，验收时确认 `/journal` 等路径直接访问及刷新可用。还需核对 `sw.js` 的类型与 revalidation、Manifest、图标和录音响应。

正式部署使用当前 Windows 用户的 Wrangler 4.173.0 OAuth 会话。已有 `account:read`、`user:read`、`pages:write` 和 `offline_access` 权限满足本次需要。首次建项目时，Wrangler 自动转交给 Workers，且没有创建资源。支持的 `--force` 参数关闭了该转交，随后 Pages 项目成功建立。项目无 Git 集成，正式构建已通过 HTTPS 复验。 [Cloudflare Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [SPA 路由](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering) · [Wrangler OAuth](https://developers.cloudflare.com/workers/wrangler/commands/general/#login)

向已存在的项目发布审核通过的访客构建时，核对目标账号、项目名和 `main` 分支后运行以下命令。

```powershell
npx wrangler@4.173.0 pages deploy dist --project-name luna-portfolio-demo --branch main
npx wrangler@4.173.0 pages deployment list --project-name luna-portfolio-demo --environment production --json
```

## 独立 Dexie Cloud 与账号验收

1. 在仓库外新建空目录，从该目录运行 `npx dexie-cloud create`，由管理员在终端完成邮箱 OTP。仅保留新库的专用配置和密钥在该目录，核对新库 ID 与原生产及私有测试库都不同。公开构建只需要 URL。 [Dexie Cloud CLI](https://dexie.org/docs/cloud/cli#create)
2. 在新库的目录里核对当前所选数据库，通过 `npx dexie-cloud whitelist` 查看清单。账号 Preview 只添加经审核的精确 HTTPS Origin，收紧任何多余条目。待账号正式开放获批后才添加正式 Demo Origin。上线前核对 `changes` 记录均归当前用户私有 realm、公共 realm 无业务数据、浏览器使用普通用户令牌。Origin 白名单和站点访问控制不能替代数据库的认证、配额和授权。 [Origin 配置](https://dexie.org/docs/cloud/cli#whitelist) · [Dexie Cloud 私有 realm](https://dexie.org/docs/cloud/access-control)
3. 在受限 Preview 用 `npm run build -- --mode portfolio-demo-cloud` 构建。检查静态产物和浏览器 Network 只指向这一新 Demo 库。用两个不同的专用邮箱测试，手机和电脑分别登录账号 A 并双向新增日志。账号 B 验证看不到 A 的记录。删除 A 后检查双端、重新认证后的数据和 B 的记录，确认旧日志与待同步操作未恢复。验证码在设备上输入，证据中只保留状态与时间。
4. 公布前评估开放注册的 OTP 邮件滥用、批量账号和写入、服务配额耗尽及真实日志存放。当前方案保留公开访客版与受限账号 Preview。若需要公网账号，先确认服务端邀请或注册限制、OTP 和写入额度、滥用监控与停用流程，以及所选套餐，再由项目方批准。预览访问策略只应用于独立 Demo 项目，原站权限及配置不参与。 [Cloudflare Preview 访问控制](https://developers.cloudflare.com/pages/configuration/preview-deployments/#customize-preview-deployments-access) · [Dexie Cloud 套餐](https://dexie.org/pricing)
