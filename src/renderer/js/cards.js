/**
 * Card rendering utilities for the Solitaire Royale renderer.
 * Creates DOM elements for cards with realistic styling.
 */

const SUIT_SYMBOLS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
const RANK_DISPLAY = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K' };
const FIGURE_NAMES = { 11: 'JACK', 12: 'QUEEN', 13: 'KING' };
const FIGURE_EMOJI = { 11: '🃏', 12: '👸', 13: '🤴' };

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
 * Create a card DOM element.
 */
function createCardElement(card, options = {}) {
  const el = document.createElement('div');
  el.className = 'card';
  el.dataset.cardId = card.id;
  el.dataset.suit = card.suit;
  el.dataset.rank = card.rank;

  if (!card.faceUp) {
    el.innerHTML = '<div class="card-back"></div>';
    el.classList.add('face-down');
    return el;
  }

  const colorClass = isRedSuit(card.suit) ? 'card-red' : 'card-black';
  el.classList.add(colorClass);

  const rankStr = RANK_DISPLAY[card.rank];
  const suitStr = SUIT_SYMBOLS[card.suit];
  const isFaceCard = card.rank >= 11;

  if (isFaceCard) {
    el.classList.add('card-face-card');
  }

  const centerContent = isFaceCard
    ? `${FIGURE_EMOJI[card.rank] || suitStr}`
    : suitStr;

  el.innerHTML = `
    <div class="card-face">
      <div class="card-corner card-corner-top">
        <span class="card-rank">${rankStr}</span>
        <span class="card-suit-small">${suitStr}</span>
      </div>
      <div class="card-center" data-figure="${FIGURE_NAMES[card.rank] || ''}">${centerContent}</div>
      <div class="card-corner card-corner-bottom">
        <span class="card-rank">${rankStr}</span>
        <span class="card-suit-small">${suitStr}</span>
      </div>
    </div>
  `;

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