---
name: codex-theme
description: 给 Codex 换主题与壁纸。用户提到换主题、壁纸、皮肤、罗小黑战记、古风、极光、落日、把图片设成壁纸、关掉外观时使用。
---

# Codex 妆造

插件「Codex 妆造」负责 Codex 的外观。装好后在 Codex 的插件页显示为独立卡片「Codex 妆造」。

## 工具

| 工具 | 用途 |
|---|---|
| `theme_status` | 当前主题、壁纸和运行状态 |
| `theme_apply` | 切主题：`luoxiaohei`（《罗小黑战记》官方原画）、`gufeng`（古风·青岚）、`aurora`（极光·夜航）、`sunset`（鎏金·落日） |
| `theme_set_wallpaper` | 传本机图片绝对路径设壁纸；传 `theme` 恢复内置主题壁纸；可带 `opacity`（0.06–0.6）、`veil`（0–0.82） |
| `theme_adjust` | 微调壁纸强度、暗部遮罩、飘叶/微尘动效 |
| `theme_toggle` | 打开或关闭整套外观（关闭会恢复 Codex 原生配色） |
| `theme_restore_native` | 恢复使用插件前的 Codex 原生主题色 |

## 意图映射

- 「罗小黑 / 罗小黑战记 / 玄墨 / 猫主题」→ `luoxiaohei`
- 「古风 / 国风 / 青绿山水 / 水墨 / 青岚」→ `gufeng`
- 「极光 / 星空 / 夜空 / 冷色」→ `aurora`
- 「落日 / 晚霞 / 金色 / 暖色」→ `sunset`
- 用户给了一张图片并说「设为壁纸 / 当背景」→ 把图片路径传给 `theme_set_wallpaper { path: "..." }`
- 「暗一点 / 壁纸太花」→ `theme_adjust { veil: 0.45 }` 或降低 `opacity`
- 「关掉外观 / 恢复原来的样子」→ `theme_toggle { enabled: false }` 或 `theme_restore_native`

## 说明

- 罗小黑主题直接使用《罗小黑战记》官方原画；原画版权归原权利方所有，仅供本机个人美化，不对外分发。
- 主题会改写 `config.toml` 的 `[desktop.appearanceDarkChromeTheme]`；首次修改前自动备份到本机数据目录，可用 `theme_restore_native` 还原。
- 壁纸画层由插件的 MCP 服务随 Codex 启停，不常驻，也没有独立窗口；切到别的应用时自动隐藏，不挡鼠标。
