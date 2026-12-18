/**
 * Animation system for card movements.
 * Uses requestAnimationFrame for smooth 60fps animations.
 */

class AnimationSystem {
  constructor() {
    this.animations = new Map();
    this.speed = 1; // multiplier: 0.5 = slow, 1 = normal, 2 = fast
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  /**
   * Animate a card element from its current position to a target position.
   * Returns a promise that resolves when the animation completes.
   */
  animateCardTo(element, targetX, targetY, duration = 300) {
    return new Promise((resolve) => {
      const actualDuration = duration / this.speed;
      
      element.style.transition = `transform ${actualDuration}ms cubic-bezier(0.25, 0.46, 0.45, 0.95)`;
      element.style.transform = `translate(${targetX}px, ${targetY}px)`;
      
      const timer = setTimeout(() => {
        element.style.transition = '';
        resolve();
      }, actualDuration);
      
      this.animations.set(element, timer);
    });
  }

  /**
   * Animate a card flip (face-down to face-up or vice versa).
   */
  async flipCard(element, faceUp) {
    const duration = 200 / this.speed;
    
    element.style.transition = `transform ${duration}ms ease`;
    element.style.transform = `${element.style.transform} rotateY(90deg)`;
    
    await this.delay(duration);
    
    // Swap content at midpoint
    const cardData = element._cardData;
    if (cardData) {
      cardData.faceUp = faceUp;
      const newEl = createCardElement(cardData);
      newEl.style.transform = element.style.transform;
      newEl.className = element.className;
      newEl.dataset.cardId = element.dataset.cardId;
      newEl.dataset.suit = element.dataset.suit;
      newEl.dataset.rank = element.dataset.rank;
      element.replaceWith(newEl);
      element._cardData = cardData;
      
      // Continue rotation
      requestAnimationFrame(() => {
        newEl.style.transition = `transform ${duration}ms ease`;
        newEl.style.transform = newEl.style.transform.replace('rotateY(90deg)', 'rotateY(0deg)');
      });
      
      await this.delay(duration);
      newEl.style.transition = '';
      return newEl;
    }
    
    element.style.transition = '';
    return element;
  }

  /**
   * Animate cards being dealt from a source position.
   */
  async dealCard(element, fromX, fromY, toX, toY, delay = 0) {
    await this.delay(delay / this.speed);
    
    element.style.setProperty('--deal-from-x', `${fromX - toX}px`);
    element.style.setProperty('--deal-from-y', `${fromY - toY}px`);
    element.style.setProperty('--deal-rotate', `${(Math.random() - 0.5) * 10}deg`);
    element.classList.add('dealing');
    
    await this.delay(300 / this.speed);
    element.classList.remove('dealing');
    element.style.transition = '';
  }

  /**
   * Animate a successful move to foundation (celebration bounce).
   */
  async celebrateCard(element) {
    element.classList.add('celebrating');
    await this.delay(500 / this.speed);
    element.classList.remove('celebrating');
  }

  /**
   * Animate multiple cards in sequence (e.g., auto-collect).
   */
  async animateSequence(elements, animateFn) {
    for (const el of elements) {
      await animateFn(el);
      await this.delay(50 / this.speed);
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  cancelAll() {
    for (const [el, timer] of this.animations) {
      clearTimeout(timer);
    }
    this.animations.clear();
  }
}

// Global animation instance
const animations = new AnimationSystem();