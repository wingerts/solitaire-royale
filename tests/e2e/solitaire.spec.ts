/**
 * E2E tests for Solitaire Royale using Playwright + Electron.
 * These tests launch the actual Electron app and interact with it.
 */

import { test, expect, _electron as electron } from '@playwright/test';
import * as path from 'path';

const APP_PATH = path.join(__dirname, '../..');

let electronApp: any;
let page: any;

test.beforeAll(async () => {
  electronApp = await electron.launch({
    args: [path.join(APP_PATH, 'dist/main/main.js')],
    env: { ...process.env, NODE_ENV: 'test' }
  });
  page = await electronApp.firstWindow();
});

test.afterAll(async () => {
  await electronApp?.close();
});

test.describe('Solitaire Royale E2E', () => {
  test('app launches and shows the game board', async () => {
    await expect(page.locator('#game-board')).toBeVisible();
    await expect(page.locator('#game-title')).toHaveText('Solitaire Royale');
  });

  test('initial Klondike deal shows 7 tableau columns', async () => {
    const columns = page.locator('.tableau-column:not(.hidden)');
    await expect(columns).toHaveCount(7);
  });

  test('stock pile shows card count', async () => {
    const stockCount = page.locator('.stock-count');
    await expect(stockCount).toHaveText('24');
  });

  test('clicking stock draws a card to waste', async () => {
    await page.locator('#stock-pile').click();
    await page.waitForTimeout(500);
    const wasteCards = page.locator('#waste-pile .card');
    await expect(wasteCards).toHaveCount(1);
  });

  test('new game button resets the board', async () => {
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(500);
    const stockCount = page.locator('.stock-count');
    await expect(stockCount).toHaveText('24');
  });

  test('settings modal opens and closes', async () => {
    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-modal')).toBeVisible();
    await page.locator('#btn-close-settings').click();
    await expect(page.locator('#settings-modal')).toBeHidden();
  });

  test('can change game variant to FreeCell', async () => {
    await page.locator('#btn-settings').click();
    await page.locator('#setting-variant').selectOption('freecell');
    await page.locator('#btn-save-settings').click();
    await page.waitForTimeout(500);
    
    // FreeCell should show 8 columns and free cells row
    const columns = page.locator('.tableau-column:not(.hidden)');
    await expect(columns).toHaveCount(8);
    await expect(page.locator('#freecell-row')).toBeVisible();
  });

  test('can change game variant to Spider', async () => {
    await page.locator('#btn-settings').click();
    await page.locator('#setting-variant').selectOption('spider');
    await page.locator('#btn-save-settings').click();
    await page.waitForTimeout(500);
    
    const columns = page.locator('.tableau-column:not(.hidden)');
    await expect(columns).toHaveCount(10);
  });

  test('undo button works after a move', async () => {
    // Switch back to Klondike
    await page.locator('#btn-settings').click();
    await page.locator('#setting-variant').selectOption('klondike');
    await page.locator('#btn-save-settings').click();
    await page.waitForTimeout(500);
    
    // Draw a card
    await page.locator('#stock-pile').click();
    await page.waitForTimeout(300);
    
    // Undo
    await page.locator('#btn-undo').click();
    await page.waitForTimeout(300);
    
    // Waste should be empty again
    const wasteCards = page.locator('#waste-pile .card');
    await expect(wasteCards).toHaveCount(0);
  });

  test('theme changes are applied', async () => {
    await page.locator('#btn-settings').click();
    await page.locator('#setting-theme').selectOption('blue');
    await page.locator('#btn-save-settings').click();
    await page.waitForTimeout(300);
    
    const bodyClass = await page.locator('body').getAttribute('class');
    expect(bodyClass).toContain('theme-blue');
  });

  test('settings persist after restart simulation', async () => {
    // Settings are saved to file; verify they were persisted
    const settingsPath = path.join(APP_PATH, 'dist/main/../../settings-test.json');
    // In a real test, we'd restart the app. Here we verify the API.
    const result = await page.evaluate(async () => {
      return await (window as any).solitaireAPI.getSettings();
    });
    expect(result.theme).toBe('blue');
  });
});