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

/* =========================================================================
 * Shared SVG definitions
 *
 * The paper grain, edge shading and gloss overlays are defined once in a
 * hidden SVG injected into the document; every card SVG references them by
 * id. Keeping a single copy of the (relatively expensive) turbulence filter
 * avoids re-declaring it per card.
 * ========================================================================= */

function ensureSharedCardDefs() {
  if (document.getElementById('card-shared-defs')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'card-shared-defs';
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;';
  svg.innerHTML =
    `<defs>` +
      // Fine paper grain: fractal noise tinted a warm grey at very low alpha,
      // giving the stock a subtle printed-paper texture.
      `<filter id="paper-grain" x="0%" y="0%" width="100%" height="100%">` +
        `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11"/>` +
        `<feColorMatrix type="matrix" values="0 0 0 0 0.36  0 0 0 0 0.33  0 0 0 0 0.27  0 0 0 0.055 0"/>` +
      `</filter>` +
      // Soft darkening toward the card edge, suggesting a slightly domed,
      // thick card rather than a flat printed rectangle.
      `<radialGradient id="card-edge-shade" cx="0.5" cy="0.42" r="0.75">` +
        `<stop offset="0.6" stop-color="rgba(0,0,0,0)"/>` +
        `<stop offset="0.87" stop-color="rgba(0,0,0,0.04)"/>` +
        `<stop offset="1" stop-color="rgba(0,0,0,0.13)"/>` +
      `</radialGradient>` +
      // Diagonal gloss, like light raking across the card's finish.
      `<linearGradient id="card-sheen" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0" stop-color="rgba(255,255,255,0.14)"/>` +
        `<stop offset="0.32" stop-color="rgba(255,255,255,0.03)"/>` +
        `<stop offset="0.58" stop-color="rgba(255,255,255,0)"/>` +
      `</linearGradient>` +
      // Engraved hatching for the court robes: fine diagonal ink lines over a
      // flat colour, like old letterpress printing.
      `<pattern id="court-hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L0,3" stroke="rgba(0,0,0,0.45)" stroke-width="0.8"/></pattern>` +
      `<pattern id="court-hatch-light" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 L0,3" stroke="rgba(255,255,255,0.35)" stroke-width="0.7"/></pattern>` +
      // Clip so the grain filter never spills past the rounded corners.
      `<clipPath id="card-clip"><rect x="0" y="0" width="100" height="140" rx="7"/></clipPath>` +
    `</defs>`;
  document.body.appendChild(svg);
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
  ensureSharedCardDefs();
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

  // Realistic surface overlays: paper grain, then edge shading (domed-stock
  // look), then the gloss sheen on top of everything.
  parts.push(
    `<rect x="0" y="0" width="100" height="140" rx="7" clip-path="url(#card-clip)" filter="url(#paper-grain)"/>`,
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#card-edge-shade)"/>`,
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#card-sheen)"/>`
  );

  return `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">${parts.join('')}</svg>`;
}

/* =========================================================================
 * Court figures (Jack / Queen / King)
 *
 * English pattern: a single, full-length, single-orientation figure inside a
 * double-line frame — the classic layout of a Bicycle-style deck. The King
 * holds a scepter, the Queen a flower, the Jack a dart. Robes carry a fine
 * engraved hatch (shared defs) for an old-printed-deck feel.
 * ========================================================================= */

const GOLD = '#d4af37';
const GOLD_DARK = '#a8862f';
const SKIN = '#f4dfc3';
const SKIN_SHADE = '#e0c19c';
// English-pattern court palette: robe / mantle / trim / stem.
const COURT_RED = SUIT_COLORS.red;
const COURT_BLUE = '#2b4d8c';
const COURT_YELLOW = '#e8c341';
const COURT_GREEN = '#3f7d3f';

/**
 * English-pattern court figure: a single full-length figure, single
 * orientation, inside a double-line frame. Robe colour follows the suit
 * (red robes for hearts/diamonds, blue for spades/clubs), with an engraved
 * hatch over the robe for a letterpress feel.
 */
function renderCourtFigure(rank, suit, color) {
  const robe = isRedSuit(suit) ? COURT_RED : COURT_BLUE;
  const mantle = isRedSuit(suit) ? COURT_BLUE : COURT_RED;
  const ink = SUIT_COLORS.black;
  let s = '';

  // Double frame around the figure, like an English-pattern border.
  s += `<rect x="12" y="10" width="76" height="120" fill="none" stroke="${ink}" stroke-width="0.9"/>`;
  s += `<rect x="14.5" y="12.5" width="71" height="115" fill="none" stroke="${ink}" stroke-width="0.4"/>`;

  // Robe + engraved hatch overlay.
  s += `<path d="M50,36 C42,36 37,40 35,46 L30,108 L70,108 L65,46 C63,40 58,36 50,36 Z" fill="${robe}" stroke="${ink}" stroke-width="0.9"/>`;
  s += `<path d="M50,36 C42,36 37,40 35,46 L30,108 L70,108 L65,46 C63,40 58,36 50,36 Z" fill="url(#court-hatch)"/>`;
  // Yellow sleeve bands + contrasting mantle over the shoulders.
  s += `<path d="M35,46 C33,52 32,58 31.5,64 L40,60 C39,54 38,49 37.5,45 Z" fill="${COURT_YELLOW}" stroke="${ink}" stroke-width="0.6"/>`;
  s += `<path d="M65,46 C67,52 68,58 68.5,64 L60,60 C61,54 62,49 62.5,45 Z" fill="${COURT_YELLOW}" stroke="${ink}" stroke-width="0.6"/>`;
  s += `<path d="M42,38 C40,44 39,50 39,56 L50,52 L61,56 C61,50 60,44 58,38 Z" fill="${mantle}" stroke="${ink}" stroke-width="0.6"/>`;
  s += `<path d="M42,38 C40,44 39,50 39,56 L50,52 L61,56 C61,50 60,44 58,38 Z" fill="url(#court-hatch-light)"/>`;
  // Legs + feet.
  s += `<rect x="44" y="108" width="4" height="12" fill="${ink}"/><rect x="52" y="108" width="4" height="12" fill="${ink}"/>`;
  s += `<ellipse cx="45" cy="121" rx="4" ry="2" fill="${ink}"/><ellipse cx="55" cy="121" rx="4" ry="2" fill="${ink}"/>`;

  // Head + simple modelled face.
  s += `<ellipse cx="50" cy="27" rx="7" ry="7.6" fill="${SKIN}"/>`;
  s += `<ellipse cx="46.6" cy="29.2" rx="1.4" ry="0.9" fill="${SKIN_SHADE}" opacity="0.55"/>`;
  s += `<ellipse cx="53.4" cy="29.2" rx="1.4" ry="0.9" fill="${SKIN_SHADE}" opacity="0.55"/>`;
  s += `<circle cx="47.5" cy="26.5" r="0.8" fill="${ink}"/><circle cx="52.5" cy="26.5" r="0.8" fill="${ink}"/>`;
  s += `<path d="M47.8,30.3 Q50,31.8 52.2,30.3" fill="none" stroke="#b98d63" stroke-width="0.6" stroke-linecap="round"/>`;
  if (rank === 13) {
    // Temple curls + beard.
    s += `<circle cx="42.6" cy="25.5" r="1.9" fill="#ddd6c6"/>`;
    s += `<circle cx="57.4" cy="25.5" r="1.9" fill="#ddd6c6"/>`;
    s += `<path d="M43.5,29 C43.5,35 46,39 50,39 C54,39 56.5,35 56.5,29 C56.5,33 54,35 50,35 C46,35 43.5,33 43.5,29 Z" fill="#ece8de" stroke="${ink}" stroke-width="0.4"/>`;
    // Cross-topped crown with jewels.
    s += `<line x1="50" y1="12.4" x2="50" y2="15" stroke="${GOLD_DARK}" stroke-width="0.9"/>`;
    s += `<line x1="48.8" y1="13.6" x2="51.2" y2="13.6" stroke="${GOLD_DARK}" stroke-width="0.9"/>`;
    s += `<path d="M43,22 L44.6,16.6 L47.6,20.6 L50,15 L52.4,20.6 L55.4,16.6 L57,22 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.7" stroke-linejoin="round"/>`;
    s += `<rect x="43" y="21.6" width="14" height="2.8" rx="1.2" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.6"/>`;
    s += `<circle cx="50" cy="14.6" r="1.2" fill="${color}"/>`;
    s += `<circle cx="44.6" cy="16.6" r="0.9" fill="#3b6fb5"/><circle cx="55.4" cy="16.6" r="0.9" fill="#3b6fb5"/>`;
    // Scepter in the right hand.
    s += `<line x1="66" y1="42" x2="66" y2="104" stroke="${GOLD}" stroke-width="2.2"/>`;
    s += `<circle cx="66" cy="40" r="2.6" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.6"/>`;
  } else if (rank === 12) {
    // Pearl tiara with a central jewel.
    s += `<path d="M43,21 Q50,16.5 57,21" fill="none" stroke="${GOLD}" stroke-width="1.3" stroke-linecap="round"/>`;
    s += `<circle cx="44.6" cy="19.6" r="1" fill="#f3e9c8" stroke="${GOLD_DARK}" stroke-width="0.3"/>`;
    s += `<circle cx="47.6" cy="18.2" r="1" fill="#f3e9c8" stroke="${GOLD_DARK}" stroke-width="0.3"/>`;
    s += `<circle cx="52.4" cy="18.2" r="1" fill="#f3e9c8" stroke="${GOLD_DARK}" stroke-width="0.3"/>`;
    s += `<circle cx="55.4" cy="19.6" r="1" fill="#f3e9c8" stroke="${GOLD_DARK}" stroke-width="0.3"/>`;
    s += `<circle cx="50" cy="17.6" r="1.3" fill="${color}" stroke="${GOLD}" stroke-width="0.4"/>`;
    s += `<rect x="43" y="20.8" width="14" height="2.6" rx="1.1" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.5"/>`;
    // Flower in the left hand.
    s += `<line x1="33" y1="62" x2="36" y2="86" stroke="${COURT_GREEN}" stroke-width="1.4"/>`;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s += `<circle cx="${(33 + Math.cos(a) * 3.4).toFixed(1)}" cy="${(60 + Math.sin(a) * 3.4).toFixed(1)}" r="2.2" fill="${color}" stroke="${ink}" stroke-width="0.4"/>`;
    }
    s += `<circle cx="33" cy="60" r="1.8" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.4"/>`;
  } else {
    // Feathered cap with hair curls beneath.
    s += `<circle cx="42.8" cy="25.5" r="1.7" fill="#b98d63"/>`;
    s += `<circle cx="57.2" cy="25.5" r="1.7" fill="#b98d63"/>`;
    s += `<path d="M43,22 C43,18 46.5,16 50,16 C53.5,16 57,18 57,22 Z" fill="${color}" stroke="${ink}" stroke-width="0.7"/>`;
    s += `<rect x="43" y="21.6" width="14" height="2.4" rx="1" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.5"/>`;
    s += `<path d="M56,20.5 C60,17.5 64,16 66.5,16.5 C65,20 61,23 56.5,24 Z" fill="${COURT_YELLOW}" stroke="${GOLD_DARK}" stroke-width="0.5"/>`;
    s += `<path d="M57,22.2 Q61.5,19.4 65.5,16.8" fill="none" stroke="${GOLD_DARK}" stroke-width="0.45" opacity="0.8"/>`;
    // Dart in the left hand.
    s += `<line x1="34" y1="60" x2="22" y2="54" stroke="${ink}" stroke-width="1.2"/>`;
    s += `<path d="M22,54 L18,52 L20,56 Z" fill="${ink}"/>`;
  }

  // Suit emblem on the chest.
  s += renderSuit(suit, 50, 70, 11, '#fdfcf9');
  return s;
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
  ensureSharedCardDefs();
  const uid = ++backUid;
  const bgId = `backbg-${uid}`;
  const filId = `backfil-${uid}`;
  const vigId = `backvig-${uid}`;

  // Dense scrollwork tile: two interlocking petal lattices with gold dots,
  // evoking the fine guilloche pattern on premium card backs.
  const filigree =
    `<pattern id="${filId}" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<path d="M6.5,0 C10,3.2 10,9.8 6.5,13 C3,9.8 3,3.2 6.5,0 Z" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="0.7"/>` +
      `<path d="M0,6.5 C3.2,3 9.8,3 13,6.5 C9.8,10 3.2,10 0,6.5 Z" fill="none" stroke="rgba(212,175,55,0.13)" stroke-width="0.7"/>` +
      `<circle cx="6.5" cy="6.5" r="1" fill="rgba(212,175,55,0.22)"/>` +
    `</pattern>`;

  // Corner rosette: a small six-petal cream floret with a gold heart.
  let rosette = '<g>';
  for (const a of [0, 60, 120]) {
    rosette += `<ellipse cx="0" cy="0" rx="4.4" ry="1.6" fill="rgba(243,233,200,0.8)" transform="rotate(${a})"/>`;
  }
  rosette += `<circle cx="0" cy="0" r="1.5" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="0.4"/></g>`;

  // Laurel wreath arcs flanking the crown emblem inside the medallion.
  const wreath =
    `<path d="M50,86 C41,84 34.5,77 34,67 C34,61 36,56 39.5,52.5" fill="none" stroke="${GOLD}" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M50,86 C59,84 65.5,77 66,67 C66,61 64,56 60.5,52.5" fill="none" stroke="${GOLD}" stroke-width="1.1" stroke-linecap="round"/>`;
  let leaves = '';
  const leafSpots = [[36.2, 72], [35.2, 65], [36.5, 58.5], [40, 53.5], [63.8, 72], [64.8, 65], [63.5, 58.5], [60, 53.5]];
  for (const [lx, ly] of leafSpots) {
    leaves += `<ellipse cx="${lx}" cy="${ly}" rx="2.2" ry="1" fill="${GOLD}" opacity="0.8" transform="rotate(${lx < 50 ? -35 : 35} ${lx} ${ly})"/>`;
  }

  // Pearl ring around the medallion.
  let pearls = '';
  const pearlCount = 18;
  for (let i = 0; i < pearlCount; i++) {
    const a = (i / pearlCount) * Math.PI * 2;
    const px = 50 + Math.cos(a) * 21.5;
    const py = 70 + Math.sin(a) * 21.5;
    pearls += `<circle cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="1.25" fill="#f3e9c8" stroke="rgba(0,0,0,0.15)" stroke-width="0.3"/>`;
  }

  return (
    `<svg class="card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">` +
    `<defs>` +
      `<linearGradient id="${bgId}" x1="0" y1="0" x2="1" y2="1">` +
        `<stop offset="0" stop-color="#33619f"/>` +
        `<stop offset="0.5" stop-color="#1e4179"/>` +
        `<stop offset="1" stop-color="#142c56"/>` +
      `</linearGradient>` +
      `<radialGradient id="${vigId}" cx="0.5" cy="0.45" r="0.75">` +
        `<stop offset="0.6" stop-color="rgba(0,0,0,0)"/>` +
        `<stop offset="1" stop-color="rgba(0,0,0,0.38)"/>` +
      `</radialGradient>` +
      filigree +
    `</defs>` +
    // Cream card stock showing as a border around the printed blue panel.
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="#f4efe1"/>` +
    // Blue printed panel + scrollwork + vignette.
    `<rect x="4.5" y="4.5" width="91" height="131" rx="4.5" fill="url(#${bgId})"/>` +
    `<rect x="4.5" y="4.5" width="91" height="131" rx="4.5" fill="url(#${filId})"/>` +
    `<rect x="4.5" y="4.5" width="91" height="131" rx="4.5" fill="url(#${vigId})"/>` +
    // Gold + cream keylines framing the panel.
    `<rect x="4.5" y="4.5" width="91" height="131" rx="4.5" fill="none" stroke="${GOLD_DARK}" stroke-width="1"/>` +
    `<rect x="7.5" y="7.5" width="85" height="125" rx="3" fill="none" stroke="rgba(243,233,200,0.55)" stroke-width="0.7"/>` +
    // Corner rosettes.
    `<g transform="translate(13 13)">${rosette}</g>` +
    `<g transform="translate(87 13)">${rosette}</g>` +
    `<g transform="translate(13 127)">${rosette}</g>` +
    `<g transform="translate(87 127)">${rosette}</g>` +
    // Central medallion: cream ring, blue disc, pearls, laurel wreath, crown.
    `<circle cx="50" cy="70" r="27" fill="#f4efe1"/>` +
    `<circle cx="50" cy="70" r="24.5" fill="url(#${bgId})" stroke="${GOLD}" stroke-width="1"/>` +
    pearls +
    wreath + leaves +
    renderCrownEmblem() +
    // Paper grain, edge shading and gloss — same overlays as the faces.
    `<rect x="0" y="0" width="100" height="140" rx="7" clip-path="url(#card-clip)" filter="url(#paper-grain)"/>` +
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#card-edge-shade)"/>` +
    `<rect x="0" y="0" width="100" height="140" rx="7" fill="url(#card-sheen)"/>` +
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

  // A tiny, deterministic tilt (±0.5°) derived from the card id so dealt
  // cards don't look machine-perfect. Uses the individual CSS `rotate`
  // property, which composes with the inline `transform` used for layout.
  const num = parseInt(String(card.id).replace(/\D/g, ''), 10) || 0;
  const jitter = (((num * 37) % 11) - 5) * 0.1;
  el.style.rotate = `${jitter.toFixed(2)}deg`;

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