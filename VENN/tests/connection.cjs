// Live, signed-out UI check. No accounts and no message submission to a service.
// Load the public sites, then take the entire ephemeral profile offline BEFORE
// testing any text. Capture and cancel clicks before the provider handles them.
const {chromium} = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel:'chrome',headless:true,locale:'ko-KR',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging'],viewport:{width:1440,height:900}
  });
  try {
    const page = ctx.pages()[0];
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:path.resolve(process.argv[2] || 'extension')});
    page.on('requestfailed',r => {
      if (r.isNavigationRequest()) console.log('Navigation failed', new URL(r.url()).hostname, r.failure().errorText);
    });
    page.on('response',r => {
      if (r.request().isNavigationRequest()) console.log('Navigation',new URL(r.url()).hostname,r.status());
    });
    await page.goto('chrome-extension://' + id + '/index.html',{waitUntil:'domcontentloaded'});
    const opens = page.locator('.launch');
    for (const btn of await opens.all()) await btn.click({timeout:3000});
    await page.waitForTimeout(13500);
    console.log('Panel state',await page.locator('.status').allTextContents());
    const frames = page.mainFrame().childFrames();
    const hosts = frames.map(frame => new URL(frame.url()).hostname);
    for (const frame of frames) {
      const host = new URL(frame.url()).hostname;
      const count = await frame.locator('textarea:visible,[contenteditable=true]:visible').count();
      console.log(host, 'visible editors',count,'login path',/\/(login|sign-in|signin|auth)(\/|$)/.test(new URL(frame.url()).pathname));
    }
    if (process.env.CAPTURE) await page.screenshot({path:'.cache/connected.png'});
    if (!process.env.CHECK_INPUT) return;
    await ctx.setOffline(true);
    await ctx.route(/^https?:/, r => r.abort());
    for (const frame of frames) {
      assert.equal(await frame.evaluate(() => navigator.onLine), false);
      await frame.evaluate(() => {
        window.checkClicks = [];
        window.addEventListener('click', e => {
          e.preventDefault();
          e.stopImmediatePropagation();
          const b = e.target.closest('button');
          window.checkClicks.push([b?.dataset.testid,b?.getAttribute('aria-label')]);
        }, true);
        window.addEventListener('submit', e => {
          e.preventDefault();
          e.stopImmediatePropagation();
        }, true);
      });
    }
    await page.locator('#question').fill('브라우저 입력 확인\n123');
    await page.locator('#send').click();
    await page.waitForSelector('#send:not(.loading)',{state:'attached',timeout:25000});
    for (const frame of frames) {
      const host = new URL(frame.url()).hostname;
      const result = await frame.evaluate(() => ({
        clicks:window.checkClicks,
        filled:[...document.querySelectorAll('textarea,[contenteditable=true]')].some(n => (n.value || n.innerText || '').includes('브라우저 입력 확인')),
        buttons:[...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /send|submit|전송|보내기/i.test([b.className,b.getAttribute('aria-label'),b.dataset.testid].join(' '))).map(b => [b.dataset.testid,b.getAttribute('aria-label'),b.disabled])
      }));
      console.log(host,JSON.stringify(result));
    }
    console.log('After canceled clicks',await page.locator('.notice span').allTextContents());
    if (process.env.CAPTURE) await page.screenshot({path:'.cache/offline.png'});
    assert.deepEqual(hosts.sort(),['chatgpt.com','claude.ai','gemini.google.com']);
  } finally { await ctx.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
