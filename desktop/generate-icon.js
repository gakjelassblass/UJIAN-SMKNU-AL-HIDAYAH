const sharp = require('sharp');
const pngToIcoModule = require('png-to-ico');
const pngToIco = pngToIcoModule.default || pngToIcoModule;
const fs = require('fs');
const path = require('path');

async function generate() {
  const sourcePath = path.join(__dirname, '../public/assets/aistudio/SMKAHD_c535a82c.png');
  const iconPngPath = path.join(__dirname, 'icon.png');
  const iconIcoPath = path.join(__dirname, 'icon.ico');

  if (!fs.existsSync(sourcePath)) {
    console.error('Source logo not found at:', sourcePath);
    process.exit(1);
  }

  console.log('Resizing logo to 256x256 and generating icon...');

  await sharp(sourcePath)
    .resize(256, 256, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(iconPngPath);

  console.log('Generated 256x256 PNG:', iconPngPath);

  const icoBuffer = await pngToIco(iconPngPath);
  fs.writeFileSync(iconIcoPath, icoBuffer);

  console.log('Generated Windows ICO:', iconIcoPath);
}

generate().catch((err) => {
  console.error('Failed to generate icon:', err);
  process.exit(1);
});
