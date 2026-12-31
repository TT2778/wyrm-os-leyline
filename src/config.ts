import type {
  DifficultyConfig,
  DifficultyId,
  EnemyDef,
  EnemyType,
  GridPoint,
  MapDef,
  MapId,
  Palette,
  ThemeId,
  TowerDef,
  TowerType,
} from './types';

export const GRID_SIZE = 13;
export const TILE_SIZE = 16;
export const CANVAS_SIZE = GRID_SIZE * TILE_SIZE; // 208×208 逻辑像素
export const NEST_COL = 6;
export const NEST_ROW = 6;
export const STANDARD_MAX_WAVES = 10;
export const INITIAL_STARDUST = 95;
export const SAVE_STORAGE_KEY = 'wyrm_os_leyline_save_v4';
export const LEGACY_SAVE_KEY_V3 = 'wyrm_os_leyline_save_v3';

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'nightmare'];

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    name: '简单 · 浅眠巡夜',
    subtitle: '浅眠巡夜',
    badge: '[简]',
    maxSleep: 5,
    dustMult: 1.0,
    sameTowerMarkup: 0,
    hpMult: 0.88,
    maxRewinds: Number.POSITIVE_INFINITY,
    midBossEnabled: false,
    dualPressure: false,
    bossSkillCdMult: 1.2,
    bossNestSleepLoss: 1,
    eclipseBossHp: 1400,
    desc: '5 安眠 · 标准经济 · 第 10 波 Boss (1400 HP) · 无限回溯',
  },
  normal: {
    id: 'normal',
    name: '普通 · 星夜值守',
    subtitle: '星夜值守',
    badge: '[普]',
    maxSleep: 4,
    dustMult: 0.8,
    sameTowerMarkup: 0.15,
    hpMult: 1.24,
    maxRewinds: 2,
    midBossEnabled: true,
    dualPressure: false,
    bossSkillCdMult: 1.0,
    bossNestSleepLoss: 2,
    eclipseBossHp: 2000,
    desc: '4 安眠 · 0.8×星尘 · 同塔+15%费 · 双 Boss (2000 HP) · 限 2 次回溯',
  },
  nightmare: {
    id: 'nightmare',
    name: '噩梦 · 蚀月警戒',
    subtitle: '蚀月警戒',
    badge: '[噩]',
    maxSleep: 3,
    dustMult: 0.65,
    sameTowerMarkup: 0.25,
    hpMult: 1.62,
    maxRewinds: 1,
    midBossEnabled: true,
    dualPressure: true,
    bossSkillCdMult: 0.82,
    bossNestSleepLoss: 2,
    eclipseBossHp: 3300,
    desc: '3 安眠 · 0.65×星尘 · 同塔+25%费 · 高压双 Boss (3300 HP) · 限 1 次回溯',
  },
};

export const THEMES: Record<ThemeId, Palette> = {
  amber: {
    id: 'amber',
    label: '琥珀金',
    shortLabel: '琥珀',
    l0: '#120E0A',
    l1: '#3D2B16',
    l2: '#FFB000',
    l3: '#FFE7A3',
    alert: '#FF5436',
  },
  phosphor: {
    id: 'phosphor',
    label: '秘银绿',
    shortLabel: '秘银',
    l0: '#0D1412',
    l1: '#203B33',
    l2: '#5EC29A',
    l3: '#C9F2DE',
    alert: '#FF6250',
  },
  twilight: {
    id: 'twilight',
    label: '暮色星蓝',
    shortLabel: '暮蓝',
    l0: '#0C1324',
    l1: '#223456',
    l2: '#68C4E8',
    l3: '#F6D379',
    alert: '#FF5670',
  },
};

export const THEME_ORDER: ThemeId[] = ['amber', 'phosphor', 'twilight'];
export const TOWER_ORDER: TowerType[] = ['ember', 'frost', 'gale', 'prism'];

