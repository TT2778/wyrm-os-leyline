import type { Palette, PatchDef, PatchId, Tower, TowerType } from '../types';

/**
 * 12 条高协同轻肉鸽魔导热更新补丁定义与计算钩子
 * （独立模块，便于后续持续扩展新词条与新流派）
 */
export const PATCH_LIST: readonly PatchDef[] = [
  // ==================== [地脉流] ====================
  {
    id: 'leyline_overclock',
    version: 'v1.1',
    name: '地脉超频',
    synergy: 'leyline',
    synergyLabel: '地脉流',
    desc: '地脉最大连结距离提升至 4.5 格；每连结 1 条有效连线，攻速额外 +4%。',
    icon: [
      '....33....',
      '...3223...',
      '..2.33.2..',
      '.2..22..2.',
      '3222332223',
      '3222332223',
      '.2..22..2.',
      '..2.33.2..',
      '...3223...',
      '....33....',
    ],
  },
  {
    id: 'infinite_prism',
    version: 'v1.2',
    name: '无限棱镜',
    synergy: 'leyline',
    synergyLabel: '地脉流',
    desc: '奥术棱镜沿地脉折射次数 +3，且每次弹跳伤害递增 +12%（上限 +65%）。',
    icon: [
      '....33....',
      '...3..3...',
      '..2.33.2..',
      '.2.3003.2.',
      '3.303303.3',
      '3.303303.3',
      '.2.3003.2.',
      '..2.33.2..',
      '...3..3...',
      '....33....',
    ],
  },
  {
    id: 'resonant_arc',
    version: 'v1.3',
    name: '共振电弧',
    synergy: 'leyline',
    synergyLabel: '地脉流',
    desc: '地脉网络每累计攻击 8 次，自动沿全部连线释放高频电弧灼击路过魔物。',
    icon: [
      '.....33...',
      '....332...',
      '...332....',
      '..333333..',
      '.2223332..',
      '....332...',
      '...332....',
      '..332.....',
      '.33.......',
      '..........',
    ],
  },
  {
    id: 'overclock_matrix',
    version: 'v1.4',
    name: '过载矩阵',
    synergy: 'leyline',
    synergyLabel: '地脉流',
    desc: '每座 Lv.2 超频塔为其地脉直连的友塔提供 +12% 伤害光环（单塔最多叠 2 层 +24%）。',
    icon: [
      '.3......3.',
      '..2....2..',
      '...3333...',
      '..323323..',
      '..330033..',
      '..323323..',
      '...3333...',
      '..2....2..',
      '.3......3.',
      '..........',
    ],
  },

  // ==================== [霜风流] ====================
  {
    id: 'frost_shatter',
    version: 'v2.1',
    name: '冰晶碎裂',
    synergy: 'frost_gale',
    synergyLabel: '霜风流',
    desc: '霜铃减速强化至 66%；被减速魔物净化时炸裂冰晶，对周围 1.5 格造成溅射伤害。',
    icon: [
      '....3.....',
      '.3..2..3..',
      '..2.3.2...',
      '...232....',
      '323333323.',
      '...232....',
      '..2.3.2...',
      '.3..2..3..',
      '....3.....',
      '..........',
    ],
  },
  {
    id: 'gale_sonic',
    version: 'v2.2',
    name: '逆风音爆',
    synergy: 'frost_gale',
    synergyLabel: '霜风流',
    desc: '风铃回环击退距离 +60%（至 2.4 格），吹退瞬间附带范围音爆伤害。',
    icon: [
      '..3333....',
      '.322223...',
      '22....22..',
      '..3333.2..',
      '.32..23...',
      '22.33.22..',
      '..2..22...',
      '...223....',
      '....333...',
      '..........',
    ],
  },
  {
    id: 'frost_alchemy',
    version: 'v2.3',
    name: '寒风炼金',
    synergy: 'frost_gale',
    synergyLabel: '霜风流',
    desc: '被风铃吹退的魔物若处于减速状态，刷新减速时长并触发 1 次额外星尘掉落（每怪限 1 次）。',
    icon: [
      '....33....',
      '...3223...',
      '..323323..',
      '.22322322.',
      '2.223322.2',
      '..2.22.2..',
      '...2332...',
      '..323323..',
      '...3..3...',
      '..........',
    ],
  },
  {
    id: 'absolute_zero',
    version: 'v2.4',
    name: '绝对零度',
    synergy: 'frost_gale',
    synergyLabel: '霜风流',
    desc: '霜铃冰环射程 +20%；处于减速中的魔物承受的所有伤害额外 +20%。',
    icon: [
      '....33....',
      '.3..22..3.',
      '..3.33.3..',
      '...3223...',
      '3232332323',
      '...3223...',
      '..3.33.3..',
      '.3..22..3.',
      '....33....',
      '..........',
    ],
  },

  // ==================== [萤火流] ====================
  {
    id: 'dragonfire_sea',
    version: 'v3.1',
    name: '龙炎火海',
    synergy: 'ember',
    synergyLabel: '萤火流',
    desc: '萤火符塔溅射范围 +50%，落地留存 3 秒像素火海持续灼烧路过魔物。',
    icon: [
      '....3.....',
      '...332....',
      '..32332...',
      '.2323322..',
      '.2233322..',
      '223323322.',
      '223222322.',
      '.2222222..',
      '112222211.',
      '..........',
    ],
  },
  {
    id: 'twin_stars',
    version: 'v3.2',
    name: '双星连珠',
    synergy: 'ember',
    synergyLabel: '萤火流',
    desc: '萤火符塔每次齐射 2 颗 65% 伤害微偏转火球（合计 130%），奏响双音和弦。',
    icon: [
      '..3.......',
      '.333......',
      '..3..2....',
      '....2..3..',
      '...2..333.',
      '..2....3..',
      '.22..22...',
      '22..22....',
      '..........',
      '..........',
    ],
  },
  {
    id: 'stardust_fountain',
    version: 'v3.3',
    name: '星尘喷泉',
    synergy: 'ember',
    synergyLabel: '萤火流',
    desc: '萤火符塔净化魔物时有 20% 概率爆发 2 倍星尘掉落与璀璨星尘泉涌。',
    icon: [
      '.3..3..3..',
      '..2.3.2...',
      '...333....',
      '....3.....',
      '...232....',
      '..22322...',
      '.2223222..',
      '.1222221..',
      '..11111...',
      '..........',
    ],
  },
  {
    id: 'ember_resonance',
    version: 'v3.4',
    name: '余烬共振',
    synergy: 'ember',
    synergyLabel: '萤火流',
    desc: '萤火符塔每第 3 次攻击发射炽金龙炎弹，造成 180% 伤害并直接击碎目标护盾。',
    icon: [
      '....33....',
      '...3333...',
      '..332233..',
      '.33233233.',
      '.32333323.',
      '..323323..',
      '...3223...',
      '....33....',
      '....22....',
      '..........',
    ],
  },

  // ==================== [龙息与运营流] ====================
  {
    id: 'shallow_breath',
    version: 'v4.1',
    name: '浅眠龙息',
    synergy: 'dragon_ops',
    synergyLabel: '龙息运营',
    desc: '巨龙安眠充能速度翻倍；每次摸龙触发吐息后，全塔攻速 +60% 持续 8 秒。',
    icon: [
      '.....333..',
      '...33223..',
      '..32222...',
      '.32022....',
      '322222.3..',
      '.22222333.',
      '..2222.3..',
      '...222....',
      '....11....',
      '..........',
    ],
  },
  {
    id: 'dragon_majesty',
    version: 'v4.2',
    name: '龙威护巢',
    synergy: 'dragon_ops',
    synergyLabel: '龙息运营',
    desc: '每波结束自动恢复 1 点安眠值（上限 5）；魔物进入龙巢 3 格内自动喷吐扇形火星。',
    icon: [
      '..3....3..',
      '..32..23..',
      '..223322..',
      '.22322322.',
      '.22022022.',
      '..222222..',
      '...2332...',
      '..3.22.3..',
      '.3..33..3.',
      '..........',
    ],
  },
  {
    id: 'minimalist_protocol',
    version: 'v4.3',
    name: '极简协议',
    synergy: 'dragon_ops',
    synergyLabel: '龙息运营',
    desc: '节点上限 -1（最低 3），但全塔伤害 +40% 且建造与超频费用 -20%。',
    icon: [
      '.22222222.',
      '.2......2.',
      '.2.3333.2.',
      '.2.3..3.2.',
      '.2.3333.2.',
      '.2....3.2.',
      '.2.3333.2.',
      '.2......2.',
      '.22222222.',
      '..........',
    ],
  },
];

