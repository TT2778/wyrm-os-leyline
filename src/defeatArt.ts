import type { Palette } from './types';

interface EmberMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  smoke: boolean;
}

/**
 * 龙化像素「败」字失败仪式演播器（96×64 逻辑像素，整数放大至 CRT 告警画布）
 *
 * 视觉构成：
 * 1. 入场 0~0.24s：三道发光斜向像素【龙爪抓痕】划破屏幕 + CRT 故障闪烁；
 * 2. 0.22s 定格：居中砸入粗体像素「败」字，配色联动当前 CRT 主题（偏警示炽红/亮琥珀）：
 *    - 左上与右上生出对称弯曲的【像素龙角】
 *    - 右下捺画拉长卷曲为带背刺与棘尾的【像素龙尾】
 *    - 字背后上方隐现一双狭长发光的【觉醒像素龙瞳】（带微弱闪烁）
 * 3. 持续氛围：底部笔画不断向上飘散细小的像素火星与灰烟粒子。
 */
export class DragonDefeatRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private palette: Palette;
  private rafId = 0;
  private running = false;
  private startTs = 0;
  private lastTs = 0;
  private motes: EmberMote[] = [];
  private reducedMotion = false;

  // 逻辑分辨率 96×64（高精细像素矩阵，展示时 3×~4× 整数清晰放大）
  private readonly W = 96;
  private readonly H = 64;

  constructor(canvas: HTMLCanvasElement, palette: Palette) {
    this.canvas = canvas;
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化失败演出 Canvas');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.palette = palette;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  public setPalette(palette: Palette): void {
    this.palette = palette;
  }

  public start(): void {
    this.stop();
    this.running = true;
    this.startTs = performance.now();
    this.lastTs = this.startTs;
    this.motes = [];

    // 预播几颗底部上升火星，避免首帧过于干涩
    for (let i = 0; i < 14; i++) {
      this.spawnMote(true);
    }

    const loop = (ts: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      const elapsed = (ts - this.startTs) / 1000;
      this.updateMotes(dt);
      this.draw(elapsed);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private spawnMote(randomY = false): void {
    if (this.motes.length >= 34) return;
    const x = 18 + Math.random() * 64;
    const y = randomY ? 28 + Math.random() * 28 : 47 + Math.random() * 8;
    const smoke = Math.random() > 0.62;
    this.motes.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 6,
      vy: -(smoke ? 6 + Math.random() * 7 : 10 + Math.random() * 11),
      life: 0.9 + Math.random() * 1.1,
      maxLife: 2.0,
      smoke,
    });
  }

  private updateMotes(dt: number): void {
    if (!this.reducedMotion && Math.random() < 0.45) {
      this.spawnMote(false);
    }
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      if (m.life <= 0 || m.y < 2) {
        this.motes.splice(i, 1);
      }
    }
  }

  private draw(elapsed: number): void {
    const ctx = this.ctx;
    const p = this.palette;
    ctx.imageSmoothingEnabled = false;

    // 1. 深暗预警底色 + 微弱 CRT 扫描纹理
    ctx.fillStyle = p.l0;
    ctx.fillRect(0, 0, this.W, this.H);

    // 0.2s 入场 CRT 扫描线故障闪烁
    if (!this.reducedMotion && elapsed < 0.24) {
      ctx.fillStyle = p.alert;
      for (let i = 0; i < 6; i++) {
        const gy = Math.floor(Math.random() * this.H);
        ctx.fillRect(0, gy, this.W, 1);
      }
    }

    // 暗纹背景网格边框
    ctx.fillStyle = p.l1;
    ctx.fillRect(2, 2, this.W - 4, 1);
    ctx.fillRect(2, this.H - 3, this.W - 4, 1);
    ctx.fillRect(2, 2, 1, this.H - 4);
    ctx.fillRect(this.W - 3, 2, 1, this.H - 4);

    // 2. 背后上方的【觉醒像素龙瞳】（带微弱呼吸闪烁）
    this.drawAwakenedDragonEyes(ctx, p, elapsed);

    // 3. 入场三道斜向【像素龙爪抓痕】（0~0.38s 最亮，随后留作暗红残痕）
    this.drawClawSlashes(ctx, p, elapsed);

    // 4. 龙化粗体像素「败」字（0.16s 后砸入定格，含龙角与带刺龙尾）
    if (elapsed >= 0.14 || this.reducedMotion) {
      const slamT = this.reducedMotion ? 1 : Math.min(1, (elapsed - 0.14) / 0.16);
      const scale = 1 + (1 - slamT) * 0.26;
      const shakeX =
        !this.reducedMotion && elapsed >= 0.14 && elapsed < 0.36
          ? Math.round((Math.random() - 0.5) * 3)
          : 0;
      const shakeY =
        !this.reducedMotion && elapsed >= 0.14 && elapsed < 0.36
          ? Math.round((Math.random() - 0.5) * 2)
          : 0;

      ctx.save();
      ctx.translate(this.W / 2 + shakeX, this.H / 2 + shakeY);
      ctx.scale(scale, scale);
      ctx.translate(-this.W / 2, -this.H / 2);
      this.drawDragonizedBai(ctx, p, elapsed);
      ctx.restore();
    }

    // 5. 底部持续向上飘散的像素火星与烟雾粒子
    for (const m of this.motes) {
      const ratio = m.life / m.maxLife;
      const px = Math.round(m.x);
      const py = Math.round(m.y);
      if (m.smoke) {
        ctx.fillStyle = p.l1;
        ctx.fillRect(px, py, 2, 1);
      } else {
        ctx.fillStyle = ratio > 0.55 ? p.l3 : ratio > 0.25 ? p.alert : p.l2;
        ctx.fillRect(px, py, ratio > 0.65 ? 2 : 1, 1);
      }
    }
  }

  private drawAwakenedDragonEyes(
    ctx: CanvasRenderingContext2D,
    p: Palette,
    elapsed: number
  ): void {
    // 微弱闪烁与偶尔眨眼
    const blinkCycle = elapsed % 4.6;
    const blinking = !this.reducedMotion && blinkCycle > 4.44;
    const flicker = 0.72 + Math.sin(elapsed * 5.2) * 0.18;

    ctx.save();
    ctx.globalAlpha = Math.max(0.4, Math.min(1, flicker));

    // 左龙瞳（狭长上挑）
    const leftEye: Array<[number, number, number, number, string]> = blinking
      ? [[30, 12, 11, 1, p.alert]]
      : [
          [29, 10, 4, 1, p.l1],
          [31, 11, 9, 1, p.alert],
          [33, 12, 8, 2, p.alert],
          [36, 12, 2, 2, p.l3], // 亮瞳仁
          [37, 12, 1, 2, p.l0], // 竖瞳切缝
          [35, 14, 5, 1, p.l2],
        ];

    // 右龙瞳（对称镜像）
    const rightEye: Array<[number, number, number, number, string]> = blinking
      ? [[55, 12, 11, 1, p.alert]]
      : [
          [63, 10, 4, 1, p.l1],
          [56, 11, 9, 1, p.alert],
          [55, 12, 8, 2, p.alert],
          [58, 12, 2, 2, p.l3],
          [58, 12, 1, 2, p.l0],
          [56, 14, 5, 1, p.l2],
        ];

    for (const [x, y, w, h, c] of [...leftEye, ...rightEye]) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  private drawClawSlashes(
    ctx: CanvasRenderingContext2D,
    p: Palette,
    elapsed: number
  ): void {
    const progress = this.reducedMotion ? 1 : Math.min(1, elapsed / 0.22);
    const bright = !this.reducedMotion && elapsed < 0.36;
    const claws = [
      { x0: 78, y0: 5, x1: 18, y1: 53 },
      { x0: 85, y0: 11, x1: 25, y1: 58 },
      { x0: 70, y0: 4, x1: 11, y1: 47 },
    ];

    for (const c of claws) {
      const steps = 46;
      const limit = Math.floor(steps * progress);
      for (let i = 0; i <= limit; i++) {
        const t = i / steps;
        const x = Math.round(c.x0 + (c.x1 - c.x0) * t);
        const y = Math.round(c.y0 + (c.y1 - c.y0) * t);
        const width = i > 6 && i < steps - 8 ? 2 : 1;
        ctx.fillStyle = bright ? (i % 3 === 0 ? p.l3 : p.alert) : p.l1;
        ctx.fillRect(x, y, width, 1);
      }
    }
  }

  /**
   * 绘制带对称龙角与卷曲尖刺龙尾的粗体像素「败」字
   */
  private drawDragonizedBai(
    ctx: CanvasRenderingContext2D,
    p: Palette,
    elapsed: number
  ): void {
    // 像素块绘制辅助：先画暗影底边，再铺主体炽红/亮琥珀，再点高光脊线
    const blocks: Array<[number, number, number, number]> = [
      // ====== 左偏旁「贝」======
      [22, 20, 4, 21], // 左竖
      [22, 20, 17, 4], // 上横
      [35, 20, 4, 21], // 右竖
      [26, 37, 10, 3], // 贝底横
      [29, 25, 3, 12], // 中竖撇起
      [27, 38, 4, 6], // 左撇中
      [24, 43, 4, 5], // 左撇下
      [21, 47, 4, 4], // 左撇尖
      [32, 41, 4, 4], // 右点上
      [35, 44, 4, 5], // 右点下

      // ====== 右偏旁「攵」（反文旁）======
      [48, 17, 4, 10], // 顶部撇起
      [45, 24, 4, 7], // 顶部撇下
      [43, 29, 3, 4], // 撇尾
      [48, 24, 19, 4], // 上横
      [58, 28, 4, 9], // 右撇上
      [54, 35, 5, 6], // 交叉核心
      [49, 40, 5, 5], // 右撇下
      [44, 44, 5, 5], // 左下扫尾
      [41, 48, 4, 3], // 扫尾尖
      [48, 32, 4, 6], // 捺画起笔
      [51, 37, 5, 5], // 捺画中段
      [56, 41, 6, 5], // 捺画下段

      // ====== 融入笔画的【对称弯曲像素龙角】======
      // 左龙角（从「贝」左上角弯折扬起）
      [20, 16, 4, 5],
      [17, 13, 4, 4],
      [15, 9, 3, 5],
      [17, 6, 3, 4],
      [19, 4, 2, 3],
      // 左角分叉小棘
      [13, 12, 3, 2],

      // 右龙角（从「攵」右上顶弯折扬起，与左角对称）
      [63, 18, 4, 6],
      [66, 14, 4, 5],
      [69, 10, 3, 5],
      [67, 6, 3, 4],
      [65, 4, 2, 3],
      // 右角分叉小棘
      [71, 13, 3, 2],

      // ====== 右下捺画拉长卷曲的【带尖刺像素龙尾】======
      [61, 45, 7, 4], // 龙尾伸出
      [67, 47, 8, 4], // 尾腹贴底延伸
      [74, 45, 6, 4], // 尾弧上扬
      [78, 41, 4, 5], // 尾节回卷
      [76, 37, 4, 4], // 尾尖向内微勾
      [79, 34, 4, 3], // 龙尾棘矛尖
      [82, 35, 2, 2], // 棘矛极尖
      // 龙尾背刺（3 枚锐利像素刺）
      [66, 43, 2, 2],
      [72, 43, 2, 2],
      [76, 41, 2, 2],
    ];

    // 1) 1px 深底投影描边（突出立体厚重感）
    ctx.fillStyle = p.l0;
    for (const [x, y, w, h] of blocks) {
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    }

    // 2) 炽红/主题警示主体填充
    ctx.fillStyle = p.alert;
    for (const [x, y, w, h] of blocks) {
      ctx.fillRect(x, y, w, h);
    }

    // 3) 笔画顶缘与龙角/龙尾高光棱线（随主题呼吸微亮）
    const glowBright = Math.sin(elapsed * 4) > 0;
    ctx.fillStyle = glowBright ? p.l3 : p.l2;
    // 龙角高光棱
    ctx.fillRect(19, 4, 2, 2);
    ctx.fillRect(16, 9, 2, 3);
    ctx.fillRect(65, 4, 2, 2);
    ctx.fillRect(70, 10, 2, 3);
    // 汉字主横/主竖高光脊
    ctx.fillRect(23, 20, 15, 1);
    ctx.fillRect(49, 24, 17, 1);
    ctx.fillRect(22, 21, 1, 18);
    ctx.fillRect(55, 36, 3, 2);
    // 龙尾背刺与棘尾高光
    ctx.fillRect(66, 43, 2, 1);
    ctx.fillRect(72, 43, 2, 1);
    ctx.fillRect(80, 34, 3, 2);
  }
}
