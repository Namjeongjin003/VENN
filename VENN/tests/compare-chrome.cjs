'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {once} = require('node:events');
const {make,envelope} = require('./mock.cjs');
const base = path.resolve(process.argv[2] || '.');
const {createServer,port,host} = require(path.join(base,'server/main.cjs'));
const {defaultModel,extensionId} = require(path.join(base,'server/config.cjs'));
const dir = path.join(base,'extension');
const secret = 'FOR-LOCAL-TESTS-ONLY';
function chatPage(host) {
  const i = ['chatgpt.com','gemini.google.com','claude.ai'].indexOf(host);
  const templates = [
    '<div data-turn="user"><div data-message-author-role="user"><div class="whitespace-pre-wrap user"></div></div></div><div data-turn="assistant"><div data-message-author-role="assistant"><div class="markdown"><p class="answer"></p><button>PRIVATE-TOOL</button></div></div></div>',
    '<user-query><user-query-content><div class="query-text user"></div></user-query-content></user-query><model-response><model-thoughts>PRIVATE-THOUGHT</model-thoughts><message-content><div class="markdown"><p class="answer"></p></div></message-content></model-response>',
    '<div data-testid="user-message"><p class="user"></p></div><div class="font-claude-response"><div class="standard-markdown"><p class="answer"></p></div></div>'
  ];
  const reply = ['신청은 밤 11시 59분까지입니다. 교육비는 무료입니다.','점검으로 오후 6시 마감합니다. 교육비는 무료입니다.','접수는 23시 59분 마감입니다. 교육비는 무료입니다.'][i];
  const editor = i===2 ? '<div contenteditable="true" class="ProseMirror" role="textbox"><p><br></p></div>' :
    '<textarea id="prompt-textarea" aria-label="Gemini에게 물어보기"></textarea>';
  return `<!doctype html><meta charset="utf-8"><main><section></section>
    <form>${editor}<button type="button" data-testid="send-button">전송</button></form></main>
    <script>
    const input=document.querySelector('textarea,[contenteditable]');
    function add(q,a) {
      const block = document.createElement('article');
      block.innerHTML=${JSON.stringify(templates[i])};
      block.querySelector('.user').textContent=q;
      block.querySelector('.answer').textContent=a;
      document.querySelector('section').append(block);
    }
    add('오래된 질문','PRIVATE-OLDER');
    document.querySelector('form button').onclick=()=>{
      add(input.value ?? input.innerText,${JSON.stringify(reply)});
      if (input.tagName==='TEXTAREA') input.value=''; else input.replaceChildren();
    };
    </script>`;
}
(async () => {
  const ctx = await chromium.launchPersistentContext('',{
    channel:'chrome',headless:true,locale:'ko-KR',ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging'],viewport:{width:1440,height:900}
  });
  let app;
  try {
    const page = ctx.pages()[0];
    page.setDefaultTimeout(5000);
    const cdp = await ctx.browser().newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked',{path:dir});
    assert.equal(id,extensionId(dir));
    const origin = 'chrome-extension://'+id;
    const config = {origin,model:defaultModel,apiKey:''};
    const api=[],posts=[],errors=[],requests=[],models=[];
    let mode = 'ok';
    app = createServer(config,async (url,options) => {
      const payload = JSON.parse(options.body);
      const input = JSON.parse(payload.input);
      models.push(payload.model);
      api.push(input);
      assert.equal(options.headers['x-goog-api-key'],secret);
      assert(!JSON.stringify(payload).includes('PRIVATE-DRAFT'));
      await new Promise(r => setTimeout(r,250));
      if (mode==='quota') return new Response('',{status:429});
      if (mode==='busyModel') return new Response('',{status:503});
      if (mode==='bad') return Response.json({steps:[]});
      if (mode==='network') throw new Error('offline');
      if (mode==='timeout') throw new DOMException('timeout','TimeoutError');
      return envelope(make(input));
    });
    app.on('request',req => {
      if (req.method === 'POST') {
        let body = '';
        req.on('data', c => body+=c);
        req.on('end', () => posts.push(JSON.parse(body)));
      }
    });
    const testPort = process.env.TEST_LOOPBACK === '1' ? port+1 : port;
    app.listen(testPort,host);
    await once(app,'listening');
    if (testPort!==port) {
      await ctx.route('http://127.0.0.1:43117/compare',r=>r.continue({url:'http://127.0.0.1:'+testPort+'/compare'}));
    }
    page.on('pageerror', e=>errors.push(String(e)));
    page.on('console', m=> {if(m.type()==='error') console.log('browser:',m.text().slice(0,180));});
    page.on('request',r => { if(/^https?:/.test(r.url())) requests.push(r.url()); });
    // Only main provider navigations get local HTML fixtures. No live provider calls.
    await ctx.route(/^https:/,r => r.fulfill({contentType:'text/html', body:chatPage(new URL(r.request().url()).hostname)}));
    await page.goto(origin+'/index.html');
    const $ = s=>page.locator(s);
    const click = s=>$(s).click();
    const shot = async (tag) => {if(process.env.CAPTURE) await page.screenshot({path:'.cache/cx-'+tag+'.png',animations:'disabled'});};
    await page.waitForFunction(()=>document.querySelectorAll('.status[data-kind=ok]').length===3);
    assert.equal(await page.title(),'VENN');
    assert.equal(await page.evaluate(()=>chrome.runtime.getManifest().name),'VENN');
    assert.equal(await $('#brand').count(),0);
    await shot('home');
    if (process.env.CAPTURE==='1') {
      await $('.top').screenshot({path:'.cache/venn-light.png'});
      await page.evaluate(()=>document.documentElement.dataset.theme='dark');
      await $('.top').screenshot({path:'.cache/venn-dark.png',animations:'disabled'});
      await page.evaluate(()=>document.documentElement.dataset.theme='light');
      await click('#settings');
      await $('#preferences').screenshot({path:'.cache/venn-prefs.png',animations:'disabled'});
      await click('#preferences .close');
    }
    await click('#compareOpen');
    assert(await $('#cxBusy').isHidden());
    const current = await page.evaluate(()=>[sampleQuestion, Object.values(answers)]);
    assert.deepEqual(current,await page.evaluate(()=>[comparisonCases[0].question,comparisonCases[0].answers]));
    assert(await $('#cxCase').isHidden());
    assert(await $('#cxStart').isDisabled());
    assert(await $('#cxAlternate').isHidden());
    await click('#compare .close');
    const ask = async text=>{
      await $('#question').fill(text);
      await click('#send');
      await $('#send:not(.loading)').waitFor();
    };
    const liveQuestion = '언제 마감하나요? 교육비도 알려 주세요.';
    await ask(liveQuestion);
    assert.equal(posts.length,0);
    const gemini = page.frames().find(f=>f.url().startsWith('https://gemini.google.com'));
    await gemini.locator('.user').last().evaluate(n=>n.textContent='다른 질문');
    await click('#compareOpen');
    const readDone = async ()=>$('#cxRefresh:enabled').waitFor();
    await readDone();
    assert.equal(await $('.cx-answer').count(),2);
    assert.match(await $('#cxReadStatus').innerText(),/다른 질문/);
    await gemini.locator('.user').last().evaluate((n,s)=>n.textContent=s,liveQuestion);
    await gemini.locator('model-response').last().evaluate(n=>n.setAttribute('aria-busy','true'));
    await click('#cxRefresh');
    await readDone();
    assert.match(await $('#cxReadStatus').innerText(),/작성 중/);
    await gemini.locator('model-response').last().evaluate(n=>n.removeAttribute('aria-busy'));
    await click('#compare .close');
    await $('#question').fill('PRIVATE-DRAFT');
    await click('#compareOpen');
    await readDone();
    assert.equal(await $('.cx-answer').count(),3);
    assert.equal(await $('#cxQuestion').innerText(),liveQuestion);
    await shot('open');
    assert.equal((await $('.cx-head').innerText()).trim(),'답변 비교하기');
    assert.equal(await $('.cx-head .cx-demo').count(),0);
    assert(await $('.cx-head .close').isVisible());
    if (process.env.CAPTURE==='1') await $('#compare').screenshot({path:'.cache/drawer030.png',animations:'disabled'});
    await click('#cxDetails summary');
    const entry = $('#cxInputs textarea').first();
    const saved = await entry.inputValue();
    await entry.fill('user@example.invalid');
    assert(await $('#cxStart').isDisabled());
    assert.match(await $('#cxError').innerText(),/개인정보/);
    await entry.fill(saved);
    await click('#cxDetails summary');
    console.log('PASS on-demand matching, stale and streaming excluded, manual edit and local privacy block');
    await $('#cxChoices input').nth(1).uncheck();
    await $('#cxChoices input').nth(2).uncheck();
    assert(await $('#cxStart').isDisabled());
    assert.match(await $('#cxError').innerText(),/두 개/);
    await $('#cxChoices input').nth(1).check();
    await $('#cxChoices input').nth(2).check();
    assert.equal(posts.length,0);
    assert.equal(api.length,0);
    await click('#cxStart');
    await $('#cxError').waitFor();
    console.log('Startup:',await $('#cxError').innerText());
    assert.match(await $('#cxError').innerText(),/키가 비어/);
    assert.equal(api.length,0);
    config.apiKey = secret;
    const old = await page.evaluate(()=>({...localStorage}));
    const preview = await $('.cx-answer p').allTextContents();
    await page.evaluate(()=>{const button=document.querySelector('#cxStart');button.click();button.click()});
    await $('#cxBusy').waitFor();
    await $('#cxReport').waitFor();
    assert(await $('#cxBusy').isHidden());
    assert.equal(api.length,1);
    assert.deepEqual(Object.values(api[0].answers),preview);
    assert.deepEqual(await $('.cx-card h4').allTextContents(),['공통 의견','고유 의견','상충 정보','추가 검증 필요','종합 답변']);
    assert.equal(await $('.cx-ask').count(),0);
    assert.deepEqual(await $('.cx-table td').allTextContents(),['밤 11시 59분','오후 6시','23시 59분']);
    assert.equal(await $('.cx-unique strong').innerText(),'Gemini');
    assert.match(await $('.cx-common').innerText(),/무료/);
    assert(!/Answer [ABC]/.test(await $('#cxReport').innerText()));
    assert(!JSON.stringify(api).match(/ChatGPT|Gemini|Claude|PRIVATE-DRAFT|FOR-LOCAL/));
    assert.equal(posts.length,2);
    assert.deepEqual(Object.keys(posts[1]),['live']);
    assert.deepEqual(posts[1].live,api[0]);
    assert(!JSON.stringify(posts).includes('PRIVATE-'));
    console.log('PASS actual Chrome to loopback, no automatic POST, preview, checks, busy lock, one upstream call and five sections');
    await shot('report');
    for(const [width,height] of [[1366,768],[800,600],[390,844],[320,640]]) {
      await page.setViewportSize({width,height});
      const overflow = await page.evaluate(()=>['#compare','.cx-scroll','.cx-foot','body'].filter(s=>{
        const el=document.querySelector(s);return el.scrollWidth > el.clientWidth+1;
      }));
      assert.deepEqual(overflow,[]);
      if(width===390) await shot('mobile');
    }
    await page.setViewportSize({width:1440,height:900});
    // Intercept copy in this isolated page, leaving the user's clipboard intact.
    await page.evaluate(()=>{navigator.clipboard.writeText=async text=>{window.copied=text}});
    await click('#cxCopy');
    const copied = await page.evaluate(()=>window.copied);
    for (const t of ['공통 의견','고유 의견','상충 정보','추가 검증 필요','종합 답변','오후 6시']) assert(copied.includes(t));
    assert(!copied.includes('후속 질문'));
    await click('#cxAgain');
    await $('#cxReport').waitFor();
    assert.equal(api.length,2);
    assert.notDeepEqual(posts[1].live.answers,posts[2].live.answers);
    await click('#compare .close');
    assert.equal(await $('#question').inputValue(),'PRIVATE-DRAFT');
    assert.equal(await $('.panel.active').count(),3);
    await page.waitForFunction(()=>!document.querySelector('#compare').open && !document.querySelector('#cxPrompt').value);
    assert.equal(await $('#cxPrompt').inputValue(),'');
    const gpt = page.frames().find(f=>f.url().startsWith('https://chatgpt.com'));
    await gpt.evaluate(()=>{
      const article=document.querySelector('article:last-of-type');
      const prompt=article.querySelector('.user').textContent;
      const reply=article.querySelector('.answer').textContent;
      document.querySelector('section').replaceChildren(article);
      article.innerHTML='<h4 class="sr-only">내가 한 말: You said:</h4><div class="q"></div><button>메시지 복사</button><h4 class="sr-only">ChatGPT 답변: ChatGPT said:</h4><p></p><button aria-label="복사"></button><div>PRIVATE-FOOTER</div>';
      article.querySelector('.q').textContent=prompt;
      article.querySelector('p').textContent=reply;
    });
    await gemini.locator('.answer').last().evaluate(n=>n.append(' Gemini는 AI이며 인물 등에 관한 정보 제공 시 실수를 할 수 있습니다. 개인 정보 보호 및 Gemini'));
    await click('#compareOpen');
    await readDone();
    assert.equal(await $('.cx-answer').count(),3);
    assert.equal(await $('#cxQuestion').innerText(),liveQuestion);
    assert.deepEqual((await $('.cx-answer p').allTextContents()).sort(),preview.slice().sort());
    await click('#compare .close');
    await page.waitForFunction(()=>!document.querySelector('#cxPrompt').value);
    await page.evaluate(()=>comparisonTurn.clear());
    await click('#compareOpen');
    await readDone();
    assert.equal(await $('.cx-answer').count(),3);
    assert(!(await $('#cxAnswers').textContent()).match(/PRIVATE|실수|정보 보호/));
    await click('#compare .close');
    console.log('PASS reopened matching history, compact headings, Gemini disclaimer and action exclusion');
    assert.deepEqual(old,await page.evaluate(()=>({...localStorage})));
    assert(!(await page.content()).includes(secret));
    console.log('PASS no persistence, no key, full copy, changed order, no follow-up, responsive results');
    await click('#settings');
    await $('#theme').selectOption('dark');
    await click('#settingsForm .primary');
    await click('#compareOpen');
    await readDone();
    await shot('dark');
    await $('#cxChoices input').first().uncheck();
    await click('#cxStart');
    await $('#cxReport').waitFor();
    assert.deepEqual(await $('.cx-table thead th').allTextContents(),['비교 항목','Gemini','Claude']);
    assert(!JSON.stringify(api.at(-1)).includes('밤 11시'));
    assert.equal(await $('html').getAttribute('data-theme'),'dark');
    await click('#cxEdit');
    for (const [err,rx] of [['quota',/한도/],['bad',/JSON/],['network',/네트워크/],['timeout',/초과/],['busyModel',/혼잡/]]) {
      mode=err;
      const count = api.length;
      await click('#cxStart');
      await $('#cxError').waitFor();
      assert.match(await $('#cxError').textContent(),rx);
      assert.equal(api.length,count+1);
    }
    assert.equal(await $('.status[data-kind=ok]').count(),3);
    assert(await $('#cxAlternate').isVisible());
    assert(models.every(model=>model===defaultModel));
    const calls = api.length;
    mode='ok';
    await click('#cxAlternate');
    await $('#cxReport').waitFor();
    assert.equal(api.length,calls+1);
    assert.equal(models.at(-1),'gemini-3.1-flash-lite');
    assert.match(await $('#cxReport').innerText(),/gemini-3\.1-flash-lite/);
    await click('#cxAgain');
    await $('#cxReport').waitFor();
    assert.equal(models.at(-1),defaultModel);
    await click('#cxEdit');
    console.log('PASS 503 manual alternative for one click, no automatic retry, default restored');
    await new Promise(r=>app.close(r));
    await click('#cxStart');
    await $('#cxError').waitFor();
    assert.match(await $('#cxError').textContent(),/로컬 서버/);
    await click('#compare .close');
    assert.equal(await $('#question').inputValue(),'PRIVATE-DRAFT');
    assert.deepEqual(errors,[]);
    assert.deepEqual([...new Set(requests)].sort(),['http://127.0.0.1:43117/compare','https://chatgpt.com/','https://claude.ai/new','https://gemini.google.com/app']);
    console.log('PASS two sources, dark mode, quota, format, network, timeout, offline, no additional destinations');
  } finally { app?.close(); await ctx.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
