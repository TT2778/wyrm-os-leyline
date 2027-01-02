import './style.css';
import { MusicBoxAudio } from './audio';
import {
  COL_LABELS,
  DIFFICULTIES,
  THEME_ORDER,
  TOWER_DEFS,
  TOWER_ORDER,
} from './config';
import { PATCH_MAP, renderPatchIconDataUrl } from './core/patches';
import { DragonDefeatRenderer } from './defeatArt';
import { WyrmGame } from './game';
import { BriefingDiagramRenderer, TerminalTooltip } from './onboarding';
import {
  renderBossIconDataUrl,
  renderEnemyIconDataUrl,
  renderTowerIconDataUrl,
} from './sprites';
import type {
  BossId,
  DifficultyId,
  EnemyType,
  HudSnapshot,
  MapId,
  PatchId,
  ThemeId,
  TowerType,
} from './types';

const BRIEFING_HIDE_KEY = 'wyrm_os_briefing_hide_v1';
const GUIDE_DONE_KEY = 'wyrm_os_guide_done_v1';

function mustGet<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`缺少必需节点 #${id}`);
  return el as T;
}

const canvas = mustGet<HTMLCanvasElement>('game-canvas');
const battlefieldFrame = mustGet<HTMLElement>('battlefield-frame');
const bossVignette = mustGet<HTMLElement>('boss-vignette');
const wyrmHintPill = mustGet<HTMLButtonElement>('wyrm-hint-pill');
const rebootHintPill = mustGet<HTMLElement>('reboot-hint-pill');
const nodeCapToast = mustGet<HTMLElement>('node-cap-toast');
const cursorCoord = mustGet<HTMLSpanElement>('cursor-coord');
const bfStatus = mustGet<HTMLSpanElement>('bf-status');
const bfNodes = mustGet<HTMLSpanElement>('bf-nodes');
const dockNodes = mustGet<HTMLSpanElement>('dock-nodes');

// Boss 顶部刻度血条 & 2.5s 警示横幅
const bossHpBar = mustGet<HTMLElement>('boss-hp-bar');
const bossHpName = mustGet<HTMLElement>('boss-hp-name');
const bossHpEnrage = mustGet<HTMLElement>('boss-hp-enrage');
const bossHpShield = mustGet<HTMLElement>('boss-hp-shield');
const bossHpNums = mustGet<HTMLElement>('boss-hp-nums');
const bossHpLag = mustGet<HTMLElement>('boss-hp-lag');
const bossHpFill = mustGet<HTMLElement>('boss-hp-fill');
const bossHpNotch = mustGet<HTMLElement>('boss-hp-notch');

const bossWarningOverlay = mustGet<HTMLElement>('boss-warning-overlay');
const bossWarnIcon = mustGet<HTMLImageElement>('boss-warn-icon');
const bossWarnName = mustGet<HTMLElement>('boss-warn-name');
const bossWarnTip = mustGet<HTMLElement>('boss-warn-tip');

// 桌面指标与难度徽标
const dDiffBadge = mustGet<HTMLElement>('d-diff-badge');
const dSleepPips = mustGet<HTMLElement>('d-sleep-pips');
const dSleepText = mustGet<HTMLElement>('d-sleep-text');
const dRate = mustGet<HTMLElement>('d-rate');
const dDust = mustGet<HTMLElement>('d-dust');
const dWave = mustGet<HTMLElement>('d-wave');
const dLinks = mustGet<HTMLElement>('d-links');
const dCharge = mustGet<HTMLElement>('d-charge');
const dChargeBar = mustGet<HTMLDivElement>('d-charge-bar');
const dOverdrive = mustGet<HTMLElement>('d-overdrive');
const minimalistTag = mustGet<HTMLElement>('minimalist-tag');

// 手机指标与快捷栏
const mDiffBadge = mustGet<HTMLElement>('m-diff-badge');
const mSleepPips = mustGet<HTMLElement>('m-sleep-pips');
const mWave = mustGet<HTMLElement>('m-wave');
const mDust = mustGet<HTMLElement>('m-dust');
const mNodes = mustGet<HTMLElement>('m-nodes');
const mGuideBtn = mustGet<HTMLButtonElement>('m-guide-btn');
const mThemeCycle = mustGet<HTMLButtonElement>('m-theme-cycle');
const mSpeedBtn = mustGet<HTMLButtonElement>('m-speed-btn');
const mMuteBtn = mustGet<HTMLButtonElement>('m-mute-btn');
const mSettingsBtn = mustGet<HTMLButtonElement>('m-settings-btn');
const mDrawerClose = mustGet<HTMLButtonElement>('m-drawer-close');
const mobileDrawer = mustGet<HTMLElement>('mobile-drawer');

// 节奏与控制
const btnPause = mustGet<HTMLButtonElement>('btn-pause');
const btn1x = mustGet<HTMLButtonElement>('btn-1x');
const btn2x = mustGet<HTMLButtonElement>('btn-2x');
const btnAutoWave = mustGet<HTMLButtonElement>('btn-auto-wave');
const btnSummon = mustGet<HTMLButtonElement>('btn-summon');
const btnSummonLabel = mustGet<HTMLSpanElement>('btn-summon-label');
const icoSummon = mustGet<HTMLImageElement>('ico-summon');

// 首局 3 步非阻塞微引导条
const guideBar = mustGet<HTMLElement>('guide-bar');
const guideText = mustGet<HTMLElement>('guide-text');
const guideClose = mustGet<HTMLButtonElement>('guide-close');

// 已装补丁徽章栏
const patchBadges = mustGet<HTMLElement>('patch-badges');
const patchTooltip = mustGet<HTMLElement>('patch-tooltip');

// 上下文操作条
const inspectorBar = mustGet<HTMLElement>('inspector-bar');
const inspName = mustGet<HTMLElement>('insp-name');
const inspAudit = mustGet<HTMLElement>('insp-audit');
const inspMeta = mustGet<HTMLElement>('insp-meta');
const btnConfirmPreview = mustGet<HTMLButtonElement>('btn-confirm-preview');
const btnOverclock = mustGet<HTMLButtonElement>('btn-overclock');
const btnOverclockLabel = mustGet<HTMLSpanElement>('btn-overclock-label');
const icoOverclock = mustGet<HTMLImageElement>('ico-overclock');
const btnRepair = mustGet<HTMLButtonElement>('btn-repair');
const btnRepairLabel = mustGet<HTMLSpanElement>('btn-repair-label');
const icoRepair = mustGet<HTMLImageElement>('ico-repair');
const btnRelocate = mustGet<HTMLButtonElement>('btn-relocate');
const btnDismantle = mustGet<HTMLButtonElement>('btn-dismantle');
const btnCancelSelect = mustGet<HTMLButtonElement>('btn-cancel-select');

