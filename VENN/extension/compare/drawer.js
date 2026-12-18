// Read a snapshot only after a user action. Only analysis buttons initiate fetch.
(() => {
  'use strict';
  const engine = window.comparisonEngine;
  const examples = window.comparisonCases;
  const drawer = $('#compare');
  const get = selector => $(selector,drawer);
  const start = get('#cxStart'), picker = get('#cxCase'), scroller = get('.cx-scroll');
  const labels = providers.map(p => p.name);
  get('#cxExamples').hidden = !demo;
  get('#cxLive').hidden = get('#cxDetails').hidden = demo;
  if (demo) {
    get('.cx-scope').hidden = true;
    get('#compareTitle').after(element('span','cx-demo','오프라인 예시'));
  }
  const messages = {
    FEW:'답변을 두 개 이상 선택해 주세요.',
    EMPTY:'공통 질문과 답변 두 개 이상이 필요합니다.',
    LONG:'질문은 8,000자, 답변은 각각 20,000자까지 비교할 수 있어요. 직접 수정해 주세요.',
    PRIVACY:'개인정보나 인증 정보가 의심되어 전송을 차단했어요. 내용을 수정하거나 해당 답변을 제외하세요.',
    BUSY:'이미 분석이 진행 중이에요. 완료 후 다시 시도하세요.',
    OFFLINE:'로컬 서버를 연결할 수 없어요. start.cmd를 실행하고 서버 창의 확장 프로그램 ID를 확인하세요.',
    NO_KEY:'API 키가 비어 있어요. server 폴더의 .env에 키를 입력한 뒤 서버를 다시 시작하세요.',
    KEY:'Gemini API 키와 사용 권한을 확인해 주세요.',
    CONFIG:'Gemini API가 요청을 거절했어요. 서버의 API 키와 모델 설정을 확인하세요.',
    TIMEOUT:'분석 시간이 초과됐어요. 잠시 후 다시 시도하세요.',
    NETWORK:'Gemini API에 연결하지 못했어요. 네트워크 상태를 확인하세요.',
    UNAVAILABLE:'Gemini 모델이 혼잡하거나 일시적으로 응답할 수 없어요. 잠시 후 다시 시도하세요.',
    QUOTA:'Gemini API 사용 한도에 도달했어요. 무료 할당량이나 요청 제한을 확인하세요.',
    FORMAT:'분석 결과가 지정된 JSON 형식과 달라 표시할 수 없어요.',
    INVALID:'입력 내용과 로컬 서버 버전을 확인하세요. 0.3.1 이상 서버를 사용하세요.',
    PREVIEW:'파일 미리보기에서는 전송하지 않아요. Chrome에 설치한 VENN에서 분석을 시작하세요.'
  };
  const graphics = {
    compare:'M3 5h7v14H3z M14 5h7v14h-7z M6 9h1 M6 12h1 M17 9h1 M17 15h1',
    blind:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12 M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    start:'M4 12h16m-6-6 6 6-6 6',
    common:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 6-6',
    unique:'M9 18h6m-5 3h4 M9 15c0-2-4-3-4-7a7 7 0 1 1 14 0c0 4-4 5-4 7z',
    conflicts:'M3 7h17m-5-5 5 5-5 5 M21 17H4m5-5-5 5 5 5',
    verify:'M10.3 4a2 2 0 0 1 3.4 0L22 18a2 2 0 0 1-1.7 3H3.7A2 2 0 0 1 2 18z M12 9v4m0 4h.01',
    summary:'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6m-6 4h4',
    copy:'M8 8h12v13H8z M16 5V3H4v13h1',
    repeat:'M20 10a8 8 0 1 0 0 5 M20 4v6h-6'
  };
  function graphic(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','cx-svg');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',graphics[name]);
    svg.append(path);
    return svg;
  }
  $('#compareOpen').prepend(graphic('compare'));
  get('#cxBlind').prepend(graphic('blind'));
  start.append(graphic('start'));
  get('#cxAgain').prepend(graphic('repeat'));
  get('#cxRefresh').prepend(graphic('repeat'));
  get('#cxCopy').prepend(graphic('copy'));
  for (const c of examples) picker.add(new Option(c.name,c.id));
  const checks = providers.map(({id,name}) => {
    const label = element('label','cx-check');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = true;
    const img = document.createElement('img');
    img.src = 'assets/'+id+'.svg';
    img.alt = '';
    label.append(img,document.createTextNode(name),check);
    get('#cxChoices').append(label);
    return check;
  });
  const fields = labels.map(name => {
    const label = element('label','',name);
    const field = document.createElement('textarea');
    field.rows = 4;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.placeholder = name+'의 답변을 여기에 붙여넣으세요';
    label.append(field);
    get('#cxInputs').append(label);
    return field;
  });
  const prompt = get('#cxPrompt');
  const readButton = get('#cxRefresh');
  const details = get('#cxDetails');
  let request, controller, readingTask, copyText = '', dirty = false;
  let previous = [];
  const selected = () => checks.flatMap((input,i) => input.checked ? [i] : []);
  const current = () => demo ? examples.find(item => item.id === picker.value)
    : {question:prompt.value,answers:fields.map(field=>field.value)};
  function makeWire(plan) {
    if (demo) return plan;
    const input = current();
    if (!input.question.trim()) throw Error('EMPTY');
    return engine.live(input.question,input.answers,plan.slots);
  }
  function warn(code) {
    get('#cxAlternate').hidden = true;
    get('#cxError').hidden = !code;
    get('#cxError').textContent = code ? messages[code] || messages.INVALID : '';
  }
  function phase(name) {
    get('#cxSetup').hidden = start.hidden = name !== 'setup';
    get('#cxBusy').hidden = name !== 'busy';
    get('.cx-foot').hidden = name === 'busy';
    get('#cxReport').hidden = get('#cxActions').hidden = name !== 'report';
    get('#cxInfo').textContent = '';
    scroller.scrollTop = 0;
  }
  function preview(shuffle = true) {
    warn();
    start.disabled = true;
    const original = current().question;
    get('#cxOriginal').textContent = original.trim() || '먼저 공통 입력창에서 질문을 보내세요.';
    if (!demo) checks.forEach((check,i)=>{
      check.disabled = !fields[i].value.trim();
      if (check.disabled) check.checked = false;
    });
    const chosen = selected();
    get('#cxCount').textContent = chosen.length+' / 3 선택';
    get('#cxQuestion').textContent = '';
    get('#cxAnswers').replaceChildren();
    get('.cx-preview').hidden = true;
    if (readingTask || (!demo && !chosen.length && !dirty)) return;
    try {
      const next = shuffle || !request ? engine.plan(demo ? picker.value : 'live',chosen,previous) : request;
      const data = engine.prepare(makeWire(next));
      get('.cx-preview').hidden = false;
      get('#cxQuestion').textContent = data.question;
      for (const [id,body] of Object.entries(data.answers)) {
        const row = element('div','cx-answer');
        row.append(element('span','',id),element('p','',body));
        get('#cxAnswers').append(row);
      }
      if (demo) return warn('PREVIEW');
      request = next;
      start.disabled = false;
    } catch (err) { request=null; warn(err.message); }
  }
  const states = {busy:'답변 작성 중', mismatch:'다른 질문', missing:'답변 미확인', long:'길이 초과',cancelled:'다시 확인 필요'};
  function resetLive() {
    readingTask?.abort();
    readingTask = null;
    request = null;
    dirty = false;
    prompt.value = '';
    fields.forEach(field=>{field.value='';});
    details.open = false;
    get('#cxOriginal').textContent = get('#cxReadStatus').textContent = get('#cxQuestion').textContent = '';
    get('#cxAnswers').replaceChildren();
    get('#cxReport').replaceChildren();
    copyText = '';
    get('#cxDetails').inert = false;
    readButton.disabled = false;
  }
  async function readCurrent() {
    if (demo || controller || readingTask || !drawer.open) return;
    if (dirty && !confirm('직접 수정한 내용을 지우고 현재 답변을 다시 읽을까요?')) return;
    resetLive();
    const latest = comparisonTurn.latest;
    prompt.value = latest?.text || '';
    const status = get('#cxReadStatus');
    const task = readingTask = new AbortController();
    readButton.disabled = true;
    details.inert = true;
    status.textContent = '현재 답변 확인 중…';
    preview();
    const snapshot = await comparisonTurn.read(panels,task.signal).catch(()=>({answers:[]}));
    if (readingTask !== task || !drawer.open) return;
    const turns = snapshot.answers;
    prompt.value = snapshot.text || latest?.text || '';
    readingTask = null;
    details.inert = false;
    readButton.disabled = !latest && !panels.some(p=>p.root.classList.contains('active'));
    const unavailable = [];
    fields.forEach((field,i)=>{
      const reply = turns[i];
      field.value = reply?.answer || '';
      checks[i].checked = !!field.value;
      if (!field.value) unavailable.push(labels[i]+' · '+(states[reply?.state] || '답변 미확인'));
    });
    status.textContent = snapshot.different ? '같은 질문을 찾지 못했어요. 두 곳 이상에서 같은 대화를 열거나 직접 붙여넣으세요.' :
      !prompt.value ? '직접 붙여넣어 비교할 수도 있습니다.' :
      unavailable.length ? unavailable.join('  /  ') : '세 답변을 확인했어요.';
    if (prompt.value && unavailable.length) status.textContent += '  답변이 끝나면 다시 읽거나 직접 붙여넣으세요.';
    preview();
  }
  fields.forEach((field,i)=>field.oninput = ()=>{
    dirty = true;
    get('#cxReadStatus').textContent = '수정한 내용을 미리보기에서 확인하세요.';
    const changed = checks[i].checked !== Boolean(field.value.trim());
    checks[i].checked = !!field.value.trim();
    preview(changed);
  });
  prompt.oninput = ()=>{dirty = true; preview(false);};
  readButton.onclick = readCurrent;
  const titles = {common:'공통 의견',unique:'고유 의견',conflicts:'상충 정보',verify:'추가 검증 필요',summary:'종합 답변'};
  function report(data,model) {
    const container = get('#cxReport');
    const question = current().question;
    const label = demo ? '가상 답변 비교' : '답변 비교';
    container.replaceChildren(element('h3','cx-report-title',question),
      element('div','cx-sub',label+'  ·  '+data.columns.join(' · ')+'  /  '+model));
    const lines = [label,question,data.columns.join(' / '),model];
    for (const [key,title] of Object.entries(titles)) {
      const card = element('section','cx-card cx-'+key);
      const header = element('h4','',title);
      header.prepend(graphic(key));
      card.append(header);
      lines.push('',title);
      if (!data[key].length) {
        const none = '해당 항목 없음';
        card.append(element('p','cx-sub',none));
        lines.push(none);
      } else if (key === 'conflicts') {
        const wrap = element('div','cx-table');
        const table = document.createElement('table');
        const tr = table.createTHead().insertRow();
        const fields = ['비교 항목',...data.columns];
        for (const text of fields) tr.append(element('th','',text));
        lines.push(fields.join(' | '));
        const tbody = table.createTBody();
        for (const {topic,values} of data.conflicts) {
          const row = tbody.insertRow();
          row.append(element('th','',topic));
          for (const val of values) row.append(element('td',val === '미언급' ? 'cx-sub' : '',val));
          lines.push([topic,...values].join(' | '));
        }
        wrap.append(table);
        card.append(wrap);
      } else if (key === 'summary') {
        const text = data.summary.join(' ');
        card.append(element('p','',text));
        lines.push(text);
      } else {
        const list = document.createElement('ul');
        for (const item of data[key]) {
          const entry = document.createElement('li');
          if (key === 'unique') entry.append(element('strong','',item.source),' ',item.point);
          else entry.textContent = item;
          list.append(entry);
          lines.push('• '+entry.textContent);
        }
        card.append(list);
      }
      container.append(card);
    }
    copyText = lines.join('\n');
  }
  async function run(again,alternate = false) {
    if (controller || readingTask || demo || !drawer.open) return;
    const task = controller = new AbortController();
    const timeout = setTimeout(() => task.abort(),42000);
    let canSwitch = false;
    warn();
    try {
      if (again) request = engine.plan('live',selected(),previous);
      if (!request) throw Error('FEW');
      const wire = makeWire(request);
      previous = request.slots;
      phase('busy');
      let response;
      try {
        response = await fetch('http://127.0.0.1:43117/compare',{
          method:'POST', credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
          headers:{'Content-Type':'application/json'},body:JSON.stringify(alternate ? {...wire,alternate:true} : wire),signal:task.signal
        });
      } catch { throw Error(task.signal.aborted ? 'TIMEOUT' : 'OFFLINE'); }
      let body;
      try { body = await response.json(); } catch { throw Error('FORMAT'); }
      if (!response.ok) {
        canSwitch = body?.error === 'UNAVAILABLE' && body?.canSwitch === true;
        throw Error(body?.error || 'INVALID');
      }
      if (body?.result && Object.hasOwn(body.result,'questions')) throw Error('INVALID');
      const result = engine.restore(body?.result,request.slots,labels);
      if (task !== controller || !drawer.open) return;
      report(result,body.model || 'Gemini');
      phase('report');
    } catch (err) {
      if (task !== controller || !drawer.open) return;
      phase(again ? 'report' : 'setup');
      if (!again) preview();
      else get('#cxInfo').textContent = '이전 분석 결과를 유지했어요.';
      warn(task.signal.aborted ? 'TIMEOUT' : err.message);
      if (canSwitch && !task.signal.aborted) get('#cxAlternate').hidden = false;
    } finally {
      clearTimeout(timeout);
      if (controller === task) controller = null;
    }
  }
  function setup() { phase('setup'); preview(); }
  picker.onchange = preview;
  checks.forEach(input => input.onchange = preview);
  $('#compareOpen').onclick = () => {
    if (panels.some(p=>p.refreshing)) return toast('새로고침이 끝나면 비교하세요.');
    if (sending || panels.some(p=>p.pending)) return toast('질문 전송이 끝난 뒤 비교하세요.');
    phase('setup');
    drawer.showModal();
    if (demo) preview();
    else readCurrent();
  };
  drawer.addEventListener('close',() => {
    if (controller) { controller.abort(); controller = null; }
    if (!demo) resetLive();
    get('#cxInfo').textContent = '';
  });
  start.onclick = () => run(false);
  get('#cxAlternate').onclick = () => {
    if (!get('#cxAlternate').hidden) run(!get('#cxReport').hidden,true);
  };
  get('#cxAgain').onclick = () => run(true);
  get('#cxEdit').onclick = setup;
  get('#cxCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      get('#cxInfo').textContent = '전체 결과를 복사했어요.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(get('#cxReport'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      get('#cxInfo').textContent = '선택한 결과를 Ctrl+C로 복사하세요.';
    }
  };
})();
