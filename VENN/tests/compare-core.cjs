'use strict';
const {once} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || '.');
const comparison = path.join(root,'extension/compare');
const engine = require(path.join(comparison,'analysis'));
const examples = require(path.join(comparison,'cases'));
const privacy = require(path.join(comparison,'privacy'));
const {createServer,host} = require(path.join(root,'server/main.cjs'));
const {analyze} = require(path.join(root,'server/gemini.cjs'));
const {defaultModel} = require(path.join(root,'server/config.cjs'));
const {make,envelope} = require('./mock.cjs');
const config = {apiKey:'NON-CREDENTIAL-TEST-MARKER',model:defaultModel,origin:'chrome-extension://'+'a'.repeat(32)};
const slots = [0,1,2];
const names = ['ChatGPT','Gemini','Claude'];
const request = {example:'haebom',slots};
const data = engine.prepare(request);
const ids = Object.keys(data.answers);
const row = (topic,values) => ({topic,values:Object.fromEntries(ids.map((id,i)=>[id,values[i]]))});
const asResult = conflicts => ({...make(data),conflicts});
const field = (topic,values) => engine.checked(asResult([row(topic,values)]),ids).conflicts.length;
async function test() {
  for (const item of examples) {
    assert(!privacy([item.question,...item.answers]));
    let last = [];
    const orders = new Set();
    for(let n=0;n<200;n++) {
      const r = engine.plan(item.id,slots,last);
      assert.notDeepEqual(r.slots,last);
      last=r.slots;
      orders.add(last.join());
      const payload=engine.prepare(r);
      assert.deepEqual(Object.keys(payload),['question','answers']);
      assert(!/ChatGPT|Gemini|Claude/i.test(JSON.stringify(payload)));
      assert.deepEqual(Object.values(payload.answers),last.map(i=>item.answers[i]));
      const synthetic = { ...make(payload),conflicts:[{topic:'시험',values:payload.answers}],
        unique:ids.map(id => ({source:id,point:id+'의 의견'})) };
      const report = engine.restore(synthetic,last,names);
      assert.deepEqual(report.columns,names);
      assert.deepEqual(report.conflicts[0].values,item.answers);
      assert.deepEqual(report.unique.map(x=>x.point),last.map(i=>names[i]+'의 의견'));
    }
    assert.equal(orders.size,6);
  }
  for(const pair of [[2,0],[1,0],[2,1]]) {
    const part=engine.prepare({example:'haebom',slots:pair});
    const result=engine.restore(make(part),pair,names);
    assert.deepEqual(result.columns,pair.slice().sort().map(i=>names[i]));
  }
  assert.equal(engine.clean('안녕하세요, 저는 ChatGPT입니다. 등록 가능합니다.'),'등록 가능합니다.');
  const short = {...make(data),verify:['Answer A와 C는 최초 공고 A, Answer B는 정정 공고 B를 근거로 듭니다.','답변 A, B, C']};
  assert.deepEqual(engine.restore(short,[2,1,0],names).verify,
    ['Claude와 ChatGPT는 최초 공고 A, Gemini는 정정 공고 B를 근거로 듭니다.','Claude, Gemini, ChatGPT']);
  assert(!/gemini|claude|chatgpt|클로드/i.test(engine.clean('Gemini: Claude와 ChatGPT, 클로드입니다.')));
  assert.throws(()=>engine.plan('agree',[0]),/FEW/);
  assert.throws(()=>engine.prepare({example:'agree',slots:[0,0]}),/INVALID/);
  console.log('PASS all six 3-way permutations x 4 cases, three pairs, identifier cleaning and source restoration');
  assert.equal(field('지원금',['월 50만 원씩 3개월','총 150만 원','1,500,000원']),0);
  const grant = row('지원금 액수',['3개월간 매월 최대 50만 원','미언급','3개월간 총 최대 150만 원']);
  const deadline = row('신청 마감 시간',['밤 11시 59분','오후 6시','23시 59분']);
  const output = engine.checked({...asResult([deadline,grant]),summary:['교육비는 무료입니다.','마감 시간과 지원금 액수가 상충합니다.','공고를 확인하세요.']},ids);
  assert.deepEqual(output.conflicts,[deadline]);
  assert.deepEqual(output.summary,['교육비는 무료입니다.','공고를 확인하세요.']);
  assert.equal(field('지원금',['월 최대 50만 원 (3개월)','명시되지 않음','총 최대 150만 원']),0);
  assert.equal(field('지원금',['3개월간 매월 최대 50만 원','미언급','5개월간 월 최대 30만 원']),1);
  assert.equal(field('지원금',['3개월간 월 최대 50만 원','미언급','3개월간 총 150만 원']),1);
  assert.equal(field('마감',['밤 11시 59분','23:59','미언급']),0);
  assert.equal(field('마감',['밤 11시 59분','오후 6시','미언급']),1);
  assert.equal(field('자격',['가능','불가','가능']),1);
  assert.equal(field('자격',['가능','미언급','미언급']),0);
  assert.equal(field('지급 조건',['출석 시 최대 50만 원','조건 없이 50만 원','미언급']),1);
  const money = row('금액',['8만 원','10만 원','12만 원']);
  const date = row('날짜',['7월 5일','7월 8일','7월 10일']);
  assert.equal(engine.checked(asResult([money,date]),ids).conflicts.length,2);
  assert.equal(engine.checked(asResult([]),ids).conflicts.length,0);
  for (const invalid of [{questions:['하나']},{summary:['하나. 둘. 셋. 넷.']},{summary:['1','2','3','4']},{common:['1','2','3','4']},
      {conflicts:[{topic:'마감',values:{}}]},{unique:[{source:'ChatGPT',point:'안됨'}]},{extra:'no'}]) {
    assert.throws(()=>engine.checked({...make(data),...invalid},ids),/FORMAT/);
  }
  console.log('PASS mock common/conflict structures, equal amounts and times, omissions, conditional differences and schema limits');
  const blocked=['user@example.invalid','010-0000-0000','+82 10 0000 0000','900101-1234567',
    '0000 0000 0000 0000','계좌번호 123-456-123456','서울시 강남구 예시로 123','예시동 77-2',
    'api_key = test-credential','Authorization: Bearer test-token','eyJdemo.example.signature','０１０-００００-００００'];
  for(const raw of blocked) {
    assert(privacy([raw]));
    for (const input of [{question:raw,answers:['하나','둘','셋']},{question:'테스트',answers:['하나',raw,'셋']}]) {
      // Load the browser branch with a deliberately unsafe test fixture, without changing the release.
      const sandbox={comparisonCases:[{id:'haebom',...input}],comparisonPrivacy:privacy};
      vm.runInNewContext(fs.readFileSync(path.join(comparison,'analysis.js'),'utf8'),sandbox);
      assert.throws(()=>sandbox.comparisonEngine.prepare(request),/PRIVACY/);
    }
  }
  console.log('PASS 12 synthetic sensitive strings blocked in both question and answer before fetch');
  const live = engine.live('조건은 무엇인가요?', ['ChatGPT입니다. 신청 가능','제외된 답변','다음 달부터 가능'],[2,0]);
  assert.deepEqual(engine.prepare(live),{question:'조건은 무엇인가요?',answers:{'Answer A':'다음 달부터 가능','Answer B':'신청 가능'}});
  assert.throws(()=>engine.live('확인',['x'.repeat(20001),'두 번째'],[0,1]),/LONG/);
  for(const text of blocked) assert.throws(()=>engine.live('질문',[text,'글'],[1,0]),/PRIVACY/);
  assert.throws(()=>engine.prepare({live:{...live.live,url:'https://example.invalid'}}),/INVALID/);
  assert.throws(()=>engine.prepare({live:{question:'질문',answers:{'Answer A':'답변',Claude:'다른 답변'}}}),/INVALID/);
  console.log('PASS live selection, limits, privacy, reject extra fields and identifying keys');
  let count=0;
  const checkUpstream = async (url,opt) => {
    count++;
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(opt.redirect,'error');
    assert.equal(opt.headers['x-goog-api-key'],config.apiKey);
    assert(!opt.body.includes(config.apiKey));
    const payload = JSON.parse(opt.body);
    assert.equal(payload.model,'gemini-3.5-flash-lite');
    assert.equal(payload.store,false);
    assert.equal(payload.tools,undefined);
    assert.deepEqual(JSON.parse(payload.input),data);
    assert.deepEqual(payload.response_format.schema,engine.schema(ids));
    assert.deepEqual(payload.response_format.schema.required,['common','unique','conflicts','verify','summary']);
    assert(!Object.hasOwn(payload.response_format.schema.properties,'questions'));
    assert(!payload.system_instruction.includes('questions'));
    assert.equal(payload.response_format.mime_type,'application/json');
    return envelope(make(data));
  };
  assert.deepEqual(await analyze(data,config,checkUpstream),make(data));
  assert.equal(count,1);
  await assert.rejects(analyze(data,{...config,apiKey:''},checkUpstream),/NO_KEY/);
  for(const [status,err] of [[400,'CONFIG'],[403,'KEY'],[429,'QUOTA'],[502,'NETWORK'],[503,'UNAVAILABLE'],[504,'TIMEOUT']]) {
    await assert.rejects(analyze(data,config,async()=>new Response('secret',{status})),new RegExp(err));
  }
  await assert.rejects(analyze(data,config,async()=>new Response('{')),/FORMAT/);
  await assert.rejects(analyze(data,config,async()=>envelope({})),/FORMAT/);
  await assert.rejects(analyze(data,config,async()=>envelope({...make(data),verify:[config.apiKey]})),/FORMAT/);
  await assert.rejects(analyze(data,config,async(url,{signal})=>new Promise((resolve,reject)=>{
    const timer=setTimeout(resolve,500);
    signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason);});
  }),15),/TIMEOUT/);
  console.log('PASS fixed Gemini request, store=false, no search, key isolated, HTTP errors, timeout and malformed output');
  let release;
  const app = createServer(config,async (url,opt)=>{
    const reply = await checkUpstream(url,opt);
    await new Promise(resolve=>{release=resolve;});
    return reply;
  });
  app.listen(0,host);
  await once(app,'listening');
  try {
    const addr = app.address();
    assert.equal(addr.address,'127.0.0.1');
    const post=(body,origin=config.origin,route='/compare')=>fetch('http://'+host+':'+addr.port+route,{
      method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
    for(const origin of ['https://example.invalid','null','chrome-extension://'+'b'.repeat(32)]) {
      const response=await post(request,origin);
      assert.equal(response.status,403);
      assert(!response.headers.has('access-control-allow-origin'));
    }
    assert.equal((await post(request,config.origin,'/compare?url=test')).status,403);
    for(const input of [{...request,question:'not allowed'},{...request,example:'unlisted'},
       {...request,model:'other'},{...request,alternate:'other'},{...request,alternate:true,url:'https://example.invalid'},
       {...request,url:'https://example.invalid'},{...request,slots:[1,1]},{...request,slots:[1,'0']}]) {
      assert.equal((await post(input)).status,400);
    }
    assert.equal((await post('a'.repeat(512))).status,413);
    assert.equal((await post({live:{...live.live,question:'user@example.invalid'}})).status,422);
    assert.equal((await post({live:{...live.live,question:'x'.repeat(8001)}})).status,413);
    assert.equal((await post({live:{...live.live,model:'other'}})).status,400);
    assert.equal(count,1);
    const first=post(request);
    for(let i=0;!release && i<100;i++) await new Promise(r=>setTimeout(r,10));
    assert(release);
    assert.equal((await post(request)).status,409);
    release();
    const result = await first;
    assert.equal(result.headers.get('cache-control'),'no-store');
    assert.equal(result.headers.get('access-control-allow-origin'),config.origin);
    assert(!JSON.stringify(await result.json()).includes(config.apiKey));
    assert.equal(count,2);
    console.log('PASS localhost-only, exact origin and path, reject arbitrary bodies, fail closed and busy lock');
  } finally {release?.();app.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
