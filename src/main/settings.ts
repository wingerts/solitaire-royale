/**
 * Simple JSON file-based settings store (avoids electron-store ESM issues).
 */

import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { UserSettings, DEFAULT_SETTINGS } from '../shared/types';

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

export function loadSettings(): UserSettings {
  try {
    const file = SETTINGS_FILE();
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      return { ...DEFAULT_SETTINGS, ...data };
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: Partial<UserSettings>): UserSettings {
  const current = loadSettings();
  const updated = { ...current, ...settings };
  try {
    const dir = path.dirname(SETTINGS_FILE());
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(updated, null, 2));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
  return updated;
}