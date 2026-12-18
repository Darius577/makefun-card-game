// SEALFALL engine: pure duel logic, no DOM. The renderer and the tests
// both drive this. Core loop: stamp one seal card onto one of three
// scrolls; the rival reads your last stamp and answers, favouring the
// countering ink. When both hands empty, each scroll's higher seal power
// tears the loser's paper by the difference.
import { AFFIXES, INKS, RIVALS, SCROLLS, buildPool, counterOf, inkById } from './data.js';

export function makeRng(seed = 7) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffled(pool, rng) {
  const deck = [...pool];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const affixOf = (card) => AFFIXES.find((a) => a.id === card.affix);

// Power of one stamp given the scroll it lands on and who stamped it.
// Counter: x1.5 when your ink beats the rival's last ink on that scroll
// (unless a Guard seal protects it). Chain: same ink as your own last
// stamp on the scroll doubles. Stacked: same ink, higher rank, +3.
export function stampPower(card, scroll, side, bonuses = {}) {
  const mine = scroll[side];
  const theirs = scroll[side === 'player' ? 'rival' : 'player'];
  const notes = [];
  let power = card.rank + (bonuses.power ?? 0);
  if (card.affix === 'heavy') { power += 2; notes.push('Heavy +2'); }
  if (card.affix === 'swift' && mine.length === 0 && theirs.length === 0) {
    power += 1; notes.push('Swift +1');
  }
  const lastMine = mine[mine.length - 1];
  const lastTheirs = theirs[theirs.length - 1];
  const guarded = theirs.some((s) => s.card.affix === 'guard');
  if (lastTheirs && inkById[card.ink].beats === lastTheirs.card.ink && !guarded) {
    power = Math.round(power * 1.5);
    notes.push(`Counter x1.5 (${inkById[card.ink].name} beats ${inkById[lastTheirs.card.ink].name})`);
  }
  const chainBroken = theirs.some((s) => s.card.affix === 'break');
  if (lastMine && lastMine.card.ink === card.ink && !chainBroken) {
    power *= 2;
    notes.push(`CHAIN x2${bonuses.chain ? ` +${bonuses.chain}` : ''}`);
    power += bonuses.chain ?? 0;
    if (card.rank > lastMine.card.rank) { power += 3; notes.push('Stacked Seal +3'); }
  }
  return { power, notes };
}

export function scrollTotals(scroll) {
  return {
    player: scroll.player.reduce((sum, s) => sum + s.power, 0),
    rival: scroll.rival.reduce((sum, s) => sum + s.power, 0),
  };
}

export function newDuel(rivalIndex = 0, seed = 7, boons = {}) {
  const rival = RIVALS[rivalIndex % RIVALS.length];
  const rng = makeRng(seed + rivalIndex * 131);
  const deck = shuffled(buildPool(), rng);
  const draw = (n) => deck.splice(0, n);
  return {
    rivalIndex, rival, rng, deck,
    playerLife: 24 + (boons.life ?? 0),
    rivalLife: rival.life,
    playerHand: draw(5 + (boons.draw ?? 0)),
    rivalHand: draw(5),
    scrolls: SCROLLS.map((s) => ({ ...s, player: [], rival: [] })),
    round: 1, turn: 0,
    lastPlayerStamp: null, lastRivalStamp: null,
    log: [`${rival.name} unrolls three scrolls. "${rival.line}"`],
    bonuses: { power: boons.power ?? 0, chain: boons.chain ?? 0 },
    over: null,
  };
}

// The rival reads your last stamp: with probability = skill it answers
// with the countering ink; otherwise it plays its favoured ink or its
// strongest card. It stamps the scroll it is losing most, or chains.
export function rivalChoose(state) {
  const { rival, rivalHand, lastPlayerStamp } = state;
  if (!rivalHand.length) return null;
  const readInk = lastPlayerStamp ? counterOf(lastPlayerStamp.ink) : rival.ink;
  const reads = state.rng() < rival.skill;
  const wanted = reads ? readInk : rival.ink;
  let card = rivalHand.filter((c) => c.ink === wanted)
    .sort((a, b) => b.rank - a.rank)[0]
    ?? [...rivalHand].sort((a, b) => b.rank - a.rank)[0];
  // Prefer the rival's signature affix when ranks are close.
  const signature = rivalHand.find((c) => c.affix === rival.affix && c.rank >= card.rank - 1);
  if (signature && state.rng() < 0.5) card = signature;
  let best = null;
  state.scrolls.forEach((scroll, i) => {
    const t = scrollTotals(scroll);
    const { power } = stampPower(card, scroll, 'rival');
    const score = power + Math.max(0, t.player - t.rival) * 0.4;
    if (!best || score > best.score) best = { card, scrollIndex: i, score, reads, readInk };
  });
  return best;
}

export function intentLine(state) {
  const { rival, lastPlayerStamp } = state;
  if (!lastPlayerStamp) {
    return `READS YOU: ${rival.name} opens in ${inkById[rival.ink].name} ${inkById[rival.ink].glyph} — counter it with ${inkById[counterOf(rival.ink)].name}.`;
  }
  const read = counterOf(lastPlayerStamp.ink);
  return `READS YOUR SEAL: you stamped ${inkById[lastPlayerStamp.ink].name} ${inkById[lastPlayerStamp.ink].glyph} — ${rival.name} brings ${inkById[read].name} ${inkById[read].glyph}.`;
}

// Hint search: try every hand card on every scroll, score by immediate
// power plus scroll swing, return the best line in words.
export function bestHint(state) {
  let best = null;
  for (const card of state.playerHand) {
    state.scrolls.forEach((scroll, i) => {
      const { power, notes } = stampPower(card, scroll, 'player', state.bonuses);
      const t = scrollTotals(scroll);
      const swing = (t.player + power) - t.rival;
      const score = power * 2 + swing;
      if (!best || score > best.score) best = { card, scrollIndex: i, power, notes, score };
    });
  }
  if (!best) return null;
  const scroll = state.scrolls[best.scrollIndex];
  return {
    ...best,
    text: `Hint: stamp ${best.card.name} on ${scroll.name} ${scroll.glyph} for ${best.power} power${best.notes.length ? ` (${best.notes.join(', ')})` : ''}.`,
  };
}

function applyStamp(state, side, card, scrollIndex) {
  const hand = side === 'player' ? state.playerHand : state.rivalHand;
  const at = hand.indexOf(card);
  if (at >= 0) hand.splice(at, 1);
  const scroll = state.scrolls[scrollIndex];
  const { power, notes } = stampPower(
    card, scroll, side, side === 'player' ? state.bonuses : {},
  );
  scroll[side].push({ card, power });
  const who = side === 'player' ? 'You stamp' : `${state.rival.name} stamps`;
  state.log.push(`${who} ${card.name} on ${scroll.name} ${scroll.glyph} = ${power}${notes.length ? ` · ${notes.join(' · ')}` : ''}`);
  if (side === 'player') state.lastPlayerStamp = card;
  else state.lastRivalStamp = card;
  if (card.affix === 'wet' && state.deck.length) {
    hand.push(state.deck.pop());
    state.log.push(`${side === 'player' ? 'Your' : 'Their'} Wet seal draws a card.`);
  }
  if (card.affix === 'dry') {
    const other = side === 'player' ? state.rivalHand : state.playerHand;
    if (other.length) {
      const lost = other.splice(Math.floor(state.rng() * other.length), 1)[0];
      state.log.push(`Dry seal: ${side === 'player' ? state.rival.name : 'you'} discard${side === 'player' ? 's' : ''} ${lost.name}.`);
    }
  }
  return power;
}

// One full exchange: player stamps, rival answers. When both hands are
// empty the scrolls resolve and a fresh round is dealt, unless a paper
// life has torn to zero.
export function playerStamp(state, card, scrollIndex) {
  if (state.over) return state;
  applyStamp(state, 'player', card, scrollIndex);
  state.turn += 1;
  const answer = rivalChoose(state);
  if (answer) applyStamp(state, 'rival', answer.card, answer.scrollIndex);
  // Wet/Dry seals can unbalance the hands: if you are out of seals the
  // rival stamps out the rest alone; if the rival is out, you play on.
  while (!state.playerHand.length && state.rivalHand.length) {
    const solo = rivalChoose(state);
    if (!solo) break;
    applyStamp(state, 'rival', solo.card, solo.scrollIndex);
  }
  if (!state.playerHand.length && !state.rivalHand.length) resolveRound(state);
  return state;
}

export function resolveRound(state) {
  for (const scroll of state.scrolls) {
    const t = scrollTotals(scroll);
    if (t.player > t.rival) {
      state.rivalLife -= t.player - t.rival;
      state.log.push(`${scroll.name} ${scroll.glyph} ${t.player}–${t.rival}: ${state.rival.name}'s paper tears ${t.player - t.rival}.`);
    } else if (t.rival > t.player) {
      state.playerLife -= t.rival - t.player;
      state.log.push(`${scroll.name} ${scroll.glyph} ${t.player}–${t.rival}: your paper tears ${t.rival - t.player}.`);
    } else {
      state.log.push(`${scroll.name} ${scroll.glyph} ${t.player}–${t.rival}: the scroll holds, untorn.`);
    }
    scroll.player = [];
    scroll.rival = [];
  }
  if (state.rivalLife <= 0) { state.over = 'win'; state.rivalLife = 0; }
  else if (state.playerLife <= 0) { state.over = 'lose'; state.playerLife = 0; }
  else {
    state.round += 1;
    if (state.deck.length < 10) state.deck = shuffled(buildPool(), state.rng);
    state.playerHand = state.deck.splice(0, 5);
    state.rivalHand = state.deck.splice(0, 5);
    state.log.push(`Round ${state.round}: fresh seals, fresh paper.`);
  }
  return state;
}

export { INKS, SCROLLS };
