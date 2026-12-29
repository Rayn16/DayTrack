// node figure/make.cjs: draws the body from outlines.js and writes web/figure.bin and every app icon. Needs Playwright, and only when the figure itself changes.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), to = f => path.join(__dirname, '..', f);
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(__dirname, path.basename(q.url)); r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); r.end(fs.existsSync(f) ? fs.readFileSync(f) : ''); }).listen(0, '127.0.0.1');
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => { throw e; });
  await p.goto(`http://127.0.0.1:${s.address().port}/make.html`); await p.waitForFunction(() => window.RESULT, null, { timeout: 60000 });
  const dots = await p.evaluate(() => window.RESULT), buf = Buffer.alloc(dots.length * 10);
  dots.forEach((o, i) => { for (let k = 0; k < 3; k++) { buf.writeInt16LE(Math.round(o[k] * 20), i * 10 + k * 2); buf.writeInt8(Math.max(-127, Math.min(127, Math.round(o[3 + k] * 127))), i * 10 + 6 + k); } buf.writeUInt8(o[6], i * 10 + 9); });
  fs.writeFileSync(to('web/figure.bin'), buf); console.log(dots.length, 'dots,', buf.length, 'bytes');
  // The icon: head to ribs, with the chest lit
  const { FRONT, BACK } = await import('./outlines.js'), subs = d => d.split(/(?=M)/), short = d => d.replace(/-?(?:\d*\.\d+|\d+)/g, v => ' ' + +(+v).toFixed(1)).trim();
  const bones = short(FRONT.arms + FRONT.back + FRONT.core + subs(FRONT.rest).filter((_, i) => i < 5 || i === 29).join('')), skull = short(subs(BACK.rest)[19]), chest = short(FRONT.chest);
  const art = (x, y, size, r = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${size} ${size}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="#0c0a0a"/><g fill="#d9d0c6"><path d="${bones}"/><path transform="translate(-720)" d="${skull}"/></g><path fill="#ff4b3a" d="${chest}"/></svg>`;
  const png = async (svg, px) => { await p.setViewportSize({ width: px, height: px }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${svg}`); return p.screenshot({ omitBackground: true }); };
  fs.writeFileSync(to('web/icon.svg'), art(149, 80, 430, 96) + '\n');
  fs.writeFileSync(to('web/icon.png'), await png(art(114, 40, 500), 512));
  const sizes = [16, 24, 32, 48, 64, 128, 256], pics = []; for (const px of sizes) pics.push(await png(art(149, 80, 430, 96), px));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); // .ico: a list of PNGs
  sizes.reduce((at, px, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = px % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(pics[i].length, o + 8); head.writeUInt32LE(at, o + 12); return at + pics[i].length; }, head.length);
  fs.writeFileSync(to('desktop/icon.ico'), Buffer.concat([head, ...pics]));
  // Android: the middle 72 of 108 is what shows. The themed icon and the status bar only look at how solid each part is.
  const vector = (note, dp, x, y, size, bone, hot, alpha = '') => `<?xml version="1.0" encoding="utf-8"?>\n<!-- ${note}. figure/make.cjs made it. -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${size}" android:viewportHeight="${size}">\n    <group android:translateX="${-x}" android:translateY="${-y}">\n        <path android:fillColor="${bone}"${alpha} android:pathData="${bones}" />\n        <group android:translateX="-720"><path android:fillColor="${bone}"${alpha} android:pathData="${skull}" /></group>\n        <path android:fillColor="${hot}" android:pathData="${chest}" />\n    </group>\n</vector>\n`, res = f => to('android/app/src/main/res/drawable/' + f), faint = ' android:fillAlpha=".5"';
  fs.writeFileSync(res('ic_launcher_front.xml'), vector('The app icon: head to ribs, with the chest lit', 108, 34, -38, 660, '#D9D0C6', '@color/hot'));
  fs.writeFileSync(res('ic_launcher_mono.xml'), vector('The same for themed icons', 108, 34, -38, 660, '#FFF', '#FFF', faint));
  fs.writeFileSync(res('ic_notification.xml'), vector('The app icon in white, for the status bar', 24, 164, 90, 400, '#FFF', '#FFF', faint));
  await b.close(); s.close();
})();
