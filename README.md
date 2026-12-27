# 升学e网通刷课助手

> 支持一键获取E网通试卷答案并自动填写提交，全部免费 🆓
> 
> 上学时间停止运营，寒暑假才可能继续运营，欢迎志愿者提供脱敏的测试反馈，请勿发送账号密码，欢迎使用邮箱联系我：zz0yy0601@gmail.com
> 
> 使用TG Bot支持自动刷视频，快速刷视频[刷课机器人](https://t.me/ewtkillbot)

![userscript](https://img.shields.io/badge/Tampermonkey-油猴脚本-brightgreen)
![version](https://img.shields.io/badge/version-2.2.1-blue)

---

## 📖 介绍

升学e网通刷课助手是一款 Tampermonkey 油猴脚本，在 E网通（ewt360.com）页面添加可拖动的浮动面板，支持扫描独立试卷、查看参考答案、自动填写客观题和交卷。

**核心功能：**
- 📋 按作业分组显示独立试卷，最多同时发出 5 个扫描请求
- 🎯 支持在作业详情页只扫描当前作业的试卷
- 🤖 查询试卷答案缓存，确认后自动填写提交
- ✅ 交卷前核对已保存的客观题选项
- 📦 试卷列表本地缓存 5 分钟，支持移动端和深色模式

---

## 📥 安装教程

### 第一步：安装 Tampermonkey 浏览器扩展

**Chrome / Edge / 360浏览器 / 搜狗浏览器等：**

1. 打开 [Tampermonkey 官网](https://www.tampermonkey.net/)
2. 点击「下载」按钮，选择你的浏览器
3. 点击「添加扩展程序」完成安装

> ⚠️ 如果无法访问官网，可以在浏览器的扩展商店搜索 "Tampermonkey" 安装。

安装完成后，浏览器右上角会出现 Tampermonkey 的图标 🧩

### 第二步：安装本脚本

1. 点击 [下载升学e网通刷课助手 v2.2.1](https://raw.githubusercontent.com/ZZ0YY/EWT-TOOL/v2.2.1/dist/ewt-paper-helper.user.js)，或打开 [GitHub Releases](https://github.com/ZZ0YY/EWT-TOOL/releases/latest)，点击发布说明中的脚本下载链接。
2. 在 Tampermonkey 中核对作者 **ZZ0YY** 和版本号，点击「安装」或「更新」。若浏览器直接下载文件，请用脚本管理器打开 `ewt-paper-helper.user.js`。
3. 打开管理面板，确认同一脚本只启用一个版本。手机端需使用支持用户脚本的浏览器或扩展。

[Greasy Fork 页面](https://greasyfork.org/zh-CN/scripts/587786-%E5%8D%87%E5%AD%A6e%E7%BD%91%E9%80%9A%E5%88%B7%E8%AF%BE%E5%8A%A9%E6%89%8B-%E6%94%AF%E6%8C%81%E4%B8%80%E9%94%AE%E6%8F%90%E4%BA%A4%E8%AF%95%E5%8D%B7%E5%B9%B6%E5%85%A8%E5%AF%B9-bot%E6%94%AF%E6%8C%81%E4%B8%80%E9%94%AE%E5%88%B7%E8%AF%BE) 可能晚于 GitHub 更新，请核对版本号。

### 第三步：授予权限

安装完成后，脚本会出现在 Tampermonkey 的管理面板中。默认情况下，本脚本需要以下权限：

| 权限 | 用途 |
|------|------|
| `GM_xmlhttpRequest` | 跨域请求 EWT API 和后端接口 |
| `GM_setValue / GM_getValue` | 本地缓存试卷列表和用户设置 |
| `GM_listValues` | 管理缓存数据 |

这些权限在安装时会自动申请，无需手动配置。如果 Tampermonkey 弹窗询问是否允许跨域请求，请选择「允许」。

---

## 🚀 使用指南

### 基本使用

1. 登录 [web.ewt360.com](https://web.ewt360.com) 或 [teacher.ewt360.com](https://teacher.ewt360.com)
2. 点击右下角的蓝色「试卷」按钮打开面板。拖动按钮或标题栏可调整位置，松开后自动保存。手机端面板可上下移动。

### 首次使用

点击「扫描试卷」。查询缓存无需 API Key。需要生成答案时，可通过右上角「设置」填写有读取权限的 Key。Key 仅在当前页面有效，可手动清空或刷新页面清除。

### 刷新试卷列表

点击面板顶部的「刷新试卷」图标。扫描范围取决于当前页面。

- **如果在作业详情页**（URL 包含 `homeworkId`）：只扫描当前作业的试卷
- **在其他页面**：按作业状态扫描，每种状态最多读取 100 份作业

刷新完成后，试卷会按照作业分组展示，点击试卷名称即可查看详情。

### 刷试卷

1. 点击试卷名称查询缓存。若暂无缓存，可以选择「使用当前账号生成答案」。请先阅读确认提示，生成请求最多等待 90 秒。
2. 核对参考答案后，点击「自动填写客观题并交卷」。确认后会覆盖对应的客观题答案。主观题保留平台已保存的内容，未答题留空。
3. 脚本会回读同一份答卷，逐题核对客观题。无法核对或选项不一致时会停止交卷，请先在 EWT 答题页检查保存状态。

> **交卷提醒**：选择「按当前进度交卷」可能提交空白卷，交卷后未必允许补交。共享缓存的答案可能有误，脚本不自动自批，也不保证满分。

---

## ⚠️ 注意事项

### 请求频率与额度

Paper API 按 IP、API Key 和服务并发量限制请求。遇到限流或服务繁忙时，请按面板提示等待后再试。实际额度以服务端配置为准。

### 仅支持独立试卷

本脚本仅识别 contentTypeName 包含「试卷」的任务（独立试卷）。课程讲、视频、FM 打卡等任务不支持。

### 刷课程（视频/FM）请使用 TG 机器人

如果需要刷课程视频或 FM 打卡任务，请使用我们的 TG 机器人：
[刷课机器人](https://t.me/ewtkillbot) — 免费提供刷课服务，支持视频、FM、试卷全自动完成。

**首次使用 EWT Bot**

1. 在 Telegram 私聊 [@ewtkillbot](https://t.me/ewtkillbot)，发送 `/start` 打开主菜单。随时可用 `/menu` 返回，或用 `/help` 查看帮助。
2. 点击「绑定账号」。若提示需要授权或学校审核，请按提示完成验证。主菜单出现「关注频道验证」时，可从这里申请基础权限。
3. 打开「我的账号」，选择已绑定的账号，点击「查询作业进度 / 刷视频」查看视频和打卡任务。具备试卷权限的账号还会显示「刷试卷」。
4. 回到主菜单，点击「任务进度」查看执行记录。需要安排定时任务时，在对应账号下打开「定时设置」。

**免费与积分**：脚本和 TG 机器人均免费。积分仅用于防止滥用，余额不足时可联系作者 ZZ0YY 免费补充，无需付费。

**积分查询**：发送 `/checkin` 签到（按北京时间每天一次），用 `/points` 查看可用积分。同一 Telegram 用户绑定的多个账号共用积分。

> **账号安全**：绑定前请确认你信任机器人运营方。机器人管理员可查看已绑定账号的密码。请勿复用其他平台的密码，也不要在群聊或 GitHub Issues 中公开登录信息。

### 隐私说明

- 扫描作业、保存答案和交卷时，脚本使用当前登录凭据访问 EWT。查询缓存时只向 Paper API 发送试卷编号和可选的 API Key。
- 选择生成答案并确认后，脚本会把作业编号、API Key 和 EWT Token 发送至 `https://ewt-api.540601.xyz`。服务端会用你的账号获取答案，可能产生查看记录或触发账号风控，生成的答案会进入共享缓存。
- 仅在信任服务方时授权。请勿在邮件、截图或 Issues 中附上密码、Cookie、Token 或 API Key。

### 免责声明

本脚本仅供学习交流使用，请勿用于违反学校规定的用途。使用本工具即代表同意合理使用，开发者不对因使用本工具造成的任何后果承担责任。

---

## 🔧 技术架构

```
油猴脚本（浏览器）
├─ EWT API → 扫描作业及独立试卷
├─ Paper API → GET /api/external/v1/cache/{paper_id}
│  └─ 未命中且用户确认生成 → 附加 homework_id，凭据放入请求头
└─ EWT API → 保存客观题 → 回读核对 → 交卷

```

---

## 📦 项目结构

```
EWT-TOOL/
├── src/
│   ├── main.ts                  # 脚本入口
│   ├── utils/
│   │   ├── token.ts             # 从 cookie 提取 EWT token
│   │   └── ewtApi.ts            # GM_xmlhttpRequest 封装
│   ├── services/
│   │   ├── paperScanner.ts      # EWT API 作业/试卷扫描
│   │   ├── concurrency.ts       # 扫描并发控制
│   │   ├── paperApi.ts          # 缓存查询与答案生成
│   │   └── paperFiller.ts       # 保存、回读与交卷
│   ├── components/
│   │   ├── drag.ts              # 拖动与位置记忆
│   │   ├── icons.ts             # SVG 图标
│   │   ├── panel.css            # 面板样式
│   │   └── SidePanel.ts         # 试卷面板
│   └── types/
│       └── index.ts             # 类型定义
├── dist/
│   └── ewt-paper-helper.user.js # 构建产物（安装此文件）
├── vite.config.ts
└── package.json
```

---

## 🛠️ 自行构建

建议使用 Node.js 24 和 npm。

```bash
git clone https://github.com/ZZ0YY/EWT-TOOL.git
cd EWT-TOOL
npm ci
npm test
npm run build
```

构建产物在 `dist/ewt-paper-helper.user.js`。

---

## 📄 许可证

当前 `package.json` 和脚本元数据均标注为 ISC。

---

## 💬 联系方式

**v2.3.0 起如何反馈错误**：打开面板底部的「错误日志」，核对内容后点击「复制错误报告」。选择 GitHub Issues（公开）或邮件反馈，粘贴报告并说明报错前的操作。脚本在本地保留最近 50 条错误，可随时清空，不会自动发送。请勿附上密码、Token 或 API Key。

- 作者：ZZ0YY · [免费补充积分、申请 API Key 或反馈问题](mailto:zz0yy0601@gmail.com)
- TG 机器人：[TG机器人](https://t.me/ewtkillbot)
- GitHub Issues：[提交反馈](https://github.com/ZZ0YY/EWT-TOOL/issues)