// 建造坞与日志
const towerGrid = mustGet<HTMLDivElement>('tower-grid');
const logPanel = mustGet<HTMLElement>('log-panel');
const logToggle = mustGet<HTMLButtonElement>('log-toggle');
const logToggleText = mustGet<HTMLSpanElement>('log-toggle-text');
const logList = mustGet<HTMLUListElement>('log-list');

// 主题 / CRT / 音量 / 导出 / 重置 / 地图 / 难度 / 指南
const dGuideBtn = mustGet<HTMLButtonElement>('d-guide-btn');
const dCrtBtn = mustGet<HTMLButtonElement>('d-crt-btn');
const mCrtBtn = mustGet<HTMLButtonElement>('m-crt-btn');
const dMuteBtn = mustGet<HTMLButtonElement>('d-mute-btn');
const dAmbientBtn = mustGet<HTMLButtonElement>('d-ambient-btn');
const mAmbientBtn = mustGet<HTMLButtonElement>('m-ambient-btn');
const dVolume = mustGet<HTMLInputElement>('d-volume');
const mVolume = mustGet<HTMLInputElement>('m-volume');
const dExportBtn = mustGet<HTMLButtonElement>('d-export-btn');
const mExportBtn = mustGet<HTMLButtonElement>('m-export-btn');
const dResetBtn = mustGet<HTMLButtonElement>('d-reset-btn');
const mResetBtn = mustGet<HTMLButtonElement>('m-reset-btn');
const themeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.theme-btn'));
const mapButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.map-btn'));
const diffButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.diff-btn'));

// 开局值班简报弹窗（4页）
const briefingModal = mustGet<HTMLElement>('briefing-modal');
const briefingTitle = mustGet<HTMLElement>('briefing-title');
const briefingViewport = mustGet<HTMLElement>('briefing-viewport');
const briefingCanvas1 = mustGet<HTMLCanvasElement>('briefing-canvas-1');
const briefingCanvas2 = mustGet<HTMLCanvasElement>('briefing-canvas-2');
const briefingDiffDesc = mustGet<HTMLElement>('briefing-diff-desc');
const briefingTowerLegend = mustGet<HTMLElement>('briefing-tower-legend');
const briefingBestiary = mustGet<HTMLElement>('briefing-bestiary');
const briefingDontShow = mustGet<HTMLInputElement>('briefing-dont-show');
const btnBriefingSkip = mustGet<HTMLButtonElement>('btn-briefing-skip');
const btnBriefingPrev = mustGet<HTMLButtonElement>('btn-briefing-prev');
const btnBriefingNext = mustGet<HTMLButtonElement>('btn-briefing-next');
const btnBriefingStart = mustGet<HTMLButtonElement>('btn-briefing-start');
const briefingTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.briefing-tab'));
const briefingPages = Array.from(document.querySelectorAll<HTMLElement>('.briefing-page'));

// 其他弹窗
const patchModal = mustGet<HTMLElement>('patch-modal');
const patchCards = mustGet<HTMLElement>('patch-cards');
const btnPatchReroll = mustGet<HTMLButtonElement>('btn-patch-reroll');

const defeatModal = mustGet<HTMLElement>('defeat-modal');
const defeatBox = mustGet<HTMLElement>('defeat-box');
const defeatCanvas = mustGet<HTMLCanvasElement>('defeat-canvas');
const defeatStats = mustGet<HTMLElement>('defeat-stats');
const defeatPatches = mustGet<HTMLElement>('defeat-patches');
const btnDefeatRewind = mustGet<HTMLButtonElement>('btn-defeat-rewind');
const btnDefeatRestart = mustGet<HTMLButtonElement>('btn-defeat-restart');

const victoryModal = mustGet<HTMLElement>('victory-modal');
const victoryStats = mustGet<HTMLElement>('victory-stats');
const victorySeals = mustGet<HTMLElement>('victory-seals');
const victoryRecords = mustGet<HTMLElement>('victory-records');
const btnVictoryEndless = mustGet<HTMLButtonElement>('btn-victory-endless');
const btnVictoryRestart = mustGet<HTMLButtonElement>('btn-victory-restart');

const termTooltipEl = mustGet<HTMLElement>('term-tooltip');
const tooltipManager = new TerminalTooltip(termTooltipEl);

const audio = new MusicBoxAudio();
const towerCardMap = new Map<TowerType, HTMLButtonElement>();
const towerIconMap = new Map<TowerType, HTMLImageElement>();
const towerCostMap = new Map<TowerType, HTMLSpanElement>();
const briefingLegendIconMap = new Map<TowerType, HTMLImageElement>();
const bestiaryIconMap = new Map<EnemyType, HTMLImageElement>();

const TOWER_TIPS: Record<TowerType, string> = {
  ember: '发射像素火球并小范围溅射，克制分裂星灵与高血重甲。',
  frost: '周期释放像素冰环减速；减速魔物净化额外 +25% 星尘（至少 +1）。',
  gale: '发射柔和气旋沿路吹退 1.5 格，搭配霜铃形成循环净化区。',
  prism: '攻击沿已连结的地脉网络折射弹射，织成全屏激光网。',
};

