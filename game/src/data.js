// SEALFALL data tables. Every advertised count is computed from these
// tables by buildPool()/counts() below, never typed by hand elsewhere:
// 4 inks x 8 ranks x 6 affixes = 192 seal cards, 12 rivals, 24 relics,
// 18 events (6 kinds x 3 tiers), 3 scrolls.

export const INKS = [
  { id: 'vermilion', name: 'Vermilion', glyph: '朱', color: '#c73e2e', dark: '#8f2418', beats: 'celadon' },
  { id: 'celadon', name: 'Celadon', glyph: '青', color: '#3e7d6b', dark: '#26584a', beats: 'ink' },
  { id: 'ink', name: 'Ink', glyph: '墨', color: '#2b2b33', dark: '#141419', beats: 'gold' },
  { id: 'gold', name: 'Gold', glyph: '金', color: '#b8860b', dark: '#7d5a06', beats: 'vermilion' },
];
export const inkById = Object.fromEntries(INKS.map((i) => [i.id, i]));
// Who counters a given ink (the ink whose `beats` points at it).
export const counterOf = (inkId) => INKS.find((i) => i.beats === inkId).id;

export const AFFIXES = [
  { id: 'swift', name: 'Swift', glyph: '疾', text: 'stamps first: +1 if the scroll is empty' },
  { id: 'heavy', name: 'Heavy', glyph: '重', text: '+2 seal power' },
  { id: 'guard', name: 'Guard', glyph: '守', text: 'this scroll cannot be countered' },
  { id: 'break', name: 'Break', glyph: '破', text: 'ignores the rival chain bonus' },
  { id: 'wet', name: 'Wet', glyph: '润', text: 'draw a card after stamping' },
  { id: 'dry', name: 'Dry', glyph: '干', text: 'rival discards their read card' },
];

const RANK_GLYPHS = ['一', '二', '三', '四', '五', '六', '七', '八'];
export const RANKS = RANK_GLYPHS.map((glyph, i) => ({ rank: i + 1, glyph }));

// The full 192-card pool, generated: every ink x rank x affix once.
export function buildPool() {
  const pool = [];
  for (const ink of INKS)
    for (const { rank, glyph } of RANKS)
      for (const affix of AFFIXES)
        pool.push({
          id: `${ink.id}-${rank}-${affix.id}`,
          ink: ink.id, rank, rankGlyph: glyph,
          affix: affix.id,
          name: `${ink.name} ${rank} · ${affix.name}`,
        });
  return pool;
}

// 12 named seal masters. Each favours an ink, reads your last stamp with
// a personal line, leans on one affix, and grows tougher down the ladder.
export const RIVALS = [
  { name: 'Master Luo', glyph: '罗', ink: 'celadon', affix: 'guard', life: 18, skill: 0.35, line: 'Your vermilion is still wet. I stamp over it.' },
  { name: 'Auntie Fen', glyph: '芬', ink: 'vermilion', affix: 'wet', life: 19, skill: 0.4, line: 'Stamp again, child. The paper remembers.' },
  { name: 'Old Bian', glyph: '卞', ink: 'ink', affix: 'heavy', life: 20, skill: 0.45, line: 'One heavy seal outweighs three pretty ones.' },
  { name: 'Sister Qiao', glyph: '乔', ink: 'gold', affix: 'swift', life: 20, skill: 0.5, line: 'Gold first. Questions after.' },
  { name: 'Master Luo the Younger', glyph: '骆', ink: 'celadon', affix: 'break', life: 21, skill: 0.55, line: 'Father taught me to read. I read you.' },
  { name: 'Widow Sang', glyph: '桑', ink: 'ink', affix: 'dry', life: 22, skill: 0.6, line: 'Dry ink, dry eyes. Stamp, then weep.' },
  { name: 'Captain Hu', glyph: '胡', ink: 'vermilion', affix: 'heavy', life: 22, skill: 0.65, line: 'A seal is an order. Obey or bleed paper.' },
  { name: 'Nun Jingci', glyph: '静', ink: 'gold', affix: 'guard', life: 23, skill: 0.7, line: 'Still water counters every colour.' },
  { name: 'The Twins Yu', glyph: '瑜', ink: 'celadon', affix: 'swift', life: 24, skill: 0.75, line: 'Two hands, one seal. Keep up.' },
  { name: 'Judge Yan', glyph: '阎', ink: 'ink', affix: 'break', life: 25, skill: 0.8, line: 'Every chain is a confession. I break confessions.' },
  { name: 'Empress Dowager Ci', glyph: '慈', ink: 'gold', affix: 'wet', life: 26, skill: 0.85, line: 'The court stamps in gold. Kneel in vermilion.' },
  { name: 'The First Carver', glyph: '始', ink: 'vermilion', affix: 'dry', life: 28, skill: 0.92, line: 'I carved the first seal. Yours is a copy.' },
];

// 24 relics: two spoils per rival, simple numeric boons that stack.
export const RELICS = RIVALS.flatMap((rival, i) => [
  { id: `relic-${i}-a`, name: `${rival.name.split(' ').pop()}'s Inkstone`, glyph: '砚', text: '+1 power to every stamp', kind: 'power', amount: 1 },
  { id: `relic-${i}-b`, name: `${rival.name.split(' ').pop()}'s Paperweight`, glyph: '镇', text: '+3 paper life at duel start', kind: 'life', amount: 3 },
]);

// 18 events: 6 kinds x 3 tiers, drawn between duels on the campaign road.
const EVENT_KINDS = [
  { id: 'rain', name: 'Rain on the Scrolls', text: 'Wet seals everywhere: draw 2 extra cards next duel', kind: 'draw', base: 1 },
  { id: 'market', name: 'Seal Market', text: 'A carver sharpens your stamps: +power next duel', kind: 'power', base: 1 },
  { id: 'temple', name: 'Paper Temple', text: 'Rest among blank scrolls: restore paper life', kind: 'heal', base: 3 },
  { id: 'thief', name: 'Ink Thief', text: 'A thief smudges your best seal: lose paper life', kind: 'hurt', base: 2 },
  { id: 'festival', name: 'Vermilion Festival', text: 'The crowd loves a chain: chain bonus up next duel', kind: 'chain', base: 1 },
  { id: 'archive', name: 'Burned Archive', text: 'Ash teaches counterplay: hint shows two lines', kind: 'hint', base: 1 },
];
export const EVENTS = EVENT_KINDS.flatMap((k) =>
  [1, 2, 3].map((tier) => ({
    id: `${k.id}-${tier}`, name: `${k.name} ${'I'.repeat(tier)}`,
    text: k.text, kind: k.kind, amount: k.base * tier, tier,
  })),
);

export const SCROLLS = [
  { id: 'heaven', name: 'Heaven', glyph: '天' },
  { id: 'earth', name: 'Earth', glyph: '地' },
  { id: 'human', name: 'Human', glyph: '人' },
];

export function counts() {
  return {
    cards: buildPool().length,
    inks: INKS.length,
    affixes: AFFIXES.length,
    rivals: RIVALS.length,
    relics: RELICS.length,
    events: EVENTS.length,
    scrolls: SCROLLS.length,
  };
}

export const SCALE_STRIP = (() => {
  const c = counts();
  return `${c.cards} SEAL CARDS · ${c.inks} INKS · ${c.scrolls} SCROLLS · ${c.rivals} RIVALS · ${c.relics} RELICS · ${c.events} EVENTS`;
})();

export const TITLE_LINE = (() => {
  const c = counts();
  return `SEALFALL: a vermilion-seal card duel on three scrolls — ${c.cards} seal cards, ${c.inks} countering inks, chain-stamp combos, ${c.rivals} named seal masters who read your last stamp, ${c.relics} relics, ${c.events} events`;
})();
