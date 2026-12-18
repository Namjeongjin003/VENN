// Run with Node and Playwright. Uses a temporary Chrome profile and local stand-ins.
// No user accounts, live messages or uploads are involved.
const {chromium} = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');

const cookieNotice = `<section id="cookie-prompt" aria-labelledby="cookie-title">
  <h2 id="cookie-title">쿠키 설정</h2>
  <p>쿠키 정책은 <a href="https://www.anthropic.com/legal/cookies">여기</a>에서 확인하실 수 있습니다.</p>
  <div><button>사용자 지정</button><button>거부</button><button>동의</button></div>
</section>`;

async function verifyCookieNotice(context, frames) {
  const [gpt,gemini,claude] = frames();
  const banner = frame=>frame.locator('#cookie-prompt');
  await banner(claude).waitFor({state:'attached'});
  assert(await banner(claude).isHidden());
  assert(await banner(gpt).isVisible());
  assert(await banner(gemini).isVisible());
  assert.equal(await claude.evaluate(()=>window.choices),0);
  const standalone = await context.newPage();
  try {
    await standalone.goto('https://claude.ai/new');
    assert(await banner(standalone).isVisible());
  } finally { await standalone.close(); }
  await claude.evaluate(()=>{
    const old = document.querySelector('#cookie-prompt');
    const notice = old.cloneNode(true);
    notice.id='other-notice';
    notice.querySelector('h2').id='info';
    notice.querySelector('h2').textContent='세션 안내';
    notice.setAttribute('aria-labelledby','info');
    notice.querySelector('a').href='https://www.anthropic.com/legal';
    const settings=old.cloneNode(true);
    settings.id='cookie-preferences';
    settings.querySelector('h2').id='prefs-title';
    settings.setAttribute('aria-labelledby','prefs-title');
    settings.append(document.createElement('input'));
    const replacement=document.createElement('div');
    replacement.id='cookie-prompt';
    replacement.setAttribute('role','region');
    replacement.setAttribute('aria-label','쿠키 설정');
    replacement.append(...old.childNodes);
    old.replaceWith(notice,settings,replacement);
  });
  assert(await banner(claude).isHidden());
  for(const selector of ['#other-notice','#cookie-preferences','.ProseMirror']) {
    assert(await claude.locator(selector).isVisible());
  }
  assert.equal(await claude.evaluate(()=>window.choices),0);
  console.log('PASS Claude-only cookie banner, remount, standalone tab, preference controls and unrelated notices, no consent clicks');
}

