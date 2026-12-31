import type { BossDef, BossId, DifficultyId } from '../types';

/**
 * 独立 Boss 数据注册表（提速、高控制抗性、高血量、多技能循环）
 */
export const BOSS_DEFS: Record<BossId, BossDef> = {
  rift_colossus: {
    id: 'rift_colossus',
    code: '[ERR_05]',
    name: '裂隙巨像',
    wave: 5,
    spriteSize: 24,
    baseHp: 640, // 简单 450 / 普通 640 / 噩梦 835（由难度表 midBossHp 精确覆写）
    speed: 0.68,
    reward: 58,
    slowResist: 0.55, // 55% 减速抗性
    knockbackResist: 0.8, // 80% 击退抗性
    phaseThreshold: 0.5,
    warningTip: '重锤震地拆塔 · 周期唤灵 · 撞巢触发眠龙反击击退',
    nightmareTip: '重装裂变体 · 高频重锤拆塔 + 周期招兵 + 半血护盾爆发',
  },
  eclipse_wyrm: {
    id: 'eclipse_wyrm',
    code: '[CRITICAL_10]',
    name: '蚀月古龙·虚影',
    wave: 10,
    spriteSize: 32,
    baseHp: 2100, // 简单 1400 / 普通 2100 / 噩梦 3400（由难度表 eclipseBossHp 精确覆写）
    speed: 0.6, // 较初版 +20%（二阶段狂暴再 +20%）
    reward: 130,
    slowResist: 0.55, // 55% 减速抗性（恢复霜铃减速战略价值）
    knockbackResist: 0.85, // 85% 击退抗性
    phaseThreshold: 0.5, // 50% 血量触发狂暴二阶段变身与蚀月吐息横扫
    warningTip: '点名火球拆塔(1.6s预警) · 裂隙招兵 · 虚空冲刺 · 半血狂暴横扫',
    nightmareTip: '蚀月极危体 · 携星辉祭司护航 · 半血狂暴横扫（善用拆移与眠龙反击）',
  },
};

export function getBossForWave(
  wave: number,
  difficulty: DifficultyId,
  endlessMode: boolean
): BossDef | null {
  if (!endlessMode) {
    if (wave === 5 && difficulty !== 'easy') {
      return BOSS_DEFS.rift_colossus;
    }
    if (wave === 10) {
      return BOSS_DEFS.eclipse_wyrm;
    }
    return null;
  }

  if (wave > 10 && wave % 5 === 0) {
    return wave % 10 === 0 ? BOSS_DEFS.eclipse_wyrm : BOSS_DEFS.rift_colossus;
  }
  return null;
}