export const PATCH_MAP: Record<PatchId, PatchDef> = PATCH_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PatchId, PatchDef>
);

export function hasPatch(installed: readonly PatchId[], id: PatchId): boolean {
  return installed.includes(id);
}

/**
 * 抽取最多 3 张不重复且尚未装载的随机补丁（支持排除当前候选以保证刷新有新面孔）
 */
export function rollPatchChoices(
  installed: readonly PatchId[],
  excludeCurrent: readonly PatchId[] = []
): PatchId[] {
  const available = PATCH_LIST.filter((p) => !installed.includes(p.id)).map((p) => p.id);
  if (available.length <= 3) return available;

  // 刷新时优先抽与上一批不同的词条
  const freshPool = available.filter((id) => !excludeCurrent.includes(id));
  const pool = freshPool.length >= 3 ? [...freshPool] : [...available];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 3);
}

// ============================================================
// 补丁数值计算钩子（供引擎实时调用，确保 12 条词条 100% 实效）
// ============================================================

export function getLeylineMaxDist(installed: readonly PatchId[]): number {
  return hasPatch(installed, 'leyline_overclock') ? 4.52 : 3.01;
}

export function getEffectiveNodeCap(
  baseMaxNodes: number,
  installed: readonly PatchId[]
): number {
  if (!Number.isFinite(baseMaxNodes)) return Number.POSITIVE_INFINITY;
  if (hasPatch(installed, 'minimalist_protocol')) {
    return Math.max(3, baseMaxNodes - 1);
  }
  return baseMaxNodes;
}

