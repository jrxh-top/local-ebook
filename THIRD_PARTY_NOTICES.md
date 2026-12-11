# 第三方开源组件说明

拾页 · 本地电子书基于以下开源组件构建，感谢这些项目的作者与社区。本项目自身以 [MIT License](./LICENSE) 开源。

## 运行时依赖

| 组件 | 版本 | 许可证 | 用途 |
| --- | --- | --- | --- |
| [react](https://github.com/facebook/react) | 19.3.1 | MIT | UI 框架 |
| [react-dom](https://github.com/facebook/react) | 19.3.1 | MIT | DOM 渲染 |
| [react-router-dom](https://github.com/remix-run/react-router) | 7.18.7 | MIT | 前端路由（HashRouter） |
| [zustand](https://github.com/pmndrs/zustand) | 5.1.0 | MIT | 轻量状态管理 |
| [idb](https://github.com/jakearchibald/idb) | 8.0.4 | ISC | IndexedDB 封装 |
| [pdfjs-dist](https://github.com/mozilla/pdf.js) | 6.5.438 | Apache-2.0 | PDF 渲染引擎 |

## 开发依赖

| 组件 | 版本 | 许可证 |
| --- | --- | --- |
| [vite](https://github.com/vitejs/vite) | 7.3.8 | MIT |
| [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | 5.2.0 | MIT |
| [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | 2.0.0 | MIT |
| [typescript](https://github.com/microsoft/TypeScript) | 5.9.3 | Apache-2.0 |
| [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped) | 19.3.3 | MIT |
| [@types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped) | 19.3.0 | MIT |

## 随项目分发的资源

- **pdf.js 的 CMap 与标准字体**：构建前会从 `pdfjs-dist` 复制 `cmaps/` 与 `standard_fonts/` 到 `public/`，随应用一起分发。这些资源同样遵循 Apache-2.0 许可证。
- **PWA 图标**：由项目内 `scripts/gen-icons.mjs` 生成。

## 许可证文本

各依赖的完整许可证文本保存在对应 npm 包根目录的 `LICENSE` / `LICENSE.md` 文件中。部署或再分发本项目时，请一并保留这些许可证与版权声明；其中 pdf.js 为 Apache-2.0，需保留其许可证文本及相关声明。