for (const type of TOWER_ORDER) {
  const def = TOWER_DEFS[type];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tower-card';
  btn.dataset.tower = type;
  btn.dataset.tipTitle = `[${def.hotkey}] ${def.name}`;
  btn.dataset.tip = `${TOWER_TIPS[type]}（同类塔递增建费，点已建塔可超频 Lv.2）`;

  const img = document.createElement('img');
  img.className = 'tower-icon';
  img.alt = def.name;
  img.width = 16;
  img.height = 16;

  const meta = document.createElement('div');
  meta.className = 'tower-meta';
  const titleRow = document.createElement('div');
  titleRow.className = 'tower-title-row';
  const nameSpan = document.createElement('span');
  nameSpan.className = 'tower-name';
  nameSpan.textContent = `[${def.hotkey}] ${def.name}`;
  const costSpan = document.createElement('span');
  costSpan.className = 'tower-cost';
  costSpan.textContent = `${def.cost}◆`;
  const descSpan = document.createElement('span');
  descSpan.className = 'tower-desc';
  descSpan.textContent = def.desc;

  titleRow.append(nameSpan, costSpan);
  meta.append(titleRow, descSpan);
  btn.append(img, meta);
  towerGrid.append(btn);

  towerCardMap.set(type, btn);
  towerIconMap.set(type, img);
  towerCostMap.set(type, costSpan);

  // 简报第 2 页：4 座塔图例
  const bt = document.createElement('div');
  bt.className = 'bt-card';
  const btImg = document.createElement('img');
  btImg.className = 'bt-icon';
  btImg.width = 16;
  btImg.height = 16;
  btImg.alt = def.name;
  const btInfo = document.createElement('div');
  btInfo.className = 'bt-info';
  const btHead = document.createElement('div');
  btHead.className = 'bt-head';
  btHead.innerHTML = `<span>[${def.hotkey}] ${def.name}</span><span class="bt-cost">${def.cost}◆</span>`;
  const btDesc = document.createElement('div');
  btDesc.className = 'bt-desc';
  btDesc.textContent = def.desc;
  btInfo.append(btHead, btDesc);
  bt.append(btImg, btInfo);
  briefingTowerLegend.append(bt);
  briefingLegendIconMap.set(type, btImg);
}

// 简报第 3 页：4 种机制魔物图鉴
const MECHANIC_BESTIARY: Array<{ type: EnemyType; tag: string; name: string; desc: string }> = [
  { type: 'beetle', tag: '重甲', name: '晶壳甲虫', desc: '低单次伤害减半 · 宜用棱镜递增折射或高伤爆发破甲' },
  { type: 'jelly', tag: '分裂', name: '裂隙水母', desc: '净化时分裂 2 只高速星灵 · 宜用萤火溅射或冰晶碎裂群清' },
  { type: 'ghost', tag: '干扰', name: '静默幽灵', desc: '靠塔 1.5 格令塔干扰 2s(-50%速，塔顶闪 ~) · 尽早拦截' },
  { type: 'priest', tag: '护盾', name: '星辉祭司', desc: '每 4s 给 2 格友军套可见护盾环（抵挡 1 击）· 多频攻击破盾' },
];

for (const item of MECHANIC_BESTIARY) {
  const card = document.createElement('div');
  card.className = 'bt-card';
  const icon = document.createElement('img');
  icon.className = 'bt-icon';
  icon.width = 12;
  icon.height = 12;
  icon.alt = item.name;
  const info = document.createElement('div');
  info.className = 'bt-info';
  const head = document.createElement('div');
  head.className = 'bt-head';
  head.innerHTML = `<span>${item.name}</span><span class="bt-cost">[${item.tag}]</span>`;
  const desc = document.createElement('div');
  desc.className = 'bt-desc';
  desc.textContent = item.desc;
  info.append(head, desc);
  card.append(icon, info);
  briefingBestiary.append(card);
  bestiaryIconMap.set(item.type, icon);
}

let lastLogKey = '';
let lastPatchChoicesKey = '';
let lastInstalledKey = '';
let lastSleepKey = '';
let lastBossWarnId: BossId | null = null;
let lastPhase: HudSnapshot['phase'] = 'playing';
let activeTooltipPatch: PatchId | null = null;
let resetConfirmUntil = 0;

const BRIEFING_TITLES = [
  '01 · 核心目标与难度选择',
  '02 · 地脉连线与四座魔导塔',
  '03 · 机制魔物与双 Boss 预警',
  '04 · 终端界面与魔导热更新',
];
let briefingPage = 0;
let briefingOpen = false;
let guideStep: 0 | 1 | 2 | 3 = 0;
let guideAutoFadeTimer: number | null = null;

