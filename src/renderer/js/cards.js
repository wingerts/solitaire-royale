/**
 * Card rendering utilities for the Solitaire Royale renderer.
 *
 * Card faces are bitmap artwork from the free "Playing Cards" set by Lanea
 * Zimmerman (CC-BY 4.0, https://opengameart.org/content/playing-cards),
 * bundled under `assets/cards/` as 500x726 PNGs. The card back remains a
 * procedural inline SVG (the set ships no back design). The art is embedded
 * in a `.card` div; CSS supplies the physical card (rounded corners, die-cut
 * bevel, gloss, per-card tilt).
 */

const SUIT_SYMBOLS = { hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663', spades: '\u2660' };
// Rank words used to map a card to its bundled PNG filename
// (ace_of_hearts.png, 7_of_clubs.png, king_of_spades.png, ...).
const RANK_NAMES = { 1: 'ace', 11: 'jack', 12: 'queen', 13: 'king' };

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

/**
 * Map a card to the path of its bundled PNG face artwork.
 */
function cardImageSrc(card) {
  const rankName = RANK_NAMES[card.rank] || String(card.rank);
  return `assets/cards/${rankName}_of_${card.suit}.png`;
}

/**
 * Build the markup for a face-up card: the bundled bitmap artwork scaled to
 * fill the `.card` box. CSS supplies the rounded corners, bevel and gloss.
 */
function renderCardFaceImage(card) {
  const label = `${RANK_NAMES[card.rank] || card.rank} of ${card.suit}`;
  return `<img class="card-img" src="${cardImageSrc(card)}" alt="${label}" draggable="false">`;
}

/* Gold palette shared by the ornate card-back ornament. */
const GOLD = '#d4af37';
const GOLD_DARK = '#a8862f';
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

  el.innerHTML = renderCardFaceImage(card);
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