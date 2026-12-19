/**
 * Yukon Suite - Klondike-like with overlapping columns.
 */

import { GameEngine, MoveSource, MoveTarget, Move, MoveResult } from './engine';
import { Card, Rank, UserSettings } from './types';
import { canPlaceOnFoundation, canStackOnSequence, isValidRun } from './deck';

export class YukonEngine extends GameEngine {
  constructor(settings: Partial<UserSettings> = {}) {
    super({ ...settings, variant: 'yukon' });
  }

  protected deal(deck: Card[]): void {
    this.state.tableau = [];
    this.state.stock = [];

    let deckIndex = 0;
    for (let col = 0; col < 7; col++) {
      const pile: Card[] = [];
      for (let row = 0; row < 4; row++) {
        pile.push({ ...deck[deckIndex++], faceUp: true });
      }
      this.state.tableau.push(pile);
    }

    this.state.stock = deck.slice(deckIndex).map(c => ({ ...c, faceUp: false }));
    this.state.foundations = [[], [], [], []];
  }

  drawFromStock(): MoveResult {
    if (this.state.stock.length === 0) {
      if (this.state.waste.length === 0) {
        return { success: false, message: 'No cards left' };
      }
      this.saveSnapshot();
      this.state.stock = this.state.waste.reverse().map(c => ({ ...c, faceUp: false }));
      this.state.waste = [];
      this.state.moves++;
      return { success: true };
    }

    this.saveSnapshot();
    const card = this.state.stock.pop()!;
    card.faceUp = true;
    this.state.waste.push(card);
    this.state.moves++;
    return { success: true };
  }

  move(from: MoveSource, to: MoveTarget): MoveResult {
    if (this.state.isWon) {
      return { success: false, message: 'Game already won' };
    }

    const sourceCards = this.getMoveCards(from);
    if (!sourceCards || sourceCards.length === 0) {
      return { success: false, message: 'Invalid source' };
    }

    // Only enforce the run check when moving multiple cards. A single card is
    // always movable on its own, even if it sits under face-down cards.
    if (sourceCards.length > 1 && from.type === 'tableau' && !isValidRun(sourceCards, false)) {
      return { success: false, message: 'Invalid sequence' };
    }

    if (to.type === 'foundation') {
      if (sourceCards.length > 1) {
        return { success: false, message: 'Only single cards to foundations' };
      }
      const foundation = this.state.foundations[to.pileIndex];
      if (!foundation || !canPlaceOnFoundation(sourceCards[0], foundation)) {
        return { success: false, message: 'Cannot place on foundation' };
      }
      this.saveSnapshot();
      this.removeCardsFromSource(from, 1);
      foundation.push({ ...sourceCards[0], faceUp: true });
      this.state.moves++;
      this.addScore(10);
      const won = this.checkWin();
      return { success: true, won };
    }

    if (to.type === 'tableau') {
      const targetPile = this.state.tableau[to.pileIndex];
      if (!targetPile) return { success: false, message: 'Invalid column' };
      if (from.type === 'tableau' && from.pileIndex === to.pileIndex) {
        return { success: false, message: 'Cannot move to same pile' };
      }

      if (targetPile.length === 0) {
        if (sourceCards[0].rank !== Rank.King) {
          return { success: false, message: 'Only Kings on empty columns' };
        }
      } else {
        const top = targetPile[targetPile.length - 1];
        if (!canStackOnSequence(sourceCards[0], top)) {
          return { success: false, message: 'Cannot stack on this card' };
        }
      }

      this.saveSnapshot();
      this.removeCardsFromSource(from, sourceCards.length);
      targetPile.push(...sourceCards.map(c => ({ ...c })));
      this.state.moves++;
      return { success: true };
    }

    return { success: false, message: 'Invalid target' };
  }

  checkWin(): boolean {
    const won = this.state.foundations.length === 4 &&
      this.state.foundations.every(f => f.length === 13);
    if (won) this.state.isWon = true;
    return won;
  }

  checkStuck(): boolean {
    if (this.state.stock.length > 0 || this.state.waste.length > 0) return false;
    return this.getLegalMoves().length === 0;
  }

