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

---

## Iteration 2 — 方向 B：听觉与打击感 Juice 升级（Kenney CC0 轻量化音效融合 + CRT 暖粉底噪 + 微顿帧）

### 1. 实机巡检发现的问题
- 现有音效全靠纯振荡器合成，缺少机械按键、玻璃碎盾、超频确认与塔毁爆裂的真实物理纹理；
- 缺少可自由开关的复古 CRT 终端微弱底噪/地脉嗡鸣氛围层；
- 单塔超频 Lv.2 与破盾瞬间缺少微顿帧与微震反馈，手感偏平。

### 2. 搜寻与同化的外部 CC0 素材
- **来源**：Kenney `Interface Sounds`、`Impact Sounds`、`Sci-Fi Sounds`（https://kenney.nl/assets/category:Audio ）
- **许可**：Creative Commons Zero (CC0 1.0 Public Domain)，随附 `public/assets/sfx/LICENSE_KENNEY_AUDIO_CC0.txt`
- **本地路径与总增量**：`public/assets/sfx/` 共 9 个精选 `.ogg` 短采样（`ui_click`、`ui_deny`、`overclock_chime`、`mech_reboot`、`crystal_shimmer`、`shield_break`、`boss_bell`、`tower_break`、`energy_pulse`），**总计 109.3 KB**（远低于 3MB 增量上限）。
- **混音同化方式**：通过独立 `sfxBus`（增益 `0.56`）汇入既有 `2500Hz` 柔和低通滤镜与 `DynamicsCompressorNode (-16dB, ratio 4)`，并配合每通道独立节流与音色音高微调，保证密集战斗绝不破音且绝不盖过 C 大调五声音阶八音盒。

### 3. 代码改动点
- 更新 [src/audio.ts](src/audio.ts)：
  - 实现非阻塞异步采样预加载与优雅降级（离线/解码失败自动回退纯合成层）；
  - 新增 `playTowerOverclock()`（升阶五声和弦 + 确认钟声 + 轻能量脉冲）、`playTowerRepair()`（机械继电器闭合 + 温暖五度）、`playNodeCapDeny()`，并增强破盾、重启、塔毁、龙巢反击与 Boss 警报的层次质感；
  - 新增可一键开关的「CRT 暖粉底噪 + 110Hz 地脉低频嗡鸣」（`setAmbientEnabled`，遵守全局静音与音量滑块）。
- 更新 [src/game.ts](src/game.ts)、[src/types.ts](src/types.ts)、[index.html](index.html)、[src/main.ts](src/main.ts)：
  - 接入 `overclock`（`0.035s` 微顿帧 + 轻震动）、`repair`、`nodeCapDeny` 与破盾（`0.024s` 微顿帧）手感反馈；
  - 在桌面音频栏与手机抽屉新增 `底噪:开/关` 按钮并持久化至 `localStorage`。

### 4. 构建与双端实机验收结论
- `npm run build`（`tsc --noEmit && vite build`）：**PASS**（855ms，0 报错）。
- 桌面端 `1280×720`：全部 9 个 `./assets/sfx/*.ogg` 返回 HTTP `200`，`.desktop-audio-bar` 单行齐平无溢出，`底噪:开/关` 切换正常，第 5 波 2× 速实战 + 超频 Lv.2 流畅无卡顿。
- 手机竖屏 `390×844`：展开 `#mobile-drawer` 后 `底噪:开/关`、`CRT:开` 与滑块单行对齐无重叠，`scrollWidth <= 390`。
- 控制台报错：**0 Console Errors / 0 Uncaught Page Errors / 0 Failed Requests**。

---

## Iteration 3 — 方向 C：策略体验与内容微扩充（新地图「04 镜像裂谷」+ 3 条高协同新补丁 + 选中地脉高亮与检查栏精修）

### 1. 实机巡检发现的问题
- 原有 3 张地图均为偏传统绕圈/单廊，缺少高地口袋与东西跨裂隙对称夹击的高级拓扑地形；
- 已有 12 条补丁中缺少直接联动「单塔超频 Lv.2」与「萤火破盾/霜铃易伤」的新协同词条；
- 第 2 轮验收发现桌面端选中受损塔时，`#inspector-bar` 按钮区左侧可能轻度挤压第二行属性文案；且选中某塔时直连地脉在画布上辨识度还可进一步增强。

### 2. 搜寻与同化的素材
- 本轮复用 Iteration 1 已同化的 `Kenney 1-Bit Pack (CC0)` 离屏着色图集（为 `04 镜像裂谷` 分配独立种子 `mapSeed = 73` 渲染外围星界遗迹与双入口传送门符文），**0 新增外部资源体积**；3 条新补丁均配有手绘 10×10 像素矩阵图标（自动随主题色阶渲染）。

