/**
 * Kenney 1-Bit Pack (v1.2, CC0 1.0 Public Domain) 离线离屏着色管线
 * - 源文件：public/assets/kenney-1bit-mono.png（49×22 紧凑 16×16 单色透明图集，17.5 KB）
 * - 严格保持 imageSmoothingEnabled = false，并通过离屏 Canvas source-in 按当前主题色阶实时着色，
 *   确保在 AMBER / PHOSPHOR / TWILIGHT 三套主题下绝无原色违和或画风割裂。
 */

export type Kenney1BitTileId =
  | 'pebbleA'
  | 'pebbleB'
  | 'mossA'
  | 'mossB'
  | 'pineA'
  | 'pineB'
  | 'monolith'
  | 'runeRing'
  | 'arcaneCross'
  | 'starburst'
  | 'sparkle'
  | 'overclockGear'
  | 'summonStars'
  | 'repairPlus'
  | 'upgradeUp';

const TILE_PX = 16;

export const KENNEY_1BIT_TILES: Record<Kenney1BitTileId, readonly [number, number]> = {
  pebbleA: [1, 0],
  pebbleB: [2, 0],
  mossA: [5, 0],
  mossB: [6, 0],
  pineA: [0, 1],
  pineB: [1, 1],
  monolith: [2, 1],
  runeRing: [23, 14],
  arcaneCross: [22, 14],
  starburst: [28, 12],
  sparkle: [27, 12],
  overclockGear: [37, 11],
  summonStars: [36, 11],
  repairPlus: [25, 12],
  upgradeUp: [24, 12],
};

export class Kenney1BitTintAtlas {
  private readonly img: HTMLImageElement;
  private loaded = false;
  private readonly tileCache = new Map<string, HTMLCanvasElement>();
  private readonly urlCache = new Map<string, string>();
  private readonly readyCallbacks: Array<() => void> = [];

  constructor(src = './assets/kenney-1bit-mono.png') {
    this.img = new Image();
    this.img.decoding = 'async';
    this.img.onload = () => {
      this.loaded = true;
      this.tileCache.clear();
      this.urlCache.clear();
      for (const cb of this.readyCallbacks) cb();
    };
    this.img.onerror = () => {
      // 若资源不可用，静默退回纯程序化渲染，绝不抛异常
      this.loaded = false;
    };
    this.img.src = src;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public onReady(cb: () => void): void {
    if (this.loaded) {
      cb();
      return;
    }
    this.readyCallbacks.push(cb);
  }

  private getTintedCanvas(tileId: Kenney1BitTileId, color: string): HTMLCanvasElement | null {
    if (!this.loaded) return null;
    const key = `${tileId}|${color}`;
    const cached = this.tileCache.get(key);
    if (cached) return cached;

    const [col, row] = KENNEY_1BIT_TILES[tileId];
    const off = document.createElement('canvas');
    off.width = TILE_PX;
    off.height = TILE_PX;
    const octx = off.getContext('2d');
    if (!octx) return null;
    octx.imageSmoothingEnabled = false;

    // 1) 提取 16×16 1-Bit 透明蒙版图块
    octx.drawImage(
      this.img,
      col * TILE_PX,
      row * TILE_PX,
      TILE_PX,
      TILE_PX,
      0,
      0,
      TILE_PX,
      TILE_PX
    );

    // 2) 像素级着色（Palette Tint）：严格映射到目标 CRT 主题色
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = color;
    octx.fillRect(0, 0, TILE_PX, TILE_PX);
    octx.globalCompositeOperation = 'source-over';

    if (this.tileCache.size > 160) this.tileCache.clear();
    this.tileCache.set(key, off);
    return off;
  }

  public drawTile(
    ctx: CanvasRenderingContext2D,
    tileId: Kenney1BitTileId,
    dx: number,
    dy: number,
    color: string,
    alpha = 1,
    drawSize = TILE_PX
  ): boolean {
    const tinted = this.getTintedCanvas(tileId, color);
    if (!tinted) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.drawImage(tinted, Math.round(dx), Math.round(dy), drawSize, drawSize);
    ctx.restore();
    return true;
  }

  public getIconDataUrl(tileId: Kenney1BitTileId, color: string): string {
    if (!this.loaded) return '';
    const key = `${tileId}|${color}`;
    const cached = this.urlCache.get(key);
    if (cached) return cached;
    const off = this.getTintedCanvas(tileId, color);
    if (!off) return '';
    const url = off.toDataURL();
    if (this.urlCache.size > 64) this.urlCache.clear();
    this.urlCache.set(key, url);
    return url;
  }
}