// 4 座魔法塔基础单次伤害温和回调 +18%（保留 4 线攻速上限 +32% 与校准后补丁）
export const TOWER_DEFS: Record<TowerType, TowerDef> = {
  ember: {
    type: 'ember',
    hotkey: '1',
    name: '萤火符塔',
    shortName: '萤火',
    cost: 25,
    range: 2.95,
    cooldown: 1.15,
    damage: 17,
    splashRadius: 0.9,
    desc: '火球小范围溅射',
  },
  frost: {
    type: 'frost',
    hotkey: '2',
    name: '霜铃晶塔',
    shortName: '霜铃',
    cost: 30,
    range: 2.65,
    cooldown: 1.45,
    damage: 7,
    slowFactor: 0.5,
    slowDuration: 3.2,
    bonusDust: 3,
    desc: '冰环减速 · 净化+3◆',
  },
  gale: {
    type: 'gale',
    hotkey: '3',
    name: '风铃回环',
    shortName: '风铃',
    cost: 35,
    range: 2.75,
    cooldown: 1.7,
    damage: 9,
    knockbackTiles: 1.5,
    desc: '气旋沿路吹退1.5格',
  },
  prism: {
    type: 'prism',
    hotkey: '4',
    name: '奥术棱镜',
    shortName: '棱镜',
    cost: 40,
    range: 3.05,
    cooldown: 1.35,
    damage: 14,
    maxBounces: 4,
    desc: '沿地脉友塔激光折射',
  },
};

export const BASE_TOWER_COSTS: Record<TowerType, number> = {
  ember: TOWER_DEFS.ember.cost,
  frost: TOWER_DEFS.frost.cost,
  gale: TOWER_DEFS.gale.cost,
  prism: TOWER_DEFS.prism.cost,
};

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  slime: {
    type: 'slime',
    name: '星尘史莱姆',
    maxHp: 46,
    speed: 0.9,
    reward: 7,
  },
  goblin: {
    type: 'goblin',
    name: '像素哥布林',
    maxHp: 35,
    speed: 1.24,
    reward: 8,
  },
  bat: {
    type: 'bat',
    name: '夜光蝙蝠',
    maxHp: 25,
    speed: 1.6,
    reward: 7,
  },
  beetle: {
    type: 'beetle',
    name: '晶壳甲虫',
    maxHp: 82,
    speed: 0.68,
    reward: 11,
    armorThreshold: 12, // 配合塔伤回调，单次伤害 <12 触发重甲减半
  },
  jelly: {
    type: 'jelly',
    name: '裂隙水母',
    maxHp: 48,
    speed: 0.95,
    reward: 9,
    splitsIntoWisps: 2, // 死亡分裂 2 只微型星灵
  },
  ghost: {
    type: 'ghost',
    name: '静默幽灵',
    maxHp: 40,
    speed: 1.18,
    reward: 10,
    jamRange: 1.55, // 经过塔 1.5 格内干扰 2 秒（攻速 -50%）
  },
  priest: {
    type: 'priest',
    name: '星辉祭司',
    maxHp: 54,
    speed: 0.88,
    reward: 11,
    shieldAuraCooldown: 4.0, // 每 4 秒给 2 格内友军加 1 层护盾
  },
  wisp: {
    type: 'wisp',
    name: '微型星灵',
    maxHp: 17,
    speed: 1.82,
    reward: 2,
  },
};

function rotate180(path: GridPoint[]): GridPoint[] {
  return path.map((p) => ({
    col: GRID_SIZE - 1 - p.col,
    row: GRID_SIZE - 1 - p.row,
  }));
}

// 01 环形龙巢
const RING_PATH_A: GridPoint[] = [
  { col: 6, row: 0 },
  { col: 6, row: 1 },
  { col: 6, row: 2 },
  { col: 5, row: 2 },
  { col: 4, row: 2 },
  { col: 3, row: 2 },
  { col: 2, row: 2 },
  { col: 2, row: 3 },
  { col: 2, row: 4 },
  { col: 2, row: 5 },
  { col: 2, row: 6 },
  { col: 2, row: 7 },
  { col: 2, row: 8 },
  { col: 2, row: 9 },
  { col: 2, row: 10 },
  { col: 3, row: 10 },
  { col: 4, row: 10 },
  { col: 4, row: 9 },
  { col: 4, row: 8 },
  { col: 4, row: 7 },
  { col: 4, row: 6 },
  { col: 5, row: 6 },
  { col: 6, row: 6 },
];