function isGuideDone(): boolean {
  try {
    return localStorage.getItem(GUIDE_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markGuideDone(): void {
  guideStep = 0;
  if (guideAutoFadeTimer !== null) {
    window.clearTimeout(guideAutoFadeTimer);
    guideAutoFadeTimer = null;
  }
  guideBar.hidden = true;
  guideBar.classList.remove('fading');
  game.setGuideStep(0);
  try {
    localStorage.setItem(GUIDE_DONE_KEY, '1');
  } catch {
    // 忽略无痕限制
  }
}

function setGuideStepUi(step: 0 | 1 | 2 | 3): void {
  guideStep = step;
  game.setGuideStep(step);
  if (guideAutoFadeTimer !== null) {
    window.clearTimeout(guideAutoFadeTimer);
    guideAutoFadeTimer = null;
  }
  guideBar.classList.remove('fading');
  if (step === 0) {
    guideBar.hidden = true;
    return;
  }
  guideBar.hidden = false;
  if (step === 1) {
    guideText.textContent = '引导 1/3：选中下方任意一座魔法塔，点击网格高亮空位完成建造';
  } else if (step === 2) {
    guideText.textContent = '引导 2/3：在 3 格范围内再建一座塔，激活自动「地脉共振」连线';
  } else {
    guideText.textContent = '引导 3/3：阵型就绪！可点击已建塔免费拆改，或点「1×/2×」加快节奏';
    guideAutoFadeTimer = window.setTimeout(() => {
      guideBar.classList.add('fading');
      guideAutoFadeTimer = window.setTimeout(() => markGuideDone(), 500);
    }, 3400);
  }
}

function renderSleepPips(container: HTMLElement, current: number, max: number): void {
  container.innerHTML = '';
  const low = current <= Math.min(2, max - 1);
  for (let i = 0; i < max; i++) {
    const pip = document.createElement('span');
    pip.className = 'sleep-pip';
    if (i < current) pip.classList.add('on');
    if (low) pip.classList.add('low');
    pip.textContent = 'Z';
    container.append(pip);
  }
}

let game!: WyrmGame;
let defeatRenderer!: DragonDefeatRenderer;
let briefingRenderer!: BriefingDiagramRenderer;

function renderPatchModalCards(choices: PatchId[]): void {
  const palette = game.getPalette();
  patchCards.innerHTML = '';
  for (const id of choices) {
    const def = PATCH_MAP[id];
    if (!def) continue;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'patch-card';
    card.dataset.patchId = id;

    const top = document.createElement('div');
    top.className = 'patch-card-top';
    const ver = document.createElement('span');
    ver.className = 'patch-ver';
    ver.textContent = def.version;
    const syn = document.createElement('span');
    syn.className = 'patch-synergy';
    syn.textContent = `[${def.synergyLabel}]`;
    top.append(ver, syn);

    const head = document.createElement('div');
    head.className = 'patch-card-head';
    const icon = document.createElement('img');
    icon.className = 'patch-icon';
    icon.width = 10;
    icon.height = 10;
    icon.alt = def.name;
    icon.src = renderPatchIconDataUrl(id, palette);
    const name = document.createElement('span');
    name.className = 'patch-name';
    name.textContent = def.name;
    head.append(icon, name);

    const desc = document.createElement('div');
    desc.className = 'patch-desc';
    desc.textContent = def.desc;
    const cta = document.createElement('div');
    cta.className = 'patch-cta';
    cta.textContent = '[ 写入地脉核心 ]';

    card.append(top, head, desc, cta);
    card.addEventListener('click', () => {
      audio.unlock();
      game.selectPatch(id);
    });
    patchCards.append(card);
  }
}

function renderInstalledShelf(installed: PatchId[]): void {
  patchBadges.innerHTML = '';
  if (installed.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'patch-empty';
    empty.textContent = '第2/5/8波后解锁热更新';
    patchBadges.append(empty);
    activeTooltipPatch = null;
    patchTooltip.hidden = true;
    return;
  }

  for (const id of installed) {
    const def = PATCH_MAP[id];
    if (!def) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'patch-badge-btn';
    if (activeTooltipPatch === id) btn.classList.add('active');
    btn.textContent = `${def.version} ${def.name}`;
    btn.addEventListener('mouseenter', () => {
      patchTooltip.textContent = `[${def.synergyLabel}] ${def.version} ${def.name}：${def.desc}`;
      patchTooltip.hidden = false;
    });
    btn.addEventListener('mouseleave', () => {
      if (activeTooltipPatch === null) {
        patchTooltip.hidden = true;
      } else {
        const pinned = PATCH_MAP[activeTooltipPatch];
        patchTooltip.textContent = `[${pinned.synergyLabel}] ${pinned.version} ${pinned.name}：${pinned.desc}`;
      }
    });
    btn.addEventListener('click', () => {
      if (activeTooltipPatch === id) {
        activeTooltipPatch = null;
        patchTooltip.hidden = true;
      } else {
        activeTooltipPatch = id;
        patchTooltip.textContent = `[${def.synergyLabel}] ${def.version} ${def.name}：${def.desc}`;
        patchTooltip.hidden = false;
      }
      renderInstalledShelf(installed);
    });
    patchBadges.append(btn);
  }
}

function renderHud(snap: HudSnapshot): void {
  // 难度徽标与切换按钮状态
  dDiffBadge.textContent = snap.difficultyBadge;
  mDiffBadge.textContent = snap.difficultyBadge;
  dDiffBadge.classList.toggle('nightmare', snap.difficulty === 'nightmare');
  mDiffBadge.classList.toggle('nightmare', snap.difficulty === 'nightmare');
  briefingDiffDesc.textContent = `${DIFFICULTIES[snap.difficulty].name}：${DIFFICULTIES[snap.difficulty].desc}`;
  for (const btn of diffButtons) {
    btn.classList.toggle('active', btn.dataset.diff === snap.difficulty);
  }

  const sleepKey = `${snap.wyrmSleep}/${snap.maxSleep}`;
  if (sleepKey !== lastSleepKey) {
    lastSleepKey = sleepKey;
    renderSleepPips(dSleepPips, snap.wyrmSleep, snap.maxSleep);
    renderSleepPips(mSleepPips, snap.wyrmSleep, snap.maxSleep);
    dSleepText.textContent = sleepKey;
  }

  const waveStr = snap.endlessMode
    ? `∞${String(snap.waveNumber).padStart(2, '0')}`
    : `${String(snap.waveNumber).padStart(2, '0')}/${snap.standardMaxWaves}`;
  dWave.textContent = waveStr;
  mWave.textContent = snap.endlessMode
    ? `∞W${snap.waveNumber}`
    : `W${snap.waveNumber}/${snap.standardMaxWaves}`;

  dRate.textContent = `${snap.captureRate}%`;
  dDust.textContent = `◆ ${snap.stardust}`;
  mDust.textContent = String(snap.stardust);
  dLinks.textContent = `${snap.linkCount}线`;

  // 终端算力节点上限展示与接近/满载警示色
  const finiteCap = Number.isFinite(snap.maxNodes);
  const capLabel = finiteCap ? String(snap.maxNodes) : '∞';
  const atCap = finiteCap && snap.towerCount >= snap.maxNodes;
  const nearCap = !atCap && finiteCap && snap.towerCount >= snap.maxNodes - 1;
  const nodeLabel = `节点 ${snap.towerCount}/${capLabel}`;
  bfNodes.textContent = nodeLabel;
  dockNodes.textContent = nodeLabel;
  mNodes.textContent = `节${snap.towerCount}/${capLabel}`;
  for (const el of [bfNodes, dockNodes, mNodes]) {
    el.classList.toggle('near-cap', nearCap);
    el.classList.toggle('at-cap', atCap);
  }

  if (snap.nodeCapToast && snap.phase === 'playing') {
    nodeCapToast.hidden = false;
    nodeCapToast.textContent = snap.nodeCapToast;
  } else {
    nodeCapToast.hidden = true;
  }

  dCharge.textContent = `${snap.wyrmCharge}%`;
  dChargeBar.style.width = `${snap.wyrmCharge}%`;
  dChargeBar.classList.toggle('ready', snap.wyrmReady);
  wyrmHintPill.hidden = !snap.wyrmReady || snap.phase !== 'playing' || briefingOpen;
  rebootHintPill.hidden = snap.paralyzedTowerCount === 0 || snap.phase !== 'playing' || briefingOpen;

  dOverdrive.hidden = snap.overdriveSec <= 0;
  if (snap.overdriveSec > 0) dOverdrive.textContent = `龙息+60% ${snap.overdriveSec}s`;
  minimalistTag.hidden = !snap.minimalistActive;

  bfStatus.textContent = snap.waitingFirstTower
    ? `波次 ${waveStr} · 待布首塔`
    : `波次 ${waveStr} · ${snap.linkCount}线`;
  cursorCoord.textContent = snap.hoverText;

  // Boss 顶部独立刻度血条与全屏暗红脉冲暗角
  const bossLive = snap.bossActive && snap.phase === 'playing';
  battlefieldFrame.classList.toggle('boss-live', bossLive);
  bossVignette.classList.toggle('active', bossLive);
  bossVignette.classList.toggle('enraged', bossLive && Boolean(snap.bossHud?.enraged));

  if (snap.bossHud && snap.phase === 'playing') {
    const bh = snap.bossHud;
    bossHpBar.hidden = false;
    bossHpBar.classList.toggle('enraged', bh.enraged);
    bossHpEnrage.hidden = !bh.enraged;
    bossHpName.textContent = `${bh.code} ${bh.name}`;
    bossHpNums.textContent = `${bh.hp}/${bh.maxHp}`;
    bossHpShield.hidden = bh.shield <= 0;
    const pct = Math.max(0, Math.min(100, (bh.hp / Math.max(1, bh.maxHp)) * 100));
    const lagPct = Math.max(pct, Math.min(100, (bh.lagHp / Math.max(1, bh.maxHp)) * 100));
    bossHpFill.style.width = `${pct}%`;
    bossHpLag.style.width = `${lagPct}%`;
    bossHpFill.classList.toggle('flash', bh.hitFlash);
    bossHpNotch.style.left = `${Math.round(bh.phaseThreshold * 100)}%`;
  } else {
    bossHpBar.hidden = true;
    bossHpBar.classList.remove('enraged');
  }

  // Boss 2.5s CRT 警示横幅
  if (snap.bossWarning && snap.phase === 'playing' && !briefingOpen) {
    bossWarningOverlay.hidden = false;
    if (lastBossWarnId !== snap.bossWarning.bossId) {
      lastBossWarnId = snap.bossWarning.bossId;
      bossWarnIcon.src = renderBossIconDataUrl(snap.bossWarning.bossId, game.getPalette());
    }
    bossWarnName.textContent = `${snap.bossWarning.code} ${snap.bossWarning.name}`;
    bossWarnTip.textContent = snap.bossWarning.tip;
  } else {
    bossWarningOverlay.hidden = true;
    lastBossWarnId = null;
  }

  for (const btn of mapButtons) {
    btn.classList.toggle('active', btn.dataset.map === snap.activeMapId);
  }

  btnPause.classList.toggle('active', snap.speed === 0);
  btn1x.classList.toggle('active', snap.speed === 1);
  btn2x.classList.toggle('active', snap.speed === 2);
  mSpeedBtn.textContent = snap.speed === 0 ? '停' : `${snap.speed}×`;

  btnAutoWave.textContent = snap.autoWave ? '静谧循环:开' : '静谧循环:关';
  btnAutoWave.classList.toggle('active', snap.autoWave);
  btnSummon.disabled = snap.waveActive || snap.phase !== 'playing';
  btnSummonLabel.textContent = snap.waveActive ? '星雾推进中' : '唤来星雾';

  for (const type of TOWER_ORDER) {
    const card = towerCardMap.get(type);
    const costSpan = towerCostMap.get(type);
    if (!card || !costSpan) continue;
    const cost = snap.towerCosts[type];
    costSpan.textContent = `${cost}◆`;
    card.classList.toggle('selected', snap.selectedBuildType === type);
    card.classList.toggle('unaffordable', snap.stardust < cost);
    card.classList.toggle('at-cap', atCap);
  }

  if (guideStep === 1 && snap.towerCount >= 1) {
    setGuideStepUi(snap.towerCount >= 2 ? 3 : 2);
  } else if (guideStep === 2 && snap.towerCount >= 2) {
    setGuideStepUi(3);
  } else if (guideStep === 3 && snap.selectedTower !== null) {
    markGuideDone();
  }

  const installedKey = snap.installedPatches.join(',');
  if (installedKey !== lastInstalledKey) {
    lastInstalledKey = installedKey;
    renderInstalledShelf(snap.installedPatches);
  }

  if (snap.selectedTower) {
    const t = snap.selectedTower;
    const def = TOWER_DEFS[t.type];
    const damaged = t.hp < t.maxHp;
    const canOverclock = t.level === 1;
    const effLinks = Math.min(4, t.linkCount);
    const refundPct = Math.round(snap.refundRate * 100);
    const statusParts: string[] = [];
    if (t.level === 2) statusParts.push('★超频+30%伤');
    if (damaged || t.level === 2) statusParts.push(`耐久 ${t.hp}/${t.maxHp}`);
    statusParts.push(
      t.linked ? `+${effLinks * 8}%速(${t.linkCount}线)` : '独立运行'
    );
    if (t.paralyzeTimer > 0) statusParts.push('过载瘫痪');
    else if (t.burnTimer > 0) statusParts.push('灼烧-40%速');
    else if (t.jamTimer > 0) statusParts.push('干扰-50%速');

    inspectorBar.hidden = false;
    btnConfirmPreview.hidden = true;
    btnOverclock.hidden = !canOverclock;
    if (canOverclock) {
      btnOverclockLabel.textContent = `超频Lv.2(${snap.selectedOverclockCost}◆)`;
      btnOverclock.disabled = snap.stardust < snap.selectedOverclockCost;
    }
    btnRepair.hidden = !damaged;
    if (damaged) {
      btnRepairLabel.textContent = `修复+1(${snap.selectedRepairCost}◆)`;
      btnRepair.disabled = snap.stardust < snap.selectedRepairCost;
    }
    btnRelocate.hidden = false;
    btnDismantle.hidden = false;
    inspName.textContent = `${def.name}${t.level === 2 ? ' ★Lv.2' : ' Lv.1'}`;
    inspAudit.hidden = false;
    inspAudit.textContent = `伤 ${t.totalDamage.toLocaleString()} · 净 ${t.kills}`;
    inspMeta.textContent = statusParts.join(' · ');
    btnRelocate.classList.toggle('active', snap.relocatingTowerId === t.id);
    btnRelocate.textContent =
      snap.relocatingTowerId === t.id ? '点目标格...' : '换位';
    btnDismantle.textContent = `拆${refundPct}%(+${snap.selectedRefundAmount}◆)`;
  } else if (snap.previewCell && snap.selectedBuildType) {
    const def = TOWER_DEFS[snap.selectedBuildType];
    const cost = snap.towerCosts[snap.selectedBuildType];
    const coord = `[${COL_LABELS[snap.previewCell.col]}:${String(snap.previewCell.row + 1).padStart(2, '0')}]`;
    inspectorBar.hidden = false;
    btnConfirmPreview.hidden = false;
    btnOverclock.hidden = true;
    btnRepair.hidden = true;
    btnRelocate.hidden = true;
    btnDismantle.hidden = true;
    inspName.textContent = `预览 ${def.shortName} ${coord}`;
    inspAudit.hidden = true;
    inspMeta.textContent = `将连结 ${snap.previewLinkCount} 条地脉 · 耗 ${cost}◆`;
  } else {
    inspectorBar.hidden = true;
  }

  // 弹窗 1：3 选 1 补丁
  patchModal.hidden = snap.phase !== 'patch_select';
  if (snap.phase === 'patch_select') {
    const choicesKey = snap.patchChoices.join(',') + '|' + game.getTheme();
    if (choicesKey !== lastPatchChoicesKey) {
      lastPatchChoicesKey = choicesKey;
      renderPatchModalCards(snap.patchChoices);
    }
    btnPatchReroll.disabled = snap.patchRerollsLeft <= 0;
    btnPatchReroll.textContent =
      snap.patchRerollsLeft > 0 ? `刷新协议 (${snap.patchRerollsLeft})` : '刷新协议 (已用)';
  }

  // 弹窗 2：龙化「败」字
  defeatModal.hidden = snap.phase !== 'defeat';
  if (snap.phase === 'defeat' && snap.defeatSummary) {
    if (lastPhase !== 'defeat') {
      defeatRenderer.setPalette(game.getPalette());
      defeatRenderer.start();
      defeatBox.classList.remove('shake-in');
      void defeatBox.offsetWidth;
      defeatBox.classList.add('shake-in');
    }
    const ds = snap.defeatSummary;
    defeatStats.textContent = `难度：${DIFFICULTIES[ds.difficulty].subtitle}  ·  止步第 ${String(ds.waveNumber).padStart(2, '0')} 波  ·  净化 ${ds.totalPurified} 只`;
    defeatPatches.innerHTML = '';
    if (ds.patches.length === 0) {
      const span = document.createElement('span');
      span.className = 'modal-patch-pill';
      span.textContent = '本局尚未装载补丁';
      defeatPatches.append(span);
    } else {
      for (const pid of ds.patches) {
        const pdef = PATCH_MAP[pid];
        if (!pdef) continue;
        const pill = document.createElement('span');
        pill.className = 'modal-patch-pill';
        pill.textContent = `${pdef.version} ${pdef.name}`;
        defeatPatches.append(pill);
      }
    }
    btnDefeatRewind.disabled = !ds.canRewind;
    btnDefeatRewind.textContent = !Number.isFinite(ds.rewindsLeft)
      ? '回溯本波 · 微调阵型（无限）'
      : ds.rewindsLeft > 0
        ? `回溯本波 · 微调阵型（余 ${ds.rewindsLeft} 次）`
        : '本难度回溯次数已用尽';
  } else if (lastPhase === 'defeat') {
    defeatRenderer.stop();
  }

  // 弹窗 3：黎明通关审计
  victoryModal.hidden = snap.phase !== 'victory';
  if (snap.phase === 'victory' && snap.victoryAudit && lastPhase !== 'victory') {
    const va = snap.victoryAudit;
    victoryStats.innerHTML = `
      <div class="v-stat-card"><span>剩余安眠值</span><strong>${va.wyrmSleep}/${va.maxSleep}</strong></div>
      <div class="v-stat-card"><span>峰值建塔数</span><strong>${va.peakTowers} 座</strong></div>
      <div class="v-stat-card"><span>净化采集率</span><strong>${va.captureRate}%</strong></div>
    `;
    const seals = [
      { title: '【零惊扰】', cond: '满安眠值零触巢', ok: va.sealZeroDisturb },
      { title: '【极简拓扑】', cond: '全场建塔 ≤ 6 座', ok: va.sealMinimalist },
      { title: '【高能采集】', cond: '净化率 ≥ 95%', ok: va.sealHighCapture },
    ];
    if (va.sealEclipse) {
      seals.push({ title: '【蚀月徽章】', cond: '噩梦难度专属通关', ok: true });
    }
    victorySeals.innerHTML = seals
      .map(
        (s) => `
        <div class="seal-card ${s.ok ? 'earned' : ''}">
          <span class="seal-title">${s.title}</span>
          <span class="seal-cond">${s.cond}</span>
          <span class="seal-state">${s.ok ? '✦ 印章达成' : '· 未达成'}</span>
        </div>`
      )
      .join('');
    const minText = va.bestMinTowers !== null ? `${va.bestMinTowers} 座` : '--';
    const endlessText = va.bestEndlessWave > 10 ? `第 ${va.bestEndlessWave} 波` : '尚未挑战';
    victoryRecords.textContent = `${va.mapName} [${va.difficultyName}] 纪录：最少塔通关 ${minText} · 无尽最高 ${endlessText}`;
  }

  lastPhase = snap.phase;

  // 魔导日志
  const logKey = snap.logs.map((l) => l.id).join(',');
  if (logKey !== lastLogKey) {
    lastLogKey = logKey;
    logList.innerHTML = '';
    snap.logs.forEach((entry, idx) => {
      const li = document.createElement('li');
      li.className = 'log-item';
      if (entry.alert) li.classList.add('alert');
      else if (entry.highlight) li.classList.add('highlight');
      if (idx >= 3 && !entry.alert) li.classList.add('faded');

      const t = document.createElement('span');
      t.className = 'log-time';
      t.textContent = `[${entry.time}]`;

      const txt = document.createElement('span');
      txt.textContent = entry.text;

      li.append(t, txt);
      logList.append(li);
    });
  }
}

game = new WyrmGame(canvas, audio, renderHud);
defeatRenderer = new DragonDefeatRenderer(defeatCanvas, game.getPalette());
briefingRenderer = new BriefingDiagramRenderer(briefingCanvas1, briefingCanvas2, game.getPalette());

function setBriefingPage(idx: number): void {
  briefingPage = Math.max(0, Math.min(3, idx));
  briefingTitle.textContent = BRIEFING_TITLES[briefingPage];
  briefingTabs.forEach((tab, i) => {
    const active = i === briefingPage;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  briefingPages.forEach((page, i) => {
    page.hidden = i !== briefingPage;
  });
  btnBriefingPrev.disabled = briefingPage === 0;
  btnBriefingNext.disabled = briefingPage === 3;
  briefingRenderer.setActivePage(briefingPage);
}

function openBriefing(initialPage = 0): void {
  tooltipManager.hide();
  briefingOpen = true;
  game.setExternalPause(true);
  briefingModal.hidden = false;
  try {
    briefingDontShow.checked = localStorage.getItem(BRIEFING_HIDE_KEY) === '1';
  } catch {
    briefingDontShow.checked = false;
  }
  setBriefingPage(initialPage);
  briefingRenderer.setPalette(game.getPalette());
  briefingRenderer.start();
}

function closeBriefing(): void {
  if (!briefingOpen) return;
  briefingOpen = false;
  briefingModal.hidden = true;
  briefingRenderer.stop();
  try {
    localStorage.setItem(BRIEFING_HIDE_KEY, briefingDontShow.checked ? '1' : '0');
  } catch {
    // 忽略限制
  }
  game.setExternalPause(false);

  if (!isGuideDone() && guideStep === 0) {
    setGuideStepUi(1);
  }
}

function syncThemeAndIcons(): void {
  const theme = game.getTheme();
  const palette = game.getPalette();
  const crtOn = game.isCrtEnabled();

  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.crt = crtOn ? 'on' : 'off';
  defeatRenderer.setPalette(palette);
  briefingRenderer.setPalette(palette);

  dCrtBtn.classList.toggle('active', crtOn);
  dCrtBtn.textContent = crtOn ? 'CRT:开' : 'CRT:关';
  mCrtBtn.textContent = crtOn ? 'CRT:开' : 'CRT:关';
  mCrtBtn.classList.toggle('active', crtOn);

  const shortMap: Record<ThemeId, string> = { amber: '琥', phosphor: '绿', twilight: '暮' };
  mThemeCycle.textContent = shortMap[theme];

  for (const btn of themeButtons) {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  }

  for (const type of TOWER_ORDER) {
    const dataUrl = renderTowerIconDataUrl(type, palette);
    const img = towerIconMap.get(type);
    if (img) img.src = dataUrl;
    const bImg = briefingLegendIconMap.get(type);
    if (bImg) bImg.src = dataUrl;
  }

  for (const [etype, img] of bestiaryIconMap.entries()) {
    img.src = renderEnemyIconDataUrl(etype, palette);
  }

  if (lastBossWarnId) {
    bossWarnIcon.src = renderBossIconDataUrl(lastBossWarnId, palette);
  }

  // Kenney 1-Bit CC0 离屏着色 UI 按钮图标（实时匹配当前 CRT 主题色阶）
  const atlas1Bit = game.get1BitAtlas();
  if (atlas1Bit.isLoaded()) {
    icoSummon.src = atlas1Bit.getIconDataUrl('summonStars', palette.l3);
    icoOverclock.src = atlas1Bit.getIconDataUrl('overclockGear', '#120E0A');
    icoRepair.src = atlas1Bit.getIconDataUrl('repairPlus', '#FFF6F8');
  }
}

game.get1BitAtlas().onReady(() => syncThemeAndIcons());

function syncAudioUi(): void {
  const muted = audio.isMuted();
  const ambientOn = audio.isAmbientEnabled();
  const volPercent = String(Math.round(audio.getVolume() * 100));
  dVolume.value = volPercent;
  mVolume.value = volPercent;
  dMuteBtn.textContent = muted ? '♪ 音:关' : '♪ 音:开';
  dMuteBtn.classList.toggle('active', !muted);
  mMuteBtn.textContent = muted ? '静' : '♪';
  mMuteBtn.classList.toggle('active', !muted);
  dAmbientBtn.textContent = ambientOn ? '底噪:开' : '底噪:关';
  dAmbientBtn.classList.toggle('active', ambientOn && !muted);
  mAmbientBtn.textContent = ambientOn ? '底噪:开' : '底噪:关';
  mAmbientBtn.classList.toggle('active', ambientOn && !muted);
}

syncThemeAndIcons();
syncAudioUi();
game.start();

// 首次访问自动弹出简报（开发模式传入 ?devWave 时直接跳过以便自动化验收）
const isDevJump =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('devWave');

let hideBriefingOnBoot = false;
try {
  hideBriefingOnBoot = localStorage.getItem(BRIEFING_HIDE_KEY) === '1';
} catch {
  hideBriefingOnBoot = false;
}
if (!hideBriefingOnBoot && !isDevJump) {
  openBriefing(0);
} else if (!isGuideDone() && !isDevJump) {
  setGuideStepUi(1);
}

const unlockOnce = () => audio.unlock();
window.addEventListener('pointerdown', unlockOnce, { passive: true });
window.addEventListener('keydown', unlockOnce, { passive: true });

// 简报交互
briefingTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    audio.unlock();
    audio.playUiBlip(true);
    setBriefingPage(Number(tab.dataset.page ?? 0));
  });
});
btnBriefingPrev.addEventListener('click', () => {
  audio.unlock();
  audio.playUiBlip(true);
  setBriefingPage(briefingPage - 1);
});
btnBriefingNext.addEventListener('click', () => {
  audio.unlock();
  audio.playUiBlip(true);
  setBriefingPage(briefingPage + 1);
});
btnBriefingSkip.addEventListener('click', () => {
  audio.unlock();
  audio.playUiBlip(false);
  closeBriefing();
});
btnBriefingStart.addEventListener('click', () => {
  audio.unlock();
  audio.playPatchInstall();
  closeBriefing();
});
dGuideBtn.addEventListener('click', () => {
  audio.unlock();
  audio.playUiBlip(true);
  openBriefing(0);
});
mGuideBtn.addEventListener('click', () => {
  audio.unlock();
  audio.playUiBlip(true);
  openBriefing(0);
});

let swipeStartX = 0;
briefingViewport.addEventListener(
  'touchstart',
  (e) => {
    swipeStartX = e.changedTouches[0]?.clientX ?? 0;
  },
  { passive: true }
);
briefingViewport.addEventListener(
  'touchend',
  (e) => {
    const endX = e.changedTouches[0]?.clientX ?? swipeStartX;
    const dx = endX - swipeStartX;
    if (Math.abs(dx) >= 42) setBriefingPage(briefingPage + (dx < 0 ? 1 : -1));
  },
  { passive: true }
);

guideClose.addEventListener('click', () => markGuideDone());

// 三档难度切换（战场顶栏 / 简报 / 抽屉 / 胜负面板通用）
for (const btn of diffButtons) {
  btn.addEventListener('click', () => {
    const diff = btn.dataset.diff as DifficultyId | undefined;
    if (!diff) return;
    audio.unlock();
    game.setDifficulty(diff);
  });
}

// 画布交互
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') game.handlePointerMove(e.clientX, e.clientY);
});
canvas.addEventListener('pointerleave', () => game.handlePointerLeave());
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    e.preventDefault();
    game.cancelSelection();
    return;
  }
  e.preventDefault();
  game.handlePointerTap(e.clientX, e.clientY, e.pointerType);
});
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  game.cancelSelection();
});

