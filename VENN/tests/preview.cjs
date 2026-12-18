const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},locale:'ko-KR'});
    const errors = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(String(e)));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const url = pathToFileURL(path.resolve(process.argv[2] || path.join(__dirname,'../extension'),'index.html')).href;
    await page.goto(url);
    const get = s => page.locator(s);
    const click = s => get(s).click();
    const input = get('#question');
    assert.equal(await page.title(), 'VENN');
    assert.equal(await get('h1.brand').getAttribute('aria-label'),'VENN');
    assert.equal(await get('#brand').count(),0);
    assert.equal(await get('#install').isVisible(), true);
    await click('#previewOnly');
    await page.goto(url + '#preview');
    await click('#compareOpen');
    assert.equal(await get('.cx-head .cx-demo').innerText(),'오프라인 예시');
    assert(await get('#cxStart').isDisabled());
    assert.match(await get('#cxError').textContent(),/파일 미리보기/);
    await click('#compare .close');
    assert.deepEqual(await get('.launch').allInnerTexts(),['ChatGPT','Gemini','Claude']);
    for (const [width,height] of [[1440,900],[1280,720],[1024,600],[768,600],[390,844]]) {
      await page.setViewportSize({width,height});
      const boxes = await get('.panel').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 3);
      for (const box of boxes) {
        assert(Math.abs(boxes[0].width-box.width)<1);
        assert(Math.abs(boxes[0].height-box.height)<1);
        assert(box.right<=width && box.bottom<height);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
      assert(!overflow);
      if (process.env.CAPTURE) await page.screenshot({path:'.cache/view-'+width+'.png'});
    }
    console.log('PASS 5 viewport sizes, equal panels, no page overflow');
    await page.setViewportSize({width:1280,height:720});
    await click('.gemini .expand');
    assert.equal(await get('.panel:visible').count(),1);
    await page.keyboard.press('Escape');
    assert.equal(await get('.panel:visible').count(),3);
    await click('#preview');
    await click('#sample');
    await input.press('Enter');
    assert.equal(await get('.preview-log p').count(),3);
    assert.match(await get('.gemini p').innerText(),/오후 6시/);
    await click('#newAll');
    await input.fill('테스트: <div>문자</div>');
    await input.press('Shift+Enter');
    await input.pressSequentially('abc');
    await input.dispatchEvent('keydown',{key:'Enter',isComposing:true,bubbles:true});
    assert.equal(await get('.bubble').count(),0);
    await get('#upload').setInputFiles({name:'확인.txt',mimeType:'text/plain',buffer:Buffer.from('sample')});
    await click('.file button');
    assert.equal(await get('.file').count(),0);
    await get('#upload').setInputFiles({name:'wrong.pdf',mimeType:'application/pdf',buffer:Buffer.from('sample')});
    await get('#toast').waitFor();
    assert.equal(await get('.file').count(),0);
    await input.press('Enter');
    assert.deepEqual(await get('.bubble').allTextContents(),Array(3).fill('테스트: <div>문자</div>\nabc'));
    console.log('PASS sample, new chat, escape, IME, plain text, attachment validation and removal');
    await input.fill('다음 내용을 정리해 주세요.');
    await click('#library');
    await click('#addPrompt');
    assert.equal(await get('#promptText').inputValue(), await input.inputValue());
    await get('#promptTitle').fill('내 질문 1');
    await click('#editPrompt .primary');
    await get('#search').fill('내 질문');
    assert.equal(await get('.prompt').count(),1);
    await click('.prompt .icon:nth-child(2)');
    await get('#promptText').fill('수정한 내용');
    await click('#editPrompt .primary');
    await page.reload();
    await click('#library');
    await get('#search').fill('내 질문');
    await click('.use');
    assert.equal(await input.inputValue(), '수정한 내용');
    await click('#library');
    await get('#search').fill('내 질문');
    page.once('dialog', d => d.accept());
    await click('.prompt .icon:last-child');
    assert.equal(await get('.prompt').count(),0);
    await page.keyboard.press('Escape');
    console.log('PASS prompt creation, persistence, search, edit, insertion, deletion');
    // Older preferences may contain a name. It must never replace VENN.
    await page.evaluate(()=>{
      localStorage.setItem('preferences',JSON.stringify({
        name:'기존 표시 이름',theme:'system',hotkey:'ctrl',claudeAuto:false
      }));
      localStorage.setItem('prompts',JSON.stringify([{title:'기존 프롬프트',text:'계속 쓰는 내용'}]));
    });
    await page.reload();
    assert.equal(await page.title(),'VENN');
    await click('#settings');
    assert(!/서비스 이름/.test(await get('#preferences').innerText()));
    assert.equal(await get('#theme').inputValue(),'system');
    assert.equal(await get('#hotkey').inputValue(),'ctrl');
    assert.equal(await get('#claudeAuto').isChecked(),false);
    await get('#theme').selectOption('dark');
    await get('#hotkey').selectOption('ctrl');
    await click('#settingsForm .primary');
    await page.reload();
    assert.equal(await page.title(),'VENN');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('preferences'))),
      {theme:'dark',hotkey:'ctrl',claudeAuto:false});
    await click('#library');
    assert.equal(await get('.prompt').count(),1);
    await click('.use');
    assert.equal(await input.inputValue(),'계속 쓰는 내용');
    assert.equal(await get('html').getAttribute('data-theme'),'dark');
    await input.fill('메시지');
    await input.press('Enter');
    assert.equal(await get('.bubble').count(),0);
    await input.press('Control+Enter');
    assert.equal(await get('.bubble').count(),3);
    assert.deepEqual(errors,[]);
    console.log('PASS fixed VENN title, legacy preferences, theme, hotkey, no remote requests or page errors');
  } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});
