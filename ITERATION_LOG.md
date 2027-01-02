# 《眠龙终端 (WYRM_OS // LEYLINE)》自主迭代日志

---

## Iteration 1 — 方向 A：视觉与像素资产升级（Kenney 1-Bit CC0 离屏着色管线 + 战场层级 & 打击感精修）

### 1. 实机巡检发现的问题
- 13×13 棋盘外围静区仅以孤立像素点填充，空间纵深与西幻遗迹氛围偏平；
- 地脉连线（虚线）与怪物行进路径（虚线）、射程圈容易在多塔密集时混淆；
- 霜铃减速标记（2×1 微点）与敌怪血条（2px 无暗框）在密集特效叠加时可读性偏弱，魔法塔开火缺少瞬时反馈；
- 桌面端关键按钮偏平面细线框，缺少像素动作微图标与按压触感。

### 2. 搜寻与同化的外部 CC0 素材
- **来源**：Kenney `1-Bit Pack (v1.2)`（https://kenney.nl/assets/1-bit-pack ）
- **许可**：Creative Commons Zero (CC0 1.0 Public Domain)，随附 `public/assets/LICENSE_KENNEY_1BIT_CC0.txt`
- **本地路径与体积**：`public/assets/kenney-1bit-mono.png`（**17.5 KB**，远低于 3MB 增量上限）
- **美学同化方式**：新增 `src/assets1bit.ts`（`Kenney1BitTintAtlas`），严格保持 `imageSmoothingEnabled = false`，通过离屏 Canvas `globalCompositeOperation = 'source-in'` 将 16×16 透明单色图块实时像素级着色为当前 CRT 主题色阶（`AMBER / PHOSPHOR / TWILIGHT`），绝无原色白块割裂。

### 3. 代码改动点
- 新增 [src/assets1bit.ts](src/assets1bit.ts)：离屏 Palette-Tint 图集加载、缓存与 UI 图标 `dataURL` 导出，内置无阻塞容错回退。
- 更新 [src/game.ts](src/game.ts)：
  - 外围静区确定性铺设低对比 1-Bit 古松/石碑/碎石星苔 + 14 颗缓飘星界微尘（遵守 `prefers-reduced-motion`）；
  - 龙巢底层增加呼吸感 1-Bit 符文圣环 `(23,14)`，刷怪传送门叠加 1-Bit 符文十字环 `(22,14)`；
  - 路径底纹与虚线退居暗色底层，地脉连线升级为「暗底描边 + 实体亮芯 + 流光微粒」，彻底消除视觉混淆；
  - 魔法塔开火加入 `1px` 微后坐力与炮口闪点；敌怪受击火花增强、霜铃减速改为 3×3 像素冰晶菱形、血条升级为 4px 暗底描边高对比血条。
- 更新 [index.html](index.html)、[src/style.css](src/style.css)、[src/main.ts](src/main.ts)：为「唤来星雾」「超频Lv.2」「修复+1」集成随主题实时着色的 12×12 1-Bit 像素微图标，按钮新增复古微斜角高光与按压微反馈，拓宽移动端顶栏快捷按钮触控区。

### 4. 构建与双端实机验收结论
- `npm run build`（`tsc --noEmit && vite build`）：**PASS**（806ms，0 报错）。
- 桌面端 `1280×720`（`AMBER / PHOS / TWIL` 三主题切换 + 第 3/4 波实战）：`kenney-1bit-mono.png` HTTP 200，1-Bit 地形纹样/圣环/按钮图标均随主题同色，实体地脉与路径彻底分层，减速冰晶与 4px 血条清晰可辨。
- 手机竖屏 `390×844`：`scrollWidth <= 390`，21 个可见按钮 0 溢出、0 重叠。
- 控制台报错：**0 Console Errors / 0 Uncaught Page Errors**。
