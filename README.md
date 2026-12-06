# Mermaid Studio (Vite + TypeScript + React)

面向纯前端离线与内网私有部署的商用级 Mermaid 图表编辑器。

## 核心特性

- **零外网依赖**：移除所有运行时 CDN 与在线字体，编译产物可直接离线或内网静态部署。
- **商用安全基线**：Mermaid 启用 `securityLevel: 'strict'`（内置 DOMPurify 净化并保留 `<foreignObject>` 文本），无内联 `onclick`，支持严格 CSP。
- **CodeMirror 6 + 统一撤销栈**：内置 Mermaid 语法高亮，画布悬浮工具栏（改字、边框、填充、字体、连线样式与颜色）通过编辑器事务派发，与 `Ctrl+Z / Ctrl+Y` 无缝打通。
- **高性能渲染管线**：ELK / Dagre 布局一键切换、异步竞态丢弃、读写分离 SVG 后处理、单事件委托、`rAF` 60fps 键鼠缩放平移。
- **本地存储与导出**：IndexedDB 持久化（无 5MB 限制）、支持本地 `.mmd` 文件打开/另存、无损 SVG、2x/3x/透明背景 PNG（含多行 `<tspan>` 降级修复）与一键复制图片到剪贴板。

## 本地开发与构建

```bash
npm install
npm run dev
```

生产构建（生成可离线部署的 `dist/`）：

```bash
npm run build
npm run preview
```

## 内网 Nginx 部署示例（含严格 CSP）

```nginx
server {
    listen 80;
    root /var/www/mermaid-studio/dist;
    index index.html;

    add_header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self';";

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