function fixture(host, variant = '', gptEditor = '') {
  const modern = host === 'gemini.google.com' && variant;
  const editor = modern ? {
    textarea:'<textarea aria-label="Gemini에게 물어보기"></textarea>',
    rich:'<div role="textbox" contenteditable="plaintext-only" aria-labelledby="ask"><br></div>',
    searchOnly:'<textarea aria-label="Gemini 기록 검색"></textarea>'
  }[variant] : {
    'chatgpt.com':gptEditor || '<textarea data-mobile-composer-prompt id="mobile-composer-prompt"></textarea>',
    'gemini.google.com':'<div class="ql-editor" contenteditable="true"><p><br></p></div>',
    'claude.ai':'<div class="ProseMirror" role="textbox" contenteditable="true"><p><br></p></div>'
  }[host];
  const container = modern ? 'div' : 'form';
  const sendLabel = variant === 'textarea' ? '메시지 보내기' : '프롬프트 보내기';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Test</title></head>
    <body>${cookieNotice}<main><${container} data-mobile-composer>
    ${modern ? '<span id="ask" hidden>Gemini에게 물어보기</span><button type="button" aria-label="입력 메뉴를 열고 도구 및 업로드 유형을 선택합니다">+</button>' : ''}
    <input type="file" multiple hidden accept="image/*,.txt,.pdf"><section></section>
    ${editor}
    <button type="button" id="submit" ${modern ? 'aria-label="' + sendLabel + '"' : 'data-testid="send-button" class="send-button" aria-label="Send message"'} disabled>전송</button>
    </${container}></main><script>
    const input = document.querySelector('textarea, [contenteditable]');
    const file = document.querySelector('input');
    const previews = document.querySelector('main section');
    const send = document.querySelector('#submit');
    const read = () => input.value ?? input.innerText;
    window.outbox = [];
    window.choices = 0;
    document.addEventListener('click',e => {if (e.target.closest('#cookie-prompt button')) window.choices++;});
    if (${Boolean(modern)}) {
      const extra = document.createElement('aside');
      extra.innerHTML = '<textarea aria-label="Gemini 기록 검색">검색어 유지</textarea><textarea aria-label="Gemini에게 물어보기" hidden></textarea>';
      document.body.prepend(extra);
    }
    input.oninput = () => send.disabled = !read().trim();
    input.oninput();
    file.onchange = () => {
      previews.replaceChildren();
      for (const item of file.files) {
        const preview = document.createElement('div');
        preview.dataset.fileName = item.name;
        preview.textContent = item.name;
        previews.append(preview);
      }
    };
    send.onclick = () => {
      window.outbox.push([read(), [...file.files].map(file => [file.name,file.size])]);
      if(input.tagName === 'TEXTAREA') input.value = '';
      else input.replaceChildren();
      file.value = '';
      previews.replaceChildren();
      send.disabled = true;
    };
    </script></body></html>`;
}

async function test() {
  const ctx = await chromium.launchPersistentContext('', {
    channel:'chrome', headless:true, locale:'ko-KR',
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging'], viewport:{width:1366,height:768}
  });
  try {
    const page = ctx.pages()[0];
    page.setDefaultTimeout(8500);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    page.on('console', msg => {if (msg.type() === 'error') console.log(msg.text().slice(0,200))});
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked', {path:path.resolve(process.argv[2] || path.join(__dirname, '../extension'))});
    const opened = [];
    const hosts = ['chatgpt.com','gemini.google.com','claude.ai'];
    let loginScreen = '';
    let geminiVariant = '';
    let gptEditor = '';
    await ctx.route(/^https?:/, route => {
      const host = new URL(route.request().url()).hostname;
      if (!hosts.includes(host) || !route.request().isNavigationRequest()) return route.abort();
      opened.push(host);
      if (host === 'claude.ai' && loginScreen) return route.fulfill({contentType:'text/html',body:loginScreen});
      return route.fulfill({contentType:'text/html',body:fixture(host,geminiVariant,gptEditor)});
    });
    await page.goto('chrome-extension://' + id + '/index.html');
    const get = s => page.locator(s);
    const frames = () => hosts.map(host => page.frames().find(f => new URL(f.url()).hostname === host));
    const outbox = () => Promise.all(frames().map(f => f.evaluate(() => window.outbox)));
    const waitForReady = n => page.waitForFunction(count =>
      document.querySelectorAll('.status[data-kind="ok"]').length === count, n);
    await waitForReady(3);
    assert.equal(await get('#install').isVisible(), false);
    assert.deepEqual(opened.slice().sort(), hosts.slice().sort());
    const rules = await page.evaluate(() => chrome.declarativeNetRequest.getSessionRules());
    assert.equal(rules.length, 3);
    for (const rule of rules) {
      assert.deepEqual(rule.condition.topDomains, [id]);
      assert.deepEqual(rule.condition.resourceTypes, ['sub_frame']);
    }
    console.log('PASS unpacked extension, scoped session rules, three frames by default');
    const ask = async text => {
      await get('#question').fill(text);
      await get('#send').click();
      await page.waitForSelector('#send:not(.loading)',{state:'attached',timeout:24000});
    };
    await frames()[0].evaluate(() => {
      const sibling = parent.frames[1];
      sibling.postMessage({type:'INJECT_TEXT',text:'unexpected',files:[],id:'unexpected'},'https://gemini.google.com');
    });
    await page.waitForTimeout(350);
    assert.deepEqual(await outbox(), [[],[],[]]);
    console.log('PASS rejected message from another frame');
    const first = '안녕하세요, 세 곳에 같은 질문을 전송합니다.';
    await get('#question').fill(first);
    assert.deepEqual(await outbox(), [[],[],[]]);
    await get('#question').press('Enter');
    await page.waitForSelector('#send:not(.loading)',{state:'attached'});
    assert.deepEqual(await outbox(), hosts.map(() => [[first,[]]]));
    console.log('PASS first Enter without opening settings, one submission per provider');
    await verifyCookieNotice(ctx,frames);
    const text = '다음 파일을 확인해 주세요.\n한 줄 요약 부탁합니다.';
    const file = {name:'시연.txt',mimeType:'text/plain',buffer:Buffer.from('테스트')};
    await get('#upload').setInputFiles(file);
    await get('.file').waitFor();
    await ask(text);
    const received = await outbox();
    assert.deepEqual(received, hosts.map(() => [[first,[]],[text,[[file.name,file.buffer.length]]]]));
    console.log('PASS identical multiline Korean question and file in all three frames');
    await frames()[0].locator('textarea').fill('저장되지 않은 글');
    await ask('세 번째');
    assert.deepEqual((await outbox()).map(x => x.length), [2,3,3]);
    assert.equal(await frames()[0].locator('textarea').inputValue(), '저장되지 않은 글');
    await frames()[0].locator('textarea').fill('');
    await get('.chatgpt .retry').click();
    await page.waitForSelector('.chatgpt .reset:enabled');
    assert.deepEqual((await outbox()).map(x => x.length), [3,3,3]);
    console.log('PASS draft protection and isolated retry');
    await frames()[1].evaluate(() => document.querySelector('input').accept = 'image/*');
    await get('#upload').setInputFiles(file);
    await get('.file').waitFor();
    await ask('첨부 확인');
    assert.deepEqual((await outbox()).map(x => x.length), [4,3,4]);
    assert.match(await get('.gemini .notice').innerText(), /첨부/);
    console.log('PASS incompatible file blocked, other providers unaffected');
    await get('#settings').click();
    await get('#claudeAuto').uncheck();
    await get('#settingsForm .primary').click();
    await page.reload();
    await waitForReady(2);
    assert.equal(await get('.claude iframe').count(), 0);
    await ask('직접 전송 모드');
    assert.deepEqual(await outbox(), [[['직접 전송 모드',[]]],[['직접 전송 모드',[]]],[]]);
    assert.equal(await get('.claude .copy').isVisible(), true);
    const previousLoads = opened.length;
    await get('.claude .refresh').click();
    await get('.claude .refresh:enabled').waitFor();
    assert.deepEqual(opened.slice(previousLoads),['claude.ai']);
    assert(await frames()[2].locator('#cookie-prompt').isHidden());
    assert.equal(await frames()[2].evaluate(()=>window.choices),0);
    assert(await get('.claude .copy').isVisible());
    assert.deepEqual((await outbox()).map(x=>x.length),[1,1,0]);
    await get('#settings').click();
    await get('#claudeAuto').check();
    await get('#settingsForm .primary').click();
    await waitForReady(3);
    await ask('세 곳에 전송');
    assert.deepEqual((await outbox()).map(x => x.length), [2,2,1]);
    assert.deepEqual(errors, []);
    console.log('PASS saved manual setting, re-enabled three-way delivery, no page errors');
    loginScreen = '<form id="challenge-form"><input type="checkbox"></form>';
    await get('.claude .reset').click();
    await get('.claude .reconnect').waitFor();
    assert.equal(await get('.claude .status').innerText(), '보안 확인');
    await ask('보안 확인 중 작성한 질문');
    const readyOutbox = () => Promise.all(frames().slice(0,2).map(f => f.evaluate(() => window.outbox.length)));
    assert.deepEqual(await readyOutbox(), [3,3]);
    loginScreen = '<form><input type="email"></form>';
    await get('.claude .reconnect').click();
    await get('.claude .reconnect:enabled').waitFor();
    assert.equal(await get('.claude .status').innerText(), '로그인 필요');
    loginScreen = '';
    await get('.claude .reconnect').click();
    await get('.claude .retry').waitFor();
    assert.deepEqual((await outbox())[2], []);
    await get('.claude .retry').click();
    await get('.claude .reset:enabled').waitFor();
    assert.deepEqual((await outbox())[2], [['보안 확인 중 작성한 질문',[]]]);
    assert.deepEqual(await readyOutbox(), [3,3]);
    assert.deepEqual(errors, []);
    console.log('PASS verification and login states, reconnect without resending, explicit retry on one site');
    await page.setViewportSize({width:960,height:920});
    for (const variant of ['textarea','rich']) {
      geminiVariant = variant;
      await get('#newAll').click();
      await waitForReady(3);
      await ask(first);
      await get('#upload').setInputFiles(file);
      await get('.file').waitFor();
      await ask(text);
      assert.deepEqual(await outbox(),hosts.map(() => [[first,[]],[text,[[file.name,file.buffer.length]]]]));
      assert.equal(await frames()[1].locator('aside textarea').first().inputValue(), '검색어 유지');
      console.log('PASS Gemini Korean '+variant+', follow-up, file, no search field changes');
    }
    geminiVariant = '';
    const mobile = '<textarea data-mobile-composer-prompt id="mobile-composer-prompt">이전 질문</textarea>';
    const desktop = '<div id="prompt-textarea" contenteditable="true"><p>이전 질문</p></div>';
    for (gptEditor of [mobile, desktop]) {
      await get('#newAll').click();
      await waitForReady(3);
      assert.deepEqual(await outbox(), [[],[],[]]);
      await ask('새 질문');
      assert.deepEqual(await outbox(), hosts.map(() => [['새 질문',[]]]));
      await get('.chatgpt .previous').click();
      assert.equal(await get('#previousText').inputValue(), '이전 질문');
      assert.equal(await get('#question').inputValue(), '');
      assert(!JSON.stringify(await page.evaluate(() => ({...localStorage}))).includes('이전 질문'));
      await page.keyboard.press('Escape');
      await ask('후속 질문');
      assert.deepEqual(await outbox(), hosts.map(() => [['새 질문',[]],['후속 질문',[]]]));
      console.log('PASS restored ChatGPT '+(gptEditor === mobile ? 'textarea' : 'rich editor')+', tab-only backup, no duplicate text');
    }
    gptEditor = mobile;
    await get('#newAll').click();
    await waitForReady(3);
    await frames()[0].locator('textarea').fill('다른 초안');
    await ask('나중에 다시 보낼 질문');
    assert.equal(await frames()[0].locator('textarea').inputValue(), '다른 초안');
    assert.equal(await get('.chatgpt .status').innerText(), '초안 있음');
    assert.deepEqual((await outbox()).map(x => x.length), [0,1,1]);
    await frames()[0].locator('textarea').fill('');
    await get('.chatgpt .retry').click();
    await get('.chatgpt .reset:enabled').waitFor();
    assert.deepEqual(await outbox(), hosts.map(() => [['나중에 다시 보낼 질문',[]]]));
    await get('#newAll').click();
    await waitForReady(3);
    await frames()[0].locator('input[type=file]').setInputFiles(file);
    await ask('첨부 보호');
    assert.equal(await get('.chatgpt .status').innerText(), '첨부 있음');
    assert.equal(await frames()[0].locator('textarea').inputValue(), '이전 질문');
    assert.deepEqual((await outbox()).map(x => x.length), [0,1,1]);
    console.log('PASS explicit draft changes, per-panel retry and attachment protection');
    gptEditor = '';
    await get('#newAll').click();
    await waitForReady(3);
    await frames()[0].locator('textarea').evaluate(n => {
      n.value = '뒤늦게 복원한 글';
      n.dispatchEvent(new Event('input', {bubbles:true}));
    });
    await ask('뒤늦게 복원한 글');
    assert.deepEqual(await outbox(), hosts.map(() => [['뒤늦게 복원한 글',[]]]));
    await get('.chatgpt .previous').click();
    assert.equal(await get('#previousText').inputValue(), '뒤늦게 복원한 글');
    assert.equal(await get('#previousList option').count(), 2);
    await get('#previousList').selectOption({index:0});
    assert.equal(await get('#previousText').inputValue(), '이전 질문');
    await page.keyboard.press('Escape');
    await get('#newAll').click();
    await waitForReady(3);
    await frames()[0].locator('textarea').fill('직접 작성한 새 글');
    await ask('공통 질문');
    assert.equal(await get('.chatgpt .status').innerText(), '초안 있음');
    assert.equal(await frames()[0].locator('textarea').inputValue(), '직접 작성한 새 글');
    assert.deepEqual((await outbox()).map(x => x.length), [0,1,1]);
    const names = ['ChatGPT','Gemini','Claude'];
    assert.equal(await get('.panel.active .refresh + .reset').count(),3);
    await get('#question').fill('공통 초안');
    await get('#upload').setInputFiles(file);
    const dialog = page.waitForEvent('dialog');
    const cancelRefresh = get('.chatgpt .refresh').click();
    const confirm = await dialog;
    assert.match(confirm.message(),/작성 중/);
    await confirm.dismiss();
    await cancelRefresh;
    await get('.chatgpt .refresh:enabled').waitFor();
    assert.equal(await frames()[0].locator('textarea').inputValue(), '직접 작성한 새 글');
    await frames()[0].locator('textarea').fill('');
    const activeTurn = await page.evaluate(()=>panels.map(p=>p.turn));
    await frames()[2].locator('input[type=file]').setInputFiles(file);
    const blocked = page.waitForEvent('dialog');
    const keepFile = get('.claude .refresh').click();
    const warning = await blocked;
    assert.match(warning.message(),/첨부파일/);
    await warning.dismiss();
    await keepFile;
    await get('.claude .refresh:enabled').waitFor();
    assert.equal(await frames()[2].locator('input[type=file]').evaluate(n=>n.files.length),1);
    await frames()[2].locator('input[type=file]').setInputFiles([]);
    for (let i=0;i<hosts.length;i++) {
      const button=get('.panel .refresh').nth(i);
      assert.equal(await button.getAttribute('aria-label'),names[i]+' 새로고침');
      const frame=frames()[i], loads=opened.length;
      const route='/conversations/keep-'+i+'?view=thread#answer';
      await frame.evaluate(path=>history.replaceState({},'',path),route);
      const reloaded=page.waitForEvent('framenavigated',{predicate:f=>f===frame});
      await button.click();
      await reloaded;
      await page.waitForFunction(()=>!document.querySelector('.refresh:disabled'));
      await waitForReady(3);
      assert.equal(frame.url(),'https://'+hosts[i]+route);
      assert.deepEqual(opened.slice(loads),[hosts[i]]);
      assert.deepEqual((await outbox()).map(x=>x.length),hosts.map((_,j)=>j<=i ? 0 : 1));
      assert.equal(await get('.active.panel').count(),3);
      assert.equal(await get('#question').inputValue(),'공통 초안');
      assert.equal(await get('.file').count(),1);
      assert.deepEqual(await page.evaluate(()=>panels.map(p=>p.turn)),activeTurn);
    }
    assert(await get('.chatgpt .retry').isVisible());
    console.log('PASS in-place reload of each provider, draft cancel, retry, common draft, file, matching turns and no resubmission');
    for(const width of [1366,1100,952,800,701,390,320]) {
      await page.setViewportSize({width,height:800});
      const overflow=await get('.toolbar').evaluateAll(bars=>bars.some(bar=>
        bar.scrollWidth>bar.clientWidth+1 || bar.querySelector('.expand').getBoundingClientRect().right>bar.getBoundingClientRect().right+1));
      assert.equal(overflow,false,'toolbar at '+width);
    }
    await page.setViewportSize({width:1366,height:768});
    await page.reload();
    await waitForReady(3);
    assert.equal(await get('#previousList option').count(), 0);
    assert.equal(await get('#previousText').inputValue(), '');
    await get('.chatgpt .launch').click();
    console.log('PASS delayed restore, same question, multiple backups, initial typing, cleared on reload');
    geminiVariant = 'searchOnly';
    await get('#newAll').click();
    await waitForReady(2);
    await frames()[1].locator('main textarea').waitFor();
    assert.equal(await get('.gemini .status').getAttribute('data-kind'), 'busy');
    assert.deepEqual(errors, []);
    console.log('PASS Gemini search and hidden inputs do not count as ready');
  } finally { await ctx.close(); }
}
test().catch(err => {console.error(err); process.exitCode = 1;});
