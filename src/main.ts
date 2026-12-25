import './style.css';
import { Synth } from './audio.ts';
import { Game } from './game.ts';
import { messages, pickLanguage, type Messages } from './i18n.ts';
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
const languageEl = byId<HTMLButtonElement>('language');

let best = Math.max(0, Number.parseInt(load('best') ?? '0', 10) || 0);
let muted = load('muted') === '1';
let endedAt = 0;
let language = pickLanguage(load('language'), navigator.languages);
/** Kept as a function of the messages so a language switch can re-render it. */
let line: (m: Messages) => string = (m) => (best > 0 ? m.best(best) : '');

const game = new Game();
const renderer = new Renderer(canvas);
const synth = new Synth(muted);

function showHud(nextLine = line): void {
  line = nextLine;
  const m = messages[language];
  document.body.dataset.phase = game.phase;
  scoreEl.textContent = String(game.score);
  lineEl.textContent = line(m);
  // Left as is during play, while the hint fades out.
  if (game.phase !== 'playing') hintEl.textContent = game.phase === 'over' ? m.restart : m.start;
}

function applyLanguage(): void {
  const m = messages[language];
  document.documentElement.lang = language;
  document.querySelector('meta[name="description"]')?.setAttribute('content', m.description);
  canvas.setAttribute('aria-label', m.stage);
  byId('reset-scores').textContent = m.resetScores;
  muteEl.setAttribute('aria-label', m.mute);
  // The switch names the other language, in that language.
  const other = language === 'fi' ? 'en' : 'fi';
  languageEl.textContent = other.toUpperCase();
  languageEl.lang = other;
  languageEl.setAttribute('aria-label', other === 'fi' ? 'FI, vaihda suomeksi' : 'EN, switch to English');
  showHud();
}

function finish(): void {
  endedAt = performance.now();
  const isRecord = game.score > best;
  if (isRecord) {
    best = game.score;
    save('best', String(best));
  }
  showHud((m) => (isRecord ? m.newBest : m.best(best)));
  const m = messages[language];
  liveEl.textContent = `${m.gameOver(game.score)} ${line(m)}.`;
}

function act(): void {
  synth.unlock();

  if (game.phase !== 'playing') {
    if (game.phase === 'over' && performance.now() - endedAt < RESTART_GUARD_MS) return;
    game.start();
    liveEl.textContent = '';
    showHud(() => '');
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
    const { streak } = result;
    showHud((m) => (streak > 1 ? `${m.perfect} × ${streak}` : m.perfect));
  } else {
    synth.trim();
    showHud(() => '');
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
  } else if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    act();
  }
});

muteEl.addEventListener('click', (e) => {
  toggleMute();
  // After a mouse or touch click, hand Space back to the game.
  if (e.detail > 0) muteEl.blur();
});

byId<HTMLButtonElement>('reset-scores').addEventListener('click', (e) => {
  // After a mouse or touch click, hand Space back to the game.
  if (e.detail > 0) (e.currentTarget as HTMLButtonElement).blur();
  if (!confirm(messages[language].resetConfirm)) return;
  best = 0;
  save('best', '0');
  showHud(() => '');
});

languageEl.addEventListener('click', (e) => {
  language = language === 'fi' ? 'en' : 'fi';
  save('language', language);
  applyLanguage();
  if (e.detail > 0) languageEl.blur();
});

window.addEventListener('resize', () => {
  renderer.resize();
  renderer.draw(game, 0);
});

muteEl.setAttribute('aria-pressed', String(muted));
applyLanguage();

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
