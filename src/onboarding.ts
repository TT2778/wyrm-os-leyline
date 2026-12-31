import { drawSpriteDirect, ENEMY_SPRITES, TOWER_SPRITES, WYRM_SPRITES } from './sprites';
import type { Palette } from './types';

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

/**
 * 值班简报动态迷你像素示意图渲染器：
 * - Page 01: 沉睡巨龙 + 5 颗像素 Z 安眠格 + 充能槽与摸龙暖金脉冲
 * - Page 02: 两座塔 ≤3 格自动拉出地脉光束 + 攻速谐波脉冲 + 奥术棱镜沿地脉折射激光
 */
export class BriefingDiagramRenderer {
  private readonly c1: HTMLCanvasElement;
  private readonly c2: HTMLCanvasElement;
  private readonly ctx1: CanvasRenderingContext2D;
  private readonly ctx2: CanvasRenderingContext2D;
  private palette: Palette;
  private rafId = 0;
  private running = false;
  private startTs = 0;
  private activePage = 0;

  constructor(c1: HTMLCanvasElement, c2: HTMLCanvasElement, palette: Palette) {
    this.c1 = c1;
    this.c2 = c2;
    this.c1.width = 148;
    this.c1.height = 54;
    this.c2.width = 168;
    this.c2.height = 56;
    const ctx1 = c1.getContext('2d');
    const ctx2 = c2.getContext('2d');
    if (!ctx1 || !ctx2) throw new Error('无法初始化简报示意图 Canvas');
    this.ctx1 = ctx1;
    this.ctx2 = ctx2;
    this.ctx1.imageSmoothingEnabled = false;
    this.ctx2.imageSmoothingEnabled = false;
    this.palette = palette;
  }

  public setPalette(palette: Palette): void {
    this.palette = palette;
    if (this.running) {
      this.drawFrame(Math.max(0, (performance.now() - this.startTs) / 1000));
    }
  }

  public setActivePage(page: number): void {
    this.activePage = page;
    if (this.running) {
      this.drawFrame(Math.max(0, (performance.now() - this.startTs) / 1000));
    }
  }

