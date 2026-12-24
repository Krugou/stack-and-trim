import './style.css';
import { Synth } from './audio.ts';
import { Game } from './game.ts';
import { Renderer } from './render.ts';
import { load, save } from './storage.ts';

/** Ignore taps just after a miss so a double tap doesn't skip the result. */
const RESTART_GUARD_MS = 350;

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('stage');
const scoreEl = byId('score');
const lineEl = byId('line');
const hintEl = byId('hint');
const liveEl = byId('live');
const muteEl = byId<HTMLButtonElement>('mute');

let best = Math.max(0, Number.parseInt(load('best') ?? '0', 10) || 0);
let muted = load('muted') === '1';
let endedAt = 0;

const game = new Game();
const renderer = new Renderer(canvas);
const synth = new Synth(muted);

function showHud(line: string): void {
  document.body.dataset.phase = game.phase;
  scoreEl.textContent = String(game.score);
  lineEl.textContent = line;
}

function finish(): void {
  endedAt = performance.now();
  const isRecord = game.score > best;
  if (isRecord) {
    best = game.score;
    save('best', String(best));
  }
  const line = isRecord ? 'New personal best' : `Personal best ${best}`;
  showHud(line);
  hintEl.textContent = 'Tap to stack again';
  liveEl.textContent = `Game over. Height ${game.score}. ${line}.`;
}

function act(): void {
  synth.unlock();

  if (game.phase !== 'playing') {
    if (game.phase === 'over' && performance.now() - endedAt < RESTART_GUARD_MS) return;
    game.start();
    liveEl.textContent = '';
    showHud('');
    return;
  }

  const result = game.drop();
  if (!result) return;
  if (result.kind === 'miss') {
    synth.miss();
    finish();
  } else if (result.kind === 'perfect') {
    synth.perfect(result.streak);
    renderer.perfect();
    showHud(result.streak > 1 ? `Perfect × ${result.streak}` : 'Perfect');
  } else {
    synth.trim();
    showHud('');
  }
}

function toggleMute(): void {
  muted = !muted;
  save('muted', muted ? '1' : '0');
  synth.setMuted(muted);
  muteEl.setAttribute('aria-pressed', String(muted));
}

canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  act();
});
// On touch screens only the release counts as a gesture that may start audio.
window.addEventListener('pointerup', () => synth.unlock());

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyM') {
    toggleMute();
  } else if (e.code === 'Space' && e.target !== muteEl) {
    e.preventDefault();
    act();
  }
});

muteEl.addEventListener('click', (e) => {
  toggleMute();
  // After a mouse or touch click, hand Space back to the game.
  if (e.detail > 0) muteEl.blur();
});

window.addEventListener('resize', () => {
  renderer.resize();
  renderer.draw(game, 0);
});

muteEl.setAttribute('aria-pressed', String(muted));
showHud(best > 0 ? `Personal best ${best}` : '');

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  renderer.draw(game, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window, { game });
