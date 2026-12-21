/**
 * Main application - coordinates settings, game state, and UI.
 */

class SolitaireApp {
  constructor() {
    this.ui = new GameUI();
    this.settings = null;
    this.timerInterval = null;
    this.setupModals();
    this.setupButtons();
  }

  async init() {
    this.settings = await window.solitaireAPI.getSettings();
    this.applySettings(this.settings);
    this.showVersion();
    await this.newGame();
    this.startTimer();
  }

  /** Show the app version (package.json, via the main process) in the top bar. */
  showVersion() {
    window.solitaireAPI.getVersion()
      .then((v) => {
        document.getElementById('version-display').textContent = `v${v}`;
      })
      .catch(() => { /* leave the slot empty if the version is unavailable */ });
  }

  applySettings(settings) {
    document.body.className = '';
    document.body.classList.add(`theme-${settings.theme || 'green'}`);
    const speedMap = { slow: 0.5, normal: 1, fast: 2 };
    document.body.classList.add(`anim-${settings.animationSpeed || 'normal'}`);
    animations.setSpeed(speedMap[settings.animationSpeed] || 1);
  }

  setupButtons() {
    document.getElementById('btn-new-game').addEventListener('click', () => this.newGame());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-hint').addEventListener('click', () => this.hint());
    document.getElementById('btn-auto').addEventListener('click', () => this.autoCollect());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-save-settings').addEventListener('click', () => this.saveSettings());
    document.getElementById('btn-play-again').addEventListener('click', () => {
      document.getElementById('win-modal').classList.add('hidden');
      this.newGame();
    });
  }

  setupModals() {
    document.getElementById('settings-modal').addEventListener('click', (e) => {
      if (e.target.id === 'settings-modal') this.closeSettings();
    });
  }

  openSettings() {
    document.getElementById('setting-variant').value = this.settings.variant;
    document.getElementById('setting-draw').value = String(this.settings.drawMode);
    document.getElementById('setting-theme').value = this.settings.theme;
    document.getElementById('setting-animation').value = this.settings.animationSpeed;
    document.getElementById('setting-timer').checked = this.settings.timerEnabled;
    document.getElementById('setting-sound').checked = this.settings.soundEnabled;
    document.getElementById('setting-autocollect').checked = this.settings.autoCollect;
    document.getElementById('setting-scoring').checked = this.settings.scoringMode === 'standard';
    document.getElementById('settings-modal').classList.remove('hidden');
  }

  closeSettings() {
    document.getElementById('settings-modal').classList.add('hidden');
  }

  async saveSettings() {
    const newSettings = {
      variant: document.getElementById('setting-variant').value,
      drawMode: parseInt(document.getElementById('setting-draw').value),
      theme: document.getElementById('setting-theme').value,
      animationSpeed: document.getElementById('setting-animation').value,
      timerEnabled: document.getElementById('setting-timer').checked,
      soundEnabled: document.getElementById('setting-sound').checked,
      autoCollect: document.getElementById('setting-autocollect').checked,
      scoringMode: document.getElementById('setting-scoring').checked ? 'standard' : 'none'
    };
    this.settings = await window.solitaireAPI.setSettings(newSettings);
    this.applySettings(this.settings);
    this.closeSettings();
    await this.newGame();
  }

  async newGame() {
    const state = await window.solitaireAPI.newGame(this.settings);
    this.ui.render(state);
    document.getElementById('win-modal').classList.add('hidden');
  }

  async move(from, to) {
    if (to.pileIndex === -1) {
      // Double-click: try each foundation. Variants without foundations
      // (Spider/Spiderette) have nowhere to send the card.
      if ((this.ui.state.foundations || []).length === 0) {
        this.ui.showToast('No valid foundation move');
        return;
      }
      for (let i = 0; i < 4; i++) {
        const result = await window.solitaireAPI.move(from, { type: 'foundation', pileIndex: i });
        if (result.success) {
          await this.flyToFoundation(from.cardId, i);
          this.ui.render(result.state);
          if (result.won) this.onWin(result.state);
          return;
        }
      }
      this.ui.showToast('No valid foundation move');
      return;
    }

    const result = await window.solitaireAPI.move(from, to);
    if (result.success) {
      this.ui.render(result.state);
      if (result.won) this.onWin(result.state);
    } else if (result.message) {
      this.ui.showToast(result.message);
    }
  }

