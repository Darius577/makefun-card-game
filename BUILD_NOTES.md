# SEALFALL build notes

- Design fixed 2026-12-17 (seal-carving theme, three scrolls, four-ink
  counter wheel, chain-stamp combos, rivals who read your last stamp);
  built 2026-12-18 after the contest opened, per the brief.
- First screenshot is a dense mid-game table (named rival, both paper
  lives, three scroll scores, intent preview, counter wheel, chain
  rules, hint line, battle log, both hands, scale strip); the menu with
  total-volume badges is second; win (SEALED + relic draft) and loss
  (CRACKED) screens follow.
- Every advertised number is computed from the data tables
  (4 inks x 8 ranks x 6 affixes = 192 cards, 12 rivals, 24 relics,
  18 events) and checked by test.mjs; the scale strip is rendered from
  the same counts() on every screen.
- Engine is pure and DOM-free; tests play full duels against all
  12 rivals with the hint search and assert termination.
