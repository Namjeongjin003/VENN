'use strict';
const http = require('node:http');
const {prepare} = require('../extension/compare/analysis.js');
const {analyze} = require('./gemini.cjs');
const {settings,defaultModel} = require('./config.cjs');
const alternative = 'gemini-3.1-flash-lite';
const host = '127.0.0.1';
const port = 43117;
const errors = {INVALID:400, FEW:400, LONG:413, PRIVACY:422, NO_KEY:503, KEY:403, CONFIG:400, FORMAT:502, NETWORK:502, TIMEOUT:504, QUOTA:429, BUSY:409, UNAVAILABLE:503};
function createServer(config, fetcher) {
  if (!/^chrome-extension:\/\/[a-p]{32}$/.test(config.origin)) throw Error('ID');
  let busy = false;
  return http.createServer({requestTimeout:10000, headersTimeout:5000}, async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    const reply = (status, data) => { res.writeHead(status); res.end(JSON.stringify(data)); };
    if (req.headers.host !== host+':'+req.socket.localPort || req.headers.origin !== config.origin ||
        req.url !== '/compare') return reply(403,{error:'DENIED'});
    res.setHeader('Access-Control-Allow-Origin', config.origin);
    res.setHeader('Vary','Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods','POST');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      return reply(204,{});
    }
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
      return reply(400,{error:'INVALID'});
    if (busy) return reply(409,{error:'BUSY'});
    let request;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 420000) return reply(413,{error:'LONG'});
        chunks.push(chunk);
      }
      // A Korean character may straddle two TCP chunks.
      request = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
      if (!request?.live && bytes > 256) return reply(413,{error:'INVALID'});
    } catch { return reply(400,{error:'INVALID'}); }
    if (busy) return reply(409,{error:'BUSY'});
    busy = true;
    try {
      const alternate = request?.alternate === true;
      if (alternate) {
        if (config.model !== defaultModel) throw Error('INVALID');
        delete request.alternate;
      }
      const input = prepare(request);
      const model = alternate ? alternative : config.model;
      const result = await analyze(input,{model,apiKey:config.apiKey},fetcher);
      reply(200,{result,model});
    } catch (e) {
      const code = Object.hasOwn(errors,e.message) ? e.message : 'INVALID';
      reply(errors[code],{error:code,canSwitch:code === 'UNAVAILABLE' && config.model === defaultModel});
    } finally { busy = false; }
  });
}
if (require.main === module) {
  try {
    const config = settings();
    const app = createServer(config);
    app.once('error',err => {
      console.error(err.code === 'EADDRINUSE' ? '이미 실행 중이거나 43117 포트를 사용할 수 없습니다.' : '로컬 서버를 시작할 수 없습니다.');
      process.exitCode = 1;
    });
    app.listen(port,host,() => {
      console.log('VENN 0.3.4  |  http://'+host+':'+port+'  |  Ctrl+C 종료');
      console.log('허용한 확장 프로그램  '+config.origin);
      if (process.argv[2] === '--check') {
        console.log('로컬 서버 실행 점검 완료. API 요청 없이 종료합니다.');
        app.close();
        return;
      }
      console.log(config.apiKey ? '준비됨. VENN에서 답변 비교하기를 누르세요.' :
        '키가 비어 있습니다. server 폴더의 .env에 키를 입력하고 서버를 다시 시작하세요.');
    });
  } catch {
    console.error('Node.js 22 이상과 server 폴더의 .env 파일, 확장 프로그램 ID와 모델 설정을 확인하세요.');
    process.exitCode = 1;
  }
}
module.exports = {createServer,port,host};
