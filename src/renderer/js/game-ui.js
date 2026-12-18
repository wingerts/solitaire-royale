/**
 * Game UI - renders the board and handles user interactions.
 */

class GameUI {
  constructor() {
    this.state = null;
    this.selectedCard = null;
    this.isAnimating = false;
    
    this.stockPile = document.getElementById('stock-pile');
    this.wastePile = document.getElementById('waste-pile');
    this.freecellRow = document.getElementById('freecell-row');
    this.columns = Array.from(document.querySelectorAll('.tableau-column'));
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    this.stockPile.addEventListener('click', () => this.onStockClick());
    
    document.querySelectorAll('.foundation-pile').forEach(el => {
      el.addEventListener('click', () => this.onPileClick('foundation', parseInt(el.dataset.foundation)));
    });
    
    document.querySelectorAll('.freecell-pile').forEach(el => {
      el.addEventListener('click', () => this.onPileClick('freecell', parseInt(el.dataset.freecell)));
    });
    
    this.columns.forEach(col => {
      col.addEventListener('click', (e) => {
        if (e.target === col) this.onPileClick('tableau', parseInt(col.dataset.column));
      });
    });
    
    document.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  onKeyDown(e) {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    switch (e.key.toLowerCase()) {
      case 'n': window.app.newGame(); break;
      case 'u': case 'z': window.app.undo(); break;
      case 'h': window.app.hint(); break;
      case 'a': window.app.autoCollect(); break;
      case 'escape': this.clearSelection(); break;
      case 'd': this.onStockClick(); break;
    }
  }

  async onStockClick() {
    if (this.isAnimating) return;
    await window.app.draw();
  }

  async onPileClick(type, index) {
    if (this.isAnimating || !this.selectedCard) return;
    const from = this.selectedCard;
    this.clearSelection();
    await window.app.move(from, { type, pileIndex: index });
  }

  selectCard(source) {
    this.clearSelection();
    this.selectedCard = source;
    const el = document.querySelector(`[data-card-id="${source.cardId}"]`);
    if (el) el.classList.add('selected');
  }

  clearSelection() {
    document.querySelectorAll('.card.selected').forEach(el => el.classList.remove('selected'));
    this.selectedCard = null;
  }

  render(state) {
    this.state = state;
    this.renderStock();
    this.renderWaste();
    this.renderFoundations();
    this.renderFreeCells();
    this.renderTableau();
    this.updateStats();
    this.updateVariantUI();
  }

  renderStock() {
    const count = this.state.stock.length;
    this.stockPile.classList.toggle('empty', count === 0);
    let countEl = this.stockPile.querySelector('.stock-count');
    if (!countEl) {
      countEl = document.createElement('div');
      countEl.className = 'stock-count';
      countEl.style.cssText = 'position:absolute;bottom:-18px;left:50%;transform:translateX(-50%);font-size:11px;color:rgba(255,255,255,0.5);';
      this.stockPile.appendChild(countEl);
    }
    countEl.textContent = count > 0 ? `${count}` : '';
  }

  renderWaste() {
    this.wastePile.innerHTML = '';
    const waste = this.state.waste;
    if (waste.length === 0) return;
    const showCount = Math.min(3, waste.length);
    for (let i = waste.length - showCount; i < waste.length; i++) {
      const card = waste[i];
      const el = createCardElement(card);
      el.style.transform = `translateX(${(i - (waste.length - showCount)) * 16}px)`;
      el._cardData = card;
      if (i === waste.length - 1) {
        el.addEventListener('mousedown', (e) => this.onCardMouseDown(e, { type: 'waste', pileIndex: 0, cardId: card.id }));
        el.addEventListener('dblclick', () => this.onCardDblClick({ type: 'waste', pileIndex: 0, cardId: card.id }));
      }
      this.wastePile.appendChild(el);
    }
  }

  renderFoundations() {
    const suits = ['spades', 'hearts', 'diamonds', 'clubs'];
    document.querySelectorAll('.foundation-pile').forEach((el, i) => {
      const pile = this.state.foundations[i] || [];
      el.classList.toggle('has-cards', pile.length > 0);
      el.dataset.suit = suits[i];
      el.querySelectorAll('.card').forEach(c => c.remove());
      if (pile.length > 0) {
        const card = pile[pile.length - 1];
        const cardEl = createCardElement(card);
        cardEl._cardData = card;
        cardEl.addEventListener('mousedown', (e) => this.onCardMouseDown(e, { type: 'foundation', pileIndex: i, cardId: card.id }));
        el.appendChild(cardEl);
      }
    });
  }

  renderFreeCells() {
    const isFreeCell = this.state.variant === 'freecell';
    this.freecellRow.classList.toggle('hidden', !isFreeCell);
    if (!isFreeCell) return;
    const freeCells = this.state.freeCells || [null, null, null, null];
    document.querySelectorAll('.freecell-pile').forEach((el, i) => {
      el.querySelectorAll('.card').forEach(c => c.remove());
      const card = freeCells[i];
      if (card) {
        const cardEl = createCardElement(card);
        cardEl._cardData = card;
        cardEl.addEventListener('mousedown', (e) => this.onCardMouseDown(e, { type: 'freecell', pileIndex: i, cardId: card.id }));
        el.appendChild(cardEl);
      }
    });
  }

  renderTableau() {
    const numColumns = this.state.tableau.length;
    this.columns.forEach((col, i) => col.classList.toggle('hidden', i >= numColumns));
    this.state.tableau.forEach((pile, colIdx) => {
      const colEl = this.columns[colIdx];
      colEl.querySelectorAll('.card').forEach(c => c.remove());
      colEl.classList.toggle('empty-slot', pile.length === 0);
      const faceUpFlags = pile.map(c => c.faceUp);
      pile.forEach((card, cardIdx) => {
        const el = createCardElement(card);
        el.style.transform = `translateY(${getCardOffset(cardIdx, faceUpFlags)}px)`;
        el.style.zIndex = String(cardIdx + 1);
        el._cardData = card;
        if (card.faceUp) {
          el.addEventListener('mousedown', (e) => this.onCardMouseDown(e, { type: 'tableau', pileIndex: colIdx, cardIndex: cardIdx, cardId: card.id }));
          el.addEventListener('dblclick', () => this.onCardDblClick({ type: 'tableau', pileIndex: colIdx, cardIndex: cardIdx, cardId: card.id }));
        }
        colEl.appendChild(el);
      });
    });
  }

  updateStats() {
    document.getElementById('score-display').textContent = this.state.score || 0;
    document.getElementById('moves-display').textContent = this.state.moves || 0;
    const time = this.state.timeElapsed || 0;
    document.getElementById('time-display').textContent = `${Math.floor(time / 60)}:${(time % 60).toString().padStart(2, '0')}`;
  }

  updateVariantUI() {
    const names = { klondike: 'Klondike', spider: 'Spider', spiderette: 'Spiderette', freecell: 'FreeCell', golf: 'Golf', yukon: 'Yukon Suite' };
    document.getElementById('variant-name').textContent = names[this.state.variant] || this.state.variant;
  }

  // --- Drag and Drop ---

  onCardMouseDown(e, source) {
    if (this.isAnimating || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    if (this.selectedCard && this.selectedCard.type === source.type && this.selectedCard.pileIndex === source.pileIndex) {
      this.clearSelection();
      return;
    }

    this.selectCard(source);
    this.startDrag(e, source);
  }

  startDrag(e, source) {
    const startX = e.clientX;
    const startY = e.clientY;
    let isDragging = false;

    const cardEl = document.querySelector(`[data-card-id="${source.cardId}"]`);
    if (!cardEl) return;

    const cards = [cardEl];
    if (source.type === 'tableau' && source.cardIndex !== undefined) {
      const colEl = this.columns[source.pileIndex];
      const siblings = Array.from(colEl.querySelectorAll('.card'));
      for (let i = source.cardIndex + 1; i < siblings.length; i++) {
        cards.push(siblings[i]);
      }
    }

    const onMove = (moveE) => {
      const dx = moveE.clientX - startX;
      const dy = moveE.clientY - startY;

      if (!isDragging && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
        isDragging = true;
        cards.forEach(c => { c.classList.add('dragging'); c.style.transition = 'none'; });
      }

      if (isDragging) {
        cards.forEach(c => {
          const base = c.dataset.baseTransform || c.style.transform;
          c.dataset.baseTransform = base;
          c.style.transform = `${base} translate(${dx}px, ${dy}px)`;
        });
      }
    };

    const onUp = (upE) => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      cards.forEach(c => { c.classList.remove('dragging'); c.style.transition = ''; delete c.dataset.baseTransform; });

      if (isDragging) {
        const target = this.findDropTarget(upE.clientX, upE.clientY);
        if (target) {
          this.clearSelection();
          window.app.move(source, target);
        } else {
          this.render(this.state);
        }
      }
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  findDropTarget(x, y) {
    for (const el of document.querySelectorAll('.foundation-pile')) {
      const rect = el.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return { type: 'foundation', pileIndex: parseInt(el.dataset.foundation) };
      }
    }

    for (let i = 0; i < this.columns.length; i++) {
      const el = this.columns[i];
      if (el.classList.contains('hidden')) continue;
      const rect = el.getBoundingClientRect();
      if (x >= rect.left - 5 && x <= rect.right + 5 && y >= rect.top - 5 && y <= rect.bottom + 150) {
        return { type: 'tableau', pileIndex: i };
      }
    }

    if (!this.freecellRow.classList.contains('hidden')) {
      for (const el of document.querySelectorAll('.freecell-pile')) {
        const rect = el.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          return { type: 'freecell', pileIndex: parseInt(el.dataset.freecell) };
        }
      }
    }

    return null;
  }

  async onCardDblClick(source) {
    if (this.isAnimating) return;
    await window.app.move(source, { type: 'foundation', pileIndex: -1 });
  }

  showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2500);
  }

  showWinModal(state) {
    document.getElementById('win-score').textContent = state.score;
    document.getElementById('win-moves').textContent = state.moves;
    const mins = Math.floor(state.timeElapsed / 60);
    const secs = state.timeElapsed % 60;
    document.getElementById('win-time').textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    document.getElementById('win-modal').classList.remove('hidden');
  }
}