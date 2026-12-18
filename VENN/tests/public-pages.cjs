// Optional connectivity check using a fresh, signed-out profile. Never sends a prompt.
const {chromium} = require('playwright');
const path = require('node:path');
(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    channel:'chrome',headless:true,locale:'ko-KR',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging'],viewport:{width:1440,height:900}
  });
  try {
    const page = ctx.pages()[0];
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:path.resolve(__dirname,'../extension')});
    page.on('requestfailed',r => {
      if (r.isNavigationRequest()) console.log('Navigation failed', new URL(r.url()).hostname, r.failure().errorText);
    });
    page.on('response',r => {
      if (r.request().isNavigationRequest()) console.log('Navigation',new URL(r.url()).hostname,r.status());
    });
    // Limit this optional read-only check to the two public pages it inspects.
    await page.addInitScript(extensionId => {
      if (location.protocol === 'chrome-extension:' && location.hostname === extensionId) {
        localStorage.setItem('preferences', JSON.stringify({claudeAuto:false}));
      }
    }, id);
    await page.route('https://claude.ai/**', route => route.abort());
    await page.goto('chrome-extension://' + id + '/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('.chatgpt .launch').click();
    await page.locator('.gemini .launch').click();
    await page.waitForTimeout(14000);
    console.log(await page.locator('.status').allInnerTexts());
    if (page.mainFrame().childFrames().length !== 2) process.exitCode = 1;
    for (const frame of page.mainFrame().childFrames()) {
      const host = new URL(frame.url()).hostname;
      const selector = host === 'chatgpt.com'
        ? 'form[data-chatgpt-composer] [data-composer-markdown][contenteditable="true"], form[data-mobile-composer] textarea[data-mobile-composer-prompt], #mobile-composer-prompt, #prompt-textarea'
        : '.ql-editor[contenteditable=true], rich-textarea [role=textbox][contenteditable=true]';
      const editors = await frame.locator(selector).filter({visible:true}).count();
      console.log(host,'matching visible editors', editors, 'file inputs',await frame.locator('input[type=file]:not([capture])').count());
      if (!editors) process.exitCode = 1;
    }
  } finally { await ctx.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
