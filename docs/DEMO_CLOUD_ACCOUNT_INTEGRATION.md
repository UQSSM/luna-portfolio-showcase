# Luna 2.9.2 独立数据库与账号接入报告

本报告记录 `UQSSM/luna-portfolio-showcase` 的独立云库接入与本地验证。项目方随后确认五项本地人工验收全部通过。账号版已发布，真实手机与电脑的线上双向同步待验收。 [账号版生产部署报告](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md) · [访客版历史部署记录](DEMO_ACCEPTANCE_REPORT.md)

## 数据库与 Origin

| 检查项 | 结果 |
| --- | --- |
| 建库 | 管理员已在本机终端完成建库 OTP。已确认独立目录包含两个新建的凭证文件，并用该目录中的 CLI 配置成功访问新库白名单。 |
| 新数据库 URL | `https://z4kr77ui8.dexie.cloud`。此地址是公开的客户端连接配置。 |
| 原库隔离 | 原项目 `.env.local` 与 `dexie-cloud.json` 在本地比对后确认指向同一原库，新库 ID 与之不同。浏览器验收只允许连接新库。未读取、修改或删除原库数据。 |
| 白名单 | CLI 回读恰好包含 `https://luna-portfolio-demo.pages.dev` 与 `http://localhost:3000`。端口来自项目使用指南，并由实际运行的 Vite 地址确认。 |

`dexie-cloud.json` 与 `dexie-cloud.key` 保留在仓库外的本机管理凭证目录，由 Dexie Cloud CLI 使用。 [Dexie Cloud 建库与白名单](https://dexie.org/docs/cloud/cli) · [本地运行约定](USER_AND_DEPLOYMENT_GUIDE.md#run-locally)

## 账号实现与环境配置

- 独立仓库已保留原版邮箱 OTP 界面、账号状态、登录和退出、自动同步及二次确认删号功能。相关云端实现和两个账户组件已与原仓库逐文件比较，忽略行尾格式后代码一致。无需替换 UI 或数据模型。 [账号界面](../src/cloud/AccountCard.tsx) · [删号界面](../src/cloud/AccountDeletionCard.tsx)
- `portfolio-demo` 将 `VITE_DEXIE_CLOUD_DATABASE_URL` 固定为空。Provider 仅在 URL 有效时创建云控制器。`portfolio-demo-cloud` 使用 `LUNA_DEMO_DATABASE_URL` 和 `LUNA_PROTECTED_DATABASE_IDS` 验证部署目标，再将新库 URL 注入现有客户端变量。受保护 ID 只用于构建检查。 [Vite 配置](../vite.config.ts) · [云端 Provider](../src/cloud/CloudAccountProvider.tsx)
- 访客日志留在本地 IndexedDB，合成 Demo 数据留在内存。登录后工作区按数据库 URL 和用户 ID 分区，云 `changes` 表的同步读写要求 `owner` 和 `realmId` 均匹配当前用户。删除请求以当前登录用户令牌发送到配置库，只在云端确认后清理该账号的本地分区。 [传输与 OTP](../src/cloud/transport.ts) · [同步控制器](../src/cloud/controller.ts) · [删除请求](../src/cloud/accountDeletion.ts) · [Dexie 私有 Realm](https://dexie.org/docs/cloud/access-control)
- Git 忽略检查覆盖 `.env.local`、`.env.production.local`、`.env.portfolio-demo-cloud.local`、`dexie-cloud.json`、`dexie-cloud.key` 与其他 `*.key`。匹配的已跟踪文件只有空值模板 `.env.example`。独立仓库的 `.env.portfolio-demo-cloud.local` 仅保存公开的新库 URL 和构建期使用的受保护 ID，管理密钥仍在仓库外。 [忽略规则](../.gitignore)

## 自动化与人工验收

| 项目 | 结果 |
| --- | --- |
| 固定工具链 | Node.js 24.22.3，按锁文件执行 `npm ci` 成功。 |
| TypeScript | 通过。 |
| Vitest | 22 个文件，159/159 通过，包含模拟 OTP、同步和删除。 |
| Playwright | 76/76 通过，使用项目固定 Node.js 版本和 Edge Chromium。 |
| 默认与访客生产构建 | `npm run build` 与 `portfolio-demo` 模式通过。访客模式构建时使用合成的继承数据库地址，产物扫描确认未包含任何托管 Dexie Cloud 主机。 |
| 账号界面浏览器检查 | 全新 Edge 会话确认邮箱表单和发送验证码按钮可用，访客首页和日志页正常。新库的匿名 `POST /sync` 返回 HTTP 200。未提交邮箱、发送 OTP 或执行真实删号。 |
| 账号生产构建 | 使用 Node.js 24.22.3 执行 `npm run build -- --mode portfolio-demo-cloud`，构建和 TypeScript 检查通过。`dist/` 的 82 个文件中只找到新库这一 Dexie Cloud 地址，未发现受保护 ID、凭证文件或凭证格式匹配。 |
| 本地接入阶段的线上检查 | 当时的正式首页返回 HTTP 200，入口 HTML 与既有访客产物 SHA-256 一致。 |
| 本地人工验收 | 账号版服务已启动，首次访问返回 HTTP 200。 [打开本地验收环境](http://localhost:3000/) |

人工验收请在全新浏览器配置或隐私窗口中使用专用测试邮箱，检查首次 OTP 登录、创建合成日志、退出及重登后的持久化。若该设备曾用同一个 `localhost:3000` Origin 运行旧版，原浏览器环境可能保留旧访客记录，首次登录可能认领这些记录。用两个独立测试账号检查数据隔离，删除操作只对一次性账号执行，随后检查重登的数据状态。手机上的 `localhost` 指向手机自身，无法访问电脑回环地址。手机与电脑双向同步留待可从两台设备访问的获批 HTTPS 环境验收。

## 文件清单与待办

- 本轮新增并更新 `docs/DEMO_CLOUD_ACCOUNT_INTEGRATION.md`，添加 Git 忽略的 `.env.portfolio-demo-cloud.local`，生成本地账号产物 `dist/`。README 和两份访客部署报告是工作区已有改动。
- 项目方已确认本地真实邮箱 OTP、访客模式、日志同步、退出重登后的持久化和专用测试账号删除检查通过。此后，项目方已完成正式站跨设备双向同步等六项检查。 [正式站验收](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md#正式站实机验收)
- 本地接入阶段未执行生产部署、Git push 或可见性变更。下一阶段的发布与验证见 [账号版生产部署报告](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md)。
