# Codex 妆造（codex-theme）

给 Codex 桌面端换主题与壁纸的独立插件。装好后在 Codex「插件」页显示为「Codex 妆造」。

## 主题

| id | 名称 | 壁纸 |
|---|---|---|
| `luoxiaohei` | 罗小黑战记 · 罗小黑 | 《罗小黑战记》官方原画（罗小黑与比丢）及原画裁切图标 |
| `gufeng` | 古风 · 青岚 | 原创青绿山水、飞瀑、墨竹与朱印 |
| `aurora` | 极光 · 夜航 | 原创极光、星野、冰湖 |
| `sunset` | 鎏金 · 落日 | 原创赤日、云海、金尘 |

也支持把本机图片设为壁纸，并调整壁纸强度、暗部遮罩和飘叶/微尘动效。

> 版权与公开说明：`assets/wallpapers/luoxiaohei.jpg` 与图标来自《罗小黑战记》官方原画/原画裁切，版权归原权利方所有，本仓库不主张对其拥有版权。本仓库现已按仓库所有者要求设为公开，仅作 Codex 主题展示；如权利人提出要求，会立即移除或替换相关素材。商用或再分发请使用有授权的素材。详见 `plugins/codex-theme/assets/CREDITS.md`。

## 安装

要求：Windows 10/11、Codex 桌面端（支持本地插件的版本）、Electron 运行时、Node.js。

```powershell
# 1. 准备插件内部使用的 Electron 运行时（只在 $env:LOCALAPPDATA\CodexThemePlugin 下，不建快捷方式）
cd plugins\codex-theme
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1 -ElectronPath "C:\path\to\electron.exe"

# 2. 把本仓库作为 marketplace 添加，再安装插件
cd ..\..
codex plugin marketplace add .
codex plugin add codex-theme@codex-theme
```

重启 Codex 或新开对话后，在「插件」页应看到「Codex 妆造」。

## 工具（MCP）

| 工具 | 用途 |
|---|---|
| `theme_status` | 当前主题、壁纸和运行状态 |
| `theme_apply` | 切主题：`luoxiaohei` / `gufeng` / `aurora` / `sunset` |
| `theme_set_wallpaper` | 传本机图片路径设壁纸；传 `theme` 恢复内置壁纸；可带 `opacity` / `veil` |
| `theme_adjust` | 微调壁纸强度、暗部遮罩、动效 |
| `theme_toggle` | 打开/关闭整套外观（关闭时恢复 Codex 原生主题色） |
| `theme_restore_native` | 恢复首次使用前的 Codex 原生主题色 |

对话示例：「换成罗小黑战记主题」「换成古风主题」「把这张图设为壁纸：C:\Pictures\bg.jpg」「外观暗一点」。

## 工作方式

- 主题会改写 `~/.codex/config.toml` 的 `[desktop.appearanceDarkChromeTheme]`，让 Codex 自己的原生界面配色跟着换；首次修改前自动备份到 `%LOCALAPPDATA%\CodexThemePlugin\native-backup.json`。
- 壁纸与氛围层由插件 MCP 服务启动的**插件内部 helper** 提供，无独立窗口、无托盘、无开机启动项；它贴着 Codex 主窗口、鼠标可穿透。当别的窗口盖住 Codex 时自动收起，切到另一块屏或 Codex 重新可见时恢复。
- 数据目录：`%LOCALAPPDATA%\CodexThemePlugin`（状态、备份、helper 日志、自定义壁纸副本）。
- 不修改官方 Codex 安装目录；卸载：`codex plugin remove codex-theme@codex-theme`，再删除 `%LOCALAPPDATA%\CodexThemePlugin` 并运行一次 `theme_restore_native`（或还原 `config-before-theme.toml`）。

## 目录

```text
.agents/plugins/marketplace.json
plugins/codex-theme/
  .codex-plugin/plugin.json
  .mcp.json
  skills/codex-theme/SKILL.md
  server/theme-server.cjs
  helper/                  # 插件内部壁纸层（Electron）
  assets/                  # 壁纸、图标、CREDITS
  scripts/install.ps1
```