  private getMoveCards(from: MoveSource): Card[] | null {
    switch (from.type) {
      case 'waste':
        return this.state.waste.length > 0 ? [this.state.waste[this.state.waste.length - 1]] : null;
      case 'tableau': {
        const pile = this.state.tableau[from.pileIndex];
        if (!pile) return null;
        const idx = from.cardIndex ?? pile.length - 1;
        if (idx < 0 || idx >= pile.length) return null;
        return pile.slice(idx);
      }
      case 'foundation': {
        const pile = this.state.foundations[from.pileIndex];
        return pile && pile.length > 0 ? [pile[pile.length - 1]] : null;
      }
      default:
        return null;
    }
  }

  private removeCardsFromSource(from: MoveSource, count: number): void {
    switch (from.type) {
      case 'waste':
        this.state.waste.splice(-count, count);
        break;
      case 'tableau':
        this.state.tableau[from.pileIndex].splice(-count, count);
        break;
      case 'foundation':
        this.state.foundations[from.pileIndex].splice(-count, count);
        break;
    }
  }

  getLegalMoves(): Move[] {
    const moves: Move[] = [];

    if (this.state.waste.length > 0) {
      const card = this.state.waste[this.state.waste.length - 1];
      for (let i = 0; i < this.state.foundations.length; i++) {
        if (canPlaceOnFoundation(card, this.state.foundations[i])) {
          moves.push({ from: { type: 'waste', pileIndex: 0 }, to: { type: 'foundation', pileIndex: i } });
        }
      }
      for (let i = 0; i < this.state.tableau.length; i++) {
        const pile = this.state.tableau[i];
        if (pile.length === 0) {
          if (card.rank === Rank.King) {
            moves.push({ from: { type: 'waste', pileIndex: 0 }, to: { type: 'tableau', pileIndex: i } });
          }
        } else if (canStackOnSequence(card, pile[pile.length - 1])) {
          moves.push({ from: { type: 'waste', pileIndex: 0 }, to: { type: 'tableau', pileIndex: i } });
        }
      }
    }

    for (let col = 0; col < this.state.tableau.length; col++) {
      const pile = this.state.tableau[col];
      for (let idx = 0; idx < pile.length; idx++) {
        const run = pile.slice(idx);
        if (!isValidRun(run, false)) continue;
        const card = run[0];

        if (idx === pile.length - 1) {
          for (let i = 0; i < this.state.foundations.length; i++) {
            if (canPlaceOnFoundation(card, this.state.foundations[i])) {
              moves.push({ from: { type: 'tableau', pileIndex: col, cardIndex: idx }, to: { type: 'foundation', pileIndex: i } });
            }
          }
        }

        for (let target = 0; target < this.state.tableau.length; target++) {
          if (target === col) continue;
          const targetPile = this.state.tableau[target];
          if (targetPile.length === 0) {
            if (card.rank === Rank.King && idx > 0) {
              moves.push({ from: { type: 'tableau', pileIndex: col, cardIndex: idx }, to: { type: 'tableau', pileIndex: target } });
            }
          } else if (canStackOnSequence(card, targetPile[targetPile.length - 1])) {
            moves.push({ from: { type: 'tableau', pileIndex: col, cardIndex: idx }, to: { type: 'tableau', pileIndex: target } });
          }
        }
      }
    }

    return moves;
  }

  autoCollect(): number {
    let moved = 0;
    let found = true;

    while (found) {
      found = false;
      if (this.state.waste.length > 0) {
        const card = this.state.waste[this.state.waste.length - 1];
        for (let i = 0; i < this.state.foundations.length; i++) {
          if (canPlaceOnFoundation(card, this.state.foundations[i])) {
            this.state.waste.pop();
            this.state.foundations[i].push({ ...card, faceUp: true });
            moved++;
            found = true;
            this.addScore(10);
            break;
          }
        }
      }
      for (let col = 0; col < this.state.tableau.length; col++) {
        const pile = this.state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        for (let i = 0; i < this.state.foundations.length; i++) {
          if (canPlaceOnFoundation(card, this.state.foundations[i])) {
            pile.pop();
            this.state.foundations[i].push({ ...card, faceUp: true });
            moved++;
            found = true;
            this.addScore(10);
            break;
          }
        }
      }
    }

    if (moved > 0) this.checkWin();
    return moved;
  }

  undo(): MoveResult {
    if (!this.restoreSnapshot()) {
      return { success: false, message: 'Nothing to undo' };
    }
    return { success: true };
  }
}