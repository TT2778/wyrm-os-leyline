import { Kenney1BitTintAtlas, type Kenney1BitTileId } from './assets1bit';
import { MusicBoxAudio } from './audio';
import {
  BASE_TOWER_COSTS,
  CANVAS_SIZE,
  COL_LABELS,
  DIFFICULTIES,
  ENEMY_DEFS,
  GRID_SIZE,
  INITIAL_STARDUST,
  isBuildableCell,
  isNestArea,
  isPathCell,
  LEGACY_SAVE_KEY_V3,
  MAPS,
  NEST_COL,
  NEST_ROW,
  SAVE_STORAGE_KEY,
  STANDARD_MAX_WAVES,
  THEMES,
  TILE_SIZE,
  TOWER_DEFS,
} from './config';
import { BOSS_DEFS, getBossForWave } from './core/bosses';
import {
  getEffectiveNodeCap,
  getEffectiveOverclockCost,
  getEffectiveTowerCost,
  getEmberSplashTiles,
  getFrostSlowParams,
  getGaleKnockbackTiles,
  getGlobalDamageMultiplier,
  getLeylineMaxDist,
  getOverclockMatrixBonus,
  getPrismBounceParams,
  getTowerCostTable,
  getTowerSpeedMultiplier,
  getWyrmChargeMultiplier,
  hasPatch,
  PATCH_MAP,
  rollPatchChoices,
  shouldTriggerPatchDraft,
} from './core/patches';
import {
  BOSS_AGGRESSIVE_PALETTE,
  BOSS_ENRAGED_SPRITES,
  BOSS_SPRITES,
  ENEMY_SPRITES,
  SpriteAtlasCache,
  TOWER_SPRITES,
  WYRM_SPRITES,
} from './sprites';
import type {
  BossAfterimage,
  BossDef,
  BossHudInfo,
  BossId,
  BossTelegraph,
  BossWarningBanner,
  DefeatSummary,
  DifficultyConfig,
  DifficultyId,
  Enemy,
  EnemyType,
  FirePool,
  GameSpeed,
  GridPoint,
  HudSnapshot,
  LaserSegment,
  LeylineEdge,
  LogEntry,
  MapDifficultyRecord,
  MapId,
  MapSaveData,
  Palette,
  PatchId,
  PixelParticle,
  Projectile,
  RiftPortalFx,
  RingEffect,
  RunPhase,
  SaveStateV4,
  StardustOrb,
  ThemeId,
  Tower,
  TowerType,
  VictoryAudit,
  WaveSnapshot,
  WyrmMood,
} from './types';

interface SpawnItem {
  type: EnemyType;
  pathIndex: number;
  delay: number;
  bossId?: BossId;
}

const PET_IDLE_LOGS = [
  '轻抚了沉睡的巨龙，它开心眯眼发出一声满足咕噜',
  '眠龙眯眼吐出一缕暖息，继续在光晕中安睡',
  '你替巨龙理顺了鳞片，地脉泛起一丝暖意',
];

const TOWER_MAX_HP = 3;

function nowClock(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function slotKey(mapId: MapId, diff: DifficultyId): string {
  return `${mapId}_${diff}`;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  dashed = false,
  dashOffset = 0,
  thickness = 1
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;
  let step = 0;

  ctx.fillStyle = color;
  while (true) {
    if (!dashed || (step + dashOffset) % 4 < 2) {
      ctx.fillRect(ix0, iy0, thickness, thickness);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
    step++;
  }
}

function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  dotted = false
): void {
  const r = Math.max(1, Math.round(radius));
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  let x = r;
  let y = 0;
  let err = 1 - r;
  let idx = 0;

  ctx.fillStyle = color;
  while (x >= y) {
    if (!dotted || idx % 3 === 0) {
      ctx.fillRect(icx + x, icy + y, 1, 1);
      ctx.fillRect(icx + y, icy + x, 1, 1);
      ctx.fillRect(icx - y, icy + x, 1, 1);
      ctx.fillRect(icx - x, icy + y, 1, 1);
      ctx.fillRect(icx - x, icy - y, 1, 1);
      ctx.fillRect(icx - y, icy - x, 1, 1);
      ctx.fillRect(icx + y, icy - x, 1, 1);
      ctx.fillRect(icx + x, icy - y, 1, 1);
    }
    y++;
    idx++;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x--;
      err += 2 * (y - x) + 1;
    }
  }
}

function createDefaultRecord(): MapDifficultyRecord {
  return {
    bestMinTowers: null,
    bestEndlessWave: 0,
    cleared: false,
    eclipseBadge: false,
  };
}

function createDefaultMapSave(diff: DifficultyId): MapSaveData {
  return {
    stardust: DIFFICULTIES[diff].initialDust,
    waveNumber: 1,
    totalPurified: 0,
    totalNudges: 0,
    peakTowers: 0,
    wyrmSleep: DIFFICULTIES[diff].maxSleep,
    wyrmCharge: 0,
    rewindsUsed: 0,
    recentOutcomes: [],
    patches: [],
    endlessMode: false,
    towers: [],
  };
}

export class WyrmGame {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly audio: MusicBoxAudio;
  private readonly onHudChange: (snapshot: HudSnapshot) => void;
  private readonly atlas = new SpriteAtlasCache();
  // Boss 独立离屏缓存：恒定使用破色绯红紫黑调色盘，绝不与主题混色
  private readonly bossAtlas = new SpriteAtlasCache();
  // Kenney 1-Bit CC0 离屏着色图集（实时映射到当前 CRT 主题色阶）
  private readonly kenney1Bit = new Kenney1BitTintAtlas();
  // 环境星界微尘（极低干扰、提升战场呼吸纵深感）
  private readonly ambientDust = Array.from({ length: 14 }, (_, i) => ({
    x: ((i * 37 + 19) % 196) + 6,
    y: ((i * 53 + 11) % 196) + 6,
    speedY: 2.2 + (i % 4) * 0.9,
    phase: i * 1.17,
  }));

  private theme: ThemeId = 'amber';
  private crtEnabled = true;
  private activeMapId: MapId = 'ring_nest';
  private difficulty: DifficultyId = 'normal';
  private mapSaves: Partial<Record<string, MapSaveData>> = {};
  private records: Partial<Record<string, MapDifficultyRecord>> = {};

  private phase: RunPhase = 'playing';
  private endlessMode = false;

  private towers: Tower[] = [];
  private enemies: Enemy[] = [];
  private leylines: LeylineEdge[] = [];
  private projectiles: Projectile[] = [];
  private firePools: FirePool[] = [];
  private rings: RingEffect[] = [];
  private lasers: LaserSegment[] = [];
  private stardustOrbs: StardustOrb[] = [];
  private particles: PixelParticle[] = [];
  private bossTelegraphs: BossTelegraph[] = [];
  private bossAfterimages: BossAfterimage[] = [];
  private riftPortals: RiftPortalFx[] = [];
  private logs: LogEntry[] = [];

  private nextId = 1;
  private stardust = INITIAL_STARDUST;
  private waveNumber = 1;
  private waveActive = false;
  private totalPurified = 0;
  private totalNudges = 0;
  private peakTowers = 0;
  private wyrmSleep = DIFFICULTIES.normal.maxSleep;
  private wyrmCharge = 0;
  private rewindsUsed = 0;
  private recentOutcomes: boolean[] = [];

  private installedPatches: PatchId[] = [];
  private patchChoices: PatchId[] = [];
  private patchRerollsLeft = 1;
  private networkAttackCounter = 0;
  private overdriveTimer = 0;
  private dragonMajestyCooldown = 0;

  // Boss 演出与氛围计时
  private bossWarning: BossWarningBanner | null = null;
  private bossLagHp = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0; // 二阶段狂暴变身 0.45s 慢动作
  private bossScreenShake = 0;
  private bossHeartbeatTimer = 0;
  private nodeCapToastText: string | null = null;
  private nodeCapToastTimer = 0;

  private waveSnapshot: WaveSnapshot | null = null;
  private victoryAudit: VictoryAudit | null = null;
  private defeatSummary: DefeatSummary | null = null;

  private speed: GameSpeed = 1;
  private externalPause = false;
  private guideStep: 0 | 1 | 2 | 3 = 0;
  private autoWave = true;
  private firstWaveStarted = false;
  private spawnQueue: SpawnItem[] = [];
  private spawnCooldown = 0;
  private autoWaveTimer = 1.6;

  private selectedBuildType: TowerType | null = 'ember';
  private selectedTowerId: number | null = null;
  private relocatingTowerId: number | null = null;
  private hoverCell: GridPoint | null = null;
  private previewCell: GridPoint | null = null;

  private elapsed = 0;
  private wyrmMood: WyrmMood = 'sleep';
  private wyrmMoodTimer = 0;
  private wyrmShimmer = 0;
  private zzzTimer = 0;
  private hudDirty = true;
  private hudEmitTimer = 0;
  private saveTimer = 0;
  private rafId = 0;
  private lastFrameTs = 0;
  private prefersReducedMotion = false;

  constructor(
    canvas: HTMLCanvasElement,
    audio: MusicBoxAudio,
    onHudChange: (snapshot: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化 2D Canvas 上下文');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.audio = audio;
    this.onHudChange = onHudChange;

    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.loadSave();
    this.applyActiveSlotState(false);

    // 仅限开发环境 URL 参数快速跳波验证（生产构建自动剔除）
    // 跳至第 10 波时自动预装 3 个随机魔导补丁并补齐合理星尘预算，避免“0 补丁空身测试”体感失真
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qDiff = params.get('devDiff') as DifficultyId | null;
      if (qDiff && qDiff in DIFFICULTIES) {
        this.difficulty = qDiff;
        this.applyActiveSlotState(true);
      }
      const qWave = Number(params.get('devWave') ?? 0);
      if (qWave >= 1 && qWave <= 20) {
        const diff = this.getDiffConfig();
        this.phase = 'playing';
        this.endlessMode = false;
        this.waveNumber = Math.floor(qWave);
        this.firstWaveStarted = this.waveNumber > 1;
        this.wyrmSleep = diff.maxSleep;
        this.wyrmCharge = 0;
        this.waveActive = false;
        this.towers = [];
        this.spawnQueue = [];
        this.enemies = [];
        this.bossTelegraphs = [];
        this.bossAfterimages = [];
        this.riftPortals = [];
        this.installedPatches = [];

        const defaultPatchCount =
          this.waveNumber >= 9 ? 3 : this.waveNumber >= 6 ? 2 : this.waveNumber >= 3 ? 1 : 0;
        const rawPatchParam = params.get('devPatches');
        const targetPatchCount =
          rawPatchParam !== null ? Math.max(0, Math.min(6, Math.floor(Number(rawPatchParam)))) : defaultPatchCount;
        if (targetPatchCount > 0) {
          const picked: PatchId[] = [];
          while (picked.length < targetPatchCount) {
            const batch = rollPatchChoices(picked);
            if (batch.length === 0) break;
            for (const pid of batch) {
              if (picked.length < targetPatchCount) picked.push(pid);
            }
          }
          this.installedPatches = picked;
        }
      }
      const rawDust = params.get('devDust');
      if (rawDust !== null && Number(rawDust) >= 0) {
        this.stardust = Math.floor(Number(rawDust));
      } else if (qWave >= 1) {
        // 未显式传 devDust 时，按波次与难度补齐贴近实战的星尘预算
        const diff = this.getDiffConfig();
        this.stardust = qWave >= 10 ? 480 : qWave >= 5 ? 260 : diff.initialDust;
      }
      if (qWave >= 1 || rawDust !== null) {
        this.rebuildLeylines();
        this.captureWaveSnapshot();
        if (this.installedPatches.length > 0) {
          const names = this.installedPatches.map((id) => PATCH_MAP[id]?.name ?? id).join(' / ');
          this.pushLog(`DEV 跳波 W${this.waveNumber} · 预装补丁：${names}`, true);
        }
      }
    }

    if (this.logs.length === 0) {
      const diff = this.getDiffConfig();
      this.pushLog(`WYRM_OS 上线 · ${diff.name} · ${MAPS[this.activeMapId].name}`, true);
      this.pushLog(`守护 ${diff.maxSleep} 点安眠值；每座塔拥有 3 点耐久，注意躲避 Boss 攻击`);
    }

    this.emitHud();
  }

