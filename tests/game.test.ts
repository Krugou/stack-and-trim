import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chordFor } from '../src/audio.ts';
import { BASE_SIZE, Game } from '../src/game.ts';

function dropAt(game: Game, offset: number) {
  game.slider![game.axis] = game.top[game.axis] + offset;
  return game.drop();
}

function playing(): Game {
  const game = new Game();
  game.start();
  return game;
}

test('drops are ignored until the game starts', () => {
  assert.equal(new Game().drop(), null);
});

test('a near-centred drop snaps, keeps its size and builds a streak', () => {
  const game = playing();
  assert.deepEqual(dropAt(game, 3), { kind: 'perfect', streak: 1 });
  assert.deepEqual(dropAt(game, -3), { kind: 'perfect', streak: 2 });
  assert.deepEqual({ ...game.top }, { x: 0, z: 0, w: BASE_SIZE, d: BASE_SIZE, level: 1 });
  assert.equal(game.debris.length, 0);
});

for (const offset of [30, -30]) {
  test(`an overhang of ${offset} is cut exactly at the edge below`, () => {
    const game = playing();
    assert.equal(dropAt(game, offset)?.kind, 'trim');
    const side = Math.sign(offset);
    const [piece] = game.debris;
    assert.equal(game.top.w, 70);
    assert.equal(game.top.x + (side * game.top.w) / 2, (side * BASE_SIZE) / 2);
    assert.equal(piece!.w, 30);
    assert.equal(piece!.x - (side * piece!.w) / 2, (side * BASE_SIZE) / 2);
    assert.equal(game.slider!.w, 70);
    assert.equal(game.streak, 0);
  });
}

test('missing the stack ends the game without scoring', () => {
  const game = playing();
  dropAt(game, 0);
  assert.equal(dropAt(game, 120)?.kind, 'miss');
  assert.equal(game.phase, 'over');
  assert.equal(game.score, 1);
  assert.equal(game.slider, null);
  game.start();
  assert.equal(game.score, 0);
});

test('streak chords rise, then hold at the top', () => {
  for (let n = 1; n < 17; n++) assert.ok(chordFor(n + 1)[0]! > chordFor(n)[0]!);
  assert.deepEqual(chordFor(40), chordFor(17));
});
