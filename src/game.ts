/** Pure game rules: no DOM, canvas or audio in here. */

export const BASE_SIZE = 100;
export const BLOCK_HEIGHT = 22;
const TRAVEL = 150;
const PERFECT_TOLERANCE = 5;
const MIN_OVERLAP = 0.75;
const START_SPEED = 205;
const MAX_SPEED = 340;
const SPEED_PER_LEVEL = 2.6;
const GRAVITY = 900;

export type Axis = 'x' | 'z';
export type Phase = 'ready' | 'playing' | 'over';

/** Centre position plus footprint; `level` 0 sits directly on the plinth. */
export interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  level: number;
}

export interface Debris extends Block {
  y: number;
  axis: Axis;
  /** Side of the tower it fell from: +1 is nearer the viewer. */
  side: 1 | -1;
  velocityY: number;
  angle: number;
  spin: number;
}

export type DropResult =
  | { kind: 'perfect'; streak: number }
  | { kind: 'trim' }
  | { kind: 'miss' };

const sizeKey = (axis: Axis) => (axis === 'x' ? 'w' : 'd');

export class Game {
  phase: Phase = 'ready';
  tower: Block[] = [];
  debris: Debris[] = [];
  slider: Block | null = null;
  axis: Axis = 'x';
  streak = 0;
  private slidePhase = 0;

  constructor() {
    this.reset();
  }

  get score(): number {
    return this.tower.length;
  }

  get top(): Block {
    return this.tower.at(-1) ?? { x: 0, z: 0, w: BASE_SIZE, d: BASE_SIZE, level: -1 };
  }

  start(): void {
    this.reset();
    this.phase = 'playing';
  }

  update(dt: number): void {
    if (this.slider) {
      const speed = Math.min(MAX_SPEED, START_SPEED + this.score * SPEED_PER_LEVEL);
      this.slidePhase += ((speed * dt) / (4 * TRAVEL)) * Math.PI * 2;
      // A triangle wave with softened turns: steady across the tower, eased at the ends.
      const wave = Math.asin(0.96 * Math.sin(this.slidePhase)) / Math.asin(0.96);
      this.slider[this.axis] = this.top[this.axis] + wave * TRAVEL;
    }

    for (const piece of this.debris) {
      piece.velocityY -= GRAVITY * dt;
      piece.y += piece.velocityY * dt;
      piece[piece.axis] += piece.side * 55 * dt;
      piece.angle += piece.spin * dt;
    }
    this.debris = this.debris.filter((piece) => piece.velocityY > -2400);
  }

  drop(): DropResult | null {
    if (this.phase !== 'playing' || !this.slider) return null;

    const block = this.slider;
    const { axis, top } = this;
    const key = sizeKey(axis);
    const size = block[key];
    const offset = block[axis] - top[axis];
    const overlap = size - Math.abs(offset);
    const side = offset < 0 ? -1 : 1;

    if (overlap < MIN_OVERLAP) {
      this.slider = null;
      this.phase = 'over';
      this.streak = 0;
      this.shed(block, side);
      return { kind: 'miss' };
    }

    let result: DropResult;
    // Scale the tolerance down for slivers so a near-miss never counts as perfect.
    if (Math.abs(offset) <= Math.min(PERFECT_TOLERANCE, size * 0.3)) {
      block[axis] = top[axis];
      this.streak += 1;
      result = { kind: 'perfect', streak: this.streak };
    } else {
      const cut = size - overlap;
      const kept = top[axis] + offset / 2;
      this.shed({ ...block, [axis]: kept + side * (size / 2), [key]: cut }, side);
      block[axis] = kept;
      block[key] = overlap;
      this.streak = 0;
      result = { kind: 'trim' };
    }

    this.tower.push(block);
    this.spawn();
    return result;
  }

  private reset(): void {
    this.tower = [];
    this.debris = [];
    this.streak = 0;
    this.phase = 'ready';
    this.spawn();
  }

  private spawn(): void {
    const { top } = this;
    this.axis = this.score % 2 === 0 ? 'x' : 'z';
    this.slidePhase = -Math.PI / 2;
    this.slider = { ...top, level: top.level + 1 };
    this.slider[this.axis] -= TRAVEL;
  }

  private shed(piece: Block, side: 1 | -1): void {
    this.debris.push({
      ...piece,
      y: (piece.level + 0.5) * BLOCK_HEIGHT,
      axis: this.axis,
      side,
      velocityY: 0,
      angle: 0,
      spin: side * (1.6 + Math.random() * 1.2),
    });
  }
}
