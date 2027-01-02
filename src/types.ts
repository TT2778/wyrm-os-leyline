export type ThemeId = 'amber' | 'phosphor' | 'twilight';
export type MapId = 'ring_nest' | 'twin_spiral' | 'astral_corridor' | 'mirror_rift';
export type DifficultyId = 'easy' | 'normal' | 'nightmare';

export interface Palette {
  id: ThemeId;
  label: string;
  shortLabel: string;
  l0: string;
  l1: string;
  l2: string;
  l3: string;
  alert: string;
}

export type TowerType = 'ember' | 'frost' | 'gale' | 'prism';
export type EnemyType =
  | 'slime'
  | 'goblin'
  | 'bat'
  | 'beetle'
  | 'jelly'
  | 'ghost'
  | 'priest'
  | 'wisp';

export type BossId = 'rift_colossus' | 'eclipse_wyrm';
export type GameSpeed = 0 | 1 | 2;
export type WyrmMood = 'sleep' | 'puff' | 'happy' | 'roar';
export type RunPhase = 'playing' | 'patch_select' | 'victory' | 'defeat';

export type PatchSynergy = 'leyline' | 'frost_gale' | 'ember' | 'dragon_ops';

export type PatchId =
  | 'leyline_overclock'
  | 'infinite_prism'
  | 'resonant_arc'
  | 'overclock_matrix'
  | 'frost_shatter'
  | 'gale_sonic'
  | 'frost_alchemy'
  | 'absolute_zero'
  | 'dragonfire_sea'
  | 'twin_stars'
  | 'stardust_fountain'
  | 'ember_resonance'
  | 'shallow_breath'
  | 'dragon_majesty'
  | 'minimalist_protocol';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  subtitle: string;
  badge: string;
  maxSleep: number;
  maxNodes: number; // 终端算力节点（塔）上限：简单 Infinity / 普通 7 / 噩梦 5
  initialDust: number; // 开局初始星尘：简单 110 / 普通 85 / 噩梦 75
  refundRate: number; // 拆塔返还比例：简单 1.0 / 普通 0.8 / 噩梦 0.7
  dustMult: number;
  sameTowerMarkup: number;
  hpMult: number;
  maxRewinds: number;
  midBossEnabled: boolean;
  dualPressure: boolean;
  bossSkillCdMult: number;
  bossNestSleepLoss: number;
  midBossHp: number; // 第 5 波小 Boss 精确血量
  eclipseBossHp: number; // 第 10 波终极 Boss 精确血量
  desc: string;
}

export interface BossDef {
  id: BossId;
  code: string;
  name: string;
  wave: number;
  spriteSize: 24 | 32;
  baseHp: number;
  speed: number;
  reward: number;
  slowResist: number; // 0..1 减速抗性
  knockbackResist: number; // 0..1 击退抗性
  phaseThreshold: number; // 0..1 阶段刻度
  warningTip: string;
  nightmareTip: string;
}

export interface PatchDef {
  id: PatchId;
  version: string;
  name: string;
  synergy: PatchSynergy;
  synergyLabel: string;
  desc: string;
  icon: readonly string[];
}

export interface GridPoint {
  col: number;
  row: number;
}

export interface MapDef {
  id: MapId;
  code: string;
  name: string;
  shortName: string;
  desc: string;
  paths: GridPoint[][];
}

export interface TowerDef {
  type: TowerType;
  hotkey: string;
  name: string;
  shortName: string;
  cost: number;
  range: number;
  cooldown: number;
  damage: number;
  desc: string;
  splashRadius?: number;
  slowFactor?: number;
  slowDuration?: number;
  bonusDust?: number;
  knockbackTiles?: number;
  maxBounces?: number;
}

export interface EnemyDef {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number;
  reward: number;
  armorThreshold?: number;
  splitsIntoWisps?: number;
  jamRange?: number;
  shieldAuraCooldown?: number;
}