export function getEffectiveTowerCost(
  baseCost: number,
  installed: readonly PatchId[],
  sameTypeCount = 0,
  sameTowerMarkup = 0
): number {
  const scaled = baseCost * (1 + Math.max(0, sameTypeCount) * sameTowerMarkup);
  const discounted = hasPatch(installed, 'minimalist_protocol') ? scaled * 0.8 : scaled;
  return Math.max(10, Math.round(discounted));
}

export function getEffectiveOverclockCost(
  baseCost: number,
  installed: readonly PatchId[]
): number {
  const raw = baseCost * 1.5;
  const discounted = hasPatch(installed, 'minimalist_protocol') ? raw * 0.8 : raw;
  return Math.max(15, Math.round(discounted));
}

export function getTowerSpeedMultiplier(
  tower: Tower,
  installed: readonly PatchId[],
  overdriveActive: boolean
): number {
  let mult = 1;
  if (tower.linked) {
    // 每座塔最多计入 4 条有效连线，单条 +8%（基础连线攻速上限 +32%）
    const effectiveLinks = Math.min(4, tower.linkCount);
    mult += effectiveLinks * 0.08;
    if (hasPatch(installed, 'leyline_overclock')) {
      // v1.1 地脉超频：每多连 1 座额外 +4%（封顶计 4 条）
      mult += effectiveLinks * 0.04;
    }
  }
  if (overdriveActive) {
    mult *= 1.6; // v4.1 浅眠龙息：摸龙后全塔攻速 +60%
  }
  if (tower.jamTimer > 0) {
    mult *= 0.5; // 静默幽灵信号干扰：攻速 -50%
  }
  if (tower.burnTimer > 0) {
    mult *= 0.6; // 蚀月火球灼烧：攻速 -40%
  }
  return mult;
}

export function getGlobalDamageMultiplier(
  _towerCount: number,
  installed: readonly PatchId[]
): number {
  if (hasPatch(installed, 'minimalist_protocol')) {
    return 1.4; // v4.3 极简协议：节点上限 -1（最低 3），全塔伤害 +40%
  }
  return 1.0;
}

