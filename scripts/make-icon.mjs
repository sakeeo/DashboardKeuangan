import { mkdirSync, writeFileSync } from 'node:fs';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';

mkdirSync('build', { recursive: true });
const png = await sharp('build/icon.svg').resize(256, 256).png().toBuffer();
writeFileSync('build/icon.png', png);
writeFileSync('build/icon.ico', await pngToIco(png));
console.log('ikon dibuat: build/icon.png, build/icon.ico');