export interface Tower {
  id: number;
  type: TowerType;
  level: 1 | 2; // Lv.1 基础 / Lv.2 超频（伤害+30%、最大耐久 4 格）
  col: number;
  row: number;
  costPaid: number;
  hp: number; // 结构耐久（Lv.1 默认 3/3，Lv.2 为 4/4）
  maxHp: number;
  cooldownTimer: number;
  attackCounter?: number; // v3.4 余烬共振攻击计数
  linked: boolean;
  linkCount: number;
  fireFlash: number;
  chargeGlow: number;
  pulsePhase: number;
  jamTimer: number; // 静默幽灵干扰（攻速 -50%）
  burnTimer: number; // 蚀月火球灼烧（攻速 -40%）
  paralyzeTimer: number; // 过载瘫痪（无法开火，可点选手动重启）
  rebootFlash: number;
  hitFlash: number;
  totalDamage: number; // 单塔累计有效输出伤害
  kills: number; // 单塔累计净化魔物数
}

export interface Enemy {
  id: number;
  type: EnemyType;
  bossId?: BossId;
  bossTitle?: string;
  bossEnraged?: boolean; // 终极 Boss 二阶段狂暴形态（<=50% 血量）
  bossPhaseTriggered?: boolean;
  // Boss 多技能独立冷却
  skill1Cd: number; // 点名火球 / 重锤震地
  skill2Cd: number; // 裂隙召唤 / 裂隙唤灵
  skill3Cd: number; // 虚空冲刺
  skill4Cd: number; // 二阶段蚀月吐息横扫
  dashTimer: number; // 虚空冲刺剩余时间（免疫减速与击退）
  knockbackFlyTimer: number; // 眠龙怒啸击退回弹飞行时间
  knockbackStartProgress: number; // 击退起始路径进度
  stunTimer: number; // 退回起点后的重整僵直时间（2.0s）
  afterimageTimer: number;
  pathIndex: number;
  progress: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  shieldCooldown: number;
  slowTimer: number;
  slowFactor: number;
  alchemyTriggered: boolean; // v2.3 寒风炼金每怪一生最多触发 1 次额外掉落
  hitFlash: number;
  nudged: boolean;
  animPhase: number;
}

export interface BossTelegraph {
  id: number;
  bossEntityId: number;
  kind: 'snipe' | 'dash_charge' | 'sweep_beam' | 'hammer_slam';
  timer: number;
  maxTimer: number;
  targetTowerId?: number;
  targetCol?: number;
  targetRow?: number;
  targetX: number;
  targetY: number;
  angle?: number;
  radius?: number;
}

export interface BossAfterimage {
  bossId: BossId;
  enraged: boolean;
  frameIdx: number;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface RiftPortalFx {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface LeylineEdge {
  key: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  fromTowerId: number | null;
  toTowerId: number | null;
  pulse: number;
  moteOffset: number;
}

export interface Projectile {
  id: number;
  kind: 'fireball' | 'gale' | 'dragon_ember' | 'boss_fireball';
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life?: number;
  targetId: number;
  targetCol?: number;
  targetRow?: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  splashRadius: number;
  knockbackTiles: number;
  fromTowerId: number;
  sourceType: TowerType | 'wyrm' | 'boss';
  shieldBreaker?: boolean; // v3.4 余烬共振炽金龙炎弹：直接击碎护盾
}

export interface FirePool {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damagePerTick: number;
  fromTowerId: number;
}

export interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  tone:
    | 'frost'
    | 'smoke'
    | 'wyrm'
    | 'wyrm_counter'
    | 'gale'
    | 'ember'
    | 'sonic'
    | 'arc'
    | 'shield'
    | 'boss_emp'
    | 'boss_enrage';
}

export interface LaserSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  bright: boolean;
  crimson?: boolean;
  width?: number;
}

export interface StardustOrb {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  age: number;
  duration: number;
  chargeValue: number;
}

export interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'zzz' | 'dust' | 'alert' | 'crimson' | 'text';
  text?: string;
}

export interface LogEntry {
  id: number;
  time: string;
  text: string;
  highlight?: boolean;
  alert?: boolean;
}

export interface BossHudInfo {
  id: BossId;
  code: string;
  name: string;
  enraged: boolean;
  hp: number;
  maxHp: number;
  lagHp: number;
  phaseThreshold: number;
  phaseTriggered: boolean;
  shield: number;
  hitFlash: boolean;
}

export interface BossWarningBanner {
  bossId: BossId;
  code: string;
  name: string;
  tip: string;
  remainingSec: number;
}