  public start(): void {
    this.stop();
    this.running = true;
    this.startTs = performance.now();
    const tick = (ts: number) => {
      if (!this.running) return;
      this.drawFrame(Math.max(0, (ts - this.startTs) / 1000));
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private drawFrame(t: number): void {
    if (this.activePage === 0) {
      this.drawPage1(t);
    } else if (this.activePage === 1) {
      this.drawPage2(t);
    }
  }

  private drawPage1(t: number): void {
    const ctx = this.ctx1;
    const p = this.palette;
    const W = this.c1.width;
    const H = this.c1.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = p.l0;
    ctx.fillRect(0, 0, W, H);

    // 柔和点阵底纹
    ctx.fillStyle = p.l1;
    for (let y = 6; y < H; y += 12) {
      for (let x = 6; x < W; x += 12) {
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // 左侧：沉睡巨龙 + 呼吸光环 + 满充能摸龙波纹
    const cx = 42;
    const cy = 26;
    const cycle = t % 4.2;
    const petBurst = cycle > 3.1;
    drawPixelCircle(ctx, cx, cy, 18, petBurst ? p.l3 : p.l1, true);
    drawPixelCircle(ctx, cx, cy, 14, petBurst ? p.l2 : p.l1, false);
    if (petBurst) {
      const r = 14 + (cycle - 3.1) * 26;
      drawPixelCircle(ctx, cx, cy, r, p.l3, false);
    }

    const mood = petBurst ? 'happy' : 'sleep';
    const frame = WYRM_SPRITES[mood][Math.floor(t * (petBurst ? 4 : 1.1)) % 2];
    drawSpriteDirect(ctx, frame, cx - 12, cy - 12, p, { halo: true });

    // 飘浮 Z 像素字形
    if (!petBurst) {
      const zy = Math.round(12 - ((t * 6) % 8));
      ctx.fillStyle = p.l3;
      ctx.fillRect(cx + 11, zy, 3, 1);
      ctx.fillRect(cx + 12, zy + 1, 1, 1);
      ctx.fillRect(cx + 11, zy + 2, 3, 1);
    }

    // 右侧上：5 颗像素 Z 安眠值槽
    const rx = 78;
    ctx.fillStyle = p.l2;
    ctx.fillRect(rx, 10, 56, 1);
    for (let i = 0; i < 5; i++) {
      const bx = rx + i * 11;
      ctx.fillStyle = p.l1;
      ctx.fillRect(bx, 14, 9, 9);
      ctx.fillStyle = p.l2;
      ctx.fillRect(bx + 1, 15, 7, 7);
      // 像素 Z
      ctx.fillStyle = p.l0;
      ctx.fillRect(bx + 3, 16, 3, 1);
      ctx.fillRect(bx + 4, 18, 1, 1);
      ctx.fillRect(bx + 3, 20, 3, 1);
    }

    // 右侧下：安眠充能进度条（循环充至 100% 后触发摸龙波纹）
    const fillRatio = petBurst ? 1 : Math.min(1, cycle / 3.1);
    ctx.fillStyle = p.l1;
    ctx.fillRect(rx, 33, 56, 9);
    ctx.fillStyle = p.l0;
    ctx.fillRect(rx + 1, 34, 54, 7);
    ctx.fillStyle = petBurst ? p.l3 : p.l2;
    ctx.fillRect(rx + 2, 35, Math.max(2, Math.round(52 * fillRatio)), 5);

    // 充能星尘光点从条飞向巨龙
    const orbT = (t * 0.9) % 1;
    const ox = Math.round(rx - orbT * (rx - cx - 6));
    const oy = Math.round(37 - Math.sin(orbT * Math.PI) * 14);
    ctx.fillStyle = p.l3;
    ctx.fillRect(ox, oy, 2, 2);
  }

  private drawPage2(t: number): void {
    const ctx = this.ctx2;
    const p = this.palette;
    const W = this.c2.width;
    const H = this.c2.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = p.l0;
    ctx.fillRect(0, 0, W, H);

    // 16px 战术网格提示
    ctx.fillStyle = p.l1;
    for (let x = 14; x < W; x += 16) {
      for (let y = 10; y < H; y += 16) {
        ctx.fillRect(x, y, 2, 1);
        ctx.fillRect(x, y, 1, 2);
      }
    }

    // 节点坐标：左奥术棱镜 -> 中萤火符塔 -> 右上龙巢核；下方路过史莱姆
    const prism = { x: 26, y: 26 };
    const ember = { x: 74, y: 22 };
    const nest = { x: 122, y: 26 };
    const slimeX = 148 - ((t * 16) % 72);
    const slimeY = 44;

    // 周期激光折射演示（每 2.4s 闪一道几何折射光束）
    const cycle = t % 2.4;
    const firing = cycle > 1.25 && cycle < 1.85;
    const dash = Math.floor(t * 7);

    // 1) 距离 ≤3 格自动连结的地脉虚线
    drawPixelLine(ctx, prism.x, prism.y, ember.x, ember.y, firing ? p.l3 : p.l2, !firing, dash);
    drawPixelLine(ctx, ember.x, ember.y, nest.x, nest.y, firing ? p.l3 : p.l2, !firing, dash);

    // 2) 地脉光点流动
    const m = (t * 0.55) % 1;
    ctx.fillStyle = p.l3;
    ctx.fillRect(
      Math.round(prism.x + (ember.x - prism.x) * m) - 1,
      Math.round(prism.y + (ember.y - prism.y) * m) - 1,
      2,
      2
    );
    ctx.fillRect(
      Math.round(ember.x + (nest.x - ember.x) * m) - 1,
      Math.round(ember.y + (nest.y - ember.y) * m) - 1,
      2,
      2
    );

    // 3) 棱镜沿地脉折射激光打击史莱姆
    if (firing) {
      drawPixelLine(ctx, prism.x, prism.y, ember.x, ember.y, p.l3, false, 0, 2);
      drawPixelLine(ctx, ember.x, ember.y, slimeX, slimeY, p.l3, false, 0, 1);
      drawPixelCircle(ctx, slimeX, slimeY, 6, p.l3, true);
    }

    // 4) 距离标尺括弧（≤3格）
    drawPixelLine(ctx, prism.x, 8, ember.x, 8, p.l1, true, 0);
    ctx.fillStyle = p.l2;
    ctx.fillRect(prism.x, 6, 1, 5);
    ctx.fillRect(ember.x, 6, 1, 5);

    // 5) 精灵绘制
    const idleIdx = Math.floor(t * 2) % 2;
    drawSpriteDirect(
      ctx,
      firing ? TOWER_SPRITES.prism.charge : TOWER_SPRITES.prism.idle[idleIdx],
      prism.x - 8,
      prism.y - 8,
      p,
      { halo: true }
    );
    drawSpriteDirect(
      ctx,
      firing ? TOWER_SPRITES.ember.charge : TOWER_SPRITES.ember.idle[idleIdx],
      ember.x - 8,
      ember.y - 8,
      p,
      { halo: true }
    );
    // 龙巢缩略光环 + 巨龙
    drawPixelCircle(ctx, nest.x, nest.y, 14, p.l1, true);
    drawSpriteDirect(ctx, WYRM_SPRITES.sleep[idleIdx], nest.x - 12, nest.y - 12, p, { halo: true });

    // 路过魔物
    drawSpriteDirect(ctx, ENEMY_SPRITES.slime[Math.floor(t * 4) % 2], slimeX - 6, slimeY - 6, p, {
      halo: true,
      flash: firing,
    });
  }
}

/**
 * 全局复古终端风智能避让 Tooltip：
 * - PC 端鼠标悬停 200ms 自动浮现，自动计算视口四边防裁切
 * - 移动端轻触带 data-tip-tap 的状态徽章弹出，点空白处关闭
 */
export class TerminalTooltip {
  private readonly el: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private showTimer: number | null = null;
  private activeTarget: HTMLElement | null = null;
  private pinnedByTap = false;

  constructor(el: HTMLElement) {
    this.el = el;
    this.titleEl = el.querySelector('.tip-title') as HTMLElement;
    this.bodyEl = el.querySelector('.tip-body') as HTMLElement;
    this.bindEvents();
  }

  private bindEvents(): void {
    // PC 悬停 200ms 显示
    document.addEventListener(
      'pointerover',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
        if (!target || target === this.activeTarget) return;
        this.clearTimer();
        this.activeTarget = target;
        this.pinnedByTap = false;
        this.showTimer = window.setTimeout(() => {
          if (this.activeTarget === target) {
            this.showFor(target);
          }
        }, 200);
      },
      { passive: true }
    );

    document.addEventListener(
      'pointerout',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        if (!this.activeTarget || this.pinnedByTap) return;
        const related = (e.relatedTarget as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
        if (related === this.activeTarget) return;
        this.hide();
      },
      { passive: true }
    );

    // 点击/触屏：若点在可点击释义徽章上则切换显示，否则关闭已有提示
    document.addEventListener('pointerdown', (e) => {
      const node = e.target as HTMLElement | null;
      const tapTarget = node?.closest<HTMLElement>('[data-tip-tap="true"]');
      if (tapTarget) {
        if (this.pinnedByTap && this.activeTarget === tapTarget && !this.el.hidden) {
          this.hide();
        } else {
          this.clearTimer();
          this.activeTarget = tapTarget;
          this.pinnedByTap = true;
          this.showFor(tapTarget);
        }
        return;
      }

      if (!node?.closest('#term-tooltip')) {
        this.hide();
      }
    });

    window.addEventListener('resize', () => this.hide(), { passive: true });
    window.addEventListener('scroll', () => this.hide(), { passive: true, capture: true });
  }

  private clearTimer(): void {
    if (this.showTimer !== null) {
      window.clearTimeout(this.showTimer);
      this.showTimer = null;
    }
  }

  public showFor(target: HTMLElement): void {
    const tip = target.dataset.tip;
    if (!tip) return;
    const title = target.dataset.tipTitle ?? '';
    this.titleEl.textContent = title;
    this.titleEl.hidden = !title;
    this.bodyEl.textContent = tip;

    this.el.hidden = false;
    this.el.style.left = '0px';
    this.el.style.top = '0px';

    const rect = target.getBoundingClientRect();
    const tipRect = this.el.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // 水平居中对齐目标并夹紧在屏幕内
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(margin, Math.min(vw - tipRect.width - margin, left));

    // 优先放在目标下方，空间不足则自动翻到上方
    let top = rect.bottom + 8;
    if (top + tipRect.height + margin > vh) {
      top = rect.top - tipRect.height - 8;
    }
    top = Math.max(margin, Math.min(vh - tipRect.height - margin, top));

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  public hide(): void {
    this.clearTimer();
    this.activeTarget = null;
    this.pinnedByTap = false;
    this.el.hidden = true;
  }
}
