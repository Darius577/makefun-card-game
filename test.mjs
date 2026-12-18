// SEALFALL checks: advertised counts are computed from the same tables
// the game builds, the duel loop terminates, counter/chain math holds,
// and a hint always exists while a hand does. Run: node test.mjs
import assert from 'node:assert';
import { AFFIXES, EVENTS, INKS, RELICS, RIVALS, SCALE_STRIP, TITLE_LINE, buildPool, counts } from './game/src/data.js';
import { bestHint, intentLine, newDuel, playerStamp, stampPower } from './game/src/engine.js';

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };

check('pool is 4 inks x 8 ranks x 6 affixes = 192 unique cards', () => {
  const pool = buildPool();
  assert.equal(pool.length, 192);
  assert.equal(new Set(pool.map((c) => c.id)).size, 192);
  assert.equal(INKS.length * 8 * AFFIXES.length, 192);
});
check('12 rivals, 24 relics, 18 events, 3 scrolls', () => {
  assert.deepEqual(counts(), { cards: 192, inks: 4, affixes: 6, rivals: 12, relics: 24, events: 18, scrolls: 3 });
  assert.equal(RIVALS.length, 12);
  assert.equal(RELICS.length, 24);
  assert.equal(EVENTS.length, 18);
});
check('title and scale strip carry the computed numbers', () => {
  for (const n of ['192', '12', '24', '18']) assert.ok(TITLE_LINE.includes(n), n);
  assert.ok(SCALE_STRIP.startsWith('192 SEAL CARDS'));
});
check('counter ink multiplies power by 1.5', () => {
  const scroll = { player: [], rival: [{ card: { ink: 'celadon', rank: 5, affix: 'wet' }, power: 5 }] };
  const { power, notes } = stampPower({ ink: 'vermilion', rank: 6, affix: 'wet' }, scroll, 'player');
  assert.equal(power, 9);
  assert.ok(notes.some((n) => n.includes('Counter')));
});
check('chain doubles and stacked adds 3', () => {
  const scroll = { player: [{ card: { ink: 'gold', rank: 3, affix: 'wet' }, power: 3 }], rival: [] };
  const { power, notes } = stampPower({ ink: 'gold', rank: 5, affix: 'wet' }, scroll, 'player');
  assert.equal(power, 13); // 5 x2 + 3
  assert.ok(notes.some((n) => n.includes('CHAIN')));
});
check('guard blocks the counter, break blocks the chain', () => {
  const guarded = { player: [], rival: [{ card: { ink: 'celadon', rank: 5, affix: 'guard' }, power: 5 }] };
  assert.equal(stampPower({ ink: 'vermilion', rank: 6, affix: 'wet' }, guarded, 'player').power, 6);
  const broken = {
    player: [{ card: { ink: 'gold', rank: 3, affix: 'wet' }, power: 3 }],
    rival: [{ card: { ink: 'ink', rank: 4, affix: 'break' }, power: 4 }],
  };
  assert.equal(stampPower({ ink: 'gold', rank: 5, affix: 'wet' }, broken, 'player').power, 5);
});
check('a full duel against every rival terminates with a winner', () => {
  for (let r = 0; r < RIVALS.length; r++) {
    const duel = newDuel(r, 42);
    let guard = 0;
    while (!duel.over && guard++ < 400) {
      const hint = bestHint(duel);
      assert.ok(hint, 'hint exists');
      playerStamp(duel, hint.card, hint.scrollIndex);
    }
    assert.ok(duel.over === 'win' || duel.over === 'lose', `rival ${r} finished`);
  }
});
check('intent line names the counter to your last stamp', () => {
  const duel = newDuel(0, 7);
  playerStamp(duel, duel.playerHand[0], 0);
  assert.ok(intentLine(duel).includes('READS YOUR SEAL'));
});
check('same seed deals the same duel (screenshot reproducibility)', () => {
  const a = newDuel(4, 7), b = newDuel(4, 7);
  assert.deepEqual(a.playerHand.map((c) => c.id), b.playerHand.map((c) => c.id));
});
console.log(`\n${passed} checks passed`);
