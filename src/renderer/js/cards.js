/**
 * Card rendering utilities for the Solitaire Royale renderer.
 *
 * Cards are drawn as inline SVG so they stay crisp at any size and can carry
 * detailed, realistic artwork: vector suit pips, authentic pip layouts,
 * stylized court figures, and an ornate card back. The SVG is embedded in a
 * `.card` div; CSS handles the physical card (rounded corners, shadow, gloss).
 */

const SUIT_SYMBOLS = { hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663', spades: '\u2660' };
const RANK_DISPLAY = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K' };
const FIGURE_NAMES = { 11: 'JACK', 12: 'QUEEN', 13: 'KING' };

// Suit ink colors — a deep, slightly warm red and a soft black, like real ink.
const SUIT_COLORS = {
  red: '#c8102e',
  black: '#1b1b1f'
};

function isRedSuit(suit) {
  return suit === 'hearts' || suit === 'diamonds';
}

/**
 * Check if card `lower` (the moving card) can be stacked on top of card
 * `upper` (the card already in the pile) in a descending alternating-color
 * sequence. Mirrors the engine's canStackOnSequence so the renderer can
 * decide which cards form a valid movable run without importing engine code.
 */
function canStackOnSequence(lower, upper) {
  if (!lower.faceUp || !upper.faceUp) return false;
  return upper.rank === lower.rank + 1 && isRedSuit(lower.suit) !== isRedSuit(upper.suit);
}

/**
 * Get the visual offset for cards in a tableau column.
 * Face-down cards get a smaller offset than face-up cards.
 */
function getCardOffset(index, faceUpCards) {
  const FACE_DOWN_OFFSET = 8;
  const FACE_UP_OFFSET = 22;
  let offset = 0;
  for (let i = 0; i < index; i++) {
    offset += faceUpCards[i] ? FACE_UP_OFFSET : FACE_DOWN_OFFSET;
  }
  return offset;
}

/* =========================================================================
 * Suit artwork
 * Each suit is drawn inside a 100x100 box centered on (50,50). renderSuit()
 * scales/translates/rotates it into place.
 * ========================================================================= */

// Path data for the three single-path suits (designed in a 100x100 box).
const SUIT_PATHS = {
  hearts:
    'M50,88 C47,85 21,66 14.5,45 C10,30 17,15 30.5,12.5 C40,10.5 47,15.5 50,22 ' +
    'C53,15.5 60,10.5 69.5,12.5 C83,15 90,30 85.5,45 C79,66 53,85 50,88 Z',
  diamonds:
    'M50,6 C53.5,17 60,29.5 67,40.5 C71.5,47.5 76,50 76,50 ' +
    'C76,50 71.5,52.5 67,59.5 C60,70.5 53.5,83 50,94 ' +
    'C46.5,83 40,70.5 33,59.5 C28.5,52.5 24,50 24,50 ' +
    'C24,50 28.5,47.5 33,40.5 C40,29.5 46.5,17 50,6 Z',
  spades:
    'M50,9 C50,9 24,32 17,50 C12.5,62 19,72 28.5,72 C35.5,72 41,68 44,63 ' +
    'C43.5,73 40,81.5 32.5,86.5 L67.5,86.5 C60,81.5 56.5,73 56,63 ' +
    'C59,68 64.5,72 71.5,72 C81,72 87.5,62 83,50 C76,32 50,9 50,9 Z'
};

/**
 * Return an SVG group string drawing `suit` centered at (cx, cy) with the
 * given pixel size and ink color. `rot` rotates the pip (bottom-half pips on
 * real cards are turned 180 degrees).
 */
function renderSuit(suit, cx, cy, size, color, rot = 0) {
  const s = size / 100;
  const transform = `translate(${cx} ${cy}) rotate(${rot}) scale(${s}) translate(-50 -50)`;
  let inner;
  if (suit === 'clubs') {
    // Club = three discs plus a flared stem.
    inner =
      `<circle cx="50" cy="27" r="17.5" fill="${color}"/>` +
      `<circle cx="29" cy="53" r="17.5" fill="${color}"/>` +
      `<circle cx="71" cy="53" r="17.5" fill="${color}"/>` +
      `<path d="M50,46 C49,61 45,73.5 36.5,81.5 L63.5,81.5 C55,73.5 51,61 50,46 Z" fill="${color}"/>`;
  } else {
    inner = `<path d="${SUIT_PATHS[suit]}" fill="${color}"/>`;
  }
  return `<g transform="${transform}">${inner}</g>`;
}

/* =========================================================================
 * Pip layouts for number cards (2-10), in the 100x140 card viewBox.
 * Coordinates are pip centers. Pips below the midline (y > 70) are drawn
 * rotated 180 degrees, exactly like a real deck.
 * ========================================================================= */

const PIP_LAYOUTS = {
  2: [[50, 34], [50, 106]],
  3: [[50, 34], [50, 70], [50, 106]],
  4: [[34, 34], [66, 34], [34, 106], [66, 106]],
  5: [[34, 34], [66, 34], [50, 70], [34, 106], [66, 106]],
  6: [[34, 34], [66, 34], [34, 70], [66, 70], [34, 106], [66, 106]],
  7: [[34, 34], [66, 34], [50, 52], [34, 70], [66, 70], [34, 106], [66, 106]],
  8: [[34, 34], [66, 34], [50, 52], [34, 70], [66, 70], [50, 88], [34, 106], [66, 106]],
  9: [[34, 34], [66, 34], [34, 58], [66, 58], [50, 70], [34, 82], [66, 82], [34, 106], [66, 106]],
  10: [[34, 34], [66, 34], [50, 46], [34, 58], [66, 58], [34, 82], [66, 82], [50, 94], [34, 106], [66, 106]]
};

/**
 * Render the corner index (rank glyph + small suit) for the top-left corner.
 * The bottom-right index is the same group rotated 180 degrees about center.
 */
function renderIndex(rankStr, suit, color) {
  return (
    `<text x="10.5" y="17.5" font-family="Georgia, 'Times New Roman', serif" font-size="15" ` +
    `font-weight="700" fill="${color}" text-anchor="middle">${rankStr}</text>` +
    renderSuit(suit, 10.5, 26.5, 11, color)
  );
}

/**
 * Build the full SVG markup for a face-up card.
 */
let svgUid = 0;
function renderCardFaceSVG(card) {
  const color = isRedSuit(card.suit) ? SUIT_COLORS.red : SUIT_COLORS.black;
  const rankStr = RANK_DISPLAY[card.rank];
  // Unique gradient id per card so duplicate ids never appear in the document.
  const paperId = `paper-${card.id || ++svgUid}`;
  const parts = [];

  // Card stock: warm white with a soft top-left lighting gradient.
  parts.push(
    `<defs>` +
      `<linearGradient id="${paperId}" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0" stop-color="#ffffff"/>` +
        `<stop offset="0.55" stop-color="#fbfaf7"/>` +
        `<stop offset="1" stop-color="#f1efe9"/>` +
      `</linearGradient>` +
    `</defs>` +
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#${paperId})"/>` +
    // Faint inner frame, like the trim line on a real card.
    `<rect x="2.5" y="2.5" width="95" height="135" rx="5" fill="none" stroke="rgba(0,0,0,0.07)" stroke-width="1"/>`
  );

  // Corner indices (top-left and rotated bottom-right).
  parts.push(`<g>${renderIndex(rankStr, card.suit, color)}</g>`);
  parts.push(`<g transform="rotate(180 50 70)">${renderIndex(rankStr, card.suit, color)}</g>`);

  // Center artwork.
  if (card.rank === 1) {
    // Ace: one large ornate pip with a subtle decorative ring.
    parts.push(`<circle cx="50" cy="70" r="26" fill="none" stroke="${color}" stroke-opacity="0.18" stroke-width="1.5"/>`);
    parts.push(renderSuit(card.suit, 50, 70, 42, color));
  } else if (card.rank >= 11) {
    parts.push(renderCourtFigure(card.rank, card.suit, color));
  } else {
    const pips = PIP_LAYOUTS[card.rank] || [];
    const size = card.rank >= 9 ? 15 : 17;
    for (const [x, y] of pips) {
      const rot = y > 70 ? 180 : 0;
      parts.push(renderSuit(card.suit, x, y, size, color, rot));
    }
  }

  return `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">${parts.join('')}</svg>`;
}

/* =========================================================================
 * Court figures (Jack / Queen / King)
 *
 * Drawn as a two-way (mirrored) bust, exactly like a real palace card: the
 * same figure appears upright in the top half and inverted in the bottom half
 * so the card reads correctly from either end. The bust is authored once in a
 * 100x44 local box (y=0 at the crown, y=44 at the centre line) and stamped
 * twice.
 * ========================================================================= */

const GOLD = '#d4af37';
const GOLD_DARK = '#a8862f';
const SKIN = '#f4dfc3';
const SKIN_SHADE = '#e0c19c';

/** Headwear + face + robe for one rank, in the 100x44 local box. */
function renderCourtBust(rank, suit, color) {
  const isKing = rank === 13;
  const isQueen = rank === 12;
  let s = '';

  // Torso: a slim robe that widens gently to the centre line (kept narrow so
  // the mirrored halves read as two figures, not one blob).
  s += `<path d="M50,25 C45,25 41.5,27 40,31 L36.5,44 L63.5,44 L60,31 C58.5,27 55,25 50,25 Z" fill="${color}"/>`;
  // Centre-panel highlight.
  s += `<path d="M50,25 C47,25 44.5,26.4 43.5,29 L41.5,44 L58.5,44 L56.5,29 C55.5,26.4 53,25 50,25 Z" fill="rgba(255,255,255,0.10)"/>`;
  // Gold trim down the front of the robe.
  s += `<line x1="50" y1="30" x2="50" y2="44" stroke="${GOLD}" stroke-width="1" opacity="0.7"/>`;

  // Neck.
  s += `<rect x="47" y="17" width="6" height="7" rx="2.5" fill="${SKIN_SHADE}"/>`;

  // Elizabethan ruff: a frilled white collar — the classic court-card cue.
  s += `<ellipse cx="50" cy="24.5" rx="12.5" ry="4.6" fill="#fdfdfb" stroke="${GOLD_DARK}" stroke-width="0.6"/>`;
  s += `<path d="M38.5,25.5 Q40.5,27.6 42.5,25.5 Q44.5,27.6 46.5,25.5 Q48.5,27.6 50.5,25.5 Q52.5,27.6 54.5,25.5 Q56.5,27.6 58.5,25.5 Q60.5,27.6 61.5,25.5" fill="none" stroke="rgba(0,0,0,0.16)" stroke-width="0.6"/>`;

  // Head (larger so the figure reads at small size) + simple face.
  s += `<ellipse cx="50" cy="13" rx="8.4" ry="9" fill="${SKIN}"/>`;
  s += `<ellipse cx="46.8" cy="12.5" rx="1" ry="1.3" fill="#5a4632"/>`;
  s += `<ellipse cx="53.2" cy="12.5" rx="1" ry="1.3" fill="#5a4632"/>`;
  s += `<path d="M47,17 Q50,18.6 53,17" fill="none" stroke="#b98d63" stroke-width="0.9" stroke-linecap="round"/>`;

  if (isKing) {
    // Beard framing the jaw.
    s += `<path d="M42.5,14 C42.5,21 45.5,25 50,25 C54.5,25 57.5,21 57.5,14 C57.5,19 54.5,21.5 50,21.5 C45.5,21.5 42.5,19 42.5,14 Z" fill="#ece8de"/>`;
    // Tall royal crown: points + band + jewels.
    s += `<path d="M40,9 L41.6,1.8 L45.6,7 L50,0.8 L54.4,7 L58.4,1.8 L60,9 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.7" stroke-linejoin="round"/>`;
    s += `<rect x="40" y="8.4" width="20" height="3.6" rx="1.4" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.7"/>`;
    s += `<circle cx="50" cy="0.8" r="1.5" fill="${color}"/>`;
    s += `<circle cx="41.6" cy="1.8" r="1.2" fill="#3b6fb5"/>`;
    s += `<circle cx="58.4" cy="1.8" r="1.2" fill="#3b6fb5"/>`;
    s += `<circle cx="45" cy="10.2" r="1" fill="#c8102e"/><circle cx="50" cy="10.2" r="1" fill="#3b6fb5"/><circle cx="55" cy="10.2" r="1" fill="#c8102e"/>`;
  } else if (isQueen) {
    // Veil falling behind the shoulders.
    s += `<path d="M40,7 C36.5,12 34.5,19 34.5,26 L43,21.5 C42,16 41.5,11 42,7 Z" fill="${color}" opacity="0.5"/>`;
    s += `<path d="M60,7 C63.5,12 65.5,19 65.5,26 L57,21.5 C58,16 58.5,11 58,7 Z" fill="${color}" opacity="0.5"/>`;
    // Tiara.
    s += `<path d="M41.5,8.6 L43.4,3 L46.6,7.2 L50,2 L53.4,7.2 L56.6,3 L58.5,8.6 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.7" stroke-linejoin="round"/>`;
    s += `<rect x="41.5" y="8.2" width="17" height="3.2" rx="1.3" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.7"/>`;
    s += `<circle cx="50" cy="2" r="1.4" fill="${color}"/>`;
    s += `<circle cx="43.4" cy="3" r="1.1" fill="#3b6fb5"/><circle cx="56.6" cy="3" r="1.1" fill="#3b6fb5"/>`;
  } else {
    // Jack: soft cap with a feather.
    s += `<path d="M40.5,9 C40.5,3.8 44.6,1 50,1 C55.4,1 59.5,3.8 59.5,9 Z" fill="${color}"/>`;
    s += `<rect x="40.5" y="8.6" width="19" height="2.6" rx="1.2" fill="${GOLD}"/>`;
    s += `<path d="M58.5,7.5 C62.5,3.8 66.5,1.8 69,2.4 C67.4,6 63,9.2 58.8,10.4 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.5"/>`;
  }

  // Suit emblem on the chest.
  s += renderSuit(suit, 50, 37, 12, '#fdfdfb');

  return s;
}

/** Stamp the bust upright (top half) and inverted (bottom half). */
function renderCourtFigure(rank, suit, color) {
  const bust = renderCourtBust(rank, suit, color);
  const upper = `<g transform="translate(0 26)">${bust}</g>`;
  const lower = `<g transform="rotate(180 50 70)">${upper}</g>`;
  // Centre divider line, like the seam on a real court card.
  const divider = `<line x1="14" y1="70" x2="86" y2="70" stroke="rgba(0,0,0,0.12)" stroke-width="0.8"/>`;
  return upper + lower + divider;
}

/* =========================================================================
 * Card back
 *
 * An original ornate design in the classic premium style: a deep blue field
 * with a fine gold lattice, a cream double border, corner flourishes, and a
 * central gold medallion ringed with pearls. (Inspired by the traditional
 * blue-backed deck aesthetic rather than reproducing any branded artwork.)
 * ========================================================================= */

let backUid = 0;
function renderCardBackSVG() {
  const uid = ++backUid;
  const bgId = `backbg-${uid}`;
  const latId = `backlat-${uid}`;
  const vigId = `backvig-${uid}`;

  // Pearl ring around the medallion.
  let pearls = '';
  const pearlCount = 16;
  for (let i = 0; i < pearlCount; i++) {
    const a = (i / pearlCount) * Math.PI * 2;
    const px = 50 + Math.cos(a) * 24;
    const py = 70 + Math.sin(a) * 24;
    pearls += `<circle cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="1.4" fill="#f3e9c8"/>`;
  }

  // Corner flourish (a small scroll), stamped in all four corners.
  const flourish =
    `<path d="M0,10 C6,10 10,6 10,0 C10,4 12,7 16,8 C11,9 8,12 7,16 C6,12 4,10 0,10 Z" ` +
    `fill="${GOLD}" opacity="0.85"/>`;

  return (
    `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">` +
    `<defs>` +
      `<linearGradient id="${bgId}" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0" stop-color="#2e5aa8"/>` +
        `<stop offset="0.5" stop-color="#1d3f7d"/>` +
        `<stop offset="1" stop-color="#152e5c"/>` +
      `</linearGradient>` +
      `<radialGradient id="${vigId}" cx="0.5" cy="0.45" r="0.75">` +
        `<stop offset="0.6" stop-color="rgba(0,0,0,0)"/>` +
        `<stop offset="1" stop-color="rgba(0,0,0,0.35)"/>` +
      `</radialGradient>` +
      `<pattern id="${latId}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
        `<path d="M0,0 L0,9 M0,0 L9,0" stroke="rgba(212,175,55,0.16)" stroke-width="0.7"/>` +
      `</pattern>` +
    `</defs>` +
    // Blue field + lattice + vignette.
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#${bgId})"/>` +
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#${latId})"/>` +
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#${vigId})"/>` +
    // Cream double border.
    `<rect x="4" y="4" width="92" height="132" rx="5" fill="none" stroke="#f3e9c8" stroke-width="2"/>` +
    `<rect x="7.5" y="7.5" width="85" height="125" rx="3.5" fill="none" stroke="${GOLD}" stroke-width="0.8" opacity="0.8"/>` +
    // Corner flourishes.
    `<g transform="translate(10 10)">${flourish}</g>` +
    `<g transform="translate(90 10) scale(-1 1)">${flourish}</g>` +
    `<g transform="translate(10 130) scale(1 -1)">${flourish}</g>` +
    `<g transform="translate(90 130) scale(-1 -1)">${flourish}</g>` +
    // Central medallion: pearl ring + inner disc + crown emblem.
    `<circle cx="50" cy="70" r="27" fill="#16336a" stroke="${GOLD}" stroke-width="1.2"/>` +
    pearls +
    `<circle cx="50" cy="70" r="19" fill="#1d3f7d" stroke="#f3e9c8" stroke-width="0.8"/>` +
    renderCrownEmblem() +
    `</svg>`
  );
}

/** Ornate gold crown emblem centred at (50,70), sized to sit inside the medallion. */
function renderCrownEmblem() {
  let s = '';
  // Crown body: band with three peaks, drawn around (50,70).
  s += `<path d="M38,76 L39.5,62 L45,70 L50,60 L55,70 L60.5,62 L62,76 Z" ` +
       `fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.8" stroke-linejoin="round"/>`;
  s += `<rect x="38" y="75" width="24" height="4.5" rx="1.6" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.8"/>`;
  // Jewels.
  s += `<circle cx="50" cy="60" r="1.6" fill="#c8102e"/>`;
  s += `<circle cx="39.5" cy="62" r="1.3" fill="#3b6fb5"/>`;
  s += `<circle cx="60.5" cy="62" r="1.3" fill="#3b6fb5"/>`;
  s += `<circle cx="44" cy="77.2" r="1" fill="#c8102e"/>`;
  s += `<circle cx="50" cy="77.2" r="1" fill="#3b6fb5"/>`;
  s += `<circle cx="56" cy="77.2" r="1" fill="#c8102e"/>`;
  return s;
}

/**
 * Create a card DOM element.
 */
function createCardElement(card, options = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.cardId = card.id;
  el.dataset.suit = card.suit;
  el.dataset.rank = card.rank;

  if (!card.faceUp) {
    el.innerHTML = renderCardBackSVG();
    el.classList.add('face-down');
    return el;
  }

  const colorClass = isRedSuit(card.suit) ? 'card-red' : 'card-black';
  el.classList.add(colorClass);
  if (card.rank >= 11) el.classList.add('card-face-card');

  el.innerHTML = renderCardFaceSVG(card);
  return el;
}

/**
 * Create an empty pile placeholder element.
 */
function createPilePlaceholder(type, suit) {
  const el = document.createElement('div');
  el.className = 'pile-placeholder';
  if (suit) {
    el.textContent = SUIT_SYMBOLS[suit] || '';
    el.style.color = isRedSuit(suit) ? 'rgba(200,50,50,0.3)' : 'rgba(255,255,255,0.2)';
  }
  return el;
}