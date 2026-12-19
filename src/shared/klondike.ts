/**
 * Klondike Solitaire - the classic.
 * 
 * Rules:
 * - 7 tableau columns (1-7 cards, top card face-up)
 * - Build foundations up from Ace to King by suit
 * - Build tableau down in alternating colors
 * - Only Kings can be placed on empty columns
 * - Draw 1 or 3 from stock
 */

import { GameEngine, MoveSource, MoveTarget, Move, MoveResult } from './engine';
import { Card, Rank, Suit, UserSettings } from './types';
import { canPlaceOnFoundation, canStackOnSequence, isValidRun } from './deck';

export class KlondikeEngine extends GameEngine {
  
  constructor(settings: Partial<UserSettings> = {}) {
    super({ ...settings, variant: 'klondike' });
  }

  protected deal(deck: Card[]): void {
    this.state.tableau = [];
    this.state.stock = [];
    this.state.foundations = [[], [], [], []];
    
    // Deal 7 columns: column i gets i+1 cards, top card face-up
    let deckIndex = 0;
    for (let col = 0; col < 7; col++) {
      const pile: Card[] = [];
      for (let row = 0; row <= col; row++) {
        const card = { ...deck[deckIndex++] };
        card.faceUp = (row === col);
        pile.push(card);
      }
      this.state.tableau.push(pile);
    }
    
    this.state.stock = deck.slice(deckIndex).map(c => ({ ...c, faceUp: false }));
  }

  drawFromStock(): MoveResult {
    if (this.state.stock.length === 0) {
      if (this.state.waste.length === 0) {
        return { success: false, message: 'No cards left to draw' };
      }
      this.saveSnapshot();
      this.state.stock = this.state.waste.reverse().map(c => ({ ...c, faceUp: false }));
      this.state.waste = [];
      this.state.moves++;
      if (this.settings.scoringMode === 'standard') {
        this.addScore(-20);
      }
      return { success: true, message: 'Stock recycled' };
    }

    this.saveSnapshot();
    const drawCount = this.settings.drawMode;
    const drawn: Card[] = [];
    
    for (let i = 0; i < drawCount && this.state.stock.length > 0; i++) {
      const card = this.state.stock.pop()!;
      card.faceUp = true;
      drawn.push(card);
    }
    
    this.state.waste.push(...drawn);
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

    const movingCard = sourceCards[0];

    // Only enforce the run check when moving multiple cards. A single card is
    // always movable on its own, even if it sits under face-down cards.
    if (sourceCards.length > 1 && from.type === 'tableau' && !isValidRun(sourceCards, false)) {
      return { success: false, message: 'Invalid sequence' };
    }

    if (to.type === 'foundation') {
      return this.moveToFoundation(from, to, sourceCards, movingCard);
    } else if (to.type === 'tableau') {
      return this.moveToTableau(from, to, sourceCards, movingCard);
    }

    return { success: false, message: 'Invalid target' };
  }

  private moveToFoundation(from: MoveSource, to: MoveTarget, cards: Card[], movingCard: Card): MoveResult {
    if (cards.length > 1) {
      return { success: false, message: 'Only single cards can move to foundations' };
    }

    const foundation = this.state.foundations[to.pileIndex];
    if (!foundation) {
      return { success: false, message: 'Invalid foundation' };
    }

    if (!canPlaceOnFoundation(movingCard, foundation)) {
      return { success: false, message: 'Cannot place card on this foundation' };
    }

    this.saveSnapshot();
    this.removeCardsFromSource(from, cards.length);
    foundation.push({ ...movingCard, faceUp: true });
    this.state.moves++;
    this.addScore(10);
    this.flipExposedCard(from);
    
    const won = this.checkWin();
    return { success: true, won };
  }

  private moveToTableau(from: MoveSource, to: MoveTarget, cards: Card[], movingCard: Card): MoveResult {
    const targetPile = this.state.tableau[to.pileIndex];
    if (!targetPile) {
      return { success: false, message: 'Invalid column' };
    }

    if (from.type === 'tableau' && from.pileIndex === to.pileIndex) {
      return { success: false, message: 'Cannot move to same pile' };
    }

    if (targetPile.length === 0) {
      if (movingCard.rank !== Rank.King) {
        return { success: false, message: 'Only Kings can be placed on empty columns' };
      }
    } else {
      const topCard = targetPile[targetPile.length - 1];
      if (!canStackOnSequence(movingCard, topCard)) {
        return { success: false, message: 'Cannot stack on this card' };
      }
    }

    this.saveSnapshot();
    this.removeCardsFromSource(from, cards.length);
    targetPile.push(...cards.map(c => ({ ...c })));
    this.state.moves++;
    
    if (this.settings.scoringMode === 'standard') {
      if (from.type === 'waste') this.addScore(5);
      if (from.type === 'foundation') this.addScore(-15);
    }
    
    this.flipExposedCard(from);
    return { success: true };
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

  private flipExposedCard(from: MoveSource): void {
    if (from.type === 'tableau') {
      const pile = this.state.tableau[from.pileIndex];
      if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
        pile[pile.length - 1].faceUp = true;
        this.addScore(5);
      }
    }
  }

