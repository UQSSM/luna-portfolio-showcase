# Luna 2.9.2 发布验收

## 本轮自动化验证

| 检查 | 结果 |
| --- | --- |
| 锁定依赖安装 | `npm ci` 成功。包与锁文件均为 2.9.2，依赖版本沿用现有锁文件。 |
| TypeScript | 项目固定的 Node.js 24.22.3 下通过。 |
| Vitest | 22 个文件、159 项测试全部通过。 |
| Playwright | 本地 Chromium 版 Edge 通过 76/76，包含原基线 75 项与新增的访客构建数据库隔离回归测试。 |
| Vite 生产构建 | 普通构建及 `portfolio-demo` 访客构建成功。 |
| Demo 构建隔离 | 用合成 URL 验证访客构建忽略继承地址、可选云端构建拒绝空配置和受保护 ID、有效配置只打包独立 Demo 地址。 |
| GitHub Actions | 发布提交的 `validate` Job 完成并成功。Chromium 76/76，生产访客构建成功。 [远端运行记录](https://github.com/UQSSM/luna-portfolio-showcase/actions/runs/48967258903) |

本机默认 Node.js 26.14.0 下 Vitest 的浏览器存储相关测试失败。使用项目固定的 Node.js 24.22.3 复验全部通过。CI 从 `.node-version` 获取同一版本。

## 人工验收

项目方已确认手机 PWA 安装和账号之间的数据隔离通过。独立账号版上线后，项目方在正式 HTTPS 实机验收 **6/6**。真实邮箱验证码登录、电脑到手机与手机到电脑的两次日志同步、刷新持久化、退出后重登、账号删除均通过。 [正式站验收](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md#正式站实机验收)

## 独立 Demo 验收范围

Cloudflare Pages Production 已部署独立账号版，账号同步使用独立 Dexie Cloud 实例。用户可在正式站直接体验 14 天合成日志与洞察。CI 保留无云账号的访客构建验证。 [正式 Demo](https://luna-portfolio-demo.pages.dev/) · [部署记录](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md) · [部署指南](USER_AND_DEPLOYMENT_GUIDE.md#deploy)
