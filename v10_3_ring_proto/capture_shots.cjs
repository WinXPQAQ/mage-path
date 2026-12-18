const fs = require('fs');
const path = require('path');
const { chromium } = require('/Users/winxp/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');

const PROTO_URL = 'file:///Users/winxp/Atelier/MagePath/Odette/v10_3_ring_proto/ring_proto.html';
const SHOTS_DIR = '/Users/winxp/Atelier/MagePath/Odette/v10_3_ring_proto/shots';
fs.mkdirSync(SHOTS_DIR, { recursive: true });

async function run() {
  // Strictly default headless chromium (never channel: 'chrome')
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const dpage = await deskCtx.newPage();
    dpage.on('pageerror', (e) => errors.push(`desktop pageerror: ${e.message}`));

    const deskCases = [
      ['01-desktop-5pages-idle.png', '?stageOnly=1&view=desktop&pages=5'],
      ['02-desktop-5pages-spells-and-hole.png', '?stageOnly=1&view=desktop&pages=5&demo=hole'],
      ['03-desktop-mid-orbit.png', '?stageOnly=1&view=desktop&pages=8&freezeOrbit=0.45'],
      ['04-desktop-12pages-longbook.png', '?stageOnly=1&view=desktop&pages=12&expand=1'],
      ['07-desktop-sort-overhead.png', '?stageOnly=1&view=sort&pages=5'],
    ];

    for (const [file, q] of deskCases) {
      await dpage.goto(PROTO_URL + q, { waitUntil: 'load' });
      await dpage.waitForTimeout(380);
      await dpage.screenshot({ path: path.join(SHOTS_DIR, file) });
    }

    // Interactive smoke test with toolbar visible!
    await dpage.goto(PROTO_URL + '?view=desktop&pages=5', { waitUntil: 'load' });
    await dpage.waitForTimeout(300);
    await dpage.click('.fcard[data-id="1"]');
    await dpage.waitForTimeout(120);
    await dpage.click('.fcard[data-id="2"]');
    await dpage.waitForTimeout(120);
    // Right-click slot 0 -> should create ？ hole
    const slot0 = await dpage.$('.q-card[data-slot="0"]');
    const b0 = await slot0.boundingBox();
    await dpage.mouse.click(b0.x + b0.width / 2, b0.y + b0.height / 2, { button: 'right' });
    await dpage.waitForTimeout(150);
    const hasHole = await dpage.evaluate(() => Boolean(document.querySelector('.q-card.hole.active')));
    // Click Cast -> should show confirm toast & switch button to 再次确认
    await dpage.click('#cast-btn');
    await dpage.waitForTimeout(150);
    const confirmText = await dpage.textContent('#cast-btn');
    // Click again -> orbits into round 2!
    await dpage.click('#cast-btn');
    await dpage.waitForTimeout(750);
    const roundAfter = await dpage.textContent('#round-num');
    console.log('INTERACTIVE SMOKE:', { hasHole, confirmText, roundAfter });

    await deskCtx.close();

    // Mobile 390x844
    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
    });
    const mpage = await mobCtx.newPage();
    mpage.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));

    const mobCases = [
      ['05-mobile-390-battle.png', '?stageOnly=1&view=mobile&pages=5&demo=spells'],
      ['06-mobile-390-12pages.png', '?stageOnly=1&view=mobile&pages=12'],
    ];

    for (const [file, q] of mobCases) {
      await mpage.goto(PROTO_URL + q, { waitUntil: 'load' });
      await mpage.waitForTimeout(380);
      await mpage.screenshot({ path: path.join(SHOTS_DIR, file) });
    }

    // Measure mobile geometry overlap check
    await mpage.goto(PROTO_URL + '?stageOnly=1&view=mobile&pages=5&demo=spells', { waitUntil: 'load' });
    await mpage.waitForTimeout(300);
    const mobBounds = await mpage.evaluate(() => {
      const r = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height) };
      };
      const cards = [...document.querySelectorAll('.fcard')].map((el) => {
        const b = el.getBoundingClientRect();
        return { id: el.dataset.id, inFan: el.classList.contains('in-fan'), top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) };
      });
      return {
        clash: r('#cl-line'),
        ringZone: r('#ring-zone'),
        dockLeft: r('.dock-left'),
        dockRight: r('.dock-right'),
        cards,
      };
    });
    console.log('MOBILE BOUNDS:', JSON.stringify(mobBounds, null, 2));
    console.log('ERRORS:', errors.length);
    if (errors.length) console.error(errors);

    await mobCtx.close();
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
