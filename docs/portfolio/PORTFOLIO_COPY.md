# Luna 2.9.2 作品集文案

[正式 Demo](https://luna-portfolio-demo.pages.dev/) · [中文案例](CASE_STUDY.zh-CN.md) · [English case study](CASE_STUDY.en.md) · [中文简历要点](RESUME_BULLETS.zh-CN.md) · [视频脚本](DEMO_VIDEO_SCRIPT.md)

## 作品集卡片

**中文标题**　Luna｜睡前放松与睡眠日志

**一句话**　混合环境声、设置睡眠定时，用一份轻量日志回顾睡眠质量与专注。

**约 100 字**　Luna 是一款面向学生和希望建立睡前放松习惯的用户的 PWA。它把环境音混音、呼吸练习、睡眠日志和趋势结合在一个应用中。可先以访客身份使用，也可通过邮箱验证码登录，把记录同步到手机和电脑。我负责产品规划、交互评审与交付验收，使用 Codex 辅助开发、测试和排查。

**English title**　Luna | Wind-down audio and sleep journaling

**One line**　Mix ambient sounds, set a sleep timer and revisit your sleep quality and focus in a lightweight journal.

**Portfolio summary**　Luna is an installable web app for students and anyone building a wind-down routine. It combines ambient mixing, guided breathing, sleep journaling and personal trends. Guests can start with local data, and email-code sign-in enables sync across desktop and phone. I owned product planning, interaction reviews and release acceptance, with Codex assistance for implementation, testing and troubleshooting.

## 作品集长文案

睡前使用 Luna 时，可以从推荐混音或呼吸引导直接开始。用户能组合最多四轨环境声，单独调节音量，并通过跨页播放器启动睡眠定时淡出。日志支持补记与编辑，趋势将睡眠质量和专注分开呈现。访客记录保留在本机，有跨设备使用需求时可以用邮箱验证码登录。正式 Demo 提供 14 天合成记录，便于先体验产品流程。

我负责产品定位、功能取舍、交互评审、版本推进与人工验收，并用 Codex 辅助实现、测试和问题排查。2.9.2 独立账号版已上线 Cloudflare Pages Production。Vitest 159/159、Playwright 76/76、正式站实机 6/6，覆盖真实邮箱验证码、电脑与手机双向同步、刷新、退出后重登和账号删除。 [验收记录](../RELEASE_VALIDATION.md)

## English résumé

**Luna | Product Lead, Personal PWA**

- Defined the priorities and acceptance criteria for a local-first wind-down PWA with multitrack ambient audio, guided breathing, a sleep journal and personal trends.
- Led interaction reviews and release acceptance for the standalone account-enabled demo, using Codex to assist with implementation, tests and troubleshooting.
- Delivered 2.9.2 to Cloudflare Pages. Release evidence includes 159/159 Vitest tests, 76/76 Playwright tests and 6/6 live manual checks covering real email OTP, bidirectional sync, persistence, re-login and deletion.

## 面试介绍

**约 1 分钟。** Luna 是我负责的个人产品项目。用户可以在睡前开启环境音或呼吸练习，需要时记下睡眠质量与专注感受，再回顾自己的趋势。我把访客使用和账号同步做成两个入口，让第一次体验尽量简单，也让需要换设备的人能续上记录。我负责需求、取舍、交互评审和验收。实现过程中我用 Codex 协助开发和测试。正式版上线后，我用电脑与手机验证了真实邮箱 OTP、双向同步、刷新、重登和删除，人工验收 6/6。

**约 3 分钟。** 先讲目标场景和优先级（45 秒），再操作混音、定时与日志（45 秒）。用同步和环境隔离说明遇到的问题和验证方法（45 秒），最后交代个人职责、AI 辅助范围以及后续可做的首次使用验证（45 秒）。

## 截图与验收证据

截图来自实际产品界面。新增四张桌面图和两张 Android 实拍图，分别展示声音探索、账号入口与手机体验。现有首页、混音器、日志和趋势图可继续用于展示。

| 画面 | 分辨率 | 展示说明 |
| --- | --- | --- |
| [桌面首页](assets/01-home-desktop.png) · [呼吸练习](assets/03-relax.png) | 各 1440 × 960 | 产品定位、主导航及呼吸练习。 |
| [声音页上的混音器](assets/04-sound-mixer.png) | 1440 × 960 | 两条音轨及独立音量。背景声音库被弹层覆盖。 |
| [睡眠日志](assets/05-journal.png) · [洞察](assets/06-insights.png) | 各 1440 × 960 | 合成日志、历史列表和两条趋势序列。 |
| [设置](assets/07-settings.png) | 1440 × 960 | 账号与云同步入口及其他偏好。 |
| [原有手机首页](assets/02-home-mobile.png) · [应用内 PWA 安装指引](assets/08-pwa-mobile.png) | 各 393 × 852 | 窄屏布局、底部导航与文内安装指引。 |
| [声音探索上半部分](assets/sound-exploration-desktop-top.png) · [声音库下半部分](assets/sound-exploration-desktop-library.png) | 各 2048 × 1024 | 精选混音、搜索与分类筛选，以及试听、收藏与添加音轨。 |
| [欢迎页与登录入口](assets/account-login-welcome-desktop.png) · [邮箱 OTP 空表单](assets/account-email-otp-desktop.png) | 各 2048 × 1024 | 访客、样例及账号入口，以及发送验证码前的邮箱表单。 |
| [Android PWA 安装提示](assets/pwa-install-prompt-mobile.jpg) · [Android 浏览器首页](assets/mobile-homepage-browser-view.jpg) | 各 942 × 2048 | 浏览器安装提示与手机首页的响应式布局。 |

屏幕截图记录声音页、访客与账号入口、Android 安装提示及手机浏览器布局。正式站既有人工验收记录了电脑新增日志后手机读取、手机新增日志后电脑读取、刷新与重登后数据保留，以及邮箱 OTP 和账号删除。项目方另确认账号数据隔离和手机 PWA 安装通过。 [正式站验收](../DEMO_CLOUD_PRODUCTION_DEPLOYMENT.md#正式站实机验收)
