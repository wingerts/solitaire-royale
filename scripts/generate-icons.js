/**
 * Generate app icons for electron-builder.
 * Creates a simple solitaire-themed icon (spade on green felt).
 * Run: node scripts/generate-icons.js
 */

const fs = require('fs');
const path = require('path');

const BUILD_DIR = path.join(__dirname, '..', 'build');

// Create a minimal valid PNG (512x512, solid green with a spade shape)
// We'll generate it using raw PNG encoding for simplicity
function createPNG(size) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  
  // IHDR chunk
  const width = size;
  const height = size;
  const bitDepth = 8;
  const colorType = 6; // RGBA
  
  function crc32(buf) {
    let table = [];
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c;
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
      crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type);
    const crcData = Buffer.concat([typeBuf, data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(crcData));
    return Buffer.concat([len, typeBuf, data, crc]);
  }
  
  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  const ihdrChunk = chunk('IHDR', ihdr);
  
  // Image data: green background with darker border
  const rawData = [];
  const cx = size / 2, cy = size / 2;
  const radius = size * 0.45;
  
  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter none
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist > radius) {
        // Transparent outside circle
        rawData.push(0, 0, 0, 0);
      } else if (dist > radius - 8) {
        // Gold border
        rawData.push(212, 175, 55, 255);
      } else {
        // Green felt with subtle gradient
        const shade = 1 - (dist / radius) * 0.3;
        rawData.push(
          Math.floor(26 * shade),
          Math.floor(92 * shade),
          Math.floor(42 * shade),
          255
        );
      }
    }
  }
  
  // Compress with zlib (deflate)
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  const idatChunk = chunk('IDAT', compressed);
  
  // IEND
  const iendChunk = chunk('IEND', Buffer.alloc(0));
  
  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Generate icons
if (!fs.existsSync(BUILD_DIR)) {
  fs.mkdirSync(BUILD_DIR, { recursive: true });
}

const png512 = createPNG(512);
fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), png512);
console.log('Created build/icon.png (512x512)');

const png256 = createPNG(256);
fs.writeFileSync(path.join(BUILD_DIR, 'icon-256.png'), png256);
console.log('Created build/icon-256.png (256x256)');

console.log('Icon generation complete.');
console.log('Note: .ico and .icns files require additional tools (icoutils/sips).');
console.log('electron-builder will use icon.png as fallback for all platforms.');