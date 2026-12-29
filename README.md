# 打卡日历 · Checkin Calendar

一个只存在你手机里的习惯打卡 PWA：今日倒计时、月历打卡、重复计划、连续天数统计，以及「备份码 / 邮件 / `.json`」三种本地备份与恢复方式。

- **PWA**：可添加到 iPhone 主屏幕，全屏体验、离线可用，无需 App Store。
- **纯本地**：没有账号、没有后端、没有埋点，数据只保存在浏览器 `localStorage`。
- **零运行时依赖**：Vite + TypeScript 原生 DOM，无框架、无第三方运行时库。

![首页 · 今天](docs/design/screen1.png)

---

## 功能

### 今天

- **今日倒计时**：到当日 24:00 的 `时:分:秒`，每秒跳动；午夜自动刷新日期与今日计划，回到前台时自动校正。
  - 进度条方向：**已经过去的时间为空（只留淡色轨道），还没过的时间在右侧填充**，底部文案「今天已过 52% · 还剩 48%」。
  - 背景可自定义（6 组预设 + 任意取色），文字与进度条根据背景明暗自动切换深浅配色。
- **月历**：
  - 完成日 = 绿色圆底白色 ✓；部分完成 = 数字下方绿点；今天 = 绿色圆环；过去未完成 = 深灰数字；未来 = 浅灰数字；
  - 标题显示「本月 N 天」，支持上一月 / 下一月 / 回到今天；
  - 点击今天或过去日期打开当天打卡弹层，列出当天按重复规则应打卡的计划，点一下即可补卡或取消补卡（任意过去日期都可补，不限计划创建日；未来日期不可点；当天不匹配重复规则时提示没有需要打卡的计划）。
- **漏打卡提醒**：昨天有应打卡但没打卡的计划时，月历下方出现「昨天有 N 项忘记打卡 · 去补卡」入口，点开直接补卡；没有漏打不显示。
- **今日计划**：点卡片即可打卡 / 取消，已完成显示绿底 ✓。

### 计划

- 计划卡片列表：emoji、名称、连续天数 / 本月完成、本周 7 天圆点状态，点进详情。
- 计划详情：emoji 与名称、重复频率、已坚持天数、连续打卡 / 本月完成 / 累计天数、单项月历（可切月，点击今天或过去符合重复规则的日期可打卡 / 补卡 / 取消，不限计划创建日；不符合重复规则或未来日期不可点）。
- 新建 / 编辑计划：计划名、18 个 emoji、重复频率（每天 / 工作日 / 自定义周一~周日）、5 个主题色；编辑页可删除计划（二次确认，同时清除其打卡记录）。

### 我的

- 上次备份时间与状态（未备份 / 已是最新 / 已超 14 天）。
- 备份邮箱设置、备份到邮箱（`mailto:` 调起系统邮件草稿）、复制备份码、导出 `.json`。
- 数据恢复：粘贴备份码或整封备份邮件 / 选择 `.json` 文件 → 解析预览 → 覆盖导入（二次确认）或合并导入；支持 `#import=<备份码>` 一键恢复链接。
- 倒计时卡片背景设置（实时预览 + 6 组预设 + 自定义取色 + 恢复默认）。
- 关于：版本、GitHub 仓库、隐私说明。
- 有数据但从未备份、或超过 14 天未备份时，底部「我的」标签显示红点提醒。

---

## 界面预览

> 以下为设计稿（`docs/design/`），与实现保持一致。设计总览见 [proposal.html](docs/design/proposal.html)。

| 今天 | 计划 | 计划详情 |
| --- | --- | --- |
| ![今天](docs/design/screen1.png) | ![计划](docs/design/screen2.png) | ![详情](docs/design/screen3.png) |

| 新建计划 | 我的 · 备份 | 数据恢复 |
| --- | --- | --- |
| ![新建](docs/design/screen4.png) | ![我的](docs/design/screen5.png) | ![恢复](docs/design/screen6.png) |

| 备份邮件 | 倒计时背景 |
| --- | --- |
| ![邮件](docs/design/screen7.png) | ![背景](docs/design/screen8.png) |

---

## 技术栈