  checkWin(): boolean {
    const won = this.state.foundations.length === 4 &&
      this.state.foundations.every(f => f.length === 13);
    
    if (won) {
      this.state.isWon = true;
      if (this.settings.scoringMode === 'standard' && this.settings.timerEnabled) {
        const timeBonus = Math.max(0, 10000 - this.state.timeElapsed * 2);
        this.addScore(timeBonus);
      }
    }
    return won;
  }

  checkStuck(): boolean {
    return this.getLegalMoves().length === 0 && this.state.stock.length === 0 && this.state.waste.length === 0;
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

  getLegalMoves(): Move[] {
    const moves: Move[] = [];
    
    // Moves from waste
    if (this.state.waste.length > 0) {
      const card = this.state.waste[this.state.waste.length - 1];
      
      for (let i = 0; i < this.state.foundations.length; i++) {
        if (canPlaceOnFoundation(card, this.state.foundations[i])) {
          moves.push({ from: { type: 'waste', pileIndex: 0 }, to: { type: 'foundation', pileIndex: i } });
        }
      }
      
      for (let i = 0; i < this.state.tableau.length; i++) {
        if (this.canPlaceOnTableauPile(card, this.state.tableau[i])) {
          moves.push({ from: { type: 'waste', pileIndex: 0 }, to: { type: 'tableau', pileIndex: i } });
        }
      }
    }
    
    // Moves from tableau
    for (let col = 0; col < this.state.tableau.length; col++) {
      const pile = this.state.tableau[col];
      
      for (let idx = 0; idx < pile.length; idx++) {
        if (!pile[idx].faceUp) continue;
        
        const run = pile.slice(idx);
        if (!isValidRun(run, false)) continue;
        
        const card = run[0];
        
        if (idx === pile.length - 1) {
          for (let i = 0; i < this.state.foundations.length; i++) {
            if (canPlaceOnFoundation(card, this.state.foundations[i])) {
              moves.push({
                from: { type: 'tableau', pileIndex: col, cardIndex: idx },
                to: { type: 'foundation', pileIndex: i }
              });
            }
          }
        }
        
        for (let target = 0; target < this.state.tableau.length; target++) {
          if (target === col) continue;
          const targetPile = this.state.tableau[target];
          if (this.canPlaceOnTableauPile(card, targetPile)) {
            if (targetPile.length === 0 && idx === 0) continue;
            moves.push({
              from: { type: 'tableau', pileIndex: col, cardIndex: idx },
              to: { type: 'tableau', pileIndex: target }
            });
          }
        }
      }
    }
    
    return moves;
  }

  private canPlaceOnTableauPile(card: Card, pile: Card[]): boolean {
    if (pile.length === 0) {
      return card.rank === Rank.King;
    }
    const top = pile[pile.length - 1];
    return canStackOnSequence(card, top);
  }

  autoCollect(): number {
    // Snapshot so the auto-collect can be undone. If nothing ends up moving,
    // the snapshot is discarded below so it doesn't pollute the undo stack.
    this.saveSnapshot();
    let moved = 0;
    let movedThisPass = true;
    
    while (movedThisPass) {
      movedThisPass = false;
      
      if (this.state.waste.length > 0) {
        const card = this.state.waste[this.state.waste.length - 1];
        for (let i = 0; i < this.state.foundations.length; i++) {
          if (canPlaceOnFoundation(card, this.state.foundations[i])) {
            this.state.waste.pop();
            this.state.foundations[i].push({ ...card, faceUp: true });
            moved++;
            movedThisPass = true;
            this.addScore(10);
            break;
          }
        }
      }
      
      for (let col = 0; col < this.state.tableau.length; col++) {
        const pile = this.state.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        if (!card.faceUp) continue;
        
        for (let i = 0; i < this.state.foundations.length; i++) {
          if (canPlaceOnFoundation(card, this.state.foundations[i])) {
            pile.pop();
            this.state.foundations[i].push({ ...card, faceUp: true });
            moved++;
            movedThisPass = true;
            this.addScore(10);
            if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
              pile[pile.length - 1].faceUp = true;
              this.addScore(5);
            }
            break;
          }
        }
      }
    }
    
    if (moved > 0) {
      this.checkWin();
    } else {
      // Nothing moved — discard the snapshot we pushed so undo isn't polluted.
      this.history.pop();
    }
    
    return moved;
  }

  undo(): MoveResult {
    if (!this.restoreSnapshot()) {
      return { success: false, message: 'Nothing to undo' };
    }
    return { success: true };
  }

  getFoundationForSuit(suit: Suit): number {
    const suitOrder = [Suit.Spades, Suit.Hearts, Suit.Diamonds, Suit.Clubs];
    return suitOrder.indexOf(suit);
  }
}