wyrmHintPill.addEventListener('click', () => game.triggerWyrmPet(true));

for (const type of TOWER_ORDER) {
  towerCardMap.get(type)?.addEventListener('click', () => {
    audio.unlock();
    audio.playUiBlip(true);
    game.selectBuildType(type);
  });
}

for (const btn of mapButtons) {
  btn.addEventListener('click', () => {
    const mapId = btn.dataset.map as MapId | undefined;
    if (mapId) {
      audio.unlock();
      game.switchMap(mapId);
    }
  });
}

btnPause.addEventListener('click', () => {
  game.setSpeed(0);
  if (guideStep === 3) markGuideDone();
});
btn1x.addEventListener('click', () => {
  game.setSpeed(1);
  if (guideStep === 3) markGuideDone();
});
btn2x.addEventListener('click', () => {
  game.setSpeed(2);
  if (guideStep === 3) markGuideDone();
});
mSpeedBtn.addEventListener('click', () => {
  audio.unlock();
  game.cycleSpeed();
  if (guideStep === 3) markGuideDone();
});

btnAutoWave.addEventListener('click', () => {
  audio.unlock();
  game.toggleAutoWave();
});
btnSummon.addEventListener('click', () => {
  audio.unlock();
  game.summonWave(true);
});

btnConfirmPreview.addEventListener('click', () => game.confirmPreviewBuild());
btnOverclock.addEventListener('click', () => {
  audio.unlock();
  game.overclockSelectedTower();
});
btnRepair.addEventListener('click', () => {
  audio.unlock();
  game.repairSelectedTower();
});
btnRelocate.addEventListener('click', () => game.startRelocateSelected());
btnDismantle.addEventListener('click', () => game.dismantleSelected());
btnCancelSelect.addEventListener('click', () => {
  if (!btnConfirmPreview.hidden) game.clearPreview();
  else game.cancelSelection();
});

