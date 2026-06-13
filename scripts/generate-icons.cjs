const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const color = [30, 58, 95];

function crc32(data) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1);
    }
  }
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE((crc ^ 0xFFFFFFFF) >>> 0);
  return buf;
}

function createPNG(size) {
  const width = size;
  const height = size;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13);
  const ihdrType = Buffer.from('IHDR');
  const ihdrCRC = crc32(Buffer.concat([ihdrType, ihdrData]));
  const ihdr = Buffer.concat([ihdrLen, ihdrType, ihdrData, ihdrCRC]);

  // IDAT
  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) {
      rawData.push(color[0], color[1], color[2]);
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(compressed.length);
  const idatType = Buffer.from('IDAT');
  const idatCRC = crc32(Buffer.concat([idatType, compressed]));
  const idat = Buffer.concat([idatLen, idatType, compressed, idatCRC]);

  // IEND
  const iendLen = Buffer.alloc(4);
  iendLen.writeUInt32BE(0);
  const iendType = Buffer.from('IEND');
  const iendCRC = crc32(iendType);
  const iend = Buffer.concat([iendLen, iendType, iendCRC]);

  return Buffer.concat([signature, ihdr, idat, iend]);
}

const iconsDir = path.join('/Users/faisal/Documents/MJM', 'public', 'icons');
for (const size of sizes) {
  const png = createPNG(size);
  fs.writeFileSync(path.join(iconsDir, `icon-${size}x${size}.png`), png);
  console.log(`Created icon-${size}x${size}.png`);
}
console.log('All icons created!');
