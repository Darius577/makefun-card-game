// SEALFALL renderer + input. Canvas 1280x800, rice-paper and seal-paste
// palette: vermilion 朱, celadon 青, ink 墨, gold 金 on warm paper.
// Screens: menu (title + scale badges + ladder), duel (dense table),
// sealed (win + draft a relic), cracked (loss). ?shot=table|menu|win|lose
// renders a seeded still for screenshots; ?seed=N reseeds a duel.
import { AFFIXES, EVENTS, INKS, RELICS, RIVALS, SCALE_STRIP, TITLE_LINE, counts, inkById } from './data.js';
import { bestHint, intentLine, newDuel, playerStamp, scrollTotals, stampPower } from './engine.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

const PAPER = '#f3e9d2', PAPER2 = '#e9dcc0', INKC = '#26221c', FADE = '#6d6250';
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'Verdana, Geneva, sans-serif';

let screen = 'menu';
let rivalIndex = 0;
let duel = null;
let selected = 0; // hand index
let relicsWon = [];
let eventNote = '';
let boons = {};
let flash = null; // {x,y,text,color,until}
let buttons = [];

function startDuel(index) {
  rivalIndex = index;
  duel = newDuel(index, seed, boons);
  selected = 0;
  screen = 'duel';
}

// A seeded mid-game table for the cover screenshot: several exchanges in,
// both lives dented, chains on the scrolls, log and intent live.
function shotTable() {
  startDuel(4); // Master Luo the Younger
  const script = [[0, 0], [1, 1], [2, 2], [0, 0], [1, 2]];
  for (const [hand, scroll] of script) {
    if (duel.playerHand[hand]) playerStamp(duel, duel.playerHand[hand], scroll);
  }
  // top both hands back up so the cover shows a full table mid-duel
  while (duel.playerHand.length < 5) duel.playerHand.push(duel.deck.pop());
  while (duel.rivalHand.length < 5) duel.rivalHand.push(duel.deck.pop());
  // guarantee every scroll carries seals in the cover still
  duel.scrolls.forEach((scroll) => {
    if (!scroll.player.length) {
      const card = duel.deck.pop();
      scroll.player.push({ card, power: stampPower(card, scroll, 'player').power });
    }
    if (!scroll.rival.length) {
      const card = duel.deck.pop();
      scroll.rival.push({ card, power: stampPower(card, scroll, 'rival').power });
    }
  });
  duel.playerLife = 14;
  duel.rivalLife = 17;
  selected = 0;
  // freeze the chain moment on the cover: the last exchange chained on Heaven
  flash = { x: 377, y: 418, text: 'CHAIN x2! 连印', color: '#c73e2e', until: Infinity };
}

const shot = params.get('shot');
if (shot === 'table') shotTable();
else if (shot === 'win') { startDuel(4); duel.rivalLife = 0; duel.over = 'win'; screen = 'sealed'; relicsWon = [RELICS[0], RELICS[3]]; }
else if (shot === 'lose') { startDuel(4); duel.playerLife = 0; duel.over = 'lose'; screen = 'cracked'; }
else if (shot === 'menu') screen = 'menu';

// ---------- drawing helpers ----------
function rect(x, y, w, h, fill, stroke, lw = 1) {
  ctx.beginPath(); ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function text(str, x, y, size, color = INKC, font = SANS, align = 'left', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(str, x, y, maxW, size, color = INKC, lh = size + 5, font = SANS) {
  const words = str.split(' ');
  let line = '', yy = y;
  ctx.font = `${size}px ${font}`;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(line, x, yy, size, color, font); line = word; yy += lh;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(line, x, yy, size, color, font);
  return yy + lh;
}
function paperBg() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PAPER); g.addColorStop(1, PAPER2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // fibre flecks + faint giant watermark glyph
  ctx.fillStyle = 'rgba(120,90,40,0.08)';
  for (let i = 0; i < 140; i++) {
    const x = (i * 173) % W, y = (i * 269) % H;
    ctx.fillRect(x, y, 9, 1.4);
  }
  ctx.fillStyle = 'rgba(199,62,46,0.05)';
  ctx.font = `520px ${SERIF}`; ctx.textAlign = 'center';
  ctx.fillText('印', W - 180, 620);
  rect(8, 8, W - 16, H - 16, null, 'rgba(38,34,28,0.55)', 2);
  rect(14, 14, W - 28, H - 28, null, 'rgba(199,62,46,0.5)', 1);
}
function scaleStrip() {
  rect(0, H - 44, W, 44, '#26221c');
  text(SCALE_STRIP, W / 2, H - 16, 19, '#f3e9d2', SANS, 'center', 'bold');
}
// One seal card: paste-red (or ink-coloured) square seal with white glyph,
// rank big and readable, affix tag, name under.
function drawCard(card, x, y, w, h, opts = {}) {
  const ink = inkById[card.ink];
  ctx.save();
  if (opts.lift) { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; }
  rect(x, y, w, h, '#fdf8ec', opts.selected ? '#c73e2e' : ink.dark, opts.selected ? 4 : 2);
  ctx.restore();
  rect(x + 5, y + 5, w - 10, h * 0.52, ink.color);
  // carved-chip corners on the seal face
  ctx.fillStyle = 'rgba(253,248,236,0.85)';
  ctx.fillRect(x + 5, y + 5, 7, 5); ctx.fillRect(x + w - 14, y + h * 0.52 - 2, 9, 5);
  text(ink.glyph, x + w / 2, y + h * 0.42, Math.min(44, w * 0.5), '#fdf8ec', SERIF, 'center', 'bold');
  text(String(card.rank), x + 9, y + 24, 22, '#fdf8ec', SANS, 'left', 'bold');
  text(card.rankGlyph, x + w - 9, y + 24, 18, '#fdf8ec', SERIF, 'right');
  const affix = AFFIXES.find((a) => a.id === card.affix);
  if (w >= 80) {
    text(`${affix.glyph} ${affix.name}`, x + w / 2, y + h * 0.52 + 20, 13, ink.dark, SANS, 'center', 'bold');
    text(`${ink.name} ${card.rank}`, x + w / 2, y + h - 8, 12, FADE, SANS, 'center');
  } else {
    text(`${affix.glyph}${affix.name}`, x + 5, y + h - 6, 10, ink.dark, SANS, 'left', 'bold');
  }
  if (opts.power != null) {
    ctx.beginPath(); ctx.arc(x + w - 4, y + h - 4, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#26221c'; ctx.fill();
    text(String(opts.power), x + w - 4, y + h + 2, 15, '#f3e9d2', SANS, 'center', 'bold');
  }
}
function button(x, y, w, h, label, action, fill = '#c73e2e') {
  rect(x, y, w, h, fill, '#26221c', 2);
  text(label, x + w / 2, y + h / 2 + 7, 18, '#fdf8ec', SANS, 'center', 'bold');
  buttons.push({ x, y, w, h, action });
}
function counterWheel(cx, cy, r) {
  text('FOUR INKS COUNTER', cx, cy - r - 34, 12, FADE, SANS, 'center', 'bold');
  INKS.forEach((ink, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    rect(x - 21, y - 21, 42, 42, ink.color, '#26221c', 1.5);
    text(ink.glyph, x, y + 9, 24, '#fdf8ec', SERIF, 'center', 'bold');
    const a2 = a + Math.PI / 4;
    text('›', cx + Math.cos(a2) * r, cy + Math.sin(a2) * r + 7, 22, '#c73e2e', SANS, 'center', 'bold');
  });
  text('朱›青›墨›金›朱  counter = x1.5', cx, cy + r + 34, 12.5, INKC, SANS, 'center');
}

// ---------- screens ----------
function drawMenu() {
  paperBg();
  const c = counts();
  text('SEALFALL', 70, 128, 84, '#26221c', SERIF, 'left', 'bold');
  rect(74, 146, 120, 54, '#c73e2e');
  text('落印', 134, 188, 40, '#fdf8ec', SERIF, 'center', 'bold');
  wrap('A vermilion-seal card duel on three rice-paper scrolls. Stamp glyph cards onto Heaven, Earth and Human; overlapping seals chain, four inks counter each other, and every rival reads your last stamp before answering.',
    220, 168, 560, 17, INKC, 24, SERIF);
  // total-volume badges: the second glance after the cover table
  const badges = [
    [`${c.cards}`, 'SEAL CARDS'], [`${c.rivals}`, 'SEAL MASTERS'],
    [`${c.relics}`, 'RELICS'], [`${c.events}`, 'EVENTS'],
    [`${c.inks}`, 'COUNTERING INKS'], [`${c.scrolls}`, 'SCROLLS'],
  ];
  badges.forEach(([n, label], i) => {
    const x = 70 + i * 128, y = 232;
    rect(x, y, 116, 78, '#fdf8ec', '#26221c', 2);
    rect(x, y, 116, 8, INKS[i % 4].color);
    text(n, x + 58, y + 48, 36, '#26221c', SERIF, 'center', 'bold');
    text(label, x + 58, y + 68, 11, FADE, SANS, 'center', 'bold');
  });
  text('HOW TO PLAY', 70, 356, 15, '#c73e2e', SANS, 'left', 'bold');
  const rules = [
    '1 · Click a card (or 1–5), then click a scroll (or Q / W / E) to stamp it.',
    '2 · Counter ink beats the rival’s last stamp on that scroll: power x1.5.',
    '3 · CHAIN SEAL: same ink again on a scroll doubles; higher rank stacks +3.',
    '4 · Hands empty → each scroll tears the loser’s paper by the difference.',
    '5 · Tear a master’s paper life to zero, draft a relic, climb all 12.',
  ];
  rules.forEach((r, i) => text(r, 70, 386 + i * 27, 15.5, INKC));
  text('SIX SEAL AFFIXES', 70, 548, 15, '#c73e2e', SANS, 'left', 'bold');
  AFFIXES.forEach((a, i) => {
    const x = 70 + (i % 2) * 400, y = 566 + Math.floor(i / 2) * 30;
    text(`${a.glyph} ${a.name} — ${a.text}`, x, y, 13, INKC);
  });
  // campaign ladder, right rail
  rect(880, 70, 330, 560, 'rgba(253,248,236,0.75)', '#26221c', 2);
  text('THE LADDER OF SEALS', 1045, 104, 16, '#c73e2e', SANS, 'center', 'bold');
  RIVALS.forEach((r, i) => {
    const y = 138 + i * 41;
    const ink = inkById[r.ink];
    rect(902, y - 24, 34, 34, ink.color);
    text(r.glyph, 919, y, 20, '#fdf8ec', SERIF, 'center', 'bold');
    text(`${i + 1}. ${r.name}`, 946, y - 6, 15, i < rivalIndex ? FADE : INKC, SANS, 'left', i === rivalIndex ? 'bold' : '');
    text(`${ink.name} · paper ${r.life}`, 946, y + 12, 11.5, FADE);
  });
  button(70, 648, 330, 56, `▶  CHALLENGE ${RIVALS[rivalIndex].name.toUpperCase()}`, () => startDuel(rivalIndex));
  text('Enter also starts · M mutes · the rival reads your last stamp — bait the counter, then chain.', 430, 682, 13, FADE);
  scaleStrip();
}

function drawDuel() {
  paperBg();
  const d = duel, rival = d.rival;
  // header: rival, paper lives, round
  rect(24, 22, 62, 62, inkById[rival.ink].color, '#26221c', 2);
  text(rival.glyph, 55, 68, 38, '#fdf8ec', SERIF, 'center', 'bold');
  text('SEALFALL 落印 — stamp, chain, counter: every rival reads your last seal', 100, 30, 14, '#c73e2e', SANS, 'left', 'bold');
  text(`${rival.name} · 印师${rival.glyph}`, 100, 60, 26, INKC, SERIF, 'left', 'bold');
  text(`favours ${inkById[rival.ink].name} ${inkById[rival.ink].glyph} · signature ${rival.affix} · "${rival.line}"`, 100, 82, 13, FADE);
  const lifeBar = (x, y, label, life, max, color) => {
    text(label, x, y, 13, FADE, SANS, 'left', 'bold');
    rect(x, y + 6, 190, 16, '#d8c9a6', '#26221c', 1);
    rect(x, y + 6, 190 * Math.min(1, Math.max(0, life) / max), 16, color);
    text(`${life}`, x + 198, y + 20, 17, INKC, SANS, 'left', 'bold');
  };
  lifeBar(760, 34, 'RIVAL PAPER 敌纸寿', d.rivalLife, rival.life, '#c73e2e');
  lifeBar(1010, 34, 'YOUR PAPER 纸寿', d.playerLife, 30, '#3e7d6b');
  text(`Round ${d.round} · Duel ${rivalIndex + 1}/12 · deck ${d.deck.length}`, 760, 84, 13, FADE);

  // left rail: intent, wheel, chain rules, relics
  rect(24, 100, 216, 452, 'rgba(253,248,236,0.8)', '#26221c', 1.5);
  rect(24, 100, 216, 104, 'rgba(199,62,46,0.13)', '#c73e2e', 2.5);
  text('⚠ INTENT 预告', 38, 128, 15, '#c73e2e', SANS, 'left', 'bold');
  wrap(intentLine(d), 38, 150, 190, 13.5, INKC, 18);
  counterWheel(132, 330, 46);
  text('CHAIN SEAL 连印', 38, 452, 13, '#c73e2e', SANS, 'left', 'bold');
  wrap('Same ink again on a scroll: power x2. Higher rank too: Stacked +3. Guard 守 blocks counters; Break 破 breaks chains.',
    38, 472, 190, 12.5, INKC, 17);
  if (relicsWon.length) {
    text(`RELICS ${relicsWon.map((r) => r.glyph).join(' ')}`, 38, 540, 13, '#b8860b', SANS, 'left', 'bold');
  }
  if (eventNote) wrap(eventNote, 38, 528, 190, 11.5, FADE, 15);

  // rival hand (face up: you can read the answer coming)
  text(`${rival.name.toUpperCase()}’S HAND`, 268, 122, 12, FADE, SANS, 'left', 'bold');
  d.rivalHand.forEach((card, i) => drawCard(card, 268 + i * 82, 130, 72, 96));

  // three scrolls
  d.scrolls.forEach((scroll, si) => {
    const x = 268 + si * 232, y = 244, w = 218, h = 316;
    const t = scrollTotals(scroll);
    const diff = t.player - t.rival;
    rect(x, y, w, h, 'rgba(253,248,236,0.9)', diff > 0 ? '#b8860b' : diff < 0 ? '#c73e2e' : '#26221c', diff !== 0 ? 3.5 : 2);
    rect(x, y, w, 40, inkById[['vermilion', 'celadon', 'gold'][si]].dark);
    text(`${scroll.glyph} ${scroll.name.toUpperCase()}`, x + 12, y + 27, 16, '#fdf8ec', SANS, 'left', 'bold');
    text(`${t.player}–${t.rival}`, x + w - 12, y + 29, 22, '#fdf8ec', SANS, 'right', 'bold');
    if (diff !== 0) {
      const tag = diff > 0 ? `▲ YOU LEAD +${diff}` : `▼ RIVAL LEADS +${-diff}`;
      rect(x + w - 118, y + 44, 110, 20, diff > 0 ? '#b8860b' : '#c73e2e');
      text(tag, x + w - 63, y + 58, 11, '#fdf8ec', SANS, 'center', 'bold');
    }
    text('rival stamps', x + 12, y + 60, 11, FADE, SANS, 'left', 'bold');
    scroll.rival.forEach((s, i) => drawCard(s.card, x + 12 + (i % 3) * 66, y + 66 + Math.floor(i / 3) * 76, 58, 70, { power: s.power }));
    ctx.setLineDash([5, 4]); ctx.strokeStyle = '#b8a67e';
    ctx.beginPath(); ctx.moveTo(x + 8, y + 218); ctx.lineTo(x + w - 8, y + 218); ctx.stroke();
    ctx.setLineDash([]);
    text('your stamps ↓ stamp here', x + 12, y + 236, 11, '#3e7d6b', SANS, 'left', 'bold');
    scroll.player.forEach((s, i) => drawCard(s.card, x + 12 + (i % 3) * 66, y + 242 + Math.floor(i / 3) * 66, 58, 62, { power: s.power }));
    buttons.push({ x, y, w, h, action: () => stampSelected(si) });
  });

  // right rail: hint + battle log
  rect(972, 100, 284, 452, 'rgba(38,34,28,0.94)', '#26221c', 1.5);
  const hint = bestHint(d);
  text('✦ HINT SEARCH', 988, 128, 14, '#e8b64c', SANS, 'left', 'bold');
  if (hint) wrap(hint.text, 988, 150, 254, 13.5, '#f3e9d2', 18);
  text('BATTLE LOG 战报', 988, 216, 14, '#e8b64c', SANS, 'left', 'bold');
  let ly = 240;
  for (const line of d.log.slice(-7)) ly = wrap(line, 988, ly, 254, 12.5, '#e9dcc0', 17) + 4;

  // player hand
  text('YOUR HAND — pick a seal, then a scroll', 268, 584, 13, FADE, SANS, 'left', 'bold');
  d.playerHand.forEach((card, i) => {
    const x = 268 + i * 122, y = i === selected ? 592 : 604;
    drawCard(card, x, y, 108, 138, { selected: i === selected, lift: i === selected });
    text(String(i + 1), x + 54, y - 6, 13, FADE, SANS, 'center', 'bold');
    buttons.push({ x, y, w: 108, h: 138, action: () => { selected = i; beep(520); } });
  });
  if (flash && performance.now() < flash.until) {
    ctx.save();
    ctx.translate(flash.x, flash.y); ctx.rotate(-0.07);
    ctx.font = `bold 34px ${SERIF}`; ctx.textAlign = 'center';
    ctx.lineWidth = 7; ctx.strokeStyle = '#fdf8ec';
    ctx.strokeText(flash.text, 0, 0);
    ctx.fillStyle = flash.color; ctx.fillText(flash.text, 0, 0);
    ctx.restore();
  }
  scaleStrip();
}

function drawEnd(won) {
  paperBg();
  const rival = duel.rival;
  // the great seal
  ctx.save();
  ctx.translate(400, 330); ctx.rotate(won ? -0.06 : 0.09);
  rect(-150, -150, 300, 300, won ? '#c73e2e' : '#4a4238', '#26221c', 3);
  ctx.fillStyle = 'rgba(243,233,210,0.9)';
  ctx.fillRect(-150, -150, 34, 20); ctx.fillRect(104, 128, 46, 22);
  text(won ? '胜' : '负', 0, 78, 190, '#fdf8ec', SERIF, 'center', 'bold');
  ctx.restore();
  text(won ? 'SEALED!' : 'CRACKED', 400, 560, 52, won ? '#c73e2e' : '#4a4238', SERIF, 'center', 'bold');
  text(won
    ? `${rival.name}'s paper tore. Your seal holds the scroll.`
    : `${rival.name} read every stamp. Your paper tore first.`,
    400, 598, 16, INKC, SERIF, 'center');
  text(`Paper life — you ${duel.playerLife} · ${rival.name} ${duel.rivalLife} · rounds ${duel.round} · duel ${rivalIndex + 1}/12`,
    400, 628, 14, FADE, SANS, 'center');
  if (won) {
    text('DRAFT A RELIC — choose one spoil', 700, 150, 17, '#c73e2e', SANS, 'left', 'bold');
    const offers = [RELICS[rivalIndex * 2], RELICS[rivalIndex * 2 + 1], RELICS[(rivalIndex * 2 + 7) % RELICS.length]];
    offers.forEach((relic, i) => {
      const y = 176 + i * 118;
      rect(700, y, 500, 100, '#fdf8ec', '#b8860b', 2);
      rect(716, y + 16, 68, 68, '#b8860b');
      text(relic.glyph, 750, y + 64, 40, '#fdf8ec', SERIF, 'center', 'bold');
      text(relic.name, 800, y + 42, 19, INKC, SERIF, 'left', 'bold');
      text(relic.text, 800, y + 70, 14, FADE);
      buttons.push({ x: 700, y, w: 500, h: 100, action: () => takeRelic(relic) });
    });
    const next = RIVALS[rivalIndex + 1];
    text(next ? `Next: ${next.name} — "${next.line}"` : 'The ladder is yours. Every scroll bears your seal.',
      700, 556, 14, INKC, SERIF);
    button(700, 580, 340, 54, next ? `▶  NEXT DUEL: ${next.name.toUpperCase()}` : '▶  NEW CAMPAIGN',
      () => { if (next) { rollEvent(); startDuel(rivalIndex + 1); } else { rivalIndex = 0; relicsWon = []; boons = {}; screen = 'menu'; } });
  } else {
    text('THE SCROLLS REMEMBER', 700, 150, 17, '#c73e2e', SANS, 'left', 'bold');
    let ly = 182;
    for (const line of duel.log.slice(-8)) ly = wrap(line, 700, ly, 500, 13.5, INKC, 19) + 4;
    button(700, 580, 340, 54, '↻  REMATCH THIS MASTER', () => startDuel(rivalIndex));
    button(700, 648, 340, 48, 'BACK TO THE LADDER', () => { screen = 'menu'; }, '#3e7d6b');
  }
  scaleStrip();
}

function takeRelic(relic) {
  if (!relicsWon.includes(relic)) relicsWon.push(relic);
  boons[relic.kind] = (boons[relic.kind] ?? 0) + relic.amount;
  beep(880);
  eventNote = `Relic taken: ${relic.name} (${relic.text}).`;
}
function rollEvent() {
  const ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
  if (ev.kind === 'draw' || ev.kind === 'power' || ev.kind === 'chain') {
    boons[ev.kind] = (boons[ev.kind] ?? 0) + Math.min(1, ev.amount);
  }
  eventNote = `Event: ${ev.name} — ${ev.text}`;
}

function stampSelected(scrollIndex) {
  if (screen !== 'duel' || !duel || duel.over) return;
  const card = duel.playerHand[selected];
  if (!card) return;
  const before = duel.log.length;
  playerStamp(duel, card, scrollIndex);
  selected = Math.max(0, Math.min(selected, duel.playerHand.length - 1));
  const fresh = duel.log.slice(before).join(' ');
  if (fresh.includes('CHAIN')) flash = { x: 620, y: 300, text: 'CHAIN x2! 连印', color: '#c73e2e', until: performance.now() + 1400 };
  else if (fresh.includes('Counter')) flash = { x: 620, y: 300, text: 'COUNTER x1.5 克制', color: '#3e7d6b', until: performance.now() + 1400 };
  beep(fresh.includes('CHAIN') ? 990 : 660);
  if (duel.over === 'win') screen = 'sealed';
  if (duel.over === 'lose') screen = 'cracked';
}

// tiny WebAudio stamp thock; M mutes
let audio = null, muted = false;
function beep(freq) {
  if (muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; o.type = 'triangle';
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.2);
  } catch { /* silent paper */ }
}

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width;
  const y = (e.clientY - r.top) * H / r.height;
  // hand cards sit above scrolls: test buttons back-to-front
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.action(); return; }
  }
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'm') muted = !muted;
  if (screen === 'menu' && (k === 'enter' || k === ' ')) startDuel(rivalIndex);
  else if (screen === 'duel') {
    if (k >= '1' && k <= '9') selected = Math.min(Number(k) - 1, duel.playerHand.length - 1);
    if (k === 'q') stampSelected(0);
    if (k === 'w') stampSelected(1);
    if (k === 'e') stampSelected(2);
  } else if (k === 'enter') {
    if (screen === 'sealed' && rivalIndex + 1 < RIVALS.length) { rollEvent(); startDuel(rivalIndex + 1); }
    else if (screen === 'cracked') startDuel(rivalIndex);
  }
});

function frame() {
  buttons = [];
  if (screen === 'menu') drawMenu();
  else if (screen === 'duel') drawDuel();
  else drawEnd(screen === 'sealed');
  requestAnimationFrame(frame);
}
document.title = TITLE_LINE;
frame();
window.__shotReady = true;
window.__sealfall = { counts, get screen() { return screen; }, get duel() { return duel; } };