btnPatchReroll.addEventListener('click', () => {
  audio.unlock();
  game.rerollPatchChoices();
});
btnDefeatRewind.addEventListener('click', () => {
  audio.unlock();
  game.rewindCurrentWave();
});
btnDefeatRestart.addEventListener('click', () => {
  audio.unlock();
  game.restartNightShift();
});
btnVictoryEndless.addEventListener('click', () => {
  audio.unlock();
  game.continueEndlessMode();
});
btnVictoryRestart.addEventListener('click', () => {
  audio.unlock();
  game.restartNightShift();
});

const setTheme = (id: ThemeId) => {
  audio.unlock();
  audio.playUiBlip(true);
  game.setTheme(id);
  syncThemeAndIcons();
};
for (const btn of themeButtons) {
  btn.addEventListener('click', () => {
    const id = btn.dataset.theme as ThemeId | undefined;
    if (id) setTheme(id);
  });
}
mThemeCycle.addEventListener('click', () => {
  const curIdx = THEME_ORDER.indexOf(game.getTheme());
  setTheme(THEME_ORDER[(curIdx + 1) % THEME_ORDER.length]);
});

const toggleCrt = () => {
  game.setCrtEnabled(!game.isCrtEnabled());
  syncThemeAndIcons();
};
dCrtBtn.addEventListener('click', toggleCrt);
mCrtBtn.addEventListener('click', toggleCrt);

