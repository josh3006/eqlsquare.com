#!/usr/bin/env node
/* Renders the Trickle icon, Android launcher icons, splash screens, web icons and
   Play Store graphics from app/img/trickle-mascot.svg. Needs Playwright + Chromium.
   Usage: node tools/make_icons.js */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const mascot = fs.readFileSync(path.join(ROOT, 'app/img/trickle-mascot.svg'), 'utf8')
  .replace('<svg ', '<svg width="100%" height="100%" ');
const font = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'app/fonts', f)).toString('base64');

const BG = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7a6bff"/><stop offset="1" stop-color="#3d2fd6"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.55">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100" height="100" fill="url(#bg)"/>
  <rect width="100" height="100" fill="url(#glow)"/>`;
const sparkle = (x, y, s, o = 1) =>
  `<path d="M${x} ${y - s} Q${x + s * .18} ${y - s * .18} ${x + s} ${y} Q${x + s * .18} ${y + s * .18} ${x} ${y + s} Q${x - s * .18} ${y + s * .18} ${x - s} ${y} Q${x - s * .18} ${y - s * .18} ${x} ${y - s} Z" fill="#fff" opacity="${o}"/>`;
const bgSvg = (extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">${BG}${extra}</svg>`;

// Full icon: background + sparkles + mascot. `scale` = mascot size relative to the square.
function iconHtml(scale, { shape = 'square', bg = true } = {}) {
  const clip = shape === 'circle' ? 'border-radius:50%;' : shape === 'rounded' ? 'border-radius:22%;' : '';
  const pad = shape === 'square' ? 0 : 4;
  return `<div style="position:absolute;inset:${pad}%;overflow:hidden;${clip}">
    ${bg ? bgSvg(sparkle(80, 20, 6, .95) + sparkle(19, 30, 3.2, .7) + sparkle(84, 74, 2.6, .6)) : ''}
    <div style="position:absolute;left:${50 - scale / 2}%;top:${50 - scale / 2 + 1}%;width:${scale}%;height:${scale}%">${mascot}</div>
  </div>`;
}
function splashHtml(w, h) {
  const m = Math.min(w, h) * 0.34;
  return `<style>@font-face{font-family:F;src:url(${font('fredoka-latin-700-normal.woff2')})}</style>
  <div style="position:absolute;inset:0">${bgSvg()}</div>
  <div style="position:absolute;left:${(w - m) / 2}px;top:${h / 2 - m * 0.62}px;width:${m}px;height:${m}px">${mascot}</div>
  <div style="position:absolute;left:0;right:0;top:${h / 2 + m * 0.42}px;text-align:center;font:700 ${m * 0.32}px F;color:#fff;letter-spacing:.01em">Trickle</div>`;
}
function featureHtml() {
  return `<style>@font-face{font-family:F;src:url(${font('fredoka-700-normal.woff2'.replace('fredoka-', 'fredoka-latin-'))})}
    @font-face{font-family:N;src:url(${font('nunito-latin-800-normal.woff2')})}</style>
  <div style="position:absolute;inset:0">${bgSvg(sparkle(92, 16, 3, .9) + sparkle(56, 84, 2, .6) + sparkle(8, 80, 2.4, .7))}</div>
  <div style="position:absolute;left:70px;top:60px;width:380px;height:380px">${mascot}</div>
  <div style="position:absolute;left:480px;top:120px;font:700 130px/1 F;color:#fff">Trickle</div>
  <div style="position:absolute;left:486px;top:270px;font:800 40px/1.2 N;color:#ffd84d">100 brain trick puzzles.<br><span style="color:#fff;font-size:32px">Can you outsmart them?</span></div>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const shot = async (html, w, h, file, transparent = false) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden;background:transparent">${html}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
    console.log('wrote', path.relative(ROOT, file), `${w}x${h}`);
  };

  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = path.join(RES, 'mipmap-' + d);
    await shot(iconHtml(74, { shape: 'rounded' }), 48 * k, 48 * k, path.join(dir, 'ic_launcher.png'), true);
    await shot(iconHtml(70, { shape: 'circle' }), 48 * k, 48 * k, path.join(dir, 'ic_launcher_round.png'), true);
    // Adaptive icon layers (108dp canvas, 66dp safe zone): mascot kept inside the safe zone.
    await shot(iconHtml(54, { bg: false }), 108 * k, 108 * k, path.join(dir, 'ic_launcher_foreground.png'), true);
    await shot(iconHtml(0) .replace(/<div style="position:absolute;left[^]*?<\/div>/, ''), 108 * k, 108 * k, path.join(dir, 'ic_launcher_background.png'));
  }

  // Splash screens: keep each file's existing size.
  const { execSync } = require('child_process');
  for (const dir of fs.readdirSync(RES).filter(n => n.startsWith('drawable'))) {
    const f = path.join(RES, dir, 'splash.png');
    if (!fs.existsSync(f)) continue;
    const [w, h] = execSync(`python3 -c "from PIL import Image;print(*Image.open('${f}').size)"`).toString().trim().split(' ').map(Number);
    await shot(splashHtml(w, h), w, h, f);
  }

  // Web and store assets
  await shot(iconHtml(74), 512, 512, path.join(ROOT, 'store/icon-512.png'));
  await shot(featureHtml(), 1024, 500, path.join(ROOT, 'store/feature-graphic-1024x500.png'));
  await shot(iconHtml(74), 192, 192, path.join(ROOT, 'app/img/icon-192.png'));
  await shot(iconHtml(74), 512, 512, path.join(ROOT, 'app/img/icon-512.png'));
  await shot(iconHtml(74, { shape: 'rounded' }), 64, 64, path.join(ROOT, 'app/img/favicon-64.png'), true);
  await browser.close();
})();
