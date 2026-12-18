/**
 * Copy renderer assets (HTML, CSS, JS) to the dist folder after TypeScript compilation.
 */

const fs = require('fs');
const path = require('path');

const SRC_DIR = path.join(__dirname, '..', 'src', 'renderer');
const DIST_DIR = path.join(__dirname, '..', 'dist', 'renderer');

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log('Copying renderer assets...');
copyDir(SRC_DIR, DIST_DIR);
console.log('Done! Renderer assets copied to dist/renderer/');