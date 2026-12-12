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

## 此前人工验收

项目方已验证手机 PWA 安装、真实邮箱验证码登录、登录与退出、手机与电脑双向同步、新建日志跨设备同步、历史日志持久化，以及账号和关联数据删除。本轮沿用既有验收记录。

## 独立 Demo 验收范围

独立访客构建可展示预置 14 天合成日志与洞察。独立 Dexie Cloud 实例、独立 HTTPS 站点和真实邮箱的 Demo 环境验收待完成。 [最终报告](FINAL_RELEASE_REPORT.md) · [部署指南](USER_AND_DEPLOYMENT_GUIDE.md#deploy)