  async draw() {
    const result = await window.solitaireAPI.draw();
    if (result.success) {
      this.ui.render(result.state);
      if (this.settings.autoCollect) {
        await this.runAutoCollect();
      }
    }
  }

  async undo() {
    const result = await window.solitaireAPI.undo();
    if (result.success) {
      this.ui.render(result.state);
    } else {
      this.ui.showToast('Nothing to undo');
    }
  }

  async hint() {
    const hint = await window.solitaireAPI.hint();
    if (hint) {
      this.ui.showToast('Hint available');
      if (hint.from.type === 'tableau') {
        const col = document.querySelectorAll('.tableau-column')[hint.from.pileIndex];
        const cards = col.querySelectorAll('.card');
        const idx = hint.from.cardIndex !== undefined ? hint.from.cardIndex : cards.length - 1;
        if (cards[idx]) {
          cards[idx].classList.add('hint');
          setTimeout(() => cards[idx].classList.remove('hint'), 2000);
        }
      }
    } else {
      this.ui.showToast('No moves available');
    }
  }

  async autoCollect() {
    if (this.ui.isAnimating) return;
    const moved = await this.runAutoCollect();
    if (moved > 0) {
      this.ui.showToast(`Moved ${moved} card(s) to foundations`);
    } else {
      this.ui.showToast('No cards to auto-collect');
    }
  }

  /**
   * Collect cards to the foundations one at a time so every move can be
   * animated as a flight. Follows the engine's auto-collect order (waste top
   * first, then face-up tableau tops left to right) and lets the engine
   * validate each move, so variants without foundations (Spider) collect
   * nothing. Renders and handles the win check after each card.
   */
  async runAutoCollect() {
    this.ui.isAnimating = true;
    let moved = 0;
    try {
      let progress = true;
      while (progress) {
        progress = false;
        for (const source of this.autoCollectSources()) {
          for (let i = 0; i < 4; i++) {
            const result = await window.solitaireAPI.move(source.from, { type: 'foundation', pileIndex: i });
            if (!result.success) continue;
            moved++;
            progress = true;
            await this.flyToFoundation(source.cardId, i);
            this.ui.render(result.state);
            if (result.won) {
              this.onWin(result.state);
              return moved;
            }
            await animations.delay(60);
            break;
          }
          if (progress) break;
        }
      }
    } finally {
      this.ui.isAnimating = false;
    }
    return moved;
  }

  /** Top cards auto-collect considers: the waste top, then face-up tableau tops. */
  autoCollectSources() {
    const state = this.ui.state;
    if (!state || (state.foundations || []).length === 0) return [];
    const sources = [];
    if (state.waste.length > 0) {
      const card = state.waste[state.waste.length - 1];
      sources.push({ from: { type: 'waste', pileIndex: 0 }, cardId: card.id });
    }
    state.tableau.forEach((pile, col) => {
      if (pile.length === 0) return;
      const card = pile[pile.length - 1];
      if (!card.faceUp) return;
      sources.push({ from: { type: 'tableau', pileIndex: col, cardIndex: pile.length - 1 }, cardId: card.id });
    });
    return sources;
  }

  /**
   * Fly the card with `cardId` from wherever it currently sits on the board
   * to foundation slot `foundationIndex`. Blocks input for the duration so
   * the board can't be mutated mid-flight.
   */
  async flyToFoundation(cardId, foundationIndex) {
    const srcEl = document.querySelector(`[data-card-id="${cardId}"]`);
    const destEl = document.querySelector(`.foundation-pile[data-foundation="${foundationIndex}"]`);
    if (!srcEl || !destEl) return;
    this.ui.isAnimating = true;
    try {
      await animations.flyCloneTo(srcEl, destEl.getBoundingClientRect());
    } finally {
      this.ui.isAnimating = false;
    }
  }

  onWin(state) {
    this.ui.showWinModal(state);
    this.stopTimer();
  }

  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(async () => {
      const state = await window.solitaireAPI.tick();
      if (state && !state.isWon) {
        document.getElementById('time-display').textContent =
          `${Math.floor(state.timeElapsed / 60)}:${(state.timeElapsed % 60).toString().padStart(2, '0')}`;
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new SolitaireApp();
  window.app.init();
});