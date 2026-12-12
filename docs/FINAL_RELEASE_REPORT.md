# Luna 2.9.2 最终发布报告

验收日期为 2026-12-12（北京时间）。

## 发布状态

| 项目 | 状态 |
| --- | --- |
| GitHub 仓库 | [UQSSM/luna-portfolio-showcase](https://github.com/UQSSM/luna-portfolio-showcase) 已创建，Private。 |
| 分支、发布 SHA 与标签 | `main`。注释标签 `v2.9.2` 指向 `b3b265247d176631552bf1a2fe9506fc72ceb944`。 |
| GitHub Release | [Luna 2.9.2](https://github.com/UQSSM/luna-portfolio-showcase/releases/tag/v2.9.2) 已发布至 Private 仓库。 |
| GitHub Actions | `validate` Job 成功。锁定依赖安装、TypeScript、Vitest、Playwright Chromium 76/76 和访客生产构建均通过。 [发布提交的 CI 运行](https://github.com/UQSSM/luna-portfolio-showcase/actions/runs/48967258903) |
| 公共 Demo | 独立 HTTPS 站点尚未部署，暂时无体验地址。 |
| 云端 Demo | 独立账号构建及配置校验已就绪，数据库尚未开通或完成真实账号验收。 |

## 安全与隐私审计

- 按 Git 跟踪文件、提交元数据、文本与构建内容扫描凭证格式、具体 Dexie Cloud 主机、邮箱、用户目录和敏感文件名。按文件类型检查截图、图像和音频。待发布内容未发现真实凭证、私用邮箱、用户日志、数据库导出或浏览器登录状态。
- 媒体包括 12 张 PNG、23 张 WebP 和 11 段 MP3。八张作品集截图经目视检查，日志和洞察来自合成数据。未发现 EXIF、GPS 或 XMP，MP3 标签检查发现编码器标记。软件许可证中的公开署名和联系方式按授权保留。 [素材登记](ASSET_LICENSES.md)
- 新增环境配置、私钥、Playwright 登录状态、浏览器目录以及备份和导出文件的忽略规则。发布前 npm registry 查询报告锁定依赖的已知漏洞数为 0。
- 原始 README 中的正式站和历史预览均经 HTTPS GET 返回 200。两者的入口 JS 所用 Dexie Cloud 地址均与原项目当前本地账号配置一致。仅比对 HTML、静态脚本和本地配置。首次推送前整理了独立仓库的未发布历史，移除两个旧站点的链接。
- Git 作者、提交者与标签创建者均使用 UQSSM 的 GitHub noreply 邮箱。Git HTTPS 连接超时后，使用已授权的 GitHub Git Database API 将原样的源码树快进至 Private `main`，并比对了本地与远端 Git 树哈希。

## 数据隔离

访客记录在本站 origin 的 IndexedDB 中。内置 Demo 将预置的 14 天合成数据和样例编辑保存在内存中。云账号通过 OTP 登录，按配置的数据库 URL 和已验证的账号范围管理独立副本与待同步数据。账号删除要求当前登录身份并在服务器确认后清理对应本地空间。

`portfolio-demo` 忽略继承的云地址并禁用账号连接。`portfolio-demo-cloud` 要求专用 URL 和受保护 ID 清单，拒绝复用受保护的数据库。构建验证使用合成配置。独立数据库开通需要项目方完成提供商的邮箱验证。当前环境缺少独立 Cloudflare Pages 项目的部署授权，待项目方在单独项目中部署并验收。 [操作指南](USER_AND_DEPLOYMENT_GUIDE.md#deploy)

## 验收与作品集

TypeScript、Vitest 159/159、Playwright 76/76 和 Vite 生产构建已在项目固定的 Node.js 24.22.3 下通过。本地浏览器套件使用 Chromium 版 Edge 158。已核对构建清单、Service Worker、静态资产和音频内容哈希，以及八张截图的相对路径。README 中英文介绍、双语案例、作品集文案、演示脚本和发布验收均已更新。 [发布验收](RELEASE_VALIDATION.md)

本机默认 Node.js 26.14.0 曾触发 Vitest 存储兼容问题。生产构建有 Zod 注释与入口包大小警告，产物仍成功生成。

## 公开前待办

1. 项目所有者确认待公开的素材与授权，保留现有署名和许可说明。
2. 在独立 Cloudflare Pages 项目部署访客构建，验收 HTTPS、路由、离线和云请求，再把经验证的地址写入 README。
3. 如需在 Demo 开放账号，用 Dexie Cloud 邮箱验证创建新数据库。在独立预览用一次性账号完成 OTP、同步、数据隔离和删除验收。
4. 人工确认适用的发布项后，项目所有者在 GitHub 的 **Settings → General → Danger Zone → Change repository visibility** 选择 **Public**，并从未登录窗口复查。 [公开检查清单](PUBLICATION_CHECKLIST.md)
