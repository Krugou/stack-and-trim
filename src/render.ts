import { css, mix, paletteAt, shade, type RGB } from './color.ts';
import { BASE_SIZE, BLOCK_HEIGHT, type Block, type Debris, type Game } from './game.ts';

type Vec3 = readonly [number, number, number];

const COS30 = Math.sqrt(3) / 2;
const PLINTH_HEIGHT = 1400;
/** Screen height (fraction) at which the top of the tower rests during play. */
const ANCHOR = 0.6;
const WHITE: RGB = [1, 0, 0];

/**
 * Box faces: outward normal, then corners as signs on each half-extent.
 * Tops come last so their edge leaves the same fine line on both sides of the tower.
 */
const FACES: readonly { normal: Vec3; corners: readonly Vec3[] }[] = ([0, 2, 1] as const).flatMap(
  (axis) =>
    ([1, -1] as const).map((sign) => {
      const place = (u: number, v: number): Vec3 => {
        const p: [number, number, number] = [0, 0, 0];
        p[axis] = sign;
        p[(axis + 1) % 3] = u;
        p[(axis + 2) % 3] = v;
        return p;
      };
      return { normal: place(0, 0), corners: [place(-1, -1), place(1, -1), place(1, 1), place(-1, 1)] };
    }),
);

/** Matte light: top brightest, left (+z) mid, right (+x) darkest. Blends as a face turns. */
function lightOn([x, y, z]: Vec3): number {
  return x * x * (x > 0 ? 0.58 : 0.45) + y * y * (y > 0 ? 1 : 0.4) + z * z * (z > 0 ? 0.78 : 0.45);
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private unit = 1;
  private camera = { x: 0, y: 0, z: 0, zoom: 1 };
  private flash = 0;
  private tintLevel = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.lineJoin = 'round';
    this.unit = Math.min(this.width / 400, this.height / 600);
  }

  perfect(): void {
    this.flash = 1;
  }

  draw(game: Game, dt: number): void {
    this.moveCamera(game, dt);
    this.flash = Math.max(0, this.flash - dt / 0.55);
    if (game.score === 0) this.flash = 0;

    const { ctx, width, height } = this;
    const tint = paletteAt(this.tintLevel);
    const upper: RGB = [0.25, tint[1] * 0.2, tint[2] * 0.2];
    const lower: RGB = [0.19, tint[1] * 0.12, tint[2] * 0.12];
    const backdrop = ctx.createLinearGradient(0, 0, 0, height);
    backdrop.addColorStop(0, css(upper));
    backdrop.addColorStop(1, css(lower));
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, width, height);

    this.drawTower(game);

    // Let the foot of the tower sink into the dark.
    const fade = ctx.createLinearGradient(0, height * 0.72, 0, height);
    fade.addColorStop(0, css(lower, 0));
    fade.addColorStop(1, css(lower, 1));
    ctx.fillStyle = fade;
    ctx.fillRect(0, height * 0.72, width, height * 0.28);

    // Loose pieces on the near side and the sliding block stay clear of the fade.
    for (const piece of game.debris) if (piece.side > 0) this.drawDebris(piece);
    if (game.slider) this.drawBlock(game.slider, 0);
  }

  private drawTower(game: Game): void {
    // Pieces cut from the far side fall behind the tower: each is painted just before
    // the first block that is level with it or higher.
    const behind = game.debris.filter((p) => p.side < 0).sort((a, b) => a.y - b.y);
    let next = 0;
    const drawBehind = (upTo: number) => {
      while (next < behind.length && behind[next]!.y < upTo) this.drawDebris(behind[next++]!);
    };

    drawBehind(0);
    this.box([0, -PLINTH_HEIGHT / 2, 0], [BASE_SIZE, PLINTH_HEIGHT, BASE_SIZE], paletteAt(0));

    const last = game.tower.length - 1;
    game.tower.forEach((block, i) => {
      drawBehind((i + 1) * BLOCK_HEIGHT);
      const lit = i === last ? this.flash : 0;
      if (lit > 0) this.drawRing(block, lit);
      this.drawBlock(block, lit * 0.5);
    });
    drawBehind(Infinity);
  }

  private moveCamera(game: Game, dt: number): void {
    const { camera, height, unit } = this;
    const { top } = game;
    const towerTop = game.score * BLOCK_HEIGHT;
    let zoom = 1;
    let y = towerTop;

    if (game.phase === 'over') {
      // Pull back to take in the whole tower, or as much of it as stays legible.
      zoom = Math.min(1, Math.max(0.35, (height * 0.42) / (towerTop * unit || 1)));
      const perPixel = 1 / (unit * zoom);
      const baseInView = (0.8 - ANCHOR) * height * perPixel;
      const topInView = towerTop - (ANCHOR - 0.38) * height * perPixel;
      y = Math.min(towerTop, Math.max(baseInView, topInView));
    }

    const ease = 1 - Math.exp(-dt * (game.phase === 'over' ? 3 : 6));
    camera.x += (top.x - camera.x) * ease;
    camera.z += (top.z - camera.z) * ease;
    camera.y += (y - camera.y) * ease;
    camera.zoom += (zoom - camera.zoom) * ease;
    this.tintLevel += (game.score - this.tintLevel) * ease;
  }

  private project(x: number, y: number, z: number): [number, number] {
    const { camera } = this;
    const scale = this.unit * camera.zoom;
    const dx = x - camera.x;
    const dz = z - camera.z;
    return [
      this.width / 2 + (dx - dz) * COS30 * scale,
      this.height * ANCHOR + ((dx + dz) / 2 - (y - camera.y)) * scale,
    ];
  }

  private drawBlock(block: Block, glow: number): void {
    this.box(
      [block.x, (block.level + 0.5) * BLOCK_HEIGHT, block.z],
      [block.w, BLOCK_HEIGHT, block.d],
      mix(paletteAt(block.level + 1), WHITE, glow),
    );
  }

  private drawDebris(piece: Debris): void {
    const c = Math.cos(piece.angle);
    const s = Math.sin(piece.angle);
    // Tip outwards, in the plane the piece was sliding along.
    const turn = ([x, y, z]: Vec3): Vec3 =>
      piece.axis === 'x' ? [x * c + y * s, y * c - x * s, z] : [x, y * c - z * s, z * c + y * s];
    this.box(
      [piece.x, piece.y, piece.z],
      [piece.w, BLOCK_HEIGHT, piece.d],
      paletteAt(piece.level + 1),
      turn,
    );
  }

  /** Draws a convex box; only faces turned to the (1,1,1) viewer are painted, so no sorting. */
  private box(centre: Vec3, size: Vec3, color: RGB, turn: (v: Vec3) => Vec3 = (v) => v): void {
    const { ctx } = this;
    for (const face of FACES) {
      const normal = turn(face.normal);
      if (normal[0] + normal[1] + normal[2] <= 0.001) continue;

      const points = face.corners.map((k) => {
        const p = turn([(k[0] * size[0]) / 2, (k[1] * size[1]) / 2, (k[2] * size[2]) / 2]);
        return this.project(centre[0] + p[0], centre[1] + p[1], centre[2] + p[2]);
      });
      if (points.every((p) => p[1] > this.height) || points.every((p) => p[1] < 0)) continue;

      this.trace(points);
      const fill = css(shade(color, lightOn(normal)));
      ctx.fillStyle = fill;
      ctx.fill();
      // Hairline in the same colour closes the anti-aliasing seams between faces.
      ctx.strokeStyle = fill;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  private drawRing(block: Block, life: number): void {
    const grow = (1 - life) ** 0.6 * 22;
    const w = block.w / 2 + grow;
    const d = block.d / 2 + grow;
    const y = block.level * BLOCK_HEIGHT;
    this.trace([
      this.project(block.x - w, y, block.z - d),
      this.project(block.x + w, y, block.z - d),
      this.project(block.x + w, y, block.z + d),
      this.project(block.x - w, y, block.z + d),
    ]);
    this.ctx.strokeStyle = css(mix(paletteAt(block.level + 1), WHITE, 0.6), life * 0.8);
    this.ctx.lineWidth = 1 + life * 2;
    this.ctx.stroke();
  }

  private trace(points: readonly (readonly [number, number])[]): void {
    const { ctx } = this;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
}