const toggleMute = () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  game.saveState();
  syncAudioUi();
};
dMuteBtn.addEventListener('click', toggleMute);
mMuteBtn.addEventListener('click', toggleMute);

const toggleAmbient = () => {
  audio.unlock();
  audio.setAmbientEnabled(!audio.isAmbientEnabled());
  game.saveState();
  syncAudioUi();
};
dAmbientBtn.addEventListener('click', toggleAmbient);
mAmbientBtn.addEventListener('click', toggleAmbient);

const onVolumeInput = (e: Event) => {
  const input = e.target as HTMLInputElement;
  audio.unlock();
  audio.setVolume(Number(input.value) / 100);
  if (audio.isMuted() && Number(input.value) > 0) audio.setMuted(false);
  game.saveState();
  syncAudioUi();
};
dVolume.addEventListener('input', onVolumeInput);
mVolume.addEventListener('input', onVolumeInput);

const onExport = () => {
  audio.unlock();
  game.exportTopologySnapshot();
};
dExportBtn.addEventListener('click', onExport);
mExportBtn.addEventListener('click', onExport);

const closeMobileDrawer = () => {
  mobileDrawer.hidden = true;
  mSettingsBtn.classList.remove('active');
};
mSettingsBtn.addEventListener('click', () => {
  mobileDrawer.hidden = !mobileDrawer.hidden;
  mSettingsBtn.classList.toggle('active', !mobileDrawer.hidden);
});
mDrawerClose.addEventListener('click', closeMobileDrawer);

