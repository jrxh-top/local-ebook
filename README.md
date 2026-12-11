# 拾页 · 本地电子书

[English](./README.en.md)

把手机里的 TXT / PDF 电子书导入浏览器，随时接着读。纯前端应用，书籍文件与阅读进度全部保存在本机 IndexedDB，不上传服务器，支持 PWA 离线阅读与添加到主屏幕。

## 功能

- **书架**：导入、搜索、按 TXT / PDF 筛选、排序、续读卡片、长按管理、删除后可撤销
- **TXT 阅读**：自动识别 UTF-8 / GB18030 编码，导入前可预览章节切分并切换解析规则，目录跳转，翻页与滚动双模式，点击两侧翻页
- **PDF 阅读**：原样渲染，连续滚动 + 懒加载，缩放 80%–150%，页码跳转，读取 PDF 内嵌大纲作为目录
- **阅读设置**：主题（纸白 / 夜间等）、字体、字号、行距、翻页方式，自动保存
- **进度与书签**：按章节与字符位置记录进度，支持多书签，刷新或离线后仍在
- **PWA**：Service Worker 预缓存应用与 pdf.js 资源，可离线打开已导入的书

## 技术栈

React 19 · TypeScript · Vite 7 · React Router（HashRouter）· Zustand · idb（IndexedDB）· pdfjs-dist · vite-plugin-pwa

## 本地运行

需要 Node.js 18+。

```bash
npm install
npm run dev       # 开发服务器，默认 http://localhost:5173
```

`predev` 会把 pdf.js 的 `cmaps`、`standard_fonts` 复制到 `public/`，首次运行需要先执行它（`npm run dev` 会自动触发）。

## 构建与部署

```bash
npm run build     # 类型检查 + 生产构建，产物在 dist/
npm run preview   # 本地预览生产构建
```

把 `dist/` 整体部署到任意静态托管即可（Vercel、Netlify、Cloudflare Pages、对象存储、Nginx 等）。

部署注意：

- PWA 的 Service Worker 需要 **HTTPS**（`localhost` 除外）；纯 HTTP 域名下离线能力不可用，其余功能正常。
- 使用 HashRouter，地址形如 `/#/read/:id`，**不需要**服务端配置 history fallback。
- `base` 为相对路径 `./`，可部署在子目录。

## 数据与隐私

- 书籍文件、封面、阅读进度、书签都存放在浏览器 IndexedDB（库名 `shiye`），不会上传到任何服务器。
- 清除浏览器站点数据会一并删除书库，且无法恢复；换浏览器或换设备也不会同步。
- 单文件导入上限 200MB。

## 目录结构

```
src/
├─ pages/            ShelfPage（书架）、ReaderPage（阅读器）
├─ components/       BookCard、BookCover、SearchOverlay、ImportSheet、Sheet、Toast
│  └─ reader/        TxtView（分栏分页）、PdfView（懒渲染 PDF）
├─ lib/              db（IndexedDB）、txt（编码/章节切分）、pdf（pdf.js 封装）、
│                    importBook（导入解析）、covers（生成封面）
├─ store/            library（书库）、settings（阅读设置，persist）
└─ styles/app.css    设计系统与全部样式
scripts/             gen-icons.mjs（生成 PWA 图标）、copy-pdf-assets.mjs（复制 pdf.js 资源）
prototype/           早期高保真 HTML 原型，仅作设计参考，不参与构建
```

## 已知限制

- 章节切分支持 `第X章/节/回/卷/部/篇`、`1、` 数字序号，以及自定义正则；导入前可预览切分结果，阅读时也可在「设置 → 章节识别」里调整。未识别的格式会整篇作为一章，第一个标题之前的内容会保留为「前言」。
- TXT 恢复进度按字符比例定位，字号或窗口尺寸变化后位置会有少量偏移。
- PDF 为图片式逐页渲染，不支持文本选择、划线或全文搜索。
- 不做备份导出与跨设备同步。

## 待完成计划

- [x] TXT 导入与阅读（章节识别、导入预览、规则调整）
- [x] PDF 导入与阅读
- [ ] EPUB 支持：解析 OPF/NCX 目录、内嵌样式与图片（未开始）
- [ ] MOBI 支持：解析 MOBI/KF8 容器与目录（未开始）
- [ ] AZW3 支持：解析 KF8 格式与目录（未开始）

## 免责声明

本项目只是一个运行在浏览器里的本地阅读工具，不提供、不内置、不分发任何书籍内容。

- 导入的 TXT / PDF 等文件由用户自行准备，仅保存在本机浏览器中，本项目不收集、不上传、不在任何服务器留存。
- 导入书籍的著作权归原作者、出版方或其他权利人所有，与本项目无关。请确保你拥有合法阅读和使用相关文件的权利，不要导入或传播侵权内容。
- 因用户导入、使用或传播书籍内容产生的版权纠纷及法律责任，由用户自行承担，本项目及贡献者不承担任何责任。
- 如需删除相关内容，清除浏览器站点数据或删除对应书籍即可。

## 开源许可

本项目以 [MIT License](./LICENSE) 开源。使用的第三方组件及其许可证说明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