### 3. 代码改动点
- 更新 [src/types.ts](src/types.ts)、[src/config.ts](src/config.ts)、[index.html](index.html)、[README.md](README.md)：
  - 新增第 4 张特色地形 **`04 镜像裂谷` (`mirror_rift`)**：东西镜像双峡谷（各 23 格，与 `01 环形龙巢` 长度一致，完美兼容现有难度与 Boss 曲线），自带东西双高地口袋与中央跨裂隙地脉桥位，独立存档与通关纪录。
- 更新 [src/core/patches.ts](src/core/patches.ts)、[src/game.ts](src/game.ts)（严格保留原有 12 条补丁逻辑不变，扩展至 15 条）：
  - **`v1.4 过载矩阵`**（[地脉流]）：每座 Lv.2 超频塔为其地脉直连友塔提供 +12% 伤害光环（单塔最多叠 2 层 +24%）；
  - **`v2.4 绝对零度`**（[霜风流]）：霜铃冰环射程 +20%，且被减速魔物承受的所有伤害额外 +20%；
  - **`v3.4 余烬共振`**（[萤火流]）：萤火符塔每第 3 次攻击发射炽金龙炎弹，造成 180% 伤害并直接击碎目标护盾。
- 更新 [src/game.ts](src/game.ts)、[src/style.css](src/style.css)：
  - 选中任意已建塔时，画布将其所有直连地脉线以 **2px 亮金色 (`#FFE47A`)** 加粗高亮，直觉辅助规划棱镜折射与过载矩阵光环；
  - 将桌面端与移动端 `#inspector-bar` 统一升级为两行堆叠布局，根治按钮与文案重叠。

### 4. 构建与双端实机验收结论
- `npm run build`（`tsc --noEmit && vite build`）：**PASS**（625ms，0 报错）。
- 桌面端 `1280×720`：4 个地图按钮 + 3 个难度按钮单行齐平无溢出；`04 镜像裂谷` 东西双入口 `[A:03]` / `[M:11]` 对称出怪正常；选中 `[F:05]` 塔时 3 条直连地脉亮金高亮，`#inspector-bar` 两行间距 `5px` 零重叠；新补丁 `v3.4 余烬共振`、`v2.4 绝对零度` 徽章与悬停说明正常展示。
- 手机竖屏 `390×844`：4 个地图按钮等宽单行排布（每键 `86px`），`scrollWidth <= 390`，`#inspector-bar` 两行零重叠。
- 控制台报错：**0 Console Errors / 0 Uncaught Page Errors / 0 Failed Requests**。

---

## Follow-up Polish — 「静谧循环」首波防抢跑 + 单塔实时战绩审计

### 1. 代码改动点
- **首波防抢跑机制（[src/game.ts](src/game.ts)、[src/types.ts](src/types.ts)、[src/main.ts](src/main.ts)）**：
  - 当第 1 波尚未放下首座魔法塔且未手动点过「唤来星雾」时，即使开启 `静谧循环:开` 也不会自动倒计时刷怪（状态栏显示 `波次 01/10 · 待布首塔`）；
  - 放下第 1 座塔后自动给予 `2.4s` 柔和缓冲（方便顺手摆第 2 座连线塔），随后第 1–10 波正常自动静谧循环推进。
- **单塔实时战绩审计（[src/types.ts](src/types.ts)、[src/game.ts](src/game.ts)、[index.html](index.html)、[src/style.css](src/style.css)、[src/main.ts](src/main.ts)）**：
  - 为每座塔新增 `totalDamage`（累计实际有效输出，含溅射、火海、棱镜折射、冰晶碎裂、音爆）与 `kills`（累计净化数），并同步持久化至存档与波次回溯快照；
  - 选中任意塔时在 `#inspector-bar` 右上角实时展示紧凑徽章 `伤 X · 净 Y`，悬停时底部坐标栏同步显示 `· 伤 X / 净 Y`。

### 2. 构建与双端实机验收结论
- `npm run build`：**PASS**（876ms，0 报错）。
- 桌面端 `1280×720`：`?devWave=1&devDiff=normal` 静等 `4.2s` 保持 `波次 01/10 · 待布首塔` 与可点击 `唤来星雾`；放下首塔后自动开启第 1 波，实时战绩准确跳动（萤火 `伤 102 · 净 0`、霜铃 `伤 32 · 净 2`），底部悬停栏同步显示，三行检查栏零重叠。
- 手机竖屏 `390×844`：`scrollWidth <= 390`，`#insp-name` / `#insp-audit` / `#insp-meta` / `.inspector-actions` 整齐排布零重叠。
- 控制台报错：**0 Console Errors / 0 Uncaught Page Errors / 0 Failed Requests**。