  public start(): void {
    this.lastFrameTs = performance.now();
    const tick = (ts: number) => {
      const frameMs = Math.max(0, ts - this.lastFrameTs);
      const rawDt = Math.min(0.05, frameMs / 1000);
      this.lastFrameTs = ts;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  public getDiffConfig(): DifficultyConfig {
    return DIFFICULTIES[this.difficulty];
  }

  public getDifficulty(): DifficultyId {
    return this.difficulty;
  }

  public getPalette(): Palette {
    return THEMES[this.theme];
  }

  public get1BitAtlas(): Kenney1BitTintAtlas {
    return this.kenney1Bit;
  }

  public getTheme(): ThemeId {
    return this.theme;
  }

  public getActiveMapId(): MapId {
    return this.activeMapId;
  }

  public isCrtEnabled(): boolean {
    return this.crtEnabled;
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
    this.atlas.ensurePalette(this.getPalette());
    this.saveState();
  }

  public setCrtEnabled(enabled: boolean): void {
    this.crtEnabled = enabled;
    this.saveState();
  }

  public setSpeed(speed: GameSpeed): void {
    this.speed = speed;
    this.hudDirty = true;
    this.emitHud();
  }

  public setExternalPause(paused: boolean): void {
    this.externalPause = paused;
  }

  public setGuideStep(step: 0 | 1 | 2 | 3): void {
    this.guideStep = step;
  }

  public cycleSpeed(): GameSpeed {
    const next: GameSpeed = this.speed === 1 ? 2 : this.speed === 2 ? 0 : 1;
    this.setSpeed(next);
    return next;
  }

  public setDifficulty(diff: DifficultyId): void {
    if (diff === this.difficulty || !(diff in DIFFICULTIES)) return;
    this.snapshotActiveSlot();
    this.difficulty = diff;
    this.phase = 'playing';
    this.victoryAudit = null;
    this.defeatSummary = null;
    this.patchChoices = [];
    this.applyActiveSlotState(true);
    const cfg = this.getDiffConfig();
    this.audio.playUiBlip(true);
    this.pushLog(`切换难度：${cfg.name}（${cfg.desc}）`, true);
    this.saveState();
    this.emitHud();
  }

  public switchMap(mapId: MapId): void {
    if (mapId === this.activeMapId || !(mapId in MAPS)) return;
    this.snapshotActiveSlot();
    this.activeMapId = mapId;
    this.phase = 'playing';
    this.victoryAudit = null;
    this.defeatSummary = null;
    this.patchChoices = [];
    this.applyActiveSlotState(true);
    this.audio.playUiBlip(true);
    this.pushLog(`已切换至「${MAPS[mapId].name}」${this.getDiffConfig().badge}`, true);
    this.saveState();
    this.emitHud();
  }

  private getActiveRecord(): MapDifficultyRecord {
    const key = slotKey(this.activeMapId, this.difficulty);
    if (!this.records[key]) this.records[key] = createDefaultRecord();
    return this.records[key]!;
  }

  private snapshotActiveSlot(): void {
    const key = slotKey(this.activeMapId, this.difficulty);
    this.mapSaves[key] = {
      stardust: this.stardust,
      waveNumber: this.waveNumber,
      totalPurified: this.totalPurified,
      totalNudges: this.totalNudges,
      peakTowers: this.peakTowers,
      wyrmSleep: this.wyrmSleep,
      wyrmCharge: Math.floor(this.wyrmCharge),
      rewindsUsed: this.rewindsUsed,
      recentOutcomes: this.recentOutcomes.slice(-20),
      patches: [...this.installedPatches],
      endlessMode: this.endlessMode,
      towers: this.towers.map((t) => ({
        type: t.type,
        level: t.level,
        col: t.col,
        row: t.row,
        costPaid: t.costPaid,
        hp: t.hp,
        totalDamage: t.totalDamage,
        kills: t.kills,
      })),
    };
  }

  private clearRuntimeEntities(): void {
    this.enemies = [];
    this.projectiles = [];
    this.firePools = [];
    this.rings = [];
    this.lasers = [];
    this.stardustOrbs = [];
    this.particles = [];
    this.bossTelegraphs = [];
    this.bossAfterimages = [];
    this.riftPortals = [];
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.waveActive = false;
    this.bossWarning = null;
    this.bossLagHp = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.bossScreenShake = 0;
    this.bossHeartbeatTimer = 0;
    this.overdriveTimer = 0;
    this.dragonMajestyCooldown = 0;
    this.wyrmMood = 'sleep';
    this.wyrmMoodTimer = 0;
  }

  private applyActiveSlotState(clearRuntime: boolean): void {
    const key = slotKey(this.activeMapId, this.difficulty);
    const diff = this.getDiffConfig();
    const data = this.mapSaves[key] ?? createDefaultMapSave(this.difficulty);

    this.stardust = data.stardust;
    this.waveNumber = Math.max(1, data.waveNumber);
    this.totalPurified = data.totalPurified;
    this.totalNudges = data.totalNudges;
    this.peakTowers = data.peakTowers;
    this.wyrmSleep = Math.max(1, Math.min(diff.maxSleep, data.wyrmSleep || diff.maxSleep));
    this.wyrmCharge = Math.max(0, Math.min(100, data.wyrmCharge));
    this.rewindsUsed = Math.max(0, data.rewindsUsed || 0);
    this.recentOutcomes = data.recentOutcomes.slice(-20);
    this.installedPatches = data.patches.filter((p) => p in PATCH_MAP);
    this.endlessMode = Boolean(data.endlessMode);
    this.phase = 'playing';
    this.victoryAudit = null;
    this.defeatSummary = null;
    this.patchChoices = [];
    this.networkAttackCounter = 0;

    this.towers = data.towers
      .filter((t) => t.type in TOWER_DEFS && isBuildableCell(this.activeMapId, t.col, t.row))
      .map((t) => {
        const lvl: 1 | 2 = t.level === 2 ? 2 : 1;
        const maxHp = lvl === 2 ? TOWER_MAX_HP + 1 : TOWER_MAX_HP;
        return {
          id: this.nextId++,
          type: t.type,
          level: lvl,
          col: t.col,
          row: t.row,
          costPaid:
            typeof t.costPaid === 'number' && t.costPaid > 0
              ? t.costPaid
              : getEffectiveTowerCost(TOWER_DEFS[t.type].cost, this.installedPatches),
          hp:
            typeof t.hp === 'number'
              ? Math.max(1, Math.min(maxHp, Math.round(t.hp)))
              : maxHp,
          maxHp,
          cooldownTimer: 0.28,
          linked: false,
          linkCount: 0,
          fireFlash: 0,
          chargeGlow: 0,
          pulsePhase: Math.random() * Math.PI * 2,
          jamTimer: 0,
          burnTimer: 0,
          paralyzeTimer: 0,
          rebootFlash: 0,
          hitFlash: 0,
          totalDamage: Math.max(0, Math.round(t.totalDamage ?? 0)),
          kills: Math.max(0, Math.round(t.kills ?? 0)),
        };
      });
    this.peakTowers = Math.max(this.peakTowers, this.towers.length);
    this.firstWaveStarted = this.waveNumber > 1 || this.towers.length > 0;

    if (clearRuntime) {
      this.clearRuntimeEntities();
      this.selectedTowerId = null;
      this.relocatingTowerId = null;
      this.previewCell = null;
      this.autoWaveTimer = 1.6;
    }

    this.rebuildLeylines();
    this.captureWaveSnapshot();
    this.hudDirty = true;
  }

  private captureWaveSnapshot(): void {
    this.waveSnapshot = {
      waveNumber: this.waveNumber,
      stardust: this.stardust,
      wyrmSleep: this.wyrmSleep,
      wyrmCharge: Math.floor(this.wyrmCharge),
      totalPurified: this.totalPurified,
      totalNudges: this.totalNudges,
      peakTowers: this.peakTowers,
      recentOutcomes: [...this.recentOutcomes],
      patches: [...this.installedPatches],
      endlessMode: this.endlessMode,
      networkAttackCounter: this.networkAttackCounter,
      towers: this.towers.map((t) => ({
        type: t.type,
        level: t.level,
        col: t.col,
        row: t.row,
        costPaid: t.costPaid,
        hp: t.hp,
        totalDamage: t.totalDamage,
        kills: t.kills,
      })),
    };
  }

  private getRewindsLeft(): number {
    const max = this.getDiffConfig().maxRewinds;
    if (!Number.isFinite(max)) return Number.POSITIVE_INFINITY;
    return Math.max(0, max - this.rewindsUsed);
  }

  public rewindCurrentWave(): void {
    if (!this.waveSnapshot || this.getRewindsLeft() <= 0) {
      this.restartNightShift();
      return;
    }
    const snap = this.waveSnapshot;
    const diff = this.getDiffConfig();
    this.rewindsUsed++;
    this.clearRuntimeEntities();

    this.waveNumber = snap.waveNumber;
    this.stardust = snap.stardust;
    this.wyrmSleep = Math.min(diff.maxSleep, Math.max(Math.min(3, diff.maxSleep), snap.wyrmSleep));
    this.wyrmCharge = snap.wyrmCharge;
    this.totalPurified = snap.totalPurified;
    this.totalNudges = snap.totalNudges;
    this.peakTowers = snap.peakTowers;
    this.recentOutcomes = [...snap.recentOutcomes];
    this.installedPatches = [...snap.patches];
    this.endlessMode = snap.endlessMode;
    this.networkAttackCounter = snap.networkAttackCounter;

    this.towers = snap.towers.map((t) => {
      const lvl: 1 | 2 = t.level === 2 ? 2 : 1;
      const maxHp = lvl === 2 ? TOWER_MAX_HP + 1 : TOWER_MAX_HP;
      return {
        id: this.nextId++,
        type: t.type,
        level: lvl,
        col: t.col,
        row: t.row,
        costPaid: t.costPaid,
        hp: Math.max(1, Math.min(maxHp, t.hp ?? maxHp)),
        maxHp,
        cooldownTimer: 0.25,
        linked: false,
        linkCount: 0,
        fireFlash: 0,
        chargeGlow: 0,
        pulsePhase: Math.random() * Math.PI * 2,
        jamTimer: 0,
        burnTimer: 0,
        paralyzeTimer: 0,
        rebootFlash: 0,
        hitFlash: 0,
        totalDamage: Math.max(0, Math.round(t.totalDamage ?? 0)),
        kills: Math.max(0, Math.round(t.kills ?? 0)),
      };
    });

    this.phase = 'playing';
    this.defeatSummary = null;
    this.victoryAudit = null;
    this.patchChoices = [];
    this.selectedTowerId = null;
    this.relocatingTowerId = null;
    this.previewCell = null;
    this.speed = 0;
    this.autoWaveTimer = 1.0;

    this.rebuildLeylines();
    this.audio.playPatchInstall();
    const leftText = Number.isFinite(this.getRewindsLeft())
      ? `（剩余回溯 ${this.getRewindsLeft()} 次）`
      : '（简单难度无限回溯）';
    this.pushLog(
      `时间回溯至第 ${String(this.waveNumber).padStart(2, '0')} 波前！安眠值 ${this.wyrmSleep}/${diff.maxSleep}${leftText}`,
      true
    );
    this.saveState();
    this.emitHud();
  }

  public continueEndlessMode(): void {
    if (this.phase !== 'victory') return;
    this.endlessMode = true;
    this.phase = 'playing';
    this.victoryAudit = null;
    this.waveNumber = STANDARD_MAX_WAVES + 1;
    this.autoWaveTimer = 2.0;
    if (this.speed === 0) this.speed = 1;
    this.captureWaveSnapshot();
    this.audio.playPatchInstall();
    this.pushLog('进入【无尽星夜】模式！保留所有补丁与布阵，每 5 波降临强化 Boss', true);
    this.saveState();
    this.emitHud();
  }

  public restartNightShift(): void {
    const key = slotKey(this.activeMapId, this.difficulty);
    this.mapSaves[key] = createDefaultMapSave(this.difficulty);
    this.applyActiveSlotState(true);
    this.selectedBuildType = 'ember';
    this.speed = 1;
    this.logs = [];
    const diff = this.getDiffConfig();
    this.pushLog(`重新开启「${MAPS[this.activeMapId].name}」${diff.name}（10 波值守）`, true);
    this.saveState();
    this.emitHud();
  }

  public rerollPatchChoices(): void {
    if (this.phase !== 'patch_select' || this.patchRerollsLeft <= 0) return;
    this.patchRerollsLeft--;
    this.patchChoices = rollPatchChoices(this.installedPatches, this.patchChoices);
    this.audio.playUiBlip(true);
    this.pushLog('已执行【刷新协议】，重新检索 3 项魔导热更新补丁');
    this.emitHud();
  }

  public selectPatch(patchId: PatchId): void {
    if (this.phase !== 'patch_select' || !this.patchChoices.includes(patchId)) return;
    const def = PATCH_MAP[patchId];
    if (!def) return;

    this.installedPatches.push(patchId);
    this.patchChoices = [];
    this.phase = 'playing';
    this.autoWaveTimer = 2.2;
    if (patchId === 'leyline_overclock') this.rebuildLeylines();

    this.captureWaveSnapshot();
    this.audio.playPatchInstall();
    this.pushLog(`已写入补丁 ${def.version}【${def.name}】：${def.desc}`, true);
    this.saveState();
    this.emitHud();
  }

  public toggleAutoWave(): boolean {
    this.autoWave = !this.autoWave;
    if (this.autoWave && !this.waveActive && this.phase === 'playing') this.autoWaveTimer = 1.0;
    this.pushLog(this.autoWave ? '已开启「静谧循环」自动波次' : '已切换为手动唤雾节奏');
    this.saveState();
    this.emitHud();
    return this.autoWave;
  }

  public getEffectiveMaxNodes(): number {
    return getEffectiveNodeCap(this.getDiffConfig().maxNodes, this.installedPatches);
  }

  private showNodeCapToast(): void {
    const msg = '[负载已满] 已达当前难度节点上限，请拆除旧塔或升级现有节点';
    this.nodeCapToastText = msg;
    this.nodeCapToastTimer = 2.8;
    this.audio.playNodeCapDeny();
    this.pushLog(msg, false, true);
    this.hudDirty = true;
    this.emitHud();
  }

  public selectBuildType(type: TowerType | null): void {
    if (type !== null && this.towers.length >= this.getEffectiveMaxNodes()) {
      this.selectedBuildType = null;
      this.previewCell = null;
      this.showNodeCapToast();
      return;
    }
    this.selectedBuildType = this.selectedBuildType === type ? null : type;
    if (this.selectedBuildType !== null) {
      this.selectedTowerId = null;
      this.relocatingTowerId = null;
    } else {
      this.previewCell = null;
    }
    this.hudDirty = true;
    this.emitHud();
  }

  public cancelSelection(): void {
    this.selectedBuildType = null;
    this.selectedTowerId = null;
    this.relocatingTowerId = null;
    this.previewCell = null;
    this.hudDirty = true;
    this.emitHud();
  }

  public confirmPreviewBuild(): void {
    if (!this.previewCell || !this.selectedBuildType) return;
    const { col, row } = this.previewCell;
    this.previewCell = null;
    this.tryBuildAt(col, row, this.selectedBuildType);
  }

  public clearPreview(): void {
    this.previewCell = null;
    this.hudDirty = true;
    this.emitHud();
  }

  public startRelocateSelected(): void {
    if (this.selectedTowerId === null) return;
    this.previewCell = null;
    this.relocatingTowerId =
      this.relocatingTowerId === this.selectedTowerId ? null : this.selectedTowerId;
    if (this.relocatingTowerId !== null) {
      this.pushLog('换位模式：点击空符文格移动，或点友塔直接互换（可躲避 Boss 瞄准）');
    }
    this.hudDirty = true;
    this.emitHud();
  }

  public getRepairCost(tower: Tower): number {
    return tower.hp < tower.maxHp ? 25 : 0;
  }

  public getOverclockCost(tower: Tower): number {
    if (tower.level >= 2) return 0;
    return getEffectiveOverclockCost(TOWER_DEFS[tower.type].cost, this.installedPatches);
  }

  public getDismantleRefund(tower: Tower): number {
    return Math.round(tower.costPaid * this.getDiffConfig().refundRate);
  }

  /**
   * 单塔「超频 Lv.2」：消耗基础造价 1.5×（不占用新节点上限），伤害 +30%、最大耐久 +1（变为 4 格并回满）
   */
  public overclockSelectedTower(): void {
    if (this.selectedTowerId === null) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower || tower.level >= 2) return;
    const cost = this.getOverclockCost(tower);
    if (this.stardust < cost) {
      this.audio.playUiBlip(false);
      this.pushLog(`星尘不足（超频 Lv.2 需 ${cost}◆）`);
      this.emitHud();
      return;
    }

    this.stardust -= cost;
    tower.level = 2;
    tower.maxHp = TOWER_MAX_HP + 1; // 4 格结构耐久
    tower.hp = tower.maxHp; // 顺便回满耐久
    tower.costPaid += cost;
    tower.burnTimer = 0;
    tower.jamTimer = 0;
    tower.rebootFlash = 1.0;

    const tx = this.tileCenterX(tower.col);
    const ty = this.tileCenterY(tower.row);
    this.rings.push({ x: tx, y: ty, radius: 3, maxRadius: 18, life: 0.42, maxLife: 0.42, tone: 'wyrm' });
    this.rings.push({ x: tx, y: ty, radius: 2, maxRadius: 12, life: 0.28, maxLife: 0.28, tone: 'arc' });
    this.particles.push({
      x: tx,
      y: ty - 8,
      vx: 0,
      vy: -9,
      size: 1,
      life: 0.95,
      maxLife: 0.95,
      kind: 'text',
      text: 'LV2',
    });
    this.spawnBurst(tx, ty, 10, 'spark');
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    this.bossScreenShake = Math.max(this.bossScreenShake, 0.09);
    this.audio.playTowerOverclock();
    this.pushLog(
      `★ 「${TOWER_DEFS[tower.type].name}」已超频至 Lv.2（-${cost}◆ · 伤害+30% · 耐久 ${tower.hp}/${tower.maxHp}）`,
      true
    );
    this.saveState();
    this.emitHud();
  }

  /**
   * 紧急修复受损魔法塔：固定消耗 25◆ 恢复 1 点结构耐久并清除灼烧/干扰
   */
  public repairSelectedTower(): void {
    if (this.selectedTowerId === null) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower || tower.hp >= tower.maxHp) return;
    const cost = this.getRepairCost(tower);
    if (this.stardust < cost) {
      this.audio.playUiBlip(false);
      this.pushLog(`星尘不足（紧急修复需 ${cost}◆）`);
      this.emitHud();
      return;
    }

    this.stardust -= cost;
    tower.hp = Math.min(tower.maxHp, tower.hp + 1);
    tower.burnTimer = 0;
    tower.jamTimer = 0;
    tower.rebootFlash = 0.8;
    const tx = this.tileCenterX(tower.col);
    const ty = this.tileCenterY(tower.row);
    this.rings.push({ x: tx, y: ty, radius: 3, maxRadius: 13, life: 0.3, maxLife: 0.3, tone: 'arc' });
    this.spawnBurst(tx, ty, 6, 'spark');
    this.audio.playTowerRepair();
    this.pushLog(
      `✦ 紧急修复「${TOWER_DEFS[tower.type].name}」耐久恢复 ${tower.hp}/${tower.maxHp}（-${cost}◆）`,
      true
    );
    this.saveState();
    this.emitHud();
  }

  public dismantleSelected(): void {
    if (this.selectedTowerId === null) return;
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (idx === -1) return;
    const tower = this.towers[idx];
    const def = TOWER_DEFS[tower.type];
    const diff = this.getDiffConfig();
    const refund = this.getDismantleRefund(tower);
    const pct = Math.round(diff.refundRate * 100);
    this.towers.splice(idx, 1);
    this.stardust += refund;
    this.selectedTowerId = null;
    this.relocatingTowerId = null;
    this.rebuildLeylines();
    this.spawnBurst(this.tileCenterX(tower.col), this.tileCenterY(tower.row), 6, 'dust');
    this.audio.playUiBlip(false);
    this.pushLog(`已拆除「${def.name}${tower.level === 2 ? ' ★Lv.2' : ''}」（返还 ${pct}%：+${refund}◆）`);
    this.saveState();
    this.emitHud();
  }

  /**
   * 对魔法塔造成结构耐久伤害；耐久归零时爆炸摧毁并仅返还 30% 星尘残骸
   */
  private damageTower(
    tower: Tower,
    amount: number,
    options?: { burnSec?: number; paralyzeSec?: number; sourceLabel?: string }
  ): void {
    const idx = this.towers.findIndex((t) => t.id === tower.id);
    if (idx === -1) return;

    tower.hp = Math.max(0, tower.hp - amount);
    tower.hitFlash = 1;
    if (options?.burnSec) {
      tower.burnTimer = Math.max(tower.burnTimer, options.burnSec);
    }
    if (options?.paralyzeSec) {
      tower.paralyzeTimer = Math.max(tower.paralyzeTimer, options.paralyzeSec);
    }

    const tx = this.tileCenterX(tower.col);
    const ty = this.tileCenterY(tower.row);
    const def = TOWER_DEFS[tower.type];

    if (tower.hp <= 0) {
      // 摧毁魔法塔，仅返还 30% 星尘残骸
      const salvage = Math.max(4, Math.round(tower.costPaid * 0.3));
      this.towers.splice(idx, 1);
      if (this.selectedTowerId === tower.id) this.selectedTowerId = null;
      if (this.relocatingTowerId === tower.id) this.relocatingTowerId = null;
      this.stardust += salvage;
      this.rebuildLeylines();

      this.bossScreenShake = Math.max(this.bossScreenShake, 0.25);
      this.rings.push({ x: tx, y: ty, radius: 3, maxRadius: 20, life: 0.42, maxLife: 0.42, tone: 'boss_emp' });
      this.spawnBurst(tx, ty, 12, 'crimson');
      this.audio.playTowerDestroyed();
      this.pushLog(
        `⚠ 战损！「${def.name}」被${options?.sourceLabel ?? 'Boss 技能'}摧毁！回收 30% 残骸 +${salvage}◆`,
        false,
        true
      );
    } else {
      this.spawnBurst(tx, ty, 6, 'crimson');
      const statusText = options?.paralyzeSec
        ? `并过载瘫痪 ${options.paralyzeSec}s`
        : options?.burnSec
          ? `并灼烧 ${options.burnSec}s(-40%速)`
          : '';
      this.pushLog(
        `⚠ 「${def.name}」受击（耐久 ${tower.hp}/${tower.maxHp}）${statusText}`,
        false,
        true
      );
    }
    this.hudDirty = true;
  }

  public summonWave(manual = true): void {
    if (this.phase !== 'playing') return;
    if (this.waveActive || this.spawnQueue.length > 0) {
      if (manual) {
        this.pushLog(`第 ${String(this.waveNumber).padStart(2, '0')} 波推进中，清空后进入下波`);
      }
      return;
    }

    if (manual && this.speed === 0) this.speed = 1;
    this.captureWaveSnapshot();

    const wave = this.waveNumber;
    const diff = this.getDiffConfig();
    const mapPaths = MAPS[this.activeMapId].paths;
    const bossDef = getBossForWave(wave, this.difficulty, this.endlessMode);

    const countBase = bossDef
      ? 4 + Math.floor(wave * 0.4)
      : 5 + Math.floor(wave * (diff.dualPressure ? 1.05 : 0.8));
    const count = Math.min(18, countBase);
    const gap = Math.max(0.52, (diff.dualPressure ? 0.8 : 0.96) - wave * 0.025);

    this.spawnQueue = [];
    // Boss 波先由 2 只先遣怪开道，随后 Boss 本尊迅速登场（更早进入高潮对抗）
    if (bossDef) {
      for (let i = 0; i < 2; i++) {
        this.spawnQueue.push({
          type: this.pickEnemyForWave(wave, i),
          pathIndex: i % mapPaths.length,
          delay: i === 0 ? 1.5 : 0.65,
        });
      }
      this.spawnQueue.push({
        type: bossDef.id === 'rift_colossus' ? 'beetle' : 'bat',
        pathIndex: 0,
        delay: 0.7,
        bossId: bossDef.id,
      });
      for (let i = 2; i < count; i++) {
        this.spawnQueue.push({
          type: this.pickEnemyForWave(wave, i),
          pathIndex: (wave + i) % mapPaths.length,
          delay: gap,
        });
      }
      this.triggerBossWarning(bossDef);
    } else {
      for (let i = 0; i < count; i++) {
        const type = this.pickEnemyForWave(wave, i);
        const pathIdx = (wave + i) % mapPaths.length;
        const dualSync = diff.dualPressure && mapPaths.length > 1 && i > 0 && i % 3 === 0;
        this.spawnQueue.push({
          type,
          pathIndex: pathIdx,
          delay: i === 0 ? 0.15 : dualSync ? 0.16 : gap,
        });
      }
    }

    this.firstWaveStarted = true;
    this.waveActive = true;
    this.spawnCooldown = bossDef ? 1.5 : 0.12;
    if (!bossDef) this.audio.playUiBlip(true);

    const waveLabel = this.endlessMode
      ? `无尽第 ${String(wave).padStart(2, '0')} 波`
      : `第 ${String(wave).padStart(2, '0')}/${STANDARD_MAX_WAVES} 波`;
    this.pushLog(
      bossDef
        ? `⚠ WARNING // ${bossDef.code} ${bossDef.name} 正在切入${waveLabel}！`
        : manual
          ? `唤来${waveLabel}星雾（${count} 只异常体）`
          : `静谧循环：${waveLabel}星雾悄然浮现`,
      Boolean(bossDef),
      Boolean(bossDef)
    );
    this.saveState();
    this.emitHud();
  }

  private pickEnemyForWave(wave: number, idx: number): EnemyType {
    if (wave === 1) return idx === 4 ? 'goblin' : 'slime';
    if (wave === 2) return idx % 3 === 0 ? 'goblin' : idx % 4 === 3 ? 'bat' : 'slime';
    if (wave === 3) return idx % 3 === 1 ? 'beetle' : idx % 2 === 0 ? 'slime' : 'goblin';
    if (wave === 4) return idx % 3 === 1 ? 'jelly' : idx % 4 === 2 ? 'beetle' : 'bat';
    if (wave === 5) return idx % 3 === 0 ? 'beetle' : idx % 3 === 1 ? 'jelly' : 'goblin';
    if (wave === 6) return idx % 3 === 0 ? 'ghost' : idx % 3 === 1 ? 'jelly' : 'beetle';
    if (wave === 7) return idx % 4 === 0 ? 'priest' : idx % 4 === 1 ? 'beetle' : idx % 4 === 2 ? 'ghost' : 'bat';
    const roster: EnemyType[] = ['priest', 'beetle', 'jelly', 'ghost', 'goblin', 'bat'];
    return roster[(wave + idx) % roster.length];
  }

  private triggerBossWarning(def: BossDef): void {
    this.bossWarning = {
      bossId: def.id,
      code: def.code,
      name: def.name,
      tip: this.difficulty === 'nightmare' ? def.nightmareTip : def.warningTip,
      remainingSec: 2.5,
    };
    this.bossScreenShake = 0.45;
    this.audio.playBossRadarAlert();
    this.hudDirty = true;
  }

  /**
   * 轻触眠龙全屏暖金吐息：
   * - 瞬清全场小怪与召唤物
   * - 一键净化所有魔法塔的瘫痪、灼烧与信号干扰状态
   * - 对 Boss 本体固定造成 12% 最大生命值伤害（防止核弹秒杀破坏 Boss 战体验）
   */
  public triggerWyrmPet(fromHintButton = false): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const cx = this.tileCenterX(NEST_COL);
    const cy = this.tileCenterY(NEST_ROW);

    if (this.wyrmCharge >= 100) {
      this.wyrmCharge = 0;
      this.wyrmMood = 'happy';
      this.wyrmMoodTimer = 1.65;
      this.wyrmShimmer = 1;

      this.rings.push({ x: cx, y: cy, radius: 10, maxRadius: CANVAS_SIZE * 0.82, life: 1.0, maxLife: 1.0, tone: 'wyrm' });
      this.rings.push({ x: cx, y: cy, radius: 4, maxRadius: CANVAS_SIZE * 0.58, life: 0.78, maxLife: 0.78, tone: 'wyrm' });

      // 一键净化所有魔法塔的瘫痪、灼烧与干扰状态！
      let cleansedTowers = 0;
      for (const t of this.towers) {
        if (t.paralyzeTimer > 0 || t.burnTimer > 0 || t.jamTimer > 0) {
          t.paralyzeTimer = 0;
          t.burnTimer = 0;
          t.jamTimer = 0;
          t.rebootFlash = 0.9;
          cleansedTowers++;
        }
      }

      const diff = this.getDiffConfig();
      let purifiedCount = 0;
      let bossHit = false;
      let totalDust = Math.round(14 * diff.dustMult);

      for (const e of [...this.enemies]) {
        if (e.bossId) {
          // 对 Boss 固定造成 12% 最大生命值伤害
          const bossDmg = Math.round(e.maxHp * 0.12);
          this.damageEnemy(e, bossDmg, 'wyrm', true);
          bossHit = true;
          continue;
        }
        const def = ENEMY_DEFS[e.type];
        const slowedBonus = e.slowTimer > 0 ? 3 : 0;
        const reward = Math.max(2, Math.round(def.reward * diff.dustMult * 1.25)) + slowedBonus;
        totalDust += reward;
        purifiedCount++;
        this.totalPurified++;
        if (!e.nudged) this.recordOutcome(true);
        const idx = this.enemies.findIndex((item) => item.id === e.id);
        if (idx !== -1) this.enemies.splice(idx, 1);
        this.spawnStardustOrbs(e.x, e.y, 4, 0);
        this.spawnBurst(e.x, e.y, 5, 'spark');
      }

      this.stardust += totalDust;
      this.spawnBurst(cx, cy, 14, 'spark');
      this.audio.playWyrmRollChord();

      let extraText = '';
      if (cleansedTowers > 0) extraText += ` · 净化 ${cleansedTowers} 座塔异常状态`;
      if (bossHit) extraText += ' · 重创 Boss 12% 生命';
      if (hasPatch(this.installedPatches, 'shallow_breath')) {
        this.overdriveTimer = 8.0;
        extraText += ' · 全塔+60%速(8s)';
      }

      this.pushLog(`眠龙吐出暖金星息！清怪 ${purifiedCount} 只 +${totalDust}◆${extraText}`, true);
      this.saveState();
      this.emitHud();
      return;
    }