export interface WaveSnapshot {
  waveNumber: number;
  stardust: number;
  wyrmSleep: number;
  wyrmCharge: number;
  totalPurified: number;
  totalNudges: number;
  peakTowers: number;
  recentOutcomes: boolean[];
  patches: PatchId[];
  endlessMode: boolean;
  networkAttackCounter: number;
  towers: Array<{
    type: TowerType;
    level?: 1 | 2;
    col: number;
    row: number;
    costPaid: number;
    hp: number;
    totalDamage?: number;
    kills?: number;
  }>;
}

export interface MapDifficultyRecord {
  bestMinTowers: number | null;
  bestEndlessWave: number;
  cleared: boolean;
  eclipseBadge: boolean;
}

export interface MapSaveData {
  stardust: number;
  waveNumber: number;
  totalPurified: number;
  totalNudges: number;
  peakTowers: number;
  wyrmSleep: number;
  wyrmCharge: number;
  rewindsUsed: number;
  recentOutcomes: boolean[];
  patches: PatchId[];
  endlessMode: boolean;
  towers: Array<{
    type: TowerType;
    level?: 1 | 2;
    col: number;
    row: number;
    costPaid?: number;
    hp?: number;
    totalDamage?: number;
    kills?: number;
  }>;
}

export interface SaveStateV4 {
  version: 4;
  activeMapId: MapId;
  difficulty: DifficultyId;
  autoWave: boolean;
  theme: ThemeId;
  crtEnabled: boolean;
  muted: boolean;
  ambientEnabled?: boolean;
  volume: number;
  maps: Partial<Record<string, MapSaveData>>;
  records: Partial<Record<string, MapDifficultyRecord>>;
}

export interface VictoryAudit {
  mapName: string;
  difficulty: DifficultyId;
  difficultyName: string;
  captureRate: number;
  wyrmSleep: number;
  maxSleep: number;
  peakTowers: number;
  currentTowers: number;
  totalPurified: number;
  sealZeroDisturb: boolean;
  sealMinimalist: boolean;
  sealHighCapture: boolean;
  sealEclipse: boolean;
  bestMinTowers: number | null;
  bestEndlessWave: number;
  patches: PatchId[];
}

export interface DefeatSummary {
  difficulty: DifficultyId;
  waveNumber: number;
  totalPurified: number;
  patches: PatchId[];
  canRewind: boolean;
  rewindsLeft: number;
}

export interface HudSnapshot {
  activeMapId: MapId;
  mapName: string;
  difficulty: DifficultyId;
  difficultyBadge: string;
  difficultyName: string;
  phase: RunPhase;
  endlessMode: boolean;
  stardust: number;
  captureRate: number;
  recentCount: number;
  wyrmSleep: number;
  maxSleep: number;
  wyrmCharge: number;
  wyrmReady: boolean;
  overdriveSec: number;
  waveNumber: number;
  waveActive: boolean;
  waitingFirstTower: boolean; // 首波防抢跑：第 1 波尚未放塔且未手动唤雾时为 true
  standardMaxWaves: number;
  linkCount: number;
  towerCount: number;
  maxNodes: number; // 当前生效节点上限（简单 Infinity / 普通 7 / 噩梦 5；极简协议 -1）
  refundRate: number; // 当前难度拆塔返还比例（1.0 / 0.8 / 0.7）
  minimalistActive: boolean;
  speed: GameSpeed;
  autoWave: boolean;
  selectedBuildType: TowerType | null;
  selectedTower: Tower | null;
  selectedRepairCost: number;
  selectedOverclockCost: number;
  selectedRefundAmount: number;
  nodeCapToast: string | null;
  relocatingTowerId: number | null;
  previewCell: GridPoint | null;
  previewLinkCount: number;
  hoverText: string;
  installedPatches: PatchId[];
  patchChoices: PatchId[];
  patchRerollsLeft: number;
  bossHud: BossHudInfo | null;
  bossWarning: BossWarningBanner | null;
  bossActive: boolean;
  paralyzedTowerCount: number;
  victoryAudit: VictoryAudit | null;
  defeatSummary: DefeatSummary | null;
  mapRecord: MapDifficultyRecord;
  towerCosts: Record<TowerType, number>;
  logs: LogEntry[];
}
