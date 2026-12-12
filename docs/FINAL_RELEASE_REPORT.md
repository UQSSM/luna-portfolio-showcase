# Luna 2.9.2 最终发布报告

验收日期为 2026-12-12（北京时间）。

## 发布状态

| 项目 | 状态 |
| --- | --- |
| GitHub 仓库 | [UQSSM/luna-portfolio-showcase](https://github.com/UQSSM/luna-portfolio-showcase) 已创建，Private。 |
| 分支、发布 SHA 与标签 | `main`，`v2.9.2` 待远端 CI 确认。 |
| GitHub Release | 待发布。 |
| GitHub Actions | 已配置固定 Node、锁定依赖、TypeScript、Vitest、Playwright 和访客构建。待远端运行证据。 |
| 公共 Demo | 独立 HTTPS 站点尚未部署，暂时无体验地址。 |
| 云端 Demo | 独立账号构建及配置校验已就绪，数据库尚未开通或完成真实账号验收。 |

## 安全与隐私审计

- 按 Git 跟踪文件、提交元数据、文本与构建内容扫描凭证格式、具体 Dexie Cloud 主机、邮箱、用户目录和敏感文件名。按文件类型检查截图、图像和音频。待发布内容未发现真实凭证、私用邮箱、用户日志、数据库导出或浏览器登录状态。
- 媒体包括 12 张 PNG、23 张 WebP 和 11 段 MP3。八张作品集截图经目视检查，日志和洞察来自合成数据。未发现 EXIF、GPS 或 XMP，MP3 标签检查发现编码器标记。软件许可证中的公开署名和联系方式按授权保留。 [素材登记](ASSET_LICENSES.md)
- 新增环境配置、私钥、Playwright 登录状态、浏览器目录以及备份和导出文件的忽略规则。发布前 npm registry 查询报告锁定依赖的已知漏洞数为 0。
- 原始 README 中的正式站和历史预览均经 HTTPS GET 返回 200，入口 JS 均有具体 Dexie Cloud 主机。二者已从 README 的体验入口移除。站点抽查读取了 HTML 与静态脚本。

## 数据隔离

访客记录在本站 origin 的 IndexedDB 中。内置 Demo 将预置的 14 天合成数据和样例编辑保存在内存中。云账号通过 OTP 登录，按配置的数据库 URL 和已验证的账号范围管理独立副本与待同步数据。账号删除要求当前登录身份并在服务器确认后清理对应本地空间。

`portfolio-demo` 忽略继承的云地址并禁用账号连接。`portfolio-demo-cloud` 要求专用 URL 和受保护 ID 清单，拒绝复用受保护的数据库。合成配置已用于构建验证。独立数据库开通需要项目方完成提供商的邮箱验证。独立站点需在单独 Cloudflare Pages 项目部署并验收。 [操作指南](USER_AND_DEPLOYMENT_GUIDE.md#deploy)

## 验收与作品集

TypeScript、Vitest 159/159、Playwright 76/76 和 Vite 生产构建已通过。README 中英文介绍、八张截图、双语案例、作品集文案、演示脚本和发布验收均已更新。 [发布验收](RELEASE_VALIDATION.md)

人工确认素材和适用的部署事项后，项目所有者可在 GitHub 的 **Settings → General → Danger Zone → Change repository visibility** 切换为 Public。 [公开检查清单](PUBLICATION_CHECKLIST.md)
