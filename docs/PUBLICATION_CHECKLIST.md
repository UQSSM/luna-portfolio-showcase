# Luna 2.9.2 求职展示检查清单

[正式 Demo](https://luna-portfolio-demo.pages.dev/) · [发布验收](RELEASE_VALIDATION.md) · [截图与验收证据](portfolio/PORTFOLIO_COPY.md#截图与验收证据)

## 正式站与发布证据

- [x] GitHub 展示仓库仍为 Private。Cloudflare Pages 上的 2.9.2 独立账号 Demo 已上线。
- [x] 核对发布提交和文档收尾基线 `9ed24b0` 的 GitHub Actions 完整任务日志。两次均显示 Vitest 159/159、Playwright 76/76 和访客生产构建成功。
- [x] 记录项目方的正式站实机验收 6/6，包括真实邮箱 OTP、两次相反方向的同步、刷新、重登与账号删除。 [正式站验收](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md#正式站实机验收)

## 本地安全审计

- [x] 检查工作区、三个可达提交与 Git 身份。首个提交的本地文件树对象缺失，改用 GitHub 读取该提交的文件记录、README 和 diff。其余两个提交检查本地文件树。
- [x] 检查空白环境模板、已忽略的本地账号构建配置与凭证文件忽略规则。工作区未发现 Dexie Cloud 管理密钥或管理配置文件。生产构建仅包含独立 Demo 的数据库主机，受保护数据库 ID 未进入产物。 [Dexie Cloud 配置说明](https://dexie.org/docs/cloud/cli)
- [x] 检查 `dist/` 的 82 个文件。线上 82 个文件均与本地生产产物逐字节一致，七条主路由均返回 HTTP 200。公开静态文件与 `public/` 逐字节一致，产物无 source map。扫描与审阅范围内未发现项目方的真实邮箱、验证码、OAuth token、Client Secret、管理密钥、私人日志或数据库备份。许可证保留依赖作者公开署名与联系方式。产物含 Dexie 依赖的调试调用，本次检查未发现其中固化了私人值。
- [x] 在账号接入报告移除具体的本机凭证目录路径。已忽略的 Playwright 调试输出中仍有本机路径，保留为本地排查材料，求职材料只采用清理过的结果与实拍画面。
- [x] 目视检查八张作品集截图与公开图像。PNG/WebP 检查未见 EXIF、GPS 或 XMP，11 段 MP3 的 ID3 标签仅有编码器标记。音频核查涵盖元数据、来源记录和文件一致性。 [素材来源](ASSET_LICENSES.md)

## 展示前人工审核

- [ ] 核对个人项目周期和职责表述，选择适合投递岗位的简历版本。 [中文简历要点](portfolio/RESUME_BULLETS.zh-CN.md)
- [x] 整合六张真实截图。新增图片通过目视与元数据检查，保留原始尺寸和画质。Android 画面分别标为安装提示与浏览器首页。 [截图清单](portfolio/PORTFOLIO_COPY.md#截图与验收证据)
- [x] 记录项目方对账号隔离和手机 PWA 安装的补充确认。双向同步沿用正式站人工验收结果。 [正式站验收](DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md#正式站实机验收)
- [ ] 对外使用截图、案例与正式 Demo。确认素材使用许可和署名。 [素材授权登记](ASSET_LICENSES.md)