export function getEmberSplashTiles(
  baseTiles: number,
  installed: readonly PatchId[]
): number {
  return hasPatch(installed, 'dragonfire_sea') ? baseTiles * 1.5 : baseTiles;
}

export function getFrostSlowParams(
  baseFactor: number,
  baseDuration: number,
  installed: readonly PatchId[]
): { factor: number; duration: number; rangeMult: number } {
  const rangeMult = hasPatch(installed, 'absolute_zero') ? 1.2 : 1.0;
  if (hasPatch(installed, 'frost_shatter')) {
    return { factor: 0.34, duration: baseDuration + 1.2, rangeMult };
  }
  return { factor: baseFactor, duration: baseDuration, rangeMult };
}

export function getOverclockMatrixBonus(
  towerId: number,
  towers: readonly Tower[],
  leylines: ReadonlyArray<{ fromTowerId: number | null; toTowerId: number | null }>,
  installed: readonly PatchId[]
): number {
  if (!hasPatch(installed, 'overclock_matrix')) return 1.0;
  let lv2Neighbors = 0;
  const seen = new Set<number>();
  for (const edge of leylines) {
    let otherId: number | null = null;
    if (edge.fromTowerId === towerId) otherId = edge.toTowerId;
    else if (edge.toTowerId === towerId) otherId = edge.fromTowerId;
    if (otherId === null || seen.has(otherId)) continue;
    seen.add(otherId);
    const neighbor = towers.find((t) => t.id === otherId);
    if (neighbor && neighbor.level === 2) {
      lv2Neighbors++;
    }
  }
  return 1 + Math.min(2, lv2Neighbors) * 0.12;
}

export function getGaleKnockbackTiles(
  baseTiles: number,
  installed: readonly PatchId[]
): number {
  return hasPatch(installed, 'gale_sonic') ? baseTiles * 1.6 : baseTiles;
}

export function getPrismBounceParams(
  baseBounces: number,
  installed: readonly PatchId[]
): { maxBounces: number; rampPerBounce: number; maxRampBonus: number } {
  if (hasPatch(installed, 'infinite_prism')) {
    return { maxBounces: baseBounces + 3, rampPerBounce: 0.12, maxRampBonus: 0.65 };
  }
  return { maxBounces: baseBounces, rampPerBounce: 0, maxRampBonus: 0 };
}

export function getWyrmChargeMultiplier(installed: readonly PatchId[]): number {
  return hasPatch(installed, 'shallow_breath') ? 2.0 : 1.0;
}

export function shouldTriggerPatchDraft(waveJustCleared: number, endlessMode: boolean): boolean {
  if (!endlessMode) {
    return waveJustCleared === 2 || waveJustCleared === 5 || waveJustCleared === 8;
  }
  return waveJustCleared > 10 && (waveJustCleared - 8) % 3 === 0;
}

export function renderPatchIconDataUrl(patchId: PatchId, palette: Palette): string {
  const def = PATCH_MAP[patchId];
  const canvas = document.createElement('canvas');
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  for (let row = 0; row < def.icon.length; row++) {
    const line = def.icon[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      ctx.fillStyle =
        ch === '0'
          ? palette.l0
          : ch === '1'
            ? palette.l1
            : ch === '2'
              ? palette.l2
              : palette.l3;
      ctx.fillRect(col, row, 1, 1);
    }
  }
  return canvas.toDataURL();
}

export function getTowerCostTable(
  baseCosts: Record<TowerType, number>,
  installed: readonly PatchId[],
  towers: readonly Tower[] = [],
  sameTowerMarkup = 0
): Record<TowerType, number> {
  const counts: Record<TowerType, number> = { ember: 0, frost: 0, gale: 0, prism: 0 };
  for (const t of towers) counts[t.type]++;
  return {
    ember: getEffectiveTowerCost(baseCosts.ember, installed, counts.ember, sameTowerMarkup),
    frost: getEffectiveTowerCost(baseCosts.frost, installed, counts.frost, sameTowerMarkup),
    gale: getEffectiveTowerCost(baseCosts.gale, installed, counts.gale, sameTowerMarkup),
    prism: getEffectiveTowerCost(baseCosts.prism, installed, counts.prism, sameTowerMarkup),
  };
}