logToggle.addEventListener('click', () => {
  const isCollapsed = logPanel.classList.toggle('collapsed');
  logToggle.setAttribute('aria-expanded', String(!isCollapsed));
  logToggleText.textContent = isCollapsed ? '展开 ▾' : '收起 ▴';
});

const onResetClick = (btn: HTMLButtonElement, defaultLabel: string) => {
  const now = Date.now();
  if (now < resetConfirmUntil) {
    resetConfirmUntil = 0;
    btn.textContent = defaultLabel;
    game.restartNightShift();
    return;
  }
  resetConfirmUntil = now + 3500;
  btn.textContent = '再点确认';
  window.setTimeout(() => {
    if (Date.now() >= resetConfirmUntil) btn.textContent = defaultLabel;
  }, 3600);
};
dResetBtn.addEventListener('click', () => onResetClick(dResetBtn, '重开'));
mResetBtn.addEventListener('click', () => onResetClick(mResetBtn, '重开本局'));

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

  if (briefingOpen) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setBriefingPage(briefingPage + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setBriefingPage(briefingPage - 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeBriefing();
    }
    return;
  }

  if (e.key === '1') game.selectBuildType('ember');
  else if (e.key === '2') game.selectBuildType('frost');
  else if (e.key === '3') game.selectBuildType('gale');
  else if (e.key === '4') game.selectBuildType('prism');
  else if (e.key === 'Escape') {
    if (!mobileDrawer.hidden) closeMobileDrawer();
    else game.cancelSelection();
  } else if (e.code === 'Space') {
    e.preventDefault();
    game.cycleSpeed();
  }
});