    if (!fromHintButton) {
      this.wyrmMood = 'happy';
      this.wyrmMoodTimer = 0.75;
      this.wyrmShimmer = 0.8;
      this.spawnBurst(cx, cy - 4, 5, 'spark');
      this.audio.playUiBlip(true);
      const line = PET_IDLE_LOGS[Math.floor(Math.random() * PET_IDLE_LOGS.length)];
      this.pushLog(`${line}（安眠充能 ${Math.floor(this.wyrmCharge)}%）`);
      this.emitHud();
    }
  }

  public exportTopologySnapshot(): { filename: string; summary: string } {
    const scale = 3;
    const pad = 16;
    const footerH = 44;
    const mapPx = CANVAS_SIZE * scale;
    const out = document.createElement('canvas');
    out.width = mapPx + pad * 2;
    out.height = mapPx + pad * 2 + footerH;
    const octx = out.getContext('2d');
    const p = this.getPalette();
    const mapDef = MAPS[this.activeMapId];
    const diff = this.getDiffConfig();

    if (octx) {
      octx.imageSmoothingEnabled = false;
      octx.fillStyle = p.l0;
      octx.fillRect(0, 0, out.width, out.height);
      octx.strokeStyle = p.l1;
      octx.lineWidth = 2;
      octx.strokeRect(pad - 2, pad - 2, mapPx + 4, mapPx + 4);
      octx.drawImage(this.canvas, pad, pad, mapPx, mapPx);
      if (this.crtEnabled) {
        octx.fillStyle = 'rgba(0, 0, 0, 0.11)';
        for (let y = pad; y < pad + mapPx; y += 4) octx.fillRect(pad, y, mapPx, 2);
      }
      const baseY = pad + mapPx + 22;
      octx.fillStyle = p.l3;
      octx.font = 'bold 14px Consolas, monospace';
      octx.fillText(`WYRM_OS // ${mapDef.name} ${diff.badge} [${p.label}]`, pad, baseY);
      octx.fillStyle = p.l2;
      octx.font = '12px Consolas, monospace';
      octx.fillText(
        `波次:${this.waveNumber}  塔:${this.towers.length}  地脉:${this.leylines.length}线  补丁:${this.installedPatches.length}`,
        pad,
        baseY + 18
      );
    }

    const filename = `wyrm-os-${this.activeMapId}-${this.difficulty}-${this.theme}.png`;
    try {
      const link = document.createElement('a');
      link.download = filename;
      link.href = out.toDataURL('image/png');
      link.click();
    } catch {
      // 忽略限制
    }

    const layoutCode = this.towers
      .map((t) => `${TOWER_DEFS[t.type].hotkey}@${COL_LABELS[t.col]}${t.row + 1}`)
      .join(' ');
    const summary = `[WYRM_OS ${mapDef.name}${diff.badge} | 波次:${this.waveNumber} 塔:${this.towers.length}] ${layoutCode || '空阵'}`;
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(summary).catch(() => undefined);

    this.audio.playUiBlip(true);
    this.pushLog(`已导出拓扑快照 ${filename}`, true);
    this.emitHud();
    return { filename, summary };
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (this.phase !== 'playing') return;
    const cell = this.clientToCell(clientX, clientY);
    if (cell?.col !== this.hoverCell?.col || cell?.row !== this.hoverCell?.row) {
      this.hoverCell = cell;
      this.hudDirty = true;
    }
  }

  public handlePointerLeave(): void {
    if (this.hoverCell !== null) {
      this.hoverCell = null;
      this.hudDirty = true;
    }
  }

  public handlePointerTap(clientX: number, clientY: number, pointerType: string): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const cell = this.clientToCell(clientX, clientY);
    if (!cell) return;
    this.hoverCell = cell;

    if (isNestArea(cell.col, cell.row)) {
      this.previewCell = null;
      this.triggerWyrmPet(false);
      return;
    }

    const existing = this.towers.find((t) => t.col === cell.col && t.row === cell.row);

    // 优先响应手动重启被瘫痪的魔法塔（缩短 75% 剩余瘫痪时间）
    if (existing && existing.paralyzeTimer > 0) {
      existing.paralyzeTimer = Math.max(0.15, existing.paralyzeTimer * 0.25);
      existing.rebootFlash = 1.0;
      const tx = this.tileCenterX(existing.col);
      const ty = this.tileCenterY(existing.row);
      this.rings.push({ x: tx, y: ty, radius: 3, maxRadius: 14, life: 0.32, maxLife: 0.32, tone: 'arc' });
      this.particles.push({
        x: tx,
        y: ty - 8,
        vx: 0,
        vy: -9,
        size: 1,
        life: 0.95,
        maxLife: 0.95,
        kind: 'text',
        text: 'REBOOT',
      });
      this.spawnBurst(tx, ty, 6, 'spark');
      this.audio.playTowerReboot();
      this.pushLog(`⚡ 手动重启「${TOWER_DEFS[existing.type].name}」成功！瘫痪时间缩短 75%`, true);
      this.hudDirty = true;
      this.emitHud();
      return;
    }

    if (this.relocatingTowerId !== null) {
      const moving = this.towers.find((t) => t.id === this.relocatingTowerId);
      if (!moving) {
        this.relocatingTowerId = null;
        this.emitHud();
        return;
      }
      if (existing && existing.id === moving.id) {
        this.relocatingTowerId = null;
        this.emitHud();
        return;
      }
      if (existing) {
        const oldCol = moving.col;
        const oldRow = moving.row;
        moving.col = existing.col;
        moving.row = existing.row;
        existing.col = oldCol;
        existing.row = oldRow;
        this.relocatingTowerId = null;
        this.rebuildLeylines();
        this.audio.playUiBlip(true);
        this.pushLog(`已互换「${TOWER_DEFS[moving.type].shortName}」与「${TOWER_DEFS[existing.type].shortName}」位置`);
        this.saveState();
        this.emitHud();
        return;
      }
      if (isBuildableCell(this.activeMapId, cell.col, cell.row)) {
        moving.col = cell.col;
        moving.row = cell.row;
        this.relocatingTowerId = null;
        this.rebuildLeylines();
        this.spawnBurst(this.tileCenterX(cell.col), this.tileCenterY(cell.row), 5, 'spark');
        this.audio.playUiBlip(true);
        this.pushLog(`「${TOWER_DEFS[moving.type].name}」已移至 [${COL_LABELS[cell.col]}:${String(cell.row + 1).padStart(2, '0')}]`);
        this.saveState();
        this.emitHud();
        return;
      }
      this.pushLog('该处为星界路径，请选择符文基座格或友塔换位');
      this.emitHud();
      return;
    }

    if (existing) {
      this.previewCell = null;
      if (this.selectedTowerId === existing.id) {
        this.selectedTowerId = null;
      } else {
        this.selectedTowerId = existing.id;
        this.selectedBuildType = null;
      }
      this.audio.playUiBlip(true);
      this.hudDirty = true;
      this.emitHud();
      return;
    }

    if (isBuildableCell(this.activeMapId, cell.col, cell.row)) {
      if (this.towers.length >= this.getEffectiveMaxNodes()) {
        this.previewCell = null;
        this.selectedBuildType = null;
        this.showNodeCapToast();
        return;
      }
      if (this.selectedBuildType) {
        const isTouch = pointerType === 'touch' || window.matchMedia('(max-width: 960px)').matches;
        if (isTouch && (this.previewCell?.col !== cell.col || this.previewCell?.row !== cell.row)) {
          this.previewCell = { col: cell.col, row: cell.row };
          this.selectedTowerId = null;
          this.audio.playUiBlip(true);
          this.hudDirty = true;
          this.emitHud();
          return;
        }
        this.previewCell = null;
        this.tryBuildAt(cell.col, cell.row, this.selectedBuildType);
        return;
      }
    }

    if (this.selectedTowerId !== null || this.previewCell !== null) {
      this.selectedTowerId = null;
      this.previewCell = null;
      this.hudDirty = true;
      this.emitHud();
    }
  }

  private getTowerCost(type: TowerType): number {
    const sameCount = this.towers.filter((t) => t.type === type).length;
    return getEffectiveTowerCost(
      TOWER_DEFS[type].cost,
      this.installedPatches,
      sameCount,
      this.getDiffConfig().sameTowerMarkup
    );
  }

  private tryBuildAt(col: number, row: number, type: TowerType): void {
    if (this.towers.length >= this.getEffectiveMaxNodes()) {
      this.selectedBuildType = null;
      this.showNodeCapToast();
      return;
    }
    const def = TOWER_DEFS[type];
    const effectiveCost = this.getTowerCost(type);
    if (this.stardust < effectiveCost) {
      this.audio.playUiBlip(false);
      const refundPct = Math.round(this.getDiffConfig().refundRate * 100);
      this.pushLog(`星尘不足（需要 ${effectiveCost}◆），可拆除旧塔返还 ${refundPct}%`);
      this.emitHud();
      return;
    }

    this.stardust -= effectiveCost;
    const tower: Tower = {
      id: this.nextId++,
      type: def.type,
      level: 1,
      col,
      row,
      costPaid: effectiveCost,
      hp: TOWER_MAX_HP,
      maxHp: TOWER_MAX_HP,
      cooldownTimer: 0.25,
      linked: false,
      linkCount: 0,
      fireFlash: 1,
      chargeGlow: 0.5,
      pulsePhase: Math.random() * Math.PI * 2,
      jamTimer: 0,
      burnTimer: 0,
      paralyzeTimer: 0,
      rebootFlash: 0,
      hitFlash: 0,
      totalDamage: 0,
      kills: 0,
    };
    this.towers.push(tower);
    this.peakTowers = Math.max(this.peakTowers, this.towers.length);
    // 首波防抢跑：放下第 1 座塔后给予 2.4s 缓冲（方便顺手摆第 2 座连线塔），再进入静谧自动波次
    if (this.waveNumber === 1 && !this.waveActive && !this.firstWaveStarted && this.towers.length === 1) {
      this.autoWaveTimer = Math.max(this.autoWaveTimer, 2.4);
    }
    this.rebuildLeylines();
    this.spawnBurst(this.tileCenterX(col), this.tileCenterY(row), 7, 'spark');
    this.audio.playTowerNote(def.type, 0);

    const effLinks = Math.min(4, tower.linkCount);
    const linkSuffix = tower.linked ? ` · 连结 ${tower.linkCount} 线(+${effLinks * 8}%速)` : '';
    this.pushLog(
      `构筑「${def.name}」(${effectiveCost}◆) 于 [${COL_LABELS[col]}:${String(row + 1).padStart(2, '0')}]${linkSuffix}`
    );
    this.saveState();
    this.emitHud();
  }

  private countPotentialLinks(col: number, row: number, ignoreTowerId: number | null = null): number {
    const maxDist = getLeylineMaxDist(this.installedPatches);
    let count = 0;
    if (Math.hypot(col - NEST_COL, row - NEST_ROW) <= maxDist) count++;
    for (const t of this.towers) {
      if (t.id === ignoreTowerId) continue;
      if (Math.hypot(col - t.col, row - t.row) <= maxDist) count++;
    }
    return count;
  }

  private clientToCell(clientX: number, clientY: number): GridPoint | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((clientY - rect.top) / rect.height) * CANVAS_SIZE;
    const col = Math.floor(x / TILE_SIZE);
    const row = Math.floor(y / TILE_SIZE);
    if (col < 0 || col >= GRID_SIZE || row < 0 || row >= GRID_SIZE) return null;
    return { col, row };
  }

  private tileCenterX(col: number): number {
    return col * TILE_SIZE + TILE_SIZE * 0.5;
  }

  private tileCenterY(row: number): number {
    return row * TILE_SIZE + TILE_SIZE * 0.5;
  }

  private rebuildLeylines(): void {
    const maxDist = getLeylineMaxDist(this.installedPatches);
    const oldPulse = new Map<string, number>();
    const oldMote = new Map<string, number>();
    for (const e of this.leylines) {
      oldPulse.set(e.key, e.pulse);
      oldMote.set(e.key, e.moteOffset);
    }

    const edges: LeylineEdge[] = [];
    for (const t of this.towers) {
      t.linked = false;
      t.linkCount = 0;
    }

    for (const t of this.towers) {
      if (Math.hypot(t.col - NEST_COL, t.row - NEST_ROW) <= maxDist) {
        const key = `nest-${t.id}`;
        edges.push({
          key,
          fromCol: NEST_COL,
          fromRow: NEST_ROW,
          toCol: t.col,
          toRow: t.row,
          fromTowerId: null,
          toTowerId: t.id,
          pulse: oldPulse.get(key) ?? 0.6,
          moteOffset: oldMote.get(key) ?? Math.random(),
        });
        t.linked = true;
        t.linkCount++;
      }
    }

    for (let i = 0; i < this.towers.length; i++) {
      for (let j = i + 1; j < this.towers.length; j++) {
        const a = this.towers[i];
        const b = this.towers[j];
        if (Math.hypot(a.col - b.col, a.row - b.row) <= maxDist) {
          const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
          edges.push({
            key,
            fromCol: a.col,
            fromRow: a.row,
            toCol: b.col,
            toRow: b.row,
            fromTowerId: a.id,
            toTowerId: b.id,
            pulse: oldPulse.get(key) ?? 0.6,
            moteOffset: oldMote.get(key) ?? Math.random(),
          });
          a.linked = true;
          b.linked = true;
          a.linkCount++;
          b.linkCount++;
        }
      }
    }

    this.leylines = edges;
    this.hudDirty = true;
  }

  private pulseConnectedLeylines(towerId: number, amount = 1): void {
    for (const edge of this.leylines) {
      if (edge.fromTowerId === towerId || edge.toTowerId === towerId) {
        edge.pulse = Math.max(edge.pulse, amount);
      }
    }
  }

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.bossScreenShake > 0) {
      this.bossScreenShake = Math.max(0, this.bossScreenShake - rawDt);
    }

    if (this.nodeCapToastTimer > 0) {
      this.nodeCapToastTimer = Math.max(0, this.nodeCapToastTimer - rawDt);
      if (this.nodeCapToastTimer <= 0 && this.nodeCapToastText !== null) {
        this.nodeCapToastText = null;
        this.hudDirty = true;
      }
    }

    if (this.bossWarning && this.phase === 'playing' && !this.externalPause) {
      this.bossWarning.remainingSec -= rawDt;
      if (this.bossWarning.remainingSec <= 0) {
        this.bossWarning = null;
        this.hudDirty = true;
      }
    }

    // Boss 净化瞬间 80ms 顿帧
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      return;
    }

    // 二阶段狂暴变身 0.45s 慢动作演出
    let slowMoScale = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      slowMoScale = 0.22;
    }

    if (this.wyrmMoodTimer > 0) {
      this.wyrmMoodTimer = Math.max(0, this.wyrmMoodTimer - rawDt);
      if (this.wyrmMoodTimer === 0) this.wyrmMood = 'sleep';
    }
    if (this.wyrmShimmer > 0) {
      this.wyrmShimmer = Math.max(0, this.wyrmShimmer - rawDt * 2.4);
    }

    // Boss 在场低频心跳氛围音
    const activeBoss = this.enemies.find((e) => e.bossId);
    if (activeBoss && this.phase === 'playing' && !this.externalPause && this.speed > 0) {
      this.bossHeartbeatTimer -= rawDt;
      if (this.bossHeartbeatTimer <= 0) {
        this.bossHeartbeatTimer = activeBoss.bossEnraged ? 0.88 : 1.3;
        this.audio.playBossHeartbeat(Boolean(activeBoss.bossEnraged));
      }
    }

    if (
      !this.prefersReducedMotion &&
      this.wyrmMood === 'sleep' &&
      this.phase === 'playing' &&
      !this.externalPause
    ) {
      this.zzzTimer += rawDt;
      if (this.zzzTimer >= 1.75) {
        this.zzzTimer = 0;
        this.particles.push({
          x: this.tileCenterX(NEST_COL) + 7,
          y: this.tileCenterY(NEST_ROW) - 9,
          vx: 2.2,
          vy: -5.2,
          size: 1,
          life: 2.1,
          maxLife: 2.1,
          kind: 'zzz',
          text: Math.random() > 0.45 ? 'z' : 'Z',
        });
      }
    }

    const dt =
      this.phase === 'playing' && !this.externalPause
        ? rawDt * this.speed * slowMoScale
        : 0;

    if (dt > 0) {
      if (this.overdriveTimer > 0) {
        this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        this.hudDirty = true;
      }
      if (this.dragonMajestyCooldown > 0) {
        this.dragonMajestyCooldown = Math.max(0, this.dragonMajestyCooldown - dt);
      }

      this.updateSpawner(dt);
      this.updateEnemies(dt);
      this.updateBossTelegraphs(dt);
      this.updateDragonMajesty();
      this.updateTowers(dt);
      this.updateProjectiles(dt);
      this.updateFirePools(dt);
      this.updateStardustOrbs(dt);
      this.updateEffects(dt);
      this.checkWaveCompletion();
    } else if (this.phase === 'playing' && !this.externalPause) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        if (p.kind !== 'zzz') continue;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.life -= rawDt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }

    if (activeBoss) {
      if (this.bossLagHp < activeBoss.hp) this.bossLagHp = activeBoss.hp;
      else if (this.bossLagHp > activeBoss.hp) {
        this.bossLagHp = Math.max(
          activeBoss.hp,
          this.bossLagHp - activeBoss.maxHp * 0.42 * rawDt
        );
      }
      this.hudDirty = true;
    } else if (this.bossLagHp > 0) {
      this.bossLagHp = 0;
    }

    this.saveTimer += rawDt;
    if (this.saveTimer >= 6 && this.phase === 'playing') {
      this.saveTimer = 0;
      this.saveState();
    }

    this.hudEmitTimer += rawDt;
    if (this.hudDirty && this.hudEmitTimer >= 0.08) {
      this.hudDirty = false;
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateSpawner(dt: number): void {
    if (this.spawnQueue.length > 0) {
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next);
        this.spawnCooldown = this.spawnQueue[0]?.delay ?? 0.6;
      }
      return;
    }

    if (!this.waveActive && this.autoWave && this.enemies.length === 0) {
      // 首波防抢跑：第 1 波尚未放下首座魔法塔且未手动唤雾前，不自动发怪，方便玩家从容布阵
      if (this.waveNumber === 1 && !this.firstWaveStarted && this.towers.length === 0) {
        return;
      }
      this.autoWaveTimer -= dt;
      if (this.autoWaveTimer <= 0) {
        this.summonWave(false);
      }
    }
  }

  private spawnEnemy(item: SpawnItem, overrideProgress?: number): void {
    const diff = this.getDiffConfig();
    const paths = MAPS[this.activeMapId].paths;
    const safeIndex = item.pathIndex % paths.length;
    const path = paths[safeIndex];

    // 提高第 4–9 波小怪血量成长斜率，让中后期常规波次也有清晰推进压力
    const waveScale =
      1 +
      (this.waveNumber - 1) * (this.endlessMode ? 0.28 : 0.22) +
      (this.waveNumber >= 4 ? (this.waveNumber - 3) * 0.14 : 0) +
      (this.waveNumber >= 7 ? (this.waveNumber - 6) * 0.1 : 0);

    let maxHp: number;
    let bossTitle: string | undefined;
    if (item.bossId) {
      const bdef = BOSS_DEFS[item.bossId];
      const endlessScale = this.endlessMode ? 1 + (this.waveNumber - 10) * 0.24 : 1;
      if (item.bossId === 'eclipse_wyrm') {
        // 终极 Boss 严格使用三档校准血量：简单 1400 / 普通 2100 / 噩梦 3400
        maxHp = Math.round(diff.eclipseBossHp * endlessScale);
      } else {
        // 第 5 波小 Boss 精确使用三档独立血量：简单 450 / 普通 640 / 噩梦 835
        maxHp = Math.round(diff.midBossHp * endlessScale);
      }
      bossTitle = `${bdef.code} ${bdef.name}`;
      this.bossLagHp = maxHp;
    } else {
      const def = ENEMY_DEFS[item.type];
      maxHp = Math.round(def.maxHp * waveScale * diff.hpMult);
    }

    const startProgress = overrideProgress ?? 0;
    const clampedIdx = Math.min(path.length - 1, Math.floor(startProgress));
    const start = path[clampedIdx];
    const cdMult = diff.bossSkillCdMult;

    const enemy: Enemy = {
      id: this.nextId++,
      type: item.type,
      bossId: item.bossId,
      bossTitle,
      bossEnraged: false,
      bossPhaseTriggered: false,
      // 错开初始技能冷却，给玩家合理开场观察与调阵窗口
      skill1Cd: item.bossId === 'eclipse_wyrm' ? 3.0 * cdMult : 2.8 * cdMult,
      skill2Cd: item.bossId === 'eclipse_wyrm' ? 5.5 * cdMult : 5.2 * cdMult,
      skill3Cd: 9.0 * cdMult,
      skill4Cd: 3.2 * cdMult,
      dashTimer: 0,
      knockbackFlyTimer: 0,
      knockbackStartProgress: 0,
      stunTimer: 0,
      afterimageTimer: 0,
      pathIndex: safeIndex,
      progress: startProgress,
      x: this.tileCenterX(start.col),
      y: this.tileCenterY(start.row),
      hp: maxHp,
      maxHp,
      shield: item.bossId && this.difficulty === 'nightmare' ? 1 : 0,
      shieldCooldown: item.type === 'priest' ? 2.2 : 0,
      slowTimer: 0,
      slowFactor: 1,
      alchemyTriggered: false,
      hitFlash: 0,
      nudged: false,
      animPhase: Math.random() * 4,
    };
    this.syncEnemyPosition(enemy);
    this.enemies.push(enemy);
    if (item.bossId) this.hudDirty = true;
  }

  private checkWaveCompletion(): void {
    if (
      !this.waveActive ||
      this.phase !== 'playing' ||
      this.spawnQueue.length > 0 ||
      this.enemies.length > 0
    ) {
      return;
    }

    const clearedWave = this.waveNumber;
    const diff = this.getDiffConfig();
    this.waveActive = false;

    if (hasPatch(this.installedPatches, 'dragon_majesty') && this.wyrmSleep < diff.maxSleep) {
      this.wyrmSleep = Math.min(diff.maxSleep, this.wyrmSleep + 1);
      this.pushLog(`龙威护巢：第 ${clearedWave} 波结束，安眠值恢复至 ${this.wyrmSleep}/${diff.maxSleep}`, true);
    }

    if (this.endlessMode) {
      const rec = this.getActiveRecord();
      if (clearedWave > rec.bestEndlessWave) rec.bestEndlessWave = clearedWave;
    }

    if (!this.endlessMode && clearedWave >= STANDARD_MAX_WAVES) {
      this.triggerDawnVictory();
      return;
    }

    this.waveNumber = clearedWave + 1;
    if (shouldTriggerPatchDraft(clearedWave, this.endlessMode)) {
      const choices = rollPatchChoices(this.installedPatches);
      if (choices.length > 0) {
        this.patchChoices = choices;
        this.patchRerollsLeft = 1;
        this.phase = 'patch_select';
        this.audio.playPatchInstall();
        this.pushLog(`第 ${String(clearedWave).padStart(2, '0')} 波值守完毕！检测到魔导热更新补丁`, true);
        this.saveState();
        this.emitHud();
        return;
      }
    }

    this.autoWaveTimer = 2.8;
    this.pushLog(`第 ${String(clearedWave).padStart(2, '0')} 波已清空，准备迎接下一波星雾`);
    this.saveState();
    this.emitHud();
  }

  private triggerDawnVictory(): void {
    const diff = this.getDiffConfig();
    const captureRate = this.getCaptureRate();
    const peak = Math.max(this.peakTowers, this.towers.length);
    const rec = this.getActiveRecord();
    rec.cleared = true;
    if (rec.bestMinTowers === null || peak < rec.bestMinTowers) rec.bestMinTowers = peak;
    if (this.difficulty === 'nightmare') rec.eclipseBadge = true;

    this.victoryAudit = {
      mapName: MAPS[this.activeMapId].name,
      difficulty: this.difficulty,
      difficultyName: diff.name,
      captureRate,
      wyrmSleep: this.wyrmSleep,
      maxSleep: diff.maxSleep,
      peakTowers: peak,
      currentTowers: this.towers.length,
      totalPurified: this.totalPurified,
      sealZeroDisturb: this.wyrmSleep === diff.maxSleep && this.totalNudges === 0,
      sealMinimalist: peak <= 6,
      sealHighCapture: captureRate >= 95,
      sealEclipse: this.difficulty === 'nightmare',
      bestMinTowers: rec.bestMinTowers,
      bestEndlessWave: rec.bestEndlessWave,
      patches: [...this.installedPatches],
    };

    this.phase = 'victory';
    this.audio.playDawnVictoryChord();
    this.pushLog(`✦ DAWN REACHED // ${diff.name} 10 波星夜值守圆满完成！`, true);
    this.saveState();
    this.emitHud();
  }

  private triggerDefeat(): void {
    this.phase = 'defeat';
    const rewindsLeft = this.getRewindsLeft();
    this.defeatSummary = {
      difficulty: this.difficulty,
      waveNumber: this.waveNumber,
      totalPurified: this.totalPurified,
      patches: [...this.installedPatches],
      canRewind: this.waveSnapshot !== null && rewindsLeft > 0,
      rewindsLeft,
    };
    this.audio.playDragonWakeRoar();
    this.pushLog('⚠ ALERT: 安眠值归零！巨龙被吵醒，星夜值守中断', false, true);
    this.emitHud();
  }

  private updateEnemies(dt: number): void {
    const diff = this.getDiffConfig();
    const paths = MAPS[this.activeMapId].paths;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const def = ENEMY_DEFS[e.type];
      const bossDef = e.bossId ? BOSS_DEFS[e.bossId] : null;
      const path = paths[e.pathIndex % paths.length];
      const maxProgress = path.length - 1;

      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      // 眠龙护巢反击：Boss 被冲击波沿路径高速击退回起点传送门
      if (e.knockbackFlyTimer > 0) {
        e.knockbackFlyTimer = Math.max(0, e.knockbackFlyTimer - dt);
        const remainRatio = e.knockbackFlyTimer / 0.55;
        e.progress = Math.max(0, e.knockbackStartProgress * remainRatio * remainRatio);
        e.animPhase += dt * 9.0;
        this.syncEnemyPosition(e);

        if (!this.prefersReducedMotion && e.bossId) {
          e.afterimageTimer -= dt;
          if (e.afterimageTimer <= 0) {
            e.afterimageTimer = 0.04;
            this.bossAfterimages.push({
              bossId: e.bossId,
              enraged: Boolean(e.bossEnraged),
              frameIdx: Math.floor(e.animPhase) % 2,
              x: e.x,
              y: e.y,
              life: 0.34,
              maxLife: 0.34,
            });
            this.spawnBurst(e.x, e.y, 2, 'spark');
          }
        }

        if (e.knockbackFlyTimer <= 0) {
          e.progress = 0;
          this.syncEnemyPosition(e);
          this.rings.push({ x: e.x, y: e.y, radius: 4, maxRadius: 24, life: 0.42, maxLife: 0.42, tone: 'smoke' });
          this.spawnBurst(e.x, e.y, 8, 'spark');
        }
        continue;
      }

      // 退回起点后的 2.0 秒重整僵直（冒烟/闪烁，无法移动与施法）
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.progress = 0;
        this.syncEnemyPosition(e);
        if (!this.prefersReducedMotion && Math.random() < dt * 9) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * 18,
            y: e.y + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 10,
            vy: -14 - Math.random() * 14,
            size: Math.random() > 0.5 ? 2 : 1,
            life: 0.45,
            maxLife: 0.45,
            kind: Math.random() > 0.45 ? 'alert' : 'dust',
          });
        }
        continue;
      }

      // Boss 残影拖尾、火星粒子与主动多技能循环
      if (e.bossId && bossDef) {
        this.updateBossAi(e, bossDef, dt);
      }

      // 机制怪 3：静默幽灵干扰 1.5 格内魔法塔
      if (def.jamRange && !e.bossId) {
        const jamPx = def.jamRange * TILE_SIZE;
        for (const t of this.towers) {
          const tx = this.tileCenterX(t.col);
          const ty = this.tileCenterY(t.row);
          if (Math.hypot(e.x - tx, e.y - ty) <= jamPx) {
            t.jamTimer = Math.max(t.jamTimer, 2.0);
          }
        }
      }

      // 机制怪 4：星辉祭司每 4 秒施加护盾环（全局铁律：严禁作用于 Boss 本体）
      if (def.shieldAuraCooldown && !e.bossId) {
        e.shieldCooldown -= dt;
        if (e.shieldCooldown <= 0) {
          e.shieldCooldown = def.shieldAuraCooldown;
          const auraPx = 2.05 * TILE_SIZE;
          let granted = 0;
          for (const ally of this.enemies) {
            if (ally.bossId) continue;
            if (Math.hypot(ally.x - e.x, ally.y - e.y) <= auraPx && ally.shield < 1) {
              ally.shield = 1;
              granted++;
            }
          }
          if (granted > 0) {
            this.rings.push({ x: e.x, y: e.y, radius: 3, maxRadius: auraPx, life: 0.42, maxLife: 0.42, tone: 'shield' });
          }
        }
      }

      let moveSpeed = bossDef ? bossDef.speed : def.speed;
      if (e.bossEnraged) moveSpeed *= 1.2; // 二阶段狂暴移速回调为 +20%

      let effectiveSlow = e.slowFactor;
      if (bossDef) {
        // Boss 减速抗性（巨像 55% / 蚀月古龙 55%）
        effectiveSlow = 1 - (1 - e.slowFactor) * (1 - bossDef.slowResist);
      }

      // 虚空冲刺期间高速突进 1.8 格并免疫减速
      if (e.dashTimer > 0) {
        e.dashTimer = Math.max(0, e.dashTimer - dt);
        moveSpeed = 1.8 / 0.55; // 0.55s 突进 1.8 格
        effectiveSlow = 1.0;
      }

      e.animPhase += dt * (e.dashTimer > 0 ? 7.0 : bossDef ? 3.2 : 4.5);
      e.progress += moveSpeed * effectiveSlow * dt;

      if (e.progress >= maxProgress - 0.15) {
        if (!e.nudged) {
          e.nudged = true;
          this.recordOutcome(false);
        }

        const sleepLoss = e.bossId === 'eclipse_wyrm' ? diff.bossNestSleepLoss : 1;
        this.wyrmSleep = Math.max(0, this.wyrmSleep - sleepLoss);
        this.totalNudges++;

        const label = e.bossTitle ?? def.name;
        this.hudDirty = true;

        // 若本次撞巢直接导致安眠值归零，不触发击退，直接进入眠龙彻底醒来的「败」字画面
        if (this.wyrmSleep <= 0) {
          this.pushLog(`⚠ ${label}撞击龙巢！安眠值归零（0/${diff.maxSleep}），眠龙被彻底惊醒！`, false, true);
          this.triggerDefeat();
          return;
        }

        // Boss 撞巢且仍有安眠值：触发「眠龙怒眠反击」演出与全场解围效果！
        if (e.bossId) {
          this.triggerWyrmBossCounter(e, sleepLoss);
          continue;
        }

        // 普通小怪撞巢：温和像素烟环弹回前半段
        e.progress = Math.max(2.2, maxProgress * 0.27);
        e.dashTimer = 0;
        this.syncEnemyPosition(e);
        this.wyrmMood = 'puff';
        this.wyrmMoodTimer = 0.95;

        const cx = this.tileCenterX(NEST_COL);
        const cy = this.tileCenterY(NEST_ROW);
        this.rings.push({ x: cx, y: cy, radius: 8, maxRadius: 36, life: 0.65, maxLife: 0.65, tone: 'smoke' });
        this.spawnBurst(cx, cy, 7, 'alert');
        this.audio.playDragonNudge();
        this.pushLog(`⚠ ${label}撞击龙巢！安眠值 -${sleepLoss}（剩余 ${this.wyrmSleep}/${diff.maxSleep}）`, false, true);
        continue;
      }

      this.syncEnemyPosition(e);
    }
  }

  /**
   * 眠龙怒眠反击（Boss 撞巢且安眠值 > 0 时触发）：
   * 1) 眠龙睁眼亮起高光 + 0.35s 震屏 + 低沉厚重龙啸 + 全场粗像素冲击波；
   * 2) Boss 沿路径高速击退回起点传送门并进入 2.0s 重整僵直；
   * 3) 真实反伤（终极 Boss 15% / 小 Boss 10%）、清空所有非 Boss 小怪、净化全塔异常且受损塔免费 +1 耐久。
   */
  private triggerWyrmBossCounter(boss: Enemy, sleepLoss: number): void {
    const diff = this.getDiffConfig();
    const bdef = BOSS_DEFS[boss.bossId!];
    const cx = this.tileCenterX(NEST_COL);
    const cy = this.tileCenterY(NEST_ROW);

    // 1) 眠龙睁眼怒啸演出 + 0.35s 震屏 + 横扫全场的粗像素能量冲击波
    this.wyrmMood = 'roar';
    this.wyrmMoodTimer = 1.45;
    this.wyrmShimmer = 1.2;
    this.bossScreenShake = Math.max(this.bossScreenShake, 0.35);
    this.rings.push({ x: cx, y: cy, radius: 8, maxRadius: CANVAS_SIZE * 1.18, life: 0.72, maxLife: 0.72, tone: 'wyrm_counter' });
    this.rings.push({ x: cx, y: cy, radius: 4, maxRadius: CANVAS_SIZE * 0.82, life: 0.54, maxLife: 0.54, tone: 'wyrm_counter' });
    this.spawnBurst(cx, cy, 16, 'spark');
    this.audio.playWyrmCounterRoar();

    // 2) 中断 Boss 蓄力与冲刺，启动 0.55s 高速回弹击退 + 2.0s 起点僵直
    this.bossTelegraphs = this.bossTelegraphs.filter((tg) => tg.bossEntityId !== boss.id);
    boss.dashTimer = 0;
    boss.knockbackStartProgress = boss.progress;
    boss.knockbackFlyTimer = 0.55;
    boss.stunTimer = 2.0;

    // 3) 瞬间净化场上所有非 Boss 小怪
    let clearedMinions = 0;
    for (const other of [...this.enemies]) {
      if (!other.bossId) {
        other.shield = 0;
        this.damageEnemy(other, other.hp + 9999, 'wyrm', true);
        clearedMinions++;
      }
    }

    // 4) 立即清除全塔灼烧/瘫痪/干扰，并为所有受损塔免费恢复 +1 耐久
    let repairedTowers = 0;
    let cleansedDebuffs = 0;
    for (const t of this.towers) {
      if (t.burnTimer > 0 || t.paralyzeTimer > 0 || t.jamTimer > 0) {
        t.burnTimer = 0;
        t.paralyzeTimer = 0;
        t.jamTimer = 0;
        t.rebootFlash = 0.9;
        cleansedDebuffs++;
      }
      if (t.hp < t.maxHp) {
        t.hp = Math.min(t.maxHp, t.hp + 1);
        t.rebootFlash = 0.95;
        repairedTowers++;
        this.spawnBurst(this.tileCenterX(t.col), this.tileCenterY(t.row), 5, 'spark');
      }
    }

    // 5) 对 Boss 造成真实反击伤害（终极 Boss 15% / 第 5 波小 Boss 10%）
    const dmgPct = boss.bossId === 'eclipse_wyrm' ? 0.15 : 0.1;
    const counterDmg = Math.max(1, Math.round(boss.maxHp * dmgPct));
    const repairText = repairedTowers > 0 ? `、${repairedTowers} 座受损塔 +1 耐久` : '';
    const minionText = clearedMinions > 0 ? `、清怪 ${clearedMinions} 只` : '';
    const cleanText = cleansedDebuffs > 0 ? '并净化全场干扰' : '';

    this.pushLog(
      `[龙巢反击] 安眠 -${sleepLoss}(余${this.wyrmSleep}/${diff.maxSleep})！眠龙怒啸击退${bdef.name}并僵直 2s，反伤 -${counterDmg}(${Math.round(dmgPct * 100)}%)${minionText}${cleanText}${repairText}`,
      true
    );

    this.damageEnemy(boss, counterDmg, 'wyrm', true);
    this.hudDirty = true;
  }

  /**
   * Boss 残影拖尾、火星粒子与多技能循环 AI
   */
  private updateBossAi(boss: Enemy, bdef: BossDef, dt: number): void {
    const diff = this.getDiffConfig();
    const cdScale = diff.bossSkillCdMult * (boss.bossEnraged ? 0.75 : 1.0);

    // 1) 连续暗红残影拖尾 + 绯红火星粒子
    boss.afterimageTimer -= dt;
    const trailGap = boss.dashTimer > 0 ? 0.045 : 0.14;
    if (!this.prefersReducedMotion && boss.afterimageTimer <= 0) {
      boss.afterimageTimer = trailGap;
      this.bossAfterimages.push({
        bossId: bdef.id,
        enraged: Boolean(boss.bossEnraged),
        frameIdx: Math.floor(boss.animPhase) % 2,
        x: boss.x,
        y: boss.y,
        life: boss.dashTimer > 0 ? 0.42 : 0.28,
        maxLife: boss.dashTimer > 0 ? 0.42 : 0.28,
      });
      if (this.bossAfterimages.length > 20) this.bossAfterimages.shift();
      this.spawnBurst(boss.x, boss.y, 1, 'crimson');
    }

    // 2) 冷却推进
    boss.skill1Cd -= dt;
    boss.skill2Cd -= dt;
    boss.skill3Cd -= dt;
    if (boss.bossEnraged) boss.skill4Cd -= dt;

    // 避免同一 Boss 同时重叠释放多个需要蓄力的技能
    const busyCasting = this.bossTelegraphs.some((tg) => tg.bossEntityId === boss.id);

    if (bdef.id === 'rift_colossus') {
      // 小 Boss 技能 A：重锤震地（每 7s，周围 2.5 格内有塔时触发 1.2s 红圈扩散预警，命中扣 1 耐久）
      if (!busyCasting && boss.skill1Cd <= 0) {
        const radiusPx = 2.55 * TILE_SIZE;
        const hasNearbyTower = this.towers.some(
          (t) => Math.hypot(this.tileCenterX(t.col) - boss.x, this.tileCenterY(t.row) - boss.y) <= radiusPx
        );
        if (hasNearbyTower) {
          boss.skill1Cd = 7.0 * cdScale;
          this.bossTelegraphs.push({
            id: this.nextId++,
            bossEntityId: boss.id,
            kind: 'hammer_slam',
            timer: 1.2,
            maxTimer: 1.2,
            targetX: boss.x,
            targetY: boss.y,
            radius: radiusPx,
          });
          this.pushLog(`⚠ ${bdef.code} 裂隙巨像高举重锤！1.2s 后震击周围魔导塔`, false, true);
        }
      }

      // 小 Boss 技能 B：裂隙唤灵（每 9s 在身后召唤 2 只高速星灵）
      if (boss.skill2Cd <= 0) {
        boss.skill2Cd = 9.0 * cdScale;
        const behind = Math.max(0.5, boss.progress - 0.7);
        this.spawnRiftPortalAt(boss.pathIndex, behind);
        for (let k = 0; k < 2; k++) {
          this.spawnEnemy({ type: 'wisp', pathIndex: boss.pathIndex, delay: 0 }, Math.max(0.3, behind - k * 0.35));
        }
        this.pushLog(`⚠ ${bdef.code} 裂隙唤灵：身后撕开裂隙召唤 2 只高速星灵！`, false, true);
      }
      return;
    }

    // ==================== 终极 Boss：蚀月古龙·虚影 4 技能循环 ====================

    // 【技能 4 · 二阶段专属：蚀月吐息横扫（冷却 10s）】优先于普通点名
    if (!busyCasting && boss.bossEnraged && boss.skill4Cd <= 0 && this.towers.length > 0) {
      boss.skill4Cd = 10.0 * cdScale;
      const bestAngle = this.findDensestTowerAngle(boss.x, boss.y);
      this.bossTelegraphs.push({
        id: this.nextId++,
        bossEntityId: boss.id,
        kind: 'sweep_beam',
        timer: 1.6,
        maxTimer: 1.6,
        targetX: boss.x + Math.cos(bestAngle) * 155,
        targetY: boss.y + Math.sin(bestAngle) * 155,
        angle: bestAngle,
      });
      this.audio.playBossRadarAlert();
      this.pushLog('⚠ CRITICAL // 蚀月古龙蓄力【蚀月吐息横扫】！1.6s 后贯穿红色警戒带', false, true);
      return;
    }

    // 【技能 1 · 蚀月点名火球（主动拆塔，冷却 7.5s，红线预警 1.6s）】
    if (!busyCasting && boss.skill1Cd <= 0 && this.towers.length > 0) {
      const targetTower = this.pickHighestThreatTower();
      if (targetTower) {
        boss.skill1Cd = 7.5 * cdScale;
        this.bossTelegraphs.push({
          id: this.nextId++,
          bossEntityId: boss.id,
          kind: 'snipe',
          timer: 1.6,
          maxTimer: 1.6,
          targetTowerId: targetTower.id,
          targetCol: targetTower.col,
          targetRow: targetTower.row,
          targetX: this.tileCenterX(targetTower.col),
          targetY: this.tileCenterY(targetTower.row),
        });
        this.pushLog(
          `⚠ 蚀月点名锁定「${TOWER_DEFS[targetTower.type].name}」[${COL_LABELS[targetTower.col]}:${String(targetTower.row + 1).padStart(2, '0')}]（1.6s 后命中，可拆移躲避）`,
          false,
          true
        );
        return;
      }
    }

    // 【技能 2 · 裂隙召唤（周期招兵，冷却 11s）】
    if (boss.skill2Cd <= 0) {
      boss.skill2Cd = 11.0 * cdScale;
      const pathLen = MAPS[this.activeMapId].paths[boss.pathIndex]?.length ?? 18;
      const frontPos = Math.min(pathLen - 2.4, boss.progress + 0.65);
      const backPos = Math.max(0.5, boss.progress - 0.65);
      this.spawnRiftPortalAt(boss.pathIndex, frontPos);
      this.spawnRiftPortalAt(boss.pathIndex, backPos);
      this.bossScreenShake = Math.max(this.bossScreenShake, 0.22);

      // 简单/普通：2 夜光蝙蝠 + 1 星尘史莱姆（无祭司）；噩梦保留祭司 + 分裂水母
      this.spawnEnemy({ type: 'bat', pathIndex: boss.pathIndex, delay: 0 }, frontPos);
      this.spawnEnemy({ type: 'bat', pathIndex: boss.pathIndex, delay: 0 }, Math.max(0.3, frontPos - 0.35));
      if (this.difficulty === 'nightmare') {
        this.spawnEnemy({ type: 'priest', pathIndex: boss.pathIndex, delay: 0 }, backPos);
        this.spawnEnemy({ type: 'jelly', pathIndex: boss.pathIndex, delay: 0 }, Math.max(0.3, backPos - 0.35));
      } else {
        this.spawnEnemy({ type: 'slime', pathIndex: boss.pathIndex, delay: 0 }, backPos);
      }
      this.pushLog(
        this.difficulty === 'nightmare'
          ? '⚠ 裂隙召唤！蚀月古龙撕开双裂隙唤出 2 蝙蝠 + 1 祭司 + 1 水母护航！'
          : '⚠ 裂隙召唤！蚀月古龙撕开双裂隙唤出 2 夜光蝙蝠 + 1 星尘史莱姆！',
        false,
        true
      );
    }

    // 【技能 3 · 虚空冲刺（冷却 14s，单次突进 1.8 格）】
    if (!busyCasting && boss.skill3Cd <= 0 && boss.dashTimer <= 0) {
      boss.skill3Cd = 14.0 * cdScale;
      boss.shield = Math.max(boss.shield, 1);
      this.bossTelegraphs.push({
        id: this.nextId++,
        bossEntityId: boss.id,
        kind: 'dash_charge',
        timer: 0.8,
        maxTimer: 0.8,
        targetX: boss.x,
        targetY: boss.y,
      });
      this.pushLog('⚠ 蚀月古龙展开暗红护盾蓄力【虚空冲刺】(1.8 格)！', false, true);
    }
  }

  private pickHighestThreatTower(): Tower | null {
    if (this.towers.length === 0) return null;
    // 优先锁定高输出核心（棱镜/萤火 + 高连线数）
    const scored = this.towers.map((t) => ({
      tower: t,
      score:
        (t.type === 'prism' ? 4 : t.type === 'ember' ? 3 : 1.5) +
        t.linkCount * 0.9 +
        Math.random() * 0.5,
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored[0].tower;
  }

  private findDensestTowerAngle(bx: number, by: number): number {
    if (this.towers.length === 0) return 0;
    let bestAngle = 0;
    let bestHits = -1;
    for (const candidate of this.towers) {
      const ang = Math.atan2(this.tileCenterY(candidate.row) - by, this.tileCenterX(candidate.col) - bx);
      const x2 = bx + Math.cos(ang) * 160;
      const y2 = by + Math.sin(ang) * 160;
      let hits = 0;
      for (const t of this.towers) {
        if (pointToSegmentDist(this.tileCenterX(t.col), this.tileCenterY(t.row), bx, by, x2, y2) <= 15) {
          hits++;
        }
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestAngle = ang;
      }
    }
    return bestAngle;
  }

  private spawnRiftPortalAt(pathIndex: number, progress: number): void {
    const paths = MAPS[this.activeMapId].paths;
    const path = paths[pathIndex % paths.length];
    const clamped = Math.max(0, Math.min(path.length - 1, progress));
    const idx = Math.floor(clamped);
    const nextIdx = Math.min(path.length - 1, idx + 1);
    const t = clamped - idx;
    const a = path[idx];
    const b = path[nextIdx];
    const rx = this.tileCenterX(a.col + (b.col - a.col) * t);
    const ry = this.tileCenterY(a.row + (b.row - a.row) * t);
    this.riftPortals.push({ x: rx, y: ry, life: 1.1, maxLife: 1.1 });
  }

  private updateBossTelegraphs(dt: number): void {
    for (let i = this.bossTelegraphs.length - 1; i >= 0; i--) {
      const tg = this.bossTelegraphs[i];
      const boss = this.enemies.find((e) => e.id === tg.bossEntityId);
      if (!boss) {
        this.bossTelegraphs.splice(i, 1);
        continue;
      }

      if (tg.kind === 'hammer_slam' || tg.kind === 'dash_charge') {
        tg.targetX = boss.x;
        tg.targetY = boss.y;
      } else if (tg.kind === 'sweep_beam' && tg.angle !== undefined) {
        tg.targetX = boss.x + Math.cos(tg.angle) * 155;
        tg.targetY = boss.y + Math.sin(tg.angle) * 155;
      }

      tg.timer -= dt;
      if (tg.timer > 0) continue;

      // 预警结束，执行技能结算！
      this.bossTelegraphs.splice(i, 1);

      if (tg.kind === 'snipe') {
        this.projectiles.push({
          id: this.nextId++,
          kind: 'boss_fireball',
          x: boss.x,
          y: boss.y,
          targetId: tg.targetTowerId ?? -1,
          targetCol: tg.targetCol,
          targetRow: tg.targetRow,
          targetX: tg.targetX,
          targetY: tg.targetY,
          speed: 175,
          damage: 1,
          splashRadius: 10,
          knockbackTiles: 0,
          fromTowerId: -1,
          sourceType: 'boss',
        });
        this.audio.playBossAttack(false);
      } else if (tg.kind === 'dash_charge') {
        boss.dashTimer = 0.55;
        this.rings.push({ x: boss.x, y: boss.y, radius: 5, maxRadius: 28, life: 0.35, maxLife: 0.35, tone: 'boss_emp' });
        this.audio.playBossAttack(false);
      } else if (tg.kind === 'hammer_slam') {
        const radius = tg.radius ?? 2.55 * TILE_SIZE;
        this.bossScreenShake = Math.max(this.bossScreenShake, 0.35);
        this.rings.push({ x: boss.x, y: boss.y, radius: 6, maxRadius: radius, life: 0.45, maxLife: 0.45, tone: 'boss_emp' });
        this.audio.playBossAttack(true);
        for (const t of [...this.towers]) {
          if (Math.hypot(this.tileCenterX(t.col) - boss.x, this.tileCenterY(t.row) - boss.y) <= radius) {
            this.damageTower(t, 1, { sourceLabel: '裂隙巨像重锤' });
          }
        }
      } else if (tg.kind === 'sweep_beam' && tg.angle !== undefined) {
        const x2 = boss.x + Math.cos(tg.angle) * 160;
        const y2 = boss.y + Math.sin(tg.angle) * 160;
        this.bossScreenShake = Math.max(this.bossScreenShake, 0.5);
        this.lasers.push({
          x1: boss.x,
          y1: boss.y,
          x2,
          y2,
          life: 0.55,
          maxLife: 0.55,
          bright: true,
          crimson: true,
          width: 4,
        });
        this.audio.playBossAttack(true);

        let hitCount = 0;
        for (const t of [...this.towers]) {
          if (pointToSegmentDist(this.tileCenterX(t.col), this.tileCenterY(t.row), boss.x, boss.y, x2, y2) <= 16) {
            hitCount++;
            this.damageTower(t, 1, { paralyzeSec: 3.5, sourceLabel: '蚀月吐息横扫' });
          }
        }
        if (hitCount === 0) {
          this.pushLog('✦ 巧妙闪避！蚀月吐息横扫未命中任何魔导塔', true);
        }
      }
    }
  }

  private updateDragonMajesty(): void {
    if (!hasPatch(this.installedPatches, 'dragon_majesty') || this.dragonMajestyCooldown > 0) return;
    const cx = this.tileCenterX(NEST_COL);
    const cy = this.tileCenterY(NEST_ROW);
    const triggerRange = 3.05 * TILE_SIZE;

    let closest: Enemy | null = null;
    let bestDist = triggerRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d <= bestDist) {
        bestDist = d;
        closest = e;
      }
    }
    if (!closest) return;

    this.dragonMajestyCooldown = 2.3;
    this.wyrmMood = 'puff';
    this.wyrmMoodTimer = 0.55;
    const baseAngle = Math.atan2(closest.y - cy, closest.x - cx);
    const dmgMult = getGlobalDamageMultiplier(this.towers.length, this.installedPatches);
    const sparkDmg = Math.round(11 * dmgMult);

    for (let i = -2; i <= 2; i++) {
      const ang = baseAngle + i * 0.22;
      const spd = 126;
      this.projectiles.push({
        id: this.nextId++,
        kind: 'dragon_ember',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.55,
        targetId: -1,
        targetX: cx + Math.cos(ang) * 56,
        targetY: cy + Math.sin(ang) * 56,
        speed: spd,
        damage: sparkDmg,
        splashRadius: 10,
        knockbackTiles: 0,
        fromTowerId: -1,
        sourceType: 'wyrm',
      });
    }
    this.audio.playTowerNote('ember', 2);
  }

  private syncEnemyPosition(e: Enemy): void {
    const paths = MAPS[this.activeMapId].paths;
    const path = paths[e.pathIndex % paths.length];
    const clamped = Math.max(0, Math.min(path.length - 1, e.progress));
    const idx = Math.floor(clamped);
    const nextIdx = Math.min(path.length - 1, idx + 1);
    const t = clamped - idx;
    const a = path[idx];
    const b = path[nextIdx];
    e.x = this.tileCenterX(a.col + (b.col - a.col) * t);
    e.y = this.tileCenterY(a.row + (b.row - a.row) * t);
  }

  private updateTowers(dt: number): void {
    const dmgMult = getGlobalDamageMultiplier(this.towers.length, this.installedPatches);
    const overdriveActive = this.overdriveTimer > 0;

    for (const tower of this.towers) {
      tower.pulsePhase += dt * 2.6;
      if (tower.fireFlash > 0) tower.fireFlash = Math.max(0, tower.fireFlash - dt * 4);
      if (tower.chargeGlow > 0) tower.chargeGlow = Math.max(0, tower.chargeGlow - dt * 3.5);
      if (tower.jamTimer > 0) tower.jamTimer = Math.max(0, tower.jamTimer - dt);
      if (tower.burnTimer > 0) tower.burnTimer = Math.max(0, tower.burnTimer - dt);
      if (tower.rebootFlash > 0) tower.rebootFlash = Math.max(0, tower.rebootFlash - dt * 2.2);
      if (tower.hitFlash > 0) tower.hitFlash = Math.max(0, tower.hitFlash - dt * 4);

      if (tower.paralyzeTimer > 0) {
        tower.paralyzeTimer = Math.max(0, tower.paralyzeTimer - dt);
        this.hudDirty = true;
        continue;
      }

      tower.cooldownTimer -= dt;

      const def = TOWER_DEFS[tower.type];
      const frostRangeMult =
        tower.type === 'frost'
          ? getFrostSlowParams(def.slowFactor ?? 0.5, def.slowDuration ?? 3.2, this.installedPatches).rangeMult
          : 1;
      const rangePx = def.range * frostRangeMult * TILE_SIZE;
      const tx = this.tileCenterX(tower.col);
      const ty = this.tileCenterY(tower.row);

      const inRange = this.enemies.filter((e) => Math.hypot(e.x - tx, e.y - ty) <= rangePx);
      if (inRange.length === 0) continue;

      if (tower.cooldownTimer > 0 && tower.cooldownTimer <= 0.16) {
        tower.chargeGlow = 0.8;
        continue;
      }
      if (tower.cooldownTimer > 0) continue;

      inRange.sort((a, b) => b.progress - a.progress);
      const primary = inRange[0];

      const spdMult = getTowerSpeedMultiplier(tower, this.installedPatches, overdriveActive);
      tower.cooldownTimer = def.cooldown / spdMult;
      tower.fireFlash = 1;
      tower.chargeGlow = 1;
      this.pulseConnectedLeylines(tower.id, 0.95);

      if (tower.linked && hasPatch(this.installedPatches, 'resonant_arc') && this.leylines.length > 0) {
        this.networkAttackCounter++;
        if (this.networkAttackCounter >= 8) {
          this.networkAttackCounter = 0;
          this.triggerResonantLeylineArc(dmgMult);
        }
      }

      // 超频 Lv.2 伤害 +30% + v1.4 过载矩阵相邻超频塔光环（每座 +12%，上限 +24%）
      const matrixMult = getOverclockMatrixBonus(
        tower.id,
        this.towers,
        this.leylines,
        this.installedPatches
      );
      const scaledDamage = Math.round(
        def.damage * dmgMult * (tower.level === 2 ? 1.3 : 1) * matrixMult
      );

      if (tower.type === 'ember') {
        tower.attackCounter = (tower.attackCounter ?? 0) + 1;
        const resonanceShot =
          hasPatch(this.installedPatches, 'ember_resonance') && tower.attackCounter % 3 === 0;
        const splashPx =
          getEmberSplashTiles(def.splashRadius ?? 0.9, this.installedPatches) * TILE_SIZE;
        const twin = hasPatch(this.installedPatches, 'twin_stars');
        // v3.2 双星连珠：单颗 65% 伤害，双发合计 130%；v3.4 余烬共振第 3 击 180% 伤害并破盾
        const baseShot = twin ? Math.max(1, Math.round(scaledDamage * 0.65)) : scaledDamage;
        const shotDmg = resonanceShot ? Math.round(baseShot * 1.8) : baseShot;

        this.projectiles.push({
          id: this.nextId++,
          kind: 'fireball',
          x: tx - (twin ? 3 : 0),
          y: ty - 3,
          targetId: primary.id,
          targetX: primary.x,
          targetY: primary.y,
          speed: resonanceShot ? 162 : 138,
          damage: shotDmg,
          splashRadius: resonanceShot ? splashPx * 1.15 : splashPx,
          knockbackTiles: 0,
          fromTowerId: tower.id,
          sourceType: 'ember',
          shieldBreaker: resonanceShot,
        });

        if (twin) {
          const second = inRange[1] ?? primary;
          this.projectiles.push({
            id: this.nextId++,
            kind: 'fireball',
            x: tx + 3,
            y: ty - 2,
            targetId: second.id,
            targetX: second.x + (second.id === primary.id ? 4 : 0),
            targetY: second.y + (second.id === primary.id ? -3 : 0),
            speed: resonanceShot ? 156 : 132,
            damage: shotDmg,
            splashRadius: splashPx,
            knockbackTiles: 0,
            fromTowerId: tower.id,
            sourceType: 'ember',
            shieldBreaker: resonanceShot,
          });
        }
        this.audio.playTowerNote('ember', resonanceShot ? 2 : 0, twin || resonanceShot);
      } else if (tower.type === 'frost') {
        const slow = getFrostSlowParams(
          def.slowFactor ?? 0.5,
          def.slowDuration ?? 3.2,
          this.installedPatches
        );
        this.rings.push({ x: tx, y: ty, radius: 4, maxRadius: rangePx, life: 0.45, maxLife: 0.45, tone: 'frost' });
        for (const enemy of [...inRange]) {
          if (enemy.dashTimer <= 0) {
            enemy.slowTimer = Math.max(enemy.slowTimer, slow.duration);
            enemy.slowFactor = Math.min(enemy.slowFactor, slow.factor);
          }
          this.damageEnemy(enemy, scaledDamage, 'frost', false, tower.id);
        }
        this.audio.playTowerNote('frost');
      } else if (tower.type === 'gale') {
        const kbTiles = getGaleKnockbackTiles(def.knockbackTiles ?? 1.5, this.installedPatches);
        this.projectiles.push({
          id: this.nextId++,
          kind: 'gale',
          x: tx,
          y: ty - 2,
          targetId: primary.id,
          targetX: primary.x,
          targetY: primary.y,
          speed: 160,
          damage: scaledDamage,
          splashRadius: 0.65 * TILE_SIZE,
          knockbackTiles: kbTiles,
          fromTowerId: tower.id,
          sourceType: 'gale',
        });
        this.audio.playTowerNote('gale');
      } else if (tower.type === 'prism') {
        const prism = getPrismBounceParams(def.maxBounces ?? 4, this.installedPatches);
        this.fireArcanePrism(tower, primary, scaledDamage, prism.maxBounces, prism.rampPerBounce, prism.maxRampBonus);
      }
    }
  }

  private triggerResonantLeylineArc(dmgMult: number): void {
    const arcDamage = Math.round(14 * dmgMult);
    const hitIds = new Set<number>();

    for (const edge of this.leylines) {
      edge.pulse = 1;
      const x1 = this.tileCenterX(edge.fromCol);
      const y1 = this.tileCenterY(edge.fromRow);
      const x2 = this.tileCenterX(edge.toCol);
      const y2 = this.tileCenterY(edge.toRow);
      this.lasers.push({ x1, y1, x2, y2, life: 0.36, maxLife: 0.36, bright: true });

      for (const e of [...this.enemies]) {
        if (hitIds.has(e.id)) continue;
        if (pointToSegmentDist(e.x, e.y, x1, y1, x2, y2) <= 15) {
          hitIds.add(e.id);
          this.damageEnemy(e, arcDamage, 'prism', false, edge.fromTowerId ?? edge.toTowerId ?? undefined);
        }
      }
    }
    this.audio.playResonantArc();
  }

  private fireArcanePrism(
    origin: Tower,
    primary: Enemy,
    baseDamage: number,
    maxBounces: number,
    rampPerBounce: number,
    maxRampBonus: number
  ): void {
    const ox = this.tileCenterX(origin.col);
    const oy = this.tileCenterY(origin.row);

    this.lasers.push({ x1: ox, y1: oy - 2, x2: primary.x, y2: primary.y, life: 0.28, maxLife: 0.28, bright: true });
    this.damageEnemy(primary, baseDamage, 'prism', false, origin.id);

    const visitedTowers = new Set<number>([origin.id]);
    const hitEnemyIds = new Set<number>([primary.id]);
    const queue: Array<{ tower: Tower; depth: number }> = [{ tower: origin, depth: 0 }];
    let bounceCount = 0;

    while (queue.length > 0 && bounceCount < maxBounces) {
      const current = queue.shift()!;
      const cx = this.tileCenterX(current.tower.col);
      const cy = this.tileCenterY(current.tower.row);

      for (const edge of this.leylines) {
        let neighborId: number | null = null;
        if (edge.fromTowerId === current.tower.id) neighborId = edge.toTowerId;
        else if (edge.toTowerId === current.tower.id) neighborId = edge.fromTowerId;
        if (neighborId === null || visitedTowers.has(neighborId)) continue;

        const neighbor = this.towers.find((t) => t.id === neighborId);
        if (!neighbor) continue;

        visitedTowers.add(neighborId);
        bounceCount++;
        edge.pulse = 1;
        neighbor.fireFlash = Math.max(neighbor.fireFlash, 0.75);
        neighbor.chargeGlow = Math.max(neighbor.chargeGlow, 0.6);

        const nx = this.tileCenterX(neighbor.col);
        const ny = this.tileCenterY(neighbor.row);
        this.lasers.push({ x1: cx, y1: cy, x2: nx, y2: ny, life: 0.34, maxLife: 0.34, bright: true });

        const relayTarget = this.findNearestEnemy(nx, ny, 3.4 * TILE_SIZE, hitEnemyIds);
        if (relayTarget) {
          hitEnemyIds.add(relayTarget.id);
          this.lasers.push({ x1: nx, y1: ny, x2: relayTarget.x, y2: relayTarget.y, life: 0.28, maxLife: 0.28, bright: false });
          const rampBonus = Math.min(maxRampBonus, rampPerBounce * bounceCount);
          const hopDamage =
            rampPerBounce > 0
              ? Math.round(baseDamage * (1 + rampBonus))
              : Math.round(baseDamage * 0.74);
          this.damageEnemy(relayTarget, hopDamage, 'prism', false, origin.id);
        }

        if (bounceCount < maxBounces) queue.push({ tower: neighbor, depth: current.depth + 1 });
        if (bounceCount >= maxBounces) break;
      }
    }

    this.audio.playTowerNote('prism', bounceCount);
  }

  private findNearestEnemy(x: number, y: number, maxDist: number, exclude: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= bestDist && !exclude.has(e.id)) {
        best = e;
        bestDist = d;
      }
    }
    if (!best) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= bestDist) {
          best = e;
          bestDist = d;
        }
      }
    }
    return best;
  }

  private updateProjectiles(dt: number): void {
    const dmgMult = getGlobalDamageMultiplier(this.towers.length, this.installedPatches);
    const diff = this.getDiffConfig();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      // Boss 主动拆塔的暗红点名火球
      if (p.kind === 'boss_fireball') {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (dist <= step + 2) {
          this.rings.push({ x: p.targetX, y: p.targetY, radius: 2, maxRadius: 15, life: 0.34, maxLife: 0.34, tone: 'boss_emp' });
          this.spawnBurst(p.targetX, p.targetY, 7, 'crimson');

          const hitTower =
            p.targetCol !== undefined && p.targetRow !== undefined
              ? this.towers.find((t) => t.col === p.targetCol && t.row === p.targetRow)
              : undefined;
          if (hitTower) {
            this.damageTower(hitTower, 1, { burnSec: 2.0, sourceLabel: '蚀月火球' });
          } else {
            this.pushLog('✦ 巧妙躲避！蚀月火球命中空地落空爆炸', true);
          }
          this.projectiles.splice(i, 1);
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
        continue;
      }

      if (p.kind === 'dragon_ember') {
        p.x += (p.vx ?? 0) * dt;
        p.y += (p.vy ?? 0) * dt;
        p.life = (p.life ?? 0.5) - dt;
        let hit = false;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= (e.bossId ? 14 : 9)) {
            this.damageEnemy(e, p.damage, 'wyrm');
            this.spawnBurst(p.x, p.y, 4, 'spark');
            hit = true;
            break;
          }
        }
        if (hit || (p.life ?? 0) <= 0) this.projectiles.splice(i, 1);
        continue;
      }

      const target = this.enemies.find((e) => e.id === p.targetId);
      if (target) {
        p.targetX = target.x;
        p.targetY = target.y;
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 2) {
        if (p.kind === 'fireball') {
          this.rings.push({
            x: p.targetX,
            y: p.targetY,
            radius: 2,
            maxRadius: p.splashRadius,
            life: p.shieldBreaker ? 0.36 : 0.28,
            maxLife: p.shieldBreaker ? 0.36 : 0.28,
            tone: p.shieldBreaker ? 'wyrm' : 'ember',
          });
          this.spawnBurst(p.targetX, p.targetY, p.shieldBreaker ? 9 : 5, 'spark');
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= p.splashRadius + (e.bossId ? 6 : 0)) {
              if (p.shieldBreaker && e.shield > 0) {
                e.shield = 0;
                this.audio.playShieldBreak();
              }
              this.damageEnemy(e, p.damage, 'ember', Boolean(p.shieldBreaker), p.fromTowerId);
            }
          }

          if (hasPatch(this.installedPatches, 'dragonfire_sea') && this.firePools.length < 10) {
            this.firePools.push({
              x: p.targetX,
              y: p.targetY,
              radius: p.splashRadius,
              life: 3.0,
              maxLife: 3.0,
              tickTimer: 0.25,
              damagePerTick: Math.round(4 * dmgMult),
              fromTowerId: p.fromTowerId,
            });
          }
        } else if (p.kind === 'gale') {
          const sonic = hasPatch(this.installedPatches, 'gale_sonic');
          const alchemy = hasPatch(this.installedPatches, 'frost_alchemy');
          const effectRadius = sonic ? 1.15 * TILE_SIZE : p.splashRadius;

          this.rings.push({
            x: p.targetX,
            y: p.targetY,
            radius: 2,
            maxRadius: effectRadius + 4,
            life: 0.34,
            maxLife: 0.34,
            tone: sonic ? 'sonic' : 'gale',
          });

          const totalGaleDmg = sonic ? p.damage + Math.round(11 * dmgMult) : p.damage;
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - p.targetX, e.y - p.targetY) <= effectRadius + (e.bossId ? 6 : 0)) {
              const wasSlowed = e.slowTimer > 0;
              if (e.dashTimer <= 0) {
                const resist = e.bossId ? BOSS_DEFS[e.bossId].knockbackResist : 0;
                const actualKb = p.knockbackTiles * (1 - resist);
                e.progress = Math.max(0.4, e.progress - actualKb);
                this.syncEnemyPosition(e);
              }

              if (alchemy && wasSlowed) {
                e.slowTimer = Math.max(e.slowTimer, 4.0);
                // v2.3 寒风炼金：每只魔物一生最多触发 1 次额外星尘掉落（杜绝无限吹退刷钱）
                if (!e.alchemyTriggered) {
                  e.alchemyTriggered = true;
                  const extraDust = Math.max(2, Math.round(ENEMY_DEFS[e.type].reward * diff.dustMult));
                  this.stardust += extraDust;
                  this.spawnStardustOrbs(e.x, e.y, 3, 1.5);
                  this.spawnBurst(e.x, e.y, 4, 'spark');
                  this.hudDirty = true;
                }
              }

              this.damageEnemy(e, totalGaleDmg, 'gale', false, p.fromTowerId);
            }
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private updateFirePools(dt: number): void {
    for (let i = this.firePools.length - 1; i >= 0; i--) {
      const pool = this.firePools[i];
      pool.life -= dt;
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = 0.35;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - pool.x, e.y - pool.y) <= pool.radius + (e.bossId ? 6 : 0)) {
            this.damageEnemy(e, pool.damagePerTick, 'ember', false, pool.fromTowerId);
          }
        }
      }
      if (pool.life <= 0) this.firePools.splice(i, 1);
    }
  }

  private damageEnemy(
    enemy: Enemy,
    amount: number,
    sourceType: TowerType | 'wyrm',
    ignoreShield = false,
    sourceTowerId?: number
  ): void {
    if (enemy.hp <= 0) return;

    if (!ignoreShield && enemy.shield > 0) {
      enemy.shield--;
      enemy.hitFlash = 0.8;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.024);
      this.rings.push({ x: enemy.x, y: enemy.y, radius: 3, maxRadius: 11, life: 0.28, maxLife: 0.28, tone: 'shield' });
      this.spawnBurst(enemy.x, enemy.y, 6, 'spark');
      this.audio.playShieldBreak();
      return;
    }

    const def = ENEMY_DEFS[enemy.type];
    let finalDmg = amount;
    if (!enemy.bossId && def.armorThreshold && amount < def.armorThreshold && sourceType !== 'wyrm') {
      finalDmg = Math.max(1, Math.round(amount * 0.5));
    }
    // v2.4 绝对零度：减速中的魔物承受的所有伤害 +20%
    if (enemy.slowTimer > 0 && hasPatch(this.installedPatches, 'absolute_zero')) {
      finalDmg = Math.max(1, Math.round(finalDmg * 1.2));
    }

    const prevHp = Math.max(0, enemy.hp);
    enemy.hp -= finalDmg;
    enemy.hitFlash = 1;
    // 单塔实时战绩审计：累加实际有效输出与最后一击净化数
    if (sourceTowerId !== undefined && sourceTowerId > 0) {
      const srcTower = this.towers.find((t) => t.id === sourceTowerId);
      if (srcTower) {
        srcTower.totalDamage += Math.min(prevHp, finalDmg);
        if (enemy.hp <= 0) srcTower.kills++;
        if (this.selectedTowerId === srcTower.id) this.hudDirty = true;
      }
    }
    // 强化受击打击感：轻盈像素火花，高伤/破甲时追加亮星屑
    if (!this.prefersReducedMotion && this.particles.length < 95) {
      this.spawnBurst(enemy.x, enemy.y, finalDmg >= 22 ? 4 : 2, finalDmg >= 24 ? 'spark' : 'dust');
    }

    // Boss 50% 血量阶段变身触发
    if (enemy.bossId && !enemy.bossPhaseTriggered && enemy.hp > 0) {
      const bdef = BOSS_DEFS[enemy.bossId];
      if (enemy.hp <= enemy.maxHp * bdef.phaseThreshold) {
        enemy.bossPhaseTriggered = true;
        this.triggerBossPhaseTransform(enemy, bdef);
      }
    }

    if (enemy.hp <= 0) {
      const idx = this.enemies.findIndex((e) => e.id === enemy.id);
      if (idx !== -1) this.enemies.splice(idx, 1);

      const diff = this.getDiffConfig();
      const wasSlowed = enemy.slowTimer > 0;
      const baseReward = enemy.bossId
        ? BOSS_DEFS[enemy.bossId].reward
        : ENEMY_DEFS[enemy.type].reward;
      const baseGain = Math.max(2, Math.round(baseReward * diff.dustMult));
      // 霜铃减速增产：严格限制为 +25%（向下取整，至少 +1）
      const slowedBonus = wasSlowed ? Math.max(1, Math.floor(baseGain * 0.25)) : 0;
      let gain = baseGain + slowedBonus;

      if (!enemy.bossId && def.splitsIntoWisps) {
        this.rings.push({ x: enemy.x, y: enemy.y, radius: 2, maxRadius: 14, life: 0.3, maxLife: 0.3, tone: 'gale' });
        for (let k = 0; k < def.splitsIntoWisps; k++) {
          this.spawnEnemy(
            { type: 'wisp', pathIndex: enemy.pathIndex, delay: 0 },
            Math.max(0.2, enemy.progress + (k === 0 ? -0.25 : 0.32))
          );
        }
      }

      let fountainProc = false;
      if (
        sourceType === 'ember' &&
        hasPatch(this.installedPatches, 'stardust_fountain') &&
        Math.random() < 0.2
      ) {
        // v3.3 星尘喷泉：20% 概率爆发 2 倍星尘
        fountainProc = true;
        gain *= 2;
      }

      this.stardust += gain;
      this.totalPurified++;
      if (!enemy.nudged) this.recordOutcome(true);

      if (wasSlowed && hasPatch(this.installedPatches, 'frost_shatter')) {
        const shatterRadius = 1.5 * TILE_SIZE;
        const dmgMult = getGlobalDamageMultiplier(this.towers.length, this.installedPatches);
        const shatterDmg = Math.round((15 + this.waveNumber * 2) * dmgMult);
        this.rings.push({ x: enemy.x, y: enemy.y, radius: 2, maxRadius: shatterRadius, life: 0.35, maxLife: 0.35, tone: 'frost' });
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= shatterRadius) {
            this.damageEnemy(other, shatterDmg, 'frost', false, sourceTowerId);
          }
        }
      }

      const chargeMult = getWyrmChargeMultiplier(this.installedPatches);

      if (enemy.bossId) {
        this.hitstopTimer = 0.08;
        this.bossScreenShake = 0.45;
        this.bossTelegraphs = this.bossTelegraphs.filter((tg) => tg.bossEntityId !== enemy.id);
        this.rings.push({ x: enemy.x, y: enemy.y, radius: 4, maxRadius: 102, life: 0.85, maxLife: 0.85, tone: 'wyrm' });
        this.rings.push({ x: enemy.x, y: enemy.y, radius: 2, maxRadius: 60, life: 0.6, maxLife: 0.6, tone: 'boss_enrage' });
        this.spawnStardustOrbs(enemy.x, enemy.y, 20, 26 * chargeMult);
        this.spawnBurst(enemy.x, enemy.y, 20, 'spark');
        this.audio.playBossDefeatBurst();
        this.pushLog(`✦ 异常体 ${enemy.bossTitle} 已彻底净化！星尘爆发 +${gain}◆`, true);
      } else {
        const baseCharge = slowedBonus > 0 ? 9 : 7;
        const orbCount = fountainProc ? 9 : slowedBonus > 0 ? 6 : 4;
        this.spawnStardustOrbs(enemy.x, enemy.y, orbCount, baseCharge * chargeMult);
        this.spawnBurst(enemy.x, enemy.y, fountainProc ? 10 : 4, 'spark');
        this.audio.playPurify(slowedBonus > 0 || fountainProc);
        if (fountainProc) this.pushLog(`✦ 星尘喷泉爆发！萤火净化迸出 +${gain}◆`, true);
      }
      this.hudDirty = true;
    }
  }

  /**
   * 50% 血量阶段变身演出：
   * - 终极 Boss：0.45s 慢动作 + 强烈震屏 + 全屏猩红冲击波 + 狂暴双翼燃烧形态 + 立即准备横扫光束
   * - 第 5 波巨像：裂变召唤 3~4 只高速星灵
   */
  private triggerBossPhaseTransform(boss: Enemy, bdef: BossDef): void {
    if (bdef.id === 'rift_colossus') {
      const count = this.difficulty === 'nightmare' ? 4 : 3;
      const pathLen = MAPS[this.activeMapId].paths[boss.pathIndex]?.length ?? 18;
      this.bossScreenShake = 0.4;
      this.rings.push({ x: boss.x, y: boss.y, radius: 4, maxRadius: 44, life: 0.55, maxLife: 0.55, tone: 'boss_emp' });
      for (let i = 0; i < count; i++) {
        const ahead = Math.min(pathLen - 2.2, boss.progress + 0.65 + i * 0.48);
        this.spawnEnemy({ type: 'wisp', pathIndex: boss.pathIndex, delay: 0 }, ahead);
      }
      if (this.difficulty === 'nightmare') boss.shield = 1;
      this.audio.playBossRadarAlert();
      this.pushLog(`⚠ ${bdef.code} 裂隙巨像半血裂变！向前方召唤 ${count} 只高速星灵`, false, true);
      return;
    }

    if (bdef.id === 'eclipse_wyrm') {
      boss.bossEnraged = true;
      boss.skill4Cd = 0.6; // 变身后立刻准备施放二阶段专属「蚀月吐息横扫」
      this.slowMoTimer = 0.45;
      this.bossScreenShake = 0.85;
      this.rings.push({ x: boss.x, y: boss.y, radius: 6, maxRadius: CANVAS_SIZE * 0.9, life: 0.9, maxLife: 0.9, tone: 'boss_enrage' });
      this.rings.push({ x: boss.x, y: boss.y, radius: 3, maxRadius: CANVAS_SIZE * 0.55, life: 0.65, maxLife: 0.65, tone: 'boss_emp' });
      this.spawnBurst(boss.x, boss.y, 18, 'crimson');
      this.audio.playDragonWakeRoar();
      this.audio.playBossRadarAlert();
      this.pushLog('⚠⚠ CRITICAL // 蚀月古龙进入【狂暴二阶段】！翼缘燃焰，移速+20%，技能冷却-25%！', false, true);
      this.pushLog('⚠ 警报：解锁二阶段技能【蚀月吐息横扫】，注意规避猩红警戒带！', false, true);
    }
    this.hudDirty = true;
  }

  private spawnStardustOrbs(x: number, y: number, count: number, totalCharge: number): void {
    const targetX = this.tileCenterX(NEST_COL);
    const targetY = this.tileCenterY(NEST_ROW);
    const perOrbCharge = count > 0 ? totalCharge / count : 0;

    if (this.prefersReducedMotion) {
      this.addWyrmCharge(totalCharge);
      return;
    }

    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.max(12, Math.hypot(dx, dy));
    const nx = -dy / dist;
    const ny = dx / dist;

    for (let i = 0; i < count; i++) {
      if (this.stardustOrbs.length >= 68) {
        this.addWyrmCharge(perOrbCharge);
        continue;
      }
      const spreadAngle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const sx = x + Math.cos(spreadAngle) * (4 + Math.random() * 4);
      const sy = y + Math.sin(spreadAngle) * (4 + Math.random() * 4);
      const bendSide = i % 2 === 0 ? 1 : -1;
      const bendMag = (22 + Math.random() * 26) * bendSide;
      const midX = (sx + targetX) * 0.5 + nx * bendMag + Math.cos(spreadAngle) * 10;
      const midY = (sy + targetY) * 0.5 + ny * bendMag + Math.sin(spreadAngle) * 10;

      this.stardustOrbs.push({
        startX: sx,
        startY: sy,
        ctrlX: midX,
        ctrlY: midY,
        targetX: targetX + (Math.random() - 0.5) * 6,
        targetY: targetY + (Math.random() - 0.5) * 6,
        x: sx,
        y: sy,
        prevX: sx,
        prevY: sy,
        age: 0,
        duration: 0.62 + Math.random() * 0.34,
        chargeValue: perOrbCharge,
      });
    }
  }

  private addWyrmCharge(delta: number): void {
    if (delta <= 0) return;
    const prev = this.wyrmCharge;
    this.wyrmCharge = Math.min(100, this.wyrmCharge + delta);
    if (prev < 100 && this.wyrmCharge >= 100) {
      this.pushLog('眠龙安眠充能已满！轻触巨龙清怪并净化全塔异常状态', true);
    }
    this.hudDirty = true;
  }

  private updateStardustOrbs(dt: number): void {
    for (let i = this.stardustOrbs.length - 1; i >= 0; i--) {
      const orb = this.stardustOrbs[i];
      orb.age += dt;
      const rawT = Math.min(1, orb.age / orb.duration);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
      const inv = 1 - t;

      orb.prevX = orb.x;
      orb.prevY = orb.y;
      orb.x = inv * inv * orb.startX + 2 * inv * t * orb.ctrlX + t * t * orb.targetX;
      orb.y = inv * inv * orb.startY + 2 * inv * t * orb.ctrlY + t * t * orb.targetY;

      if (rawT >= 1) {
        this.stardustOrbs.splice(i, 1);
        this.wyrmShimmer = Math.max(this.wyrmShimmer, 0.55);
        this.addWyrmCharge(orb.chargeValue);
        this.audio.playOrbArrive();
      }
    }
  }

  private updateEffects(dt: number): void {
    for (const edge of this.leylines) {
      if (edge.pulse > 0) edge.pulse = Math.max(0, edge.pulse - dt * 1.9);
      edge.moteOffset = (edge.moteOffset + dt * 0.35) % 1;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      r.radius = r.maxRadius * (1 - Math.max(0, r.life / r.maxLife));
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i];
      l.life -= dt;
      if (l.life <= 0) this.lasers.splice(i, 1);
    }
    for (let i = this.bossAfterimages.length - 1; i >= 0; i--) {
      this.bossAfterimages[i].life -= dt;
      if (this.bossAfterimages[i].life <= 0) this.bossAfterimages.splice(i, 1);
    }
    for (let i = this.riftPortals.length - 1; i >= 0; i--) {
      this.riftPortals[i].life -= dt;
      if (this.riftPortals[i].life <= 0) this.riftPortals.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark' || p.kind === 'alert' || p.kind === 'crimson') p.vy -= 4 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    kind: 'spark' | 'dust' | 'alert' | 'crimson'
  ): void {
    if (this.prefersReducedMotion || this.particles.length > 120) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 8 + Math.random() * 14;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 4,
        size: Math.random() > 0.45 ? 2 : 1,
        life: 0.38 + Math.random() * 0.32,
        maxLife: 0.7,
        kind,
      });
    }
  }

  private recordOutcome(capturedCleanly: boolean): void {
    this.recentOutcomes.push(capturedCleanly);
    if (this.recentOutcomes.length > 20) this.recentOutcomes.shift();
  }

  private pushLog(text: string, highlight = false, alert = false): void {
    this.logs.unshift({ id: this.nextId++, time: nowClock(), text, highlight, alert });
    if (this.logs.length > 32) this.logs.pop();
    this.hudDirty = true;
  }

  private getCaptureRate(): number {
    if (this.recentOutcomes.length === 0) return 100;
    const wins = this.recentOutcomes.filter(Boolean).length;
    return Math.round((wins / this.recentOutcomes.length) * 100);
  }

  private getBossHudInfo(): BossHudInfo | null {
    const boss = this.enemies.find((e) => e.bossId);
    if (!boss || !boss.bossId) return null;
    const bdef = BOSS_DEFS[boss.bossId];
    return {
      id: bdef.id,
      code: bdef.code,
      name: boss.bossEnraged ? `${bdef.name}·狂暴` : bdef.name,
      enraged: Boolean(boss.bossEnraged),
      hp: Math.max(0, Math.ceil(boss.hp)),
      maxHp: boss.maxHp,
      lagHp: Math.max(boss.hp, this.bossLagHp),
      phaseThreshold: bdef.phaseThreshold,
      phaseTriggered: Boolean(boss.bossPhaseTriggered),
      shield: boss.shield,
      hitFlash: boss.hitFlash > 0.4,
    };
  }

  private getHoverText(): string {
    if (this.relocatingTowerId !== null) return '换位模式 · 点击空符文格移动或点友塔互换';
    if (this.previewCell && this.selectedBuildType) {
      const { col, row } = this.previewCell;
      const links = this.countPotentialLinks(col, row);
      const coord = `[${COL_LABELS[col]}:${String(row + 1).padStart(2, '0')}]`;
      return `预览 ${coord} · 将连结 ${links} 条地脉 · 再点确认构筑`;
    }
    if (!this.hoverCell) {
      const rec = this.getActiveRecord();
      const recText = rec.bestMinTowers !== null ? ` · 极简纪录 ${rec.bestMinTowers}塔` : '';
      return `${MAPS[this.activeMapId].name} ${this.getDiffConfig().badge}${recText}`;
    }
    const { col, row } = this.hoverCell;
    const coord = `[${COL_LABELS[col]}:${String(row + 1).padStart(2, '0')}]`;
    if (isNestArea(col, row)) {
      return this.wyrmCharge >= 100
        ? `${coord} 龙巢核心 · 充能已满，点击清怪并净化全塔！`
        : `${coord} 龙巢核心 · 安眠 ${this.wyrmSleep}/${this.getDiffConfig().maxSleep} · 充能 ${Math.floor(this.wyrmCharge)}%`;
    }
    const tower = this.towers.find((t) => t.col === col && t.row === row);
    if (tower) {
      const def = TOWER_DEFS[tower.type];
      const lvlTag = tower.level === 2 ? ' ★Lv.2' : '';
      if (tower.paralyzeTimer > 0) {
        return `${coord} ⚠ ${def.name}${lvlTag}已瘫痪(${tower.paralyzeTimer.toFixed(1)}s) · 点击手动重启！`;
      }
      const effLinks = Math.min(4, tower.linkCount);
      const hpTag = tower.hp < tower.maxHp ? ` · 耐久 ${tower.hp}/${tower.maxHp}` : '';
      const debuff =
        tower.burnTimer > 0 ? ' · 灼烧(-40%速)' : tower.jamTimer > 0 ? ' · 干扰(-50%速)' : '';
      const auditTag = ` · 伤 ${tower.totalDamage.toLocaleString()} / 净 ${tower.kills}`;
      return `${coord} ${def.name}${lvlTag}${hpTag} · ${tower.linked ? `+${effLinks * 8}%速(${tower.linkCount}线)` : '独立'}${debuff}${auditTag}`;
    }
    if (isPathCell(this.activeMapId, col, row)) return `${coord} 星界游荡路径`;
    if (isBuildableCell(this.activeMapId, col, row)) {
      if (this.selectedBuildType) {
        const links = this.countPotentialLinks(col, row);
        const def = TOWER_DEFS[this.selectedBuildType];
        const cost = this.getTowerCost(this.selectedBuildType);
        return `${coord} 符文基座 · 构筑${def.shortName}(${cost}◆) 将连${links}线`;
      }
      return `${coord} 符文基座 · 可放置魔法塔`;
    }
    return `${coord} 终端边缘静区`;
  }

  private emitHud(): void {
    const diff = this.getDiffConfig();
    const selectedTower =
      this.selectedTowerId !== null
        ? this.towers.find((t) => t.id === this.selectedTowerId) ?? null
        : null;
    const previewLinkCount = this.previewCell
      ? this.countPotentialLinks(this.previewCell.col, this.previewCell.row)
      : 0;
    const paralyzedCount = this.towers.filter((t) => t.paralyzeTimer > 0).length;
    const bossHud = this.getBossHudInfo();

    this.onHudChange({
      activeMapId: this.activeMapId,
      mapName: MAPS[this.activeMapId].name,
      difficulty: this.difficulty,
      difficultyBadge: diff.badge,
      difficultyName: diff.name,
      phase: this.phase,
      endlessMode: this.endlessMode,
      stardust: this.stardust,
      captureRate: this.getCaptureRate(),
      recentCount: this.recentOutcomes.length,
      wyrmSleep: this.wyrmSleep,
      maxSleep: diff.maxSleep,
      wyrmCharge: Math.floor(this.wyrmCharge),
      wyrmReady: this.wyrmCharge >= 100,
      overdriveSec: Math.ceil(this.overdriveTimer),
      waveNumber: this.waveNumber,
      waveActive: this.waveActive,
      waitingFirstTower:
        this.waveNumber === 1 && !this.waveActive && !this.firstWaveStarted && this.towers.length === 0,
      standardMaxWaves: STANDARD_MAX_WAVES,
      linkCount: this.leylines.length,
      towerCount: this.towers.length,
      maxNodes: this.getEffectiveMaxNodes(),
      refundRate: diff.refundRate,
      minimalistActive: hasPatch(this.installedPatches, 'minimalist_protocol'),
      speed: this.speed,
      autoWave: this.autoWave,
      selectedBuildType: this.selectedBuildType,
      selectedTower,
      selectedRepairCost: selectedTower ? this.getRepairCost(selectedTower) : 0,
      selectedOverclockCost: selectedTower ? this.getOverclockCost(selectedTower) : 0,
      selectedRefundAmount: selectedTower ? this.getDismantleRefund(selectedTower) : 0,
      nodeCapToast: this.nodeCapToastText,
      relocatingTowerId: this.relocatingTowerId,
      previewCell: this.previewCell,
      previewLinkCount,
      hoverText: this.getHoverText(),
      installedPatches: [...this.installedPatches],
      patchChoices: [...this.patchChoices],
      patchRerollsLeft: this.patchRerollsLeft,
      bossHud,
      bossWarning: this.bossWarning ? { ...this.bossWarning } : null,
      bossActive: bossHud !== null,
      paralyzedTowerCount: paralyzedCount,
      victoryAudit: this.victoryAudit,
      defeatSummary: this.defeatSummary,
      mapRecord: this.getActiveRecord(),
      towerCosts: getTowerCostTable(
        BASE_TOWER_COSTS,
        this.installedPatches,
        this.towers,
        diff.sameTowerMarkup
      ),
      logs: this.logs.slice(0, 10),
    });
  }

  private render(): void {
    const ctx = this.ctx;
    const p = this.getPalette();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = p.l0;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    ctx.save();
    if (!this.prefersReducedMotion && this.bossScreenShake > 0) {
      const mag = this.bossScreenShake > 0.5 ? 4 : 3;
      ctx.translate(Math.round((Math.random() - 0.5) * mag), Math.round((Math.random() - 0.5) * mag));
    }

    this.renderGridAndPaths(ctx, p);
    this.renderAmbientDust(ctx, p);
    this.renderGuideHighlights(ctx, p);
    this.renderFirePools(ctx, p);
    this.renderRiftPortals(ctx);
    this.renderPlacementPreview(ctx, p);
    this.renderLeylines(ctx, p);
    this.renderBossTelegraphs(ctx);
    this.renderDragonNest(ctx, p);
    this.renderTowers(ctx, p);
    this.renderBossAfterimages(ctx);
    this.renderEnemies(ctx, p);
    this.renderProjectilesAndEffects(ctx, p);
    ctx.restore();
  }

  private renderAmbientDust(ctx: CanvasRenderingContext2D, p: Palette): void {
    if (this.prefersReducedMotion) return;
    for (const d of this.ambientDust) {
      const y = (d.y - this.elapsed * d.speedY) % CANVAS_SIZE;
      const wrappedY = y < 0 ? y + CANVAS_SIZE : y;
      const x = d.x + Math.sin(this.elapsed * 0.8 + d.phase) * 3.5;
      const twinkle = Math.sin(this.elapsed * 2.1 + d.phase);
      if (twinkle < -0.35) continue;
      ctx.fillStyle = twinkle > 0.65 ? p.l2 : p.l1;
      ctx.fillRect(Math.round(x), Math.round(wrappedY), 1, 1);
    }
  }

  private renderGridAndPaths(ctx: CanvasRenderingContext2D, p: Palette): void {
    const quietProps: Kenney1BitTileId[] = ['pebbleA', 'pebbleB', 'mossA', 'mossB', 'pineA', 'pineB', 'monolith'];
    const mapSeed =
      this.activeMapId === 'ring_nest'
        ? 11
        : this.activeMapId === 'twin_spiral'
          ? 29
          : this.activeMapId === 'astral_corridor'
            ? 47
            : 73;

    for (let row = 0; row < GRID_SIZE; row++) {
      for (let col = 0; col < GRID_SIZE; col++) {
        const x = col * TILE_SIZE;
        const y = row * TILE_SIZE;
        if (isPathCell(this.activeMapId, col, row) && !isNestArea(col, row)) {
          // 星界路径退居底层暗纹，与高亮地脉连线拉开清晰视觉层次
          ctx.save();
          ctx.globalAlpha = 0.52;
          ctx.fillStyle = p.l1;
          ctx.fillRect(x + 2, y + 2, 12, 1);
          ctx.fillRect(x + 2, y + 13, 12, 1);
          ctx.fillRect(x + 2, y + 2, 1, 12);
          ctx.fillRect(x + 13, y + 2, 1, 12);
          ctx.fillRect(x + 7, y + 7, 2, 2);
          ctx.restore();
        } else if (isBuildableCell(this.activeMapId, col, row)) {
          // 符文基座：清晰的微角标 + 中心低对比微点，强化可建造区域辨识
          ctx.fillStyle = p.l1;
          ctx.fillRect(x + 2, y + 2, 3, 1);
          ctx.fillRect(x + 2, y + 2, 1, 3);
          ctx.fillRect(x + 11, y + 2, 3, 1);
          ctx.fillRect(x + 13, y + 2, 1, 3);
          ctx.fillRect(x + 2, y + 13, 3, 1);
          ctx.fillRect(x + 2, y + 11, 1, 3);
          ctx.fillRect(x + 11, y + 13, 3, 1);
          ctx.fillRect(x + 13, y + 11, 1, 3);
          ctx.fillRect(x + 7, y + 7, 2, 2);
        } else if (!isNestArea(col, row)) {
          // 外围边缘静区：使用 Kenney 1-Bit CC0 离屏着色古松/石碑/星苔，打破纯黑留白单调感
          const h = (col * 17 + row * 31 + mapSeed) % 19;
          if (h < 7 && this.kenney1Bit.isLoaded()) {
            const tileId = quietProps[h];
            const alpha = tileId === 'pineA' || tileId === 'pineB' || tileId === 'monolith' ? 0.42 : 0.34;
            this.kenney1Bit.drawTile(ctx, tileId, x, y, p.l1, alpha, TILE_SIZE);
          } else {
            ctx.fillStyle = p.l1;
            ctx.fillRect(x + 7, y + 7, 1, 1);
          }
        }
      }
    }

    const dashStep = Math.floor(this.elapsed * 3);
    for (const path of MAPS[this.activeMapId].paths) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        drawPixelLine(ctx, this.tileCenterX(a.col), this.tileCenterY(a.row), this.tileCenterX(b.col), this.tileCenterY(b.row), p.l1, true, dashStep);
      }
      ctx.restore();

      const entry = path[0];
      const ex = this.tileCenterX(entry.col);
      const ey = this.tileCenterY(entry.row);
      const pulse = Math.sin(this.elapsed * 3.2) > 0;
      // 刷怪传送门叠加 Kenney 1-Bit 符文十字环（随主题色着色）
      if (this.kenney1Bit.isLoaded()) {
        this.kenney1Bit.drawTile(ctx, 'arcaneCross', entry.col * TILE_SIZE, entry.row * TILE_SIZE, pulse ? p.l2 : p.l1, 0.72, TILE_SIZE);
      }
      drawPixelCircle(ctx, ex, ey, pulse ? 5 : 4, pulse ? p.l2 : p.l1);
      ctx.fillStyle = p.l3;
      ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 2, 2);
    }
  }

  private renderGuideHighlights(ctx: CanvasRenderingContext2D, p: Palette): void {
    if (this.phase !== 'playing' || this.externalPause) return;
    if (this.guideStep !== 1 && this.guideStep !== 2) return;

    const blink = Math.sin(this.elapsed * 5.2) > -0.2;
    const color = blink ? p.l3 : p.l2;
    const maxDist = getLeylineMaxDist(this.installedPatches);
    const candidates: GridPoint[] = [];

    if (this.guideStep === 1 && this.towers.length === 0) {
      for (let r = 2; r <= 10; r++) {
        for (let c = 2; c <= 10; c++) {
          if (!isBuildableCell(this.activeMapId, c, r)) continue;
          const d = Math.hypot(c - NEST_COL, r - NEST_ROW);
          if (d >= 1.8 && d <= 2.95) candidates.push({ col: c, row: r });
        }
      }
    } else if (this.guideStep === 2 && this.towers.length === 1) {
      const first = this.towers[0];
      for (let r = 1; r < GRID_SIZE - 1; r++) {
        for (let c = 1; c < GRID_SIZE - 1; c++) {
          if (!isBuildableCell(this.activeMapId, c, r)) continue;
          if (c === first.col && r === first.row) continue;
          if (Math.hypot(c - first.col, r - first.row) <= maxDist) candidates.push({ col: c, row: r });
        }
      }
    }

    candidates.sort(
      (a, b) =>
        Math.hypot(a.col - NEST_COL, a.row - NEST_ROW) -
        Math.hypot(b.col - NEST_COL, b.row - NEST_ROW)
    );
    for (const pt of candidates.slice(0, 4)) this.drawSelectionBrackets(ctx, pt.col, pt.row, color);
  }

  private renderFirePools(ctx: CanvasRenderingContext2D, p: Palette): void {
    const phase = Math.floor(this.elapsed * 7);
    for (const pool of this.firePools) {
      const cx = Math.round(pool.x);
      const cy = Math.round(pool.y);
      drawPixelCircle(ctx, cx, cy, pool.radius, p.alert, true);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + phase * 0.4;
        const r = pool.radius * (0.35 + ((i + phase) % 3) * 0.18);
        ctx.fillStyle = (i + phase) % 2 === 0 ? p.l3 : p.alert;
        ctx.fillRect(Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r), 2, 2);
      }
    }
  }

  /**
   * 暗紫绯红像素裂隙特效（Boss 周期召唤小怪时撕开）
   */
  private renderRiftPortals(ctx: CanvasRenderingContext2D): void {
    for (const r of this.riftPortals) {
      const rx = Math.round(r.x);
      const ry = Math.round(r.y);
      const ratio = r.life / r.maxLife;
      const h = Math.max(4, Math.round(14 * ratio));
      ctx.fillStyle = '#2E0D26';
      ctx.fillRect(rx - 3, ry - Math.floor(h / 2), 6, h);
      ctx.fillStyle = '#FF2A4B';
      ctx.fillRect(rx - 1, ry - Math.floor(h / 2) + 1, 2, Math.max(2, h - 2));
      ctx.fillStyle = '#FFF6F8';
      ctx.fillRect(rx, ry - 1, 1, 3);
    }
  }

  /**
   * 清晰 Boss 技能预警图形（红虚线瞄准 / 闪烁目标红框 / 猩红横扫警戒带 / 重锤红圈）
   */
  private renderBossTelegraphs(ctx: CanvasRenderingContext2D): void {
    const blink = Math.floor(this.elapsed * 12) % 2 === 0;
    const dashStep = Math.floor(this.elapsed * 12);

    for (const tg of this.bossTelegraphs) {
      const boss = this.enemies.find((e) => e.id === tg.bossEntityId);
      if (!boss) continue;
      const progress = 1 - Math.max(0, tg.timer / tg.maxTimer);

      if (tg.kind === 'snipe') {
        // 1.3s 红色虚线激光瞄准 + 目标塔闪烁红警戒框
        drawPixelLine(ctx, boss.x, boss.y, tg.targetX, tg.targetY, blink ? '#FF2A4B' : '#FFF6F8', true, dashStep);
        if (tg.targetCol !== undefined && tg.targetRow !== undefined) {
          const tx = tg.targetCol * TILE_SIZE;
          const ty = tg.targetRow * TILE_SIZE;
          ctx.strokeStyle = blink ? '#FF2A4B' : '#FFF6F8';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 0.5, ty + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        }
      } else if (tg.kind === 'dash_charge') {
        drawPixelCircle(ctx, boss.x, boss.y, 12 + Math.round(progress * 8), blink ? '#FF2A4B' : '#FFF6F8', true);
      } else if (tg.kind === 'hammer_slam') {
        const maxR = tg.radius ?? 40;
        drawPixelCircle(ctx, boss.x, boss.y, maxR, '#FF2A4B', true);
        drawPixelCircle(ctx, boss.x, boss.y, Math.max(4, Math.round(maxR * progress)), '#FFF6F8', false);
      } else if (tg.kind === 'sweep_beam' && tg.angle !== undefined) {
        // 1.6s 猩红半场像素警戒带
        const len = 158;
        const halfW = 14;
        ctx.save();
        ctx.translate(boss.x, boss.y);
        ctx.rotate(tg.angle);
        ctx.fillStyle = blink ? 'rgba(255, 42, 75, 0.28)' : 'rgba(255, 42, 75, 0.16)';
        ctx.fillRect(0, -halfW, len, halfW * 2);
        // 内收蓄力进度线
        const innerW = Math.max(1, Math.round(halfW * (1 - progress)));
        ctx.fillStyle = '#FF2A4B';
        ctx.fillRect(0, -halfW, len, 1);
        ctx.fillRect(0, halfW - 1, len, 1);
        ctx.fillStyle = '#FFF6F8';
        ctx.fillRect(0, -innerW, len, 1);
        ctx.fillRect(0, innerW, len, 1);
        ctx.restore();
      }
    }
  }

  private renderPlacementPreview(ctx: CanvasRenderingContext2D, p: Palette): void {
    if (this.selectedTowerId !== null) {
      const sel = this.towers.find((t) => t.id === this.selectedTowerId);
      if (sel) {
        const rangeMult =
          sel.type === 'frost' && hasPatch(this.installedPatches, 'absolute_zero') ? 1.2 : 1;
        drawPixelCircle(
          ctx,
          this.tileCenterX(sel.col),
          this.tileCenterY(sel.row),
          TOWER_DEFS[sel.type].range * rangeMult * TILE_SIZE,
          p.l2,
          true
        );
        this.drawSelectionBrackets(ctx, sel.col, sel.row, p.l3);
      }
    }

    const activePreviewType: TowerType | null =
      this.relocatingTowerId !== null
        ? this.towers.find((t) => t.id === this.relocatingTowerId)?.type ?? null
        : this.selectedBuildType;

    const focusCell = this.previewCell ?? this.hoverCell;
    if (!activePreviewType || !focusCell) return;

    const { col, row } = focusCell;
    const occupied = this.towers.some((t) => t.col === col && t.row === row);
    const valid = isBuildableCell(this.activeMapId, col, row) && (!occupied || this.relocatingTowerId !== null);
    if (!valid) return;

    const cx = this.tileCenterX(col);
    const cy = this.tileCenterY(row);
    const def = TOWER_DEFS[activePreviewType];
    const dashStep = Math.floor(this.elapsed * 9);
    const maxDist = getLeylineMaxDist(this.installedPatches);

    drawPixelCircle(ctx, cx, cy, def.range * TILE_SIZE, p.l2, true);

    let previewLinks = 0;
    if (Math.hypot(col - NEST_COL, row - NEST_ROW) <= maxDist) {
      previewLinks++;
      drawPixelLine(ctx, cx, cy, this.tileCenterX(NEST_COL), this.tileCenterY(NEST_ROW), p.l3, true, dashStep);
    }
    for (const t of this.towers) {
      if (t.id === this.relocatingTowerId) continue;
      if (Math.hypot(col - t.col, row - t.row) <= maxDist) {
        previewLinks++;
        drawPixelLine(ctx, cx, cy, this.tileCenterX(t.col), this.tileCenterY(t.row), p.l3, true, dashStep);
      }
    }

    if (!occupied) {
      this.atlas.draw(ctx, `tower_${activePreviewType}_idle_0`, TOWER_SPRITES[activePreviewType].idle[0], col * TILE_SIZE, row * TILE_SIZE, p, { halo: false, alpha: 0.55 });
    }
    this.drawSelectionBrackets(ctx, col, row, p.l3);
    for (let i = 0; i < Math.min(4, previewLinks); i++) {
      ctx.fillStyle = p.l3;
      ctx.fillRect(col * TILE_SIZE + 2 + i * 3, row * TILE_SIZE - 2, 2, 2);
    }
  }

  private drawSelectionBrackets(ctx: CanvasRenderingContext2D, col: number, row: number, color: string): void {
    const x = col * TILE_SIZE;
    const y = row * TILE_SIZE;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 4, 1);
    ctx.fillRect(x, y, 1, 4);
    ctx.fillRect(x + 12, y, 4, 1);
    ctx.fillRect(x + 15, y, 1, 4);
    ctx.fillRect(x, y + 15, 4, 1);
    ctx.fillRect(x, y + 12, 1, 4);
    ctx.fillRect(x + 12, y + 15, 4, 1);
    ctx.fillRect(x + 15, y + 12, 1, 4);
  }

  private renderLeylines(ctx: CanvasRenderingContext2D, p: Palette): void {
    for (const edge of this.leylines) {
      const x1 = this.tileCenterX(edge.fromCol);
      const y1 = this.tileCenterY(edge.fromRow);
      const x2 = this.tileCenterX(edge.toCol);
      const y2 = this.tileCenterY(edge.toRow);
      const selectedLinked =
        this.selectedTowerId !== null &&
        (edge.fromTowerId === this.selectedTowerId || edge.toTowerId === this.selectedTowerId);
      const bright = selectedLinked || edge.pulse > 0.25 || this.overdriveTimer > 0;
      // 双层实体发光地脉（暗底描边 + 明亮能量核心），选中某塔时直连地脉亮金高亮
      drawPixelLine(ctx, x1, y1, x2, y2, p.l0, false, 0, 3);
      drawPixelLine(
        ctx,
        x1,
        y1,
        x2,
        y2,
        selectedLinked ? '#FFE47A' : bright ? p.l3 : p.l2,
        false,
        0,
        selectedLinked ? 2 : 1
      );
      if (!this.prefersReducedMotion) {
        const mx = Math.round(x1 + (x2 - x1) * edge.moteOffset);
        const my = Math.round(y1 + (y2 - y1) * edge.moteOffset);
        const prevT = Math.max(0, edge.moteOffset - 0.08);
        ctx.fillStyle = p.l2;
        ctx.fillRect(Math.round(x1 + (x2 - x1) * prevT), Math.round(y1 + (y2 - y1) * prevT), 1, 1);
        ctx.fillStyle = p.l3;
        ctx.fillRect(mx - 1, my - 1, 2, 2);
      }
    }
  }

  private renderDragonNest(ctx: CanvasRenderingContext2D, p: Palette): void {
    const cx = this.tileCenterX(NEST_COL);
    const cy = this.tileCenterY(NEST_ROW);
    const ready = this.wyrmCharge >= 100;
    const maxSleep = this.getDiffConfig().maxSleep;
    const lowSleep = this.wyrmSleep <= Math.min(2, maxSleep - 1);

    // 龙巢底层呼吸圣环（Kenney 1-Bit 符文圣环离屏着色）
    if (this.kenney1Bit.isLoaded()) {
      const auraAlpha = ready ? 0.55 : 0.26 + Math.sin(this.elapsed * 2.2) * 0.08;
      this.kenney1Bit.drawTile(ctx, 'runeRing', cx - 16, cy - 16, ready ? p.l3 : p.l2, auraAlpha, 32);
    }

    drawPixelCircle(ctx, cx, cy, 20, ready ? p.l3 : lowSleep ? p.alert : p.l1, true);
    drawPixelCircle(ctx, cx, cy, 15, ready || this.wyrmShimmer > 0.2 || this.overdriveTimer > 0 ? p.l2 : p.l1, false);
    if (ready && !this.prefersReducedMotion) {
      drawPixelCircle(ctx, cx, cy, 16 + ((this.elapsed * 12) % 10), p.l3, true);
    }

    const frames = WYRM_SPRITES[this.wyrmMood];
    const animSpeed = this.wyrmMood === 'sleep' ? 0.85 : this.wyrmMood === 'roar' ? 7.5 : 4.2;
    const frameIdx = Math.floor(this.elapsed * animSpeed) % 2;
    const dx = Math.round(cx - 12);
    const dy = Math.round(cy - 12);
    const isRoaring = this.wyrmMood === 'roar';
    const shouldGlow = isRoaring || (this.crtEnabled && (ready || this.wyrmMood === 'happy' || this.wyrmShimmer > 0.35));

    if (isRoaring) {
      // 眠龙护巢反击：炽金色双层爆发轮廓光环
      drawPixelCircle(ctx, cx, cy, 18, '#FFE47A', false);
      drawPixelCircle(ctx, cx, cy, 22, p.l3, true);
    }

    if (shouldGlow) {
      ctx.save();
      ctx.shadowColor = isRoaring ? '#FFE47A' : p.l3;
      ctx.shadowBlur = isRoaring ? 10 : 5;
      this.atlas.draw(ctx, `wyrm_${this.wyrmMood}_${frameIdx}`, frames[frameIdx], dx, dy, p, {
        halo: true,
        flash: (this.wyrmMood === 'happy' && this.wyrmMoodTimer > 1.2) || (isRoaring && this.wyrmMoodTimer > 1.15),
      });
      ctx.restore();
    } else {
      this.atlas.draw(ctx, `wyrm_${this.wyrmMood}_${frameIdx}`, frames[frameIdx], dx, dy, p, {
        halo: true,
        flash: this.wyrmMood === 'happy' && this.wyrmMoodTimer > 1.2,
      });
    }

    if (isRoaring) {
      // 睁开的双瞳额外点亮炽白高光像素
      ctx.fillStyle = '#FFFBE0';
      ctx.fillRect(dx + 8, dy + 7, 2, 2);
      ctx.fillRect(dx + 14, dy + 7, 2, 2);
    }

    const totalW = maxSleep * 5 - 2;
    const pipStartX = Math.round(cx - totalW / 2);
    const pipY = Math.round(cy + 14);
    for (let i = 0; i < maxSleep; i++) {
      const active = i < this.wyrmSleep;
      ctx.fillStyle = p.l0;
      ctx.fillRect(pipStartX + i * 5 - 1, pipY - 1, 5, 4);
      ctx.fillStyle = active ? (lowSleep ? p.alert : p.l3) : p.l1;
      ctx.fillRect(pipStartX + i * 5, pipY, 3, 2);
    }
  }

  private renderTowers(ctx: CanvasRenderingContext2D, p: Palette): void {
    const blinkFast = Math.floor(this.elapsed * 8) % 2 === 0;
    for (const tower of this.towers) {
      const set = TOWER_SPRITES[tower.type];
      const charging = tower.chargeGlow > 0.2 && tower.paralyzeTimer <= 0;
      const idleIdx = Math.floor(tower.pulsePhase) % 2;
      const matrix = charging ? set.charge : set.idle[idleIdx];
      const key = charging ? `tower_${tower.type}_charge` : `tower_${tower.type}_idle_${idleIdx}`;
      const x = tower.col * TILE_SIZE;
      const y = tower.row * TILE_SIZE;

      // 开火微后坐力 1px 弹跳 + 炮口闪点（提升射击打击感）
      const recoilY = !this.prefersReducedMotion && tower.fireFlash > 0.62 && tower.paralyzeTimer <= 0 ? -1 : 0;

      // 超频 Lv.2 专属视觉：双层亮色符文底座 + 顶部右上角像素星标 ★
      if (tower.level === 2) {
        ctx.fillStyle = p.l2;
        ctx.fillRect(x + 1, y + 13, 14, 2);
        ctx.fillStyle = p.l3;
        ctx.fillRect(x + 2, y + 14, 12, 1);
        ctx.fillRect(x + 1, y + 11, 1, 3);
        ctx.fillRect(x + 14, y + 11, 1, 3);
      }

      this.atlas.draw(ctx, key, matrix, x, y + recoilY, p, {
        halo: true,
        flash: tower.fireFlash > 0.65 || tower.rebootFlash > 0.4 || tower.hitFlash > 0.4,
        alpha: tower.paralyzeTimer > 0 ? 0.58 : 1,
      });

      if (tower.fireFlash > 0.72 && tower.paralyzeTimer <= 0) {
        ctx.fillStyle = p.l3;
        ctx.fillRect(x + 7, y + recoilY - 1, 2, 2);
      }

      if (tower.level === 2) {
        // 顶部右上角极小像素 ★ 标记（暗底衬托，三套主题皆锐利可见）
        const sx = x + 11;
        const sy = y;
        ctx.fillStyle = p.l0;
        ctx.fillRect(sx, sy, 5, 5);
        ctx.fillStyle = '#FFE47A';
        ctx.fillRect(sx + 2, sy + 1, 1, 3);
        ctx.fillRect(sx + 1, sy + 2, 3, 1);
        ctx.fillStyle = '#FFFBE0';
        ctx.fillRect(sx + 2, sy + 2, 1, 1);
      }

      if (tower.linked && tower.paralyzeTimer <= 0) {
        ctx.fillStyle = p.l3;
        ctx.fillRect(x + 13, y + 13, 2, 2);
      }

      // 受损时在塔底座下方显示 3/4 格迷你像素结构耐久条（满血隐藏不占视觉）
      if (tower.hp < tower.maxHp) {
        const segW = 3;
        const gap = 1;
        const totalW = tower.maxHp * segW + (tower.maxHp - 1) * gap;
        const barX = x + Math.floor((TILE_SIZE - totalW) / 2);
        const barY = y + 15;
        ctx.fillStyle = p.l0;
        ctx.fillRect(barX - 1, barY - 1, totalW + 2, 4);
        for (let i = 0; i < tower.maxHp; i++) {
          ctx.fillStyle = i < tower.hp ? (tower.hp === 1 ? '#FF2A4B' : p.l3) : p.l1;
          ctx.fillRect(barX + i * (segW + gap), barY, segW, 2);
        }
      }

      // 蚀月火球灼烧状态：塔侧闪烁暗红火焰微粒
      if (tower.burnTimer > 0 && tower.paralyzeTimer <= 0) {
        ctx.fillStyle = blinkFast ? '#FF2A4B' : p.l3;
        ctx.fillRect(x + 2, y + 2, 2, 2);
        ctx.fillRect(x + 12, y + 3, 2, 2);
      }

      // 静默幽灵干扰状态：塔顶闪烁微小 `~` 噪波标记
      if (tower.jamTimer > 0 && tower.paralyzeTimer <= 0) {
        const waveY = y - 2 + (blinkFast ? 0 : 1);
        ctx.fillStyle = p.l0;
        ctx.fillRect(x + 4, waveY - 1, 8, 4);
        ctx.fillStyle = p.alert;
        ctx.fillRect(x + 5, waveY + 1, 2, 1);
        ctx.fillRect(x + 7, waveY, 2, 1);
        ctx.fillRect(x + 9, waveY + 1, 2, 1);
      }

      // Boss 过载瘫痪状态：闪烁猩红框 + `ERR`
      if (tower.paralyzeTimer > 0) {
        ctx.strokeStyle = blinkFast ? '#FF2A4B' : '#FFF6F8';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        ctx.fillStyle = p.l0;
        ctx.fillRect(x + 1, y - 6, 14, 6);
        this.drawMicroText(ctx, 'ERR', x + 2, y - 5, blinkFast ? '#FF2A4B' : '#FFF6F8');
      }

      if (this.relocatingTowerId === tower.id) {
        this.drawSelectionBrackets(ctx, tower.col, tower.row, blinkFast ? p.l3 : p.l2);
      }
    }
  }

  /**
   * Boss 暗红像素残影拖尾（Afterimage）
   */
  private renderBossAfterimages(ctx: CanvasRenderingContext2D): void {
    for (const img of this.bossAfterimages) {
      const ratio = img.life / img.maxLife;
      const matrix =
        img.bossId === 'eclipse_wyrm' && img.enraged
          ? BOSS_ENRAGED_SPRITES[img.frameIdx]
          : BOSS_SPRITES[img.bossId][img.frameIdx];
      const w = matrix[0]?.length ?? 24;
      const h = matrix.length;
      const key = `boss_aft_${img.bossId}_${img.enraged ? 'e' : 'n'}_${img.frameIdx}`;
      this.bossAtlas.draw(
        ctx,
        key,
        matrix,
        Math.round(img.x - w / 2),
        Math.round(img.y - h / 2),
        BOSS_AGGRESSIVE_PALETTE,
        { halo: false, alpha: Math.max(0.08, ratio * 0.36) }
      );
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D, p: Palette): void {
    for (const e of this.enemies) {
      if (e.bossId) {
        const enraged = Boolean(e.bossEnraged && e.bossId === 'eclipse_wyrm');
        const frames = enraged ? BOSS_ENRAGED_SPRITES : BOSS_SPRITES[e.bossId];
        const frameIdx = Math.floor(e.animPhase) % 2;
        const matrix = frames[frameIdx];
        const w = matrix[0]?.length ?? 24;
        const h = matrix.length;
        const x = Math.round(e.x - w / 2);
        const y = Math.round(e.y - h / 2);

        // 破色猩红压迫光环（独立于玩家主题色）
        const isStunned = e.stunTimer > 0 && e.knockbackFlyTimer <= 0;
        const stunBlink = isStunned && Math.floor(this.elapsed * 12) % 2 === 0;
        drawPixelCircle(ctx, e.x, e.y, Math.floor(w / 2) + 1, isStunned ? '#FFE47A' : enraged ? '#FF2A4B' : '#9E1A3B', true);
        if (e.shield > 0) drawPixelCircle(ctx, e.x, e.y, Math.floor(w / 2) + 3, '#FFF6F8', false);

        this.bossAtlas.draw(
          ctx,
          `boss_${e.bossId}_${enraged ? 'e' : 'n'}_${frameIdx}`,
          matrix,
          x,
          y,
          BOSS_AGGRESSIVE_PALETTE,
          { halo: true, flash: e.hitFlash > 0.4 || stunBlink, alpha: isStunned && !stunBlink ? 0.68 : 1 }
        );

        if (isStunned) {
          const sx = Math.round(e.x - 9);
          const sy = Math.max(2, y - 7);
          ctx.fillStyle = p.l0;
          ctx.fillRect(sx - 1, sy - 1, 18, 7);
          this.drawMicroText(ctx, 'STUN', sx, sy, stunBlink ? '#FFFBE0' : '#FFE47A');
        }
        continue;
      }

      const frames = ENEMY_SPRITES[e.type];
      const frameIdx = Math.floor(e.animPhase) % frames.length;
      const x = Math.round(e.x - 6);
      const y = Math.round(e.y - 6);

      if (e.shield > 0) drawPixelCircle(ctx, e.x, e.y, 7, p.l3, false);

      this.atlas.draw(ctx, `enemy_${e.type}_${frameIdx}`, frames[frameIdx], x, y, p, {
        halo: true,
        flash: e.hitFlash > 0.35,
      });

      if (e.slowTimer > 0) {
        // 清晰冰晶菱形减速标记（3×3 像素冰晶）
        const cx = Math.round(e.x);
        const iy = y - 6;
        ctx.fillStyle = p.l0;
        ctx.fillRect(cx - 2, iy - 1, 5, 5);
        ctx.fillStyle = p.l3;
        ctx.fillRect(cx, iy, 1, 3);
        ctx.fillRect(cx - 1, iy + 1, 3, 1);
      }

      if (e.hp < e.maxHp) {
        // 高对比度 4px 盒体血条（暗底描边 + 2px 亮色血芯，密集光效下依然清晰）
        const ratio = Math.max(0, e.hp / e.maxHp);
        const barW = 12;
        const barX = Math.round(e.x - barW / 2);
        const barY = y - 4;
        const fillW = Math.max(1, Math.round(barW * ratio));
        ctx.fillStyle = p.l0;
        ctx.fillRect(barX - 1, barY - 1, barW + 2, 4);
        ctx.fillStyle = p.l1;
        ctx.fillRect(barX, barY, barW, 2);
        ctx.fillStyle = e.type === 'beetle' ? p.l2 : ratio <= 0.35 ? p.alert : p.l3;
        ctx.fillRect(barX, barY, fillW, 2);
      }
    }
  }

  private renderProjectilesAndEffects(ctx: CanvasRenderingContext2D, p: Palette): void {
    for (const laser of this.lasers) {
      const color = laser.crimson ? '#FF2A4B' : laser.bright ? p.l3 : p.l2;
      const w = laser.width ?? (laser.bright ? 2 : 1);
      if (this.crtEnabled) {
        ctx.save();
        ctx.shadowColor = laser.crimson ? '#FF2A4B' : p.l3;
        ctx.shadowBlur = laser.crimson ? 6 : 4;
        drawPixelLine(ctx, laser.x1, laser.y1, laser.x2, laser.y2, color, false, 0, w);
        if (laser.crimson) {
          drawPixelLine(ctx, laser.x1, laser.y1, laser.x2, laser.y2, '#FFF6F8', false, 0, 1);
        }
        ctx.restore();
      } else {
        drawPixelLine(ctx, laser.x1, laser.y1, laser.x2, laser.y2, color, false, 0, w);
      }
    }

    for (const ring of this.rings) {
      if (ring.tone === 'wyrm_counter') {
        // 眠龙护巢反击：横扫全场的炽金粗像素能量冲击波（3 层厚像素环）
        drawPixelCircle(ctx, ring.x, ring.y, ring.radius, '#FFE47A', false);
        drawPixelCircle(ctx, ring.x, ring.y, Math.max(1, ring.radius - 1), p.l3, false);
        drawPixelCircle(ctx, ring.x, ring.y, Math.max(1, ring.radius - 3), p.l2, false);
        continue;
      }
      const color =
        ring.tone === 'boss_enrage' || ring.tone === 'boss_emp'
          ? '#FF2A4B'
          : ring.tone === 'wyrm' || ring.tone === 'frost' || ring.tone === 'sonic' || ring.tone === 'shield'
            ? p.l3
            : ring.tone === 'smoke'
              ? p.alert
              : p.l2;
      drawPixelCircle(ctx, ring.x, ring.y, ring.radius, color, ring.tone === 'smoke' || ring.tone === 'gale');
      if (ring.tone === 'wyrm' || ring.tone === 'boss_enrage') {
        drawPixelCircle(ctx, ring.x, ring.y, Math.max(1, ring.radius - 2), ring.tone === 'boss_enrage' ? '#FFF6F8' : p.l2, false);
      }
    }

    for (const proj of this.projectiles) {
      const px = Math.round(proj.x);
      const py = Math.round(proj.y);
      if (proj.kind === 'boss_fireball') {
        ctx.fillStyle = '#120612';
        ctx.fillRect(px - 3, py - 3, 7, 7);
        ctx.fillStyle = '#FF2A4B';
        ctx.fillRect(px - 2, py - 2, 5, 5);
        ctx.fillStyle = '#FFF6F8';
        ctx.fillRect(px - 1, py - 1, 2, 2);
        continue;
      }
      ctx.fillStyle = p.l0;
      ctx.fillRect(px - 2, py - 2, 5, 5);
      if (proj.kind === 'fireball' || proj.kind === 'dragon_ember') {
        ctx.fillStyle = proj.kind === 'dragon_ember' ? p.alert : p.l2;
        ctx.fillRect(px - 1, py - 1, 3, 3);
        ctx.fillStyle = p.l3;
        ctx.fillRect(px, py, 1, 1);
      } else {
        ctx.fillStyle = p.l3;
        ctx.fillRect(px - 1, py - 1, 3, 1);
        ctx.fillRect(px - 1, py + 1, 3, 1);
        ctx.fillStyle = p.l2;
        ctx.fillRect(px - 1, py, 1, 1);
        ctx.fillRect(px + 1, py, 1, 1);
      }
    }

    for (const orb of this.stardustOrbs) {
      const ox = Math.round(orb.x);
      const oy = Math.round(orb.y);
      ctx.fillStyle = p.l2;
      ctx.fillRect(Math.round(orb.prevX), Math.round(orb.prevY), 1, 1);
      ctx.fillStyle = p.l0;
      ctx.fillRect(ox - 1, oy - 1, 3, 3);
      ctx.fillStyle = p.l3;
      ctx.fillRect(ox, oy, 2, 2);
    }

    for (const pt of this.particles) {
      const ratio = pt.life / pt.maxLife;
      const color =
        pt.kind === 'crimson'
          ? ratio > 0.5
            ? '#FF2A4B'
            : '#5B163A'
          : pt.kind === 'alert'
            ? ratio > 0.45
              ? p.alert
              : p.l2
            : ratio > 0.6
              ? p.l3
              : ratio > 0.25
                ? p.l2
                : p.l1;
      const px = Math.round(pt.x);
      const py = Math.round(pt.y);

      if (pt.kind === 'zzz') {
        this.drawTinyZ(ctx, px, py, color, pt.text === 'Z');
      } else if (pt.kind === 'text' && pt.text) {
        const tw = pt.text.length * 4 + 2;
        ctx.fillStyle = p.l0;
        ctx.fillRect(px - Math.floor(tw / 2) - 1, py - 1, tw + 1, 7);
        this.drawMicroText(ctx, pt.text, px - Math.floor(tw / 2), py, p.l3);
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(px, py, pt.size, pt.size);
      }
    }
  }

  private drawMicroText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
    const glyphs: Record<string, readonly string[]> = {
      E: ['111', '100', '110', '100', '111'],
      R: ['110', '101', '110', '101', '101'],
      B: ['110', '101', '110', '101', '110'],
      O: ['111', '101', '101', '101', '111'],
      T: ['111', '010', '010', '010', '010'],
      S: ['111', '100', '111', '001', '111'],
      U: ['101', '101', '101', '101', '111'],
      N: ['101', '111', '111', '101', '101'],
      L: ['100', '100', '100', '100', '111'],
      V: ['101', '101', '101', '101', '010'],
      '2': ['111', '001', '111', '100', '111'],
    };
    ctx.fillStyle = color;
    for (let i = 0; i < text.length; i++) {
      const g = glyphs[text[i]];
      if (!g) continue;
      for (let r = 0; r < g.length; r++) {
        for (let c = 0; c < g[r].length; c++) {
          if (g[r][c] === '1') ctx.fillRect(x + i * 4 + c, y + r, 1, 1);
        }
      }
    }
  }

  private drawTinyZ(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, large: boolean): void {
    ctx.fillStyle = color;
    if (large) {
      ctx.fillRect(x, y, 4, 1);
      ctx.fillRect(x + 2, y + 1, 1, 1);
      ctx.fillRect(x + 1, y + 2, 1, 1);
      ctx.fillRect(x, y + 3, 4, 1);
    } else {
      ctx.fillRect(x, y, 3, 1);
      ctx.fillRect(x + 1, y + 1, 1, 1);
      ctx.fillRect(x, y + 2, 3, 1);
    }
  }

  public saveState(): void {
    try {
      this.snapshotActiveSlot();
      const payload: SaveStateV4 = {
        version: 4,
        activeMapId: this.activeMapId,
        difficulty: this.difficulty,
        autoWave: this.autoWave,
        theme: this.theme,
        crtEnabled: this.crtEnabled,
        muted: this.audio.isMuted(),
        ambientEnabled: this.audio.isAmbientEnabled(),
        volume: Math.round(this.audio.getVolume() * 100),
        maps: this.mapSaves,
        records: this.records,
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // 忽略无痕模式限制
    }
  }

  private loadSave(): void {
    try {
      const rawV4 = localStorage.getItem(SAVE_STORAGE_KEY);
      if (rawV4) {
        const parsed = JSON.parse(rawV4) as Partial<SaveStateV4>;
        if (parsed.version === 4) {
          if (parsed.activeMapId && parsed.activeMapId in MAPS) this.activeMapId = parsed.activeMapId;
          if (parsed.difficulty && parsed.difficulty in DIFFICULTIES) this.difficulty = parsed.difficulty;
          if (typeof parsed.autoWave === 'boolean') this.autoWave = parsed.autoWave;
          if (parsed.theme && parsed.theme in THEMES) this.theme = parsed.theme;
          if (typeof parsed.crtEnabled === 'boolean') this.crtEnabled = parsed.crtEnabled;
          if (typeof parsed.muted === 'boolean') this.audio.setMuted(parsed.muted);
          if (typeof parsed.ambientEnabled === 'boolean') {
            this.audio.setAmbientEnabled(parsed.ambientEnabled);
          }
          if (typeof parsed.volume === 'number') this.audio.setVolume(parsed.volume / 100);
          if (parsed.maps && typeof parsed.maps === 'object') this.mapSaves = parsed.maps;
          if (parsed.records && typeof parsed.records === 'object') this.records = parsed.records;
          return;
        }
      }

      const rawV3 = localStorage.getItem(LEGACY_SAVE_KEY_V3);
      if (rawV3) {
        const old = JSON.parse(rawV3) as Record<string, unknown>;
        if (old.theme === 'amber' || old.theme === 'phosphor' || old.theme === 'twilight') this.theme = old.theme;
        if (typeof old.crtEnabled === 'boolean') this.crtEnabled = old.crtEnabled;
        if (typeof old.autoWave === 'boolean') this.autoWave = old.autoWave;
        if (typeof old.muted === 'boolean') this.audio.setMuted(old.muted);
        if (typeof old.volume === 'number') this.audio.setVolume(old.volume / 100);
      }
    } catch {
      // 忽略损坏存档
    }
  }
}
