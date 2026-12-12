# Luna 2.9.2 公开检查清单

## 源码与发布

- [x] 检查当前源码、待推送历史、Git 身份、构建产物、截图和媒体元数据。
- [x] README 标明独立在线 Demo 的实际状态，并使用相对路径引用八张已审核截图。
- [x] 核对 `v2.9.2` 注释标签所指提交，确认 Private 仓库中的 Release 已发布。 [GitHub Release](https://github.com/UQSSM/luna-portfolio-showcase/releases/tag/v2.9.2)
- [x] 确认发布提交的远端 CI 通过并保存运行地址。 [GitHub Actions](https://github.com/UQSSM/luna-portfolio-showcase/actions/runs/48967258903)
- [ ] 公开前复查仓库最新提交、Release 附件及公开可见的运行日志。
- [ ] 发布人确认素材使用许可和署名。核对 CC0 录音、城市照片、生成素材和截图的来源，保留软件、字体和图标的许可证。 [素材授权登记](ASSET_LICENSES.md)

## 公开访客 Demo

- [ ] 在新的 Cloudflare Pages 项目和独立 HTTPS origin 部署 `portfolio-demo` 构建。
- [ ] 在全新的浏览器配置中验证 GET、直接打开应用路由、Service Worker、PWA 安装与离线回访。
- [ ] 从欢迎页进入 Demo，检查 14 天合成记录、混音、日志、洞察及退出后的访客工作区。
- [ ] 检查线上 JS 和浏览器网络记录，确认没有连接云数据库，且页面无法提交邮箱或 OTP。
- [ ] 将通过验收的独立 HTTPS 地址写入 README。

## 如果公开 Demo 开启账号

- [ ] 用邮箱验证创建全新的 Dexie Cloud 数据库，并核对其 ID 与现有数据库不同。 [部署指南](USER_AND_DEPLOYMENT_GUIDE.md#optional-cloud-accounts-for-the-portfolio-demo)
- [ ] 在单独预览中设置专用 Demo 地址及受保护数据库 ID，确认构建只包含独立 Demo 地址。
- [ ] 使用一次性账号验收 OTP、会话退出、跨设备同步、账号间数据隔离和删除流程。
- [ ] 审核隐私说明与素材授权后，由项目所有者批准公开注册。

## 人工改为 Public

项目所有者确认以上适用项后，打开 GitHub 仓库的 **Settings → General → Danger Zone → Change repository visibility**，选择 **Public** 并按提示确认。从未登录窗口验收 README、截图、Release 和经确认的 Demo 链接。 [GitHub 可见性文档](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