- [Vite](https://vite.dev/) + [TypeScript](https://www.typescriptlang.org/)（strict），原生 DOM 渲染，无前端框架、运行时零依赖
- [Vitest](https://vitest.dev/) 单元测试（日期、统计、存储、备份编解码、邮件生成、倒计时）
- Hash 路由（`#/today`、`#/plans`、`#/plan/:id`、`#/new`、`#/edit/:id`、`#/me`、`#/me/countdown-bg`、`#/restore`、`#/restore/file`）
- PWA：`manifest.webmanifest` + Service Worker（应用外壳与构建产物预缓存，页面导航缓存优先并后台刷新，静态资源 cache-first）
- GitHub Actions：CI（类型检查 + 单测 + 构建）与 GitHub Pages 自动部署

## 本地开发

要求 Node.js 20.19+（推荐 22 LTS）。

```bash
npm install
npm run dev        # 启动开发服务器
npm run typecheck  # 仅 TypeScript 类型检查
npm test           # 运行单元测试
npm run build      # 类型检查 + 构建到 dist/
npm run preview    # 本地预览生产构建
```

## 在线地址与源码

- 在线使用：<https://checkin-calendar.netlify.app>（HTTPS、离线可用，iPhone Safari 打开后添加到主屏幕即可）
- 源码仓库：<https://github.com/HonestyBrave/checkin-calendar>

## 部署到 GitHub Pages

仓库已内置 [deploy.yml](.github/workflows/deploy.yml)，推送到 `main` 或手动触发即可自动发布 `dist/`。

1. 把本项目推送到 GitHub 仓库 `main` 分支（本仓库：<https://github.com/HonestyBrave/checkin-calendar>）；
2. 打开仓库 **Settings → Pages → Build and deployment**，将 **Source** 设为 **GitHub Actions**；
3. 推送代码，或在 **Actions → Deploy to GitHub Pages → Run workflow** 手动触发；
4. 部署完成后访问 `https://honestybrave.github.io/checkin-calendar/`（Fork 后替换为你自己的用户名和仓库名）。

说明：

- `vite.config.ts` 中 `base: './'`，路由使用 hash，因此部署在 `用户名.github.io/仓库名/` 这类子路径下无需额外配置；
- 「关于 → GitHub」跳转的地址在 [src/config.ts](src/config.ts) 的 `REPO_URL`，已指向本仓库；
- 更新应用：把新代码推到 `main` 等待部署完成，iPhone 上联网打开一次即可拿到新版本（Service Worker 会自动更新缓存）。

## 在 iPhone 上安装（添加到主屏幕）

1. 用 iPhone 自带的 **Safari** 打开部署地址（例如 `https://checkin-calendar.netlify.app/` 或 `https://honestybrave.github.io/checkin-calendar/`）；
2. 点击底部工具栏的 **分享** 按钮 → 选择 **添加到主屏幕** → 确认名称为「打卡日历」→ 点击 **添加**；
3. 从主屏幕图标启动，即为全屏、无地址栏的 App 体验；
4. **首次打开后资源会自动缓存**，之后断网也能正常使用（倒计时、打卡、月历、备份码全部离线可用）；
5. 更新后首次联网打开会自动获取新版本。

> **重要**：iOS 上「主屏幕 App」与「Safari 标签页」的本地存储彼此独立。请固定从主屏幕图标使用，不要混用两边；换手机、清除网站数据或卸载图标都会清空数据，请定期在「我的」里备份（详见 [docs/BACKUP.md](docs/BACKUP.md)）。
>
> 必须使用 Safari 添加到主屏幕；微信、QQ、Chrome for iOS 等内置浏览器不支持完整 PWA 安装。

## 备份与恢复

- 入口：**我的** 页 → 备份到邮箱 / 复制备份码 / 导出 `.json`；恢复：**我的 → 数据恢复**。
- 备份码格式：`RJ1:` + `base64url(deflate-raw(UTF-8(JSON)))`，不支持压缩时降级为 `RJ0:` + `base64url(JSON)`；载荷为 `{ v: 1, at, plans, checkins }`。
- 覆盖导入会清空本机数据还原为备份（保留本机设置，需二次确认）；合并导入保留本机数据，计划按 `id` 去重、打卡按「计划 id + 日期」去重。
- 备份邮件在本地生成（`mailto:`），不会自动发送，也不经过任何服务器。

完整格式、载荷字段、恢复流程与错误提示见 [docs/BACKUP.md](docs/BACKUP.md)。

## 数据存储

- 存储位置：`localStorage`，键名 `checkin.v1`；
- 计划颜色：`#23C580` `#35A7F0` `#8B7BF5` `#FF9F45` `#F0657A`；
- 日期统一使用本地时区的 `YYYY-MM-DD` 字符串，一周从周一开始（1=周一 … 7=周日）；
- `localStorage` 内容损坏时会安全降级为空数据，不会白屏。

## 目录结构

```text
.
├─ .github/workflows/     # CI 与 GitHub Pages 部署
├─ docs/
│  ├─ BACKUP.md           # 备份码格式、恢复流程与错误说明
│  └─ design/             # 设计稿（HTML + PNG）与图标源文件
├─ public/                # manifest、Service Worker、PWA 图标
├─ src/
│  ├─ core/               # 纯逻辑：日期 / 统计 / 存储 / 备份编解码 / 邮件 / 倒计时配色
│  ├─ ui/
│  │  ├─ components/      # toast、modal、tabbar
│  │  └─ pages/           # today、plans、planDetail、planForm、me、bg、restore
│  ├─ app.ts / main.ts    # 应用入口与路由
│  ├─ config.ts           # 版本号与仓库地址
│  ├─ pwa.ts              # Service Worker 注册
│  └─ styles.css          # 全部样式
├─ tests/                 # Vitest 单元测试
├─ index.html
├─ vite.config.ts
└─ package.json
```

## V1 范围

已包含：今日倒计时与自定义背景、月历打卡、重复计划与统计、本地备份（mailto / 备份码 / `.json`）与恢复、PWA 离线。

暂未包含：EmailJS 等自动发信、备份口令加密、云同步 / 多设备同步、Web Push 提醒、深色模式、打卡热力图。

## 许可

[MIT](LICENSE)
