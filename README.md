# Kimi Work 证券版 · 桌面客户端

Kimi Work 证券版的 macOS / Windows 桌面客户端（Electron + React + Vite）。云端服务与运营控制台在独立仓库 `kimi-work-securities-cloud`，两者版本须一致（当前 1.1.0）。

- `electron/`：主进程与预加载脚本；`electron/release.json` 为发布配置（版本号与默认云端地址）。
- `src/`：界面（Work / Chat、任务、产物预览、技能与插件、设置分权）。
- `src/brand/`：Kimi 官方品牌素材，未做修改。

## 开发与构建

要求 Node.js ≥ 24。

```bash
npm ci
npm run typecheck
npm run build             # 构建前端到 dist/
npm start                 # 用本地 dist 启动客户端（默认连 http://127.0.0.1:8787 的云端）
npm run dist:mac          # macOS DMG（arm64 + x64）
npm run dist:win          # Windows NSIS 安装包（x64）
```

在 Apple 芯片 Mac 上构建 Windows 包时，electron-builder 自带的 x86_64 `makensis` 需 Rosetta；可用 `ELECTRON_BUILDER_NSIS_DIR` 指向原生 `makensis` 目录，并加 `-c.nsis.warningsAsErrors=false`。

## 正式分发前

`electron/release.json` 的 `cloud` 当前为 `http://127.0.0.1:8787`（验收用）。生产域名确定后：

1. 先修复：`electron/main.cjs` 的 `config:set` 目前会把默认云端地址一并写入用户数据目录的 `config.json`，导致升级后仍连旧地址；应改为只写入用户显式修改的字段。
2. 将 `cloud` 改为机构的 HTTPS 地址，重新出 macOS 与 Windows 安装包，并核验包内 `release.json`。
3. 安装包目前未签名；有 Apple Developer ID 与 Windows 代码签名证书后在 `package.json → build` 中配置。

## 依赖说明

`xlsx`（SheetJS 0.20.3）取自 SheetJS 官方 CDN，`package-lock.json` 记录了来源与 sha512；`echarts` / `uuid` 通过 `overrides` 固定在已修复安全问题的版本。