// 02 双翼螺旋
const SPIRAL_PATH_A: GridPoint[] = [
  { col: 2, row: 0 },
  { col: 2, row: 1 },
  { col: 2, row: 2 },
  { col: 3, row: 2 },
  { col: 4, row: 2 },
  { col: 5, row: 2 },
  { col: 6, row: 2 },
  { col: 7, row: 2 },
  { col: 8, row: 2 },
  { col: 9, row: 2 },
  { col: 10, row: 2 },
  { col: 10, row: 3 },
  { col: 10, row: 4 },
  { col: 9, row: 4 },
  { col: 8, row: 4 },
  { col: 7, row: 4 },
  { col: 6, row: 4 },
  { col: 6, row: 5 },
  { col: 6, row: 6 },
];

// 03 星界回廊
const CORRIDOR_PATH: GridPoint[] = [
  { col: 1, row: 0 },
  { col: 1, row: 1 },
  { col: 1, row: 2 },
  { col: 2, row: 2 },
  { col: 3, row: 2 },
  { col: 4, row: 2 },
  { col: 5, row: 2 },
  { col: 6, row: 2 },
  { col: 7, row: 2 },
  { col: 8, row: 2 },
  { col: 9, row: 2 },
  { col: 10, row: 2 },
  { col: 11, row: 2 },
  { col: 11, row: 3 },
  { col: 11, row: 4 },
  { col: 10, row: 4 },
  { col: 9, row: 4 },
  { col: 8, row: 4 },
  { col: 7, row: 4 },
  { col: 6, row: 4 },
  { col: 5, row: 4 },
  { col: 4, row: 4 },
  { col: 3, row: 4 },
  { col: 2, row: 4 },
  { col: 2, row: 5 },
  { col: 2, row: 6 },
  { col: 2, row: 7 },
  { col: 2, row: 8 },
  { col: 2, row: 9 },
  { col: 2, row: 10 },
  { col: 3, row: 10 },
  { col: 4, row: 10 },
  { col: 5, row: 10 },
  { col: 6, row: 10 },
  { col: 7, row: 10 },
  { col: 8, row: 10 },
  { col: 9, row: 10 },
  { col: 10, row: 10 },
  { col: 10, row: 9 },
  { col: 10, row: 8 },
  { col: 9, row: 8 },
  { col: 8, row: 8 },
  { col: 7, row: 8 },
  { col: 6, row: 8 },
  { col: 6, row: 7 },
  { col: 6, row: 6 },
];

export const MAP_ORDER: MapId[] = ['ring_nest', 'twin_spiral', 'astral_corridor'];

export const MAPS: Record<MapId, MapDef> = {
  ring_nest: {
    id: 'ring_nest',
    code: '01',
    name: '01 环形龙巢',
    shortName: '01 环形',
    desc: '圣环绕行 · 易筑闭合地脉圈',
    paths: [RING_PATH_A, rotate180(RING_PATH_A)],
  },
  twin_spiral: {
    id: 'twin_spiral',
    code: '02',
    name: '02 双翼螺旋',
    shortName: '02 螺旋',
    desc: '双翼对称 · 夹道交叉火力网',
    paths: [SPIRAL_PATH_A, rotate180(SPIRAL_PATH_A)],
  },
  astral_corridor: {
    id: 'astral_corridor',
    code: '03',
    name: '03 星界回廊',
    shortName: '03 回廊',
    desc: '超长单廊 · 风霜循环极佳试验场',
    paths: [CORRIDOR_PATH],
  },
};

const MAP_PATH_SETS: Record<MapId, Set<string>> = {
  ring_nest: new Set(MAPS.ring_nest.paths.flat().map((p) => `${p.col},${p.row}`)),
  twin_spiral: new Set(MAPS.twin_spiral.paths.flat().map((p) => `${p.col},${p.row}`)),
  astral_corridor: new Set(MAPS.astral_corridor.paths.flat().map((p) => `${p.col},${p.row}`)),
};

export function isNestArea(col: number, row: number): boolean {
  return Math.abs(col - NEST_COL) <= 1 && Math.abs(row - NEST_ROW) <= 1;
}

export function isPathCell(mapId: MapId, col: number, row: number): boolean {
  return MAP_PATH_SETS[mapId].has(`${col},${row}`);
}

export function isBuildableCell(mapId: MapId, col: number, row: number): boolean {
  if (col <= 0 || col >= GRID_SIZE - 1 || row <= 0 || row >= GRID_SIZE - 1) return false;
  if (isNestArea(col, row)) return false;
  if (isPathCell(mapId, col, row)) return false;
  return true;
}

export const COL_LABELS = 'ABCDEFGHIJKLM';
