// Read a snapshot only after a user action. Only analysis buttons initiate fetch.
(() => {
  'use strict';
  const engine = window.comparisonEngine;
  const examples = window.comparisonCases;
  const drawer = $('#compare');
  const get = selector => $(selector,drawer);
  const start = get('#cxStart'), picker = get('#cxCase'), scroller = get('.cx-scroll');
  let labels, checks, fields;
  // Only the open comparison owns these baselines. Keep edit provenance out
  // of the anonymous preview, model request and copied analysis.
  let originals = [];
  function isEdited(i) {
    const value = fields[i].value;
    return !!value.trim() && value !== (originals[i] ?? '');
  }
  const editBadge = () => element('span','cx-edited',t('직접 수정됨'));
  function updateEditLabels(i) {
    const edited = isEdited(i);
    for (const name of [checks[i].previousElementSibling, fields[i].previousElementSibling]) {
      const badge = name.querySelector('.cx-edited');
      if (edited && !badge) name.append(editBadge());
      if (!edited) badge?.remove();
    }
  }
  get('#cxExamples').hidden = !demo;
  get('#cxLive').hidden = get('#cxDetails').hidden = demo;
  if (demo) {
    get('.cx-scope').hidden = true;
    get('#compareTitle').after(element('span','cx-demo','오프라인 예시'));
  }
  const messages = {
    FEW:'답변을 두 개 이상 선택해 주세요.',
    EMPTY:'공통 질문과 답변 두 개 이상이 필요합니다.',
    LONG:'질문은 20,000자까지 입력할 수 있어요. 답변은 합계 60,000자를 넘으면 핵심 내용을 발췌합니다.',
    PRIVACY:'개인정보나 인증 정보가 의심되어 전송을 차단했어요. 내용을 수정하거나 해당 답변을 제외하세요.',
    BUSY:'이미 분석이 진행 중이에요. 완료 후 다시 시도하세요.',
    OFFLINE:'VENN 공용 서버에 연결할 수 없어요. 인터넷 연결을 확인하고 잠시 후 다시 시도해 주세요.',
    NO_KEY:'VENN 공용 서버 설정이 누락됐어요. 운영자에게 알려 주세요.',
    KEY:'Gemini가 운영자 키를 거절했어요. 운영자에게 알려 주세요.',
    CONFIG:'Gemini가 분석 요청을 거절했어요. 운영자에게 알려 주세요.',
    TIMEOUT:'분석 시간이 초과됐어요. 잠시 후 다시 시도하세요.',
    NETWORK:'Gemini API에 연결하지 못했어요. 네트워크 상태를 확인하세요.',
    UNAVAILABLE:'Gemini 모델이 혼잡하거나 일시적으로 응답할 수 없어요. 잠시 후 다시 시도하세요.',
    QUOTA:'공용 분석 한도에 도달했어요. 잠시 후 또는 한도 갱신 후 시도해 주세요.',
    FORMAT:'분석 결과가 지정된 JSON 형식과 달라 표시할 수 없어요.',
    INVALID:'전송할 내용과 VENN 버전을 확인해 주세요.',
    RATE:'같은 네트워크에서 요청이 몰렸어요. 10초 후 다시 시도해 주세요.',
    DENIED:'공용 서버가 이 버전을 허용하지 않습니다. 배포용 VENN을 설치해 주세요.',
    PREVIEW:'파일 미리보기에서는 전송하지 않아요. 설치한 VENN에서 분석을 시작하세요.'
  };
  const graphics = {
    compare:'M15.5 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z M22.5 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z',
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
  function buildSources(){
    labels=panels.map(p=>p.name);
    originals = [];
    get('#cxChoices').replaceChildren();
    get('#cxChoices').style.setProperty('--source-count',String(labels.length));
    get('#cxInputs').replaceChildren();
    const exampleTag=get('.cx-demo');
    if(exampleTag)exampleTag.textContent=t('오프라인 예시');
    checks = panels.map(({id,name}) => {
      const label = element('label','cx-check');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = true;
      const img = document.createElement('img');
      img.src = 'assets/'+id+'.svg';
      img.alt = '';
      label.append(img,element('span','cx-source-name',name),check);
      get('#cxChoices').append(label);
      return check;
    });
    fields = labels.map(name => {
      const label = element('label','');
      const field = document.createElement('textarea');
      field.rows = 4;
      field.autocomplete = 'off';
      field.spellcheck = false;
      field.placeholder = messageText('{0}의 답변을 여기에 붙여넣으세요',[name]);
      label.append(element('span','cx-source-name',name),field);
      get('#cxInputs').append(label);
      return field;
    });
    fields.forEach((field,i)=>field.oninput = ()=>{
      dirty = true;
      updateEditLabels(i);
      get('#cxReadStatus').textContent = t('수정한 내용을 미리보기에서 확인하세요.');
      const changed = checks[i].checked !== Boolean(field.value.trim());
      checks[i].checked = !!field.value.trim();
      preview(changed);
    });
    checks.forEach(input => input.onchange = preview);
  }
  const prompt = get('#cxPrompt');
  const readButton = get('#cxRefresh');
  const details = get('#cxDetails');
  const maskButton = get('#cxMaskPrivate');
  let request, controller, readingTask, copyText = '', dirty = false;
  let previous = [];
  const selected = () => checks.flatMap((input,i) => input.checked ? [i] : []);
  const current = () => demo ? examples.find(item => item.id === picker.value)
    : {question:prompt.value,answers:fields.map(field=>field.value)};
  function makeWire(plan,info) {
    if (demo) return {...plan,slots:plan.slots.map(i=>providers.findIndex(p=>p.id===panels[i].id))};
    const input = current();
    if (!input.question.trim()) throw Error('EMPTY');
    return engine.live(input.question,input.answers,plan.slots,info);
  }
  function excerptLabel(info) {
    if (!info.total) return '';
    const count = n=>n.toLocaleString('en-US');
    return messageText('핵심 발췌 · {0}자 → {1}자',[count(info.total),count(info.sent)]);
  }
  function warn(code) {
    maskButton.hidden = true;
    get('#cxAlternate').hidden = true;
    get('#cxError').hidden = !code;
    get('#cxError').textContent = code ? t(messages[code] || messages.INVALID) : '';
    if (code!=='PRIVACY' || demo) return;
    const sources = [[t('질문'),prompt],...selected().map(i=>[labels[i],fields[i]])];
    const findings = [];
    for (const [label,field] of sources) {
      const kinds = privateKinds(field.value);
      if (!kinds.length) continue;
      findings.push(label+' · '+kinds.map(k=>t(k)).join(', '));
      maskButton.hidden = false;
    }
    if (findings.length) get('#cxError').textContent =
      t('개인정보 의심')+' — '+findings.join(' / ')+'\n'+
      t('비교용 사본에서만 감지된 정보를 가립니다.');
  }
  function privateKinds(value) {
    const privacy = window.comparisonPrivacy;
    return [...new Set([...privacy.categories(value),...privacy.categories(engine.clean(value))])];
  }
  function maskedCopy(value) {
    const privacy = window.comparisonPrivacy;
    const masked = privacy.mask(value,t);
    // The final payload is also checked after provider names are removed.
    const cleaned = engine.clean(masked);
    return cleaned!==masked && privacy([cleaned]) ? privacy.mask(cleaned,t) : masked;
  }
  maskButton.onclick = () => {
    if (demo || controller || readingTask || maskButton.hidden || !drawer.open) return;
    const chosen = [prompt,...selected().map(i=>fields[i])];
    let changed = false;
    for (const field of chosen) {
      const masked = maskedCopy(field.value);
      if (masked===field.value) continue;
      // Apply the same automatic substitutions to the baseline. A manual
      // correction elsewhere in the answer still counts after masking.
      const i = fields.indexOf(field);
      if (i >= 0) originals[i] = isEdited(i) ? maskedCopy(originals[i] ?? '') : masked;
      field.value = masked;
      if (i >= 0) updateEditLabels(i);
      changed = true;
    }
    if (!changed) {
      get('#cxError').textContent = t('내용을 수정하거나 해당 답변을 제외하세요.');
      maskButton.hidden = true;
      return;
    }
    dirty = true;
    preview();
    get('#cxReadStatus').textContent = t('수정한 내용을 미리보기에서 확인하세요.');
    if (!start.disabled) {
      get('#cxInfo').textContent = t('감지된 개인정보를 가렸어요. 미리보기를 확인하세요.');
      get('.cx-preview').scrollIntoView({block:'start'});
    }
  };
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
    get('#cxInfo').textContent = '';
    start.disabled = true;
    const original = current().question;
    get('#cxOriginal').textContent = original.trim() || t('먼저 공통 입력창에서 질문을 보내세요.');
    if (!demo) checks.forEach((check,i)=>{
      check.disabled = !fields[i].value.trim();
      if (check.disabled) check.checked = false;
    });
    const chosen = selected();
    get('#cxCount').textContent = messageText('{0} / {1} 선택',[chosen.length,labels.length]);
    get('#cxQuestion').textContent = '';
    get('#cxAnswers').replaceChildren();
    get('#cxExcerpt').hidden = true;
    get('#cxExcerpt').textContent = '';
    get('.cx-preview').hidden = true;
    if (readingTask || (!demo && !chosen.length && !dirty)) return;
    try {
      const next = shuffle || !request ? engine.plan(demo ? picker.value : 'live',chosen,previous) : request;
      const info = {};
      const wire = makeWire(next,info);
      const data = demo ? engine.prepare(wire) : wire.live;
      get('#cxExcerpt').textContent = excerptLabel(info);
      get('#cxExcerpt').hidden = !info.total;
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
    originals = [];
    fields.forEach((field,i)=>{field.value=''; updateEditLabels(i);});
    details.open = false;
    get('#cxOriginal').textContent = get('#cxReadStatus').textContent = get('#cxQuestion').textContent = '';
    get('#cxAnswers').replaceChildren();
    get('#cxExcerpt').hidden = true;
    get('#cxExcerpt').textContent = '';
    get('#cxReport').replaceChildren();
    copyText = '';
    get('#cxDetails').inert = false;
    readButton.disabled = false;
  }
  async function readCurrent() {
    if (demo || controller || readingTask || !drawer.open) return;
    if (dirty && !confirm(t('직접 수정한 내용을 지우고 현재 답변을 다시 읽을까요?'))) return;
    resetLive();
    const latest = comparisonTurn.latest;
    prompt.value = latest?.text || '';
    const status = get('#cxReadStatus');
    const task = readingTask = new AbortController();
    readButton.disabled = true;
    details.inert = true;
    status.textContent = t('현재 답변 확인 중…');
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
      originals[i] = field.value;
      checks[i].checked = !!field.value;
      if (!field.value) unavailable.push(labels[i]+' · '+t(panels[i]?.state==='login' ? '로그인 필요' : states[reply?.state] || '답변 미확인'));
    });
    status.textContent = snapshot.different ? t('같은 질문을 찾지 못했어요. 두 곳 이상에서 같은 대화를 열거나 직접 붙여넣으세요.') :
      !prompt.value ? t('직접 붙여넣어 비교할 수도 있습니다.') :
      unavailable.length ? unavailable.join('  /  ') : t(labels.length===2?'두 답변을 확인했어요.':'세 답변을 확인했어요.');
    if (prompt.value && unavailable.length) status.textContent += '  '+t('답변이 끝나면 다시 읽거나 직접 붙여넣으세요.');
    preview();
  }
  prompt.oninput = ()=>{dirty = true; preview(false);};
  readButton.onclick = readCurrent;
  const titles = {common:'공통 의견',unique:'고유 의견',conflicts:'상충 정보',verify:'추가 검증 필요',summary:'종합 답변'};
  function addEvidence(parent,groups,edited,topics) {
    if (!groups) return;
    if (!groups.some(group=>group.length)) {
      parent.append(element('div','cx-no-evidence',t('근거 확인 불가')));
      return;
    }
    const box=element('details','cx-evidence');
    const toggle=element('summary','',t('원문 근거 보기'));
    box.append(toggle);
    box.ontoggle=()=>{toggle.textContent=t(box.open?'원문 근거 닫기':'원문 근거 보기');};
    groups.forEach((group,i)=>{
      if (topics) box.append(element('div','cx-evidence-topic',topics[i]));
      if (!group.length) box.append(element('div','cx-no-evidence',t('근거 확인 불가')));
      for (const {source,text,slot} of group) {
        const row=element('div','cx-citation');
        const by=element('div','cx-citation-name');
        const icon=document.createElement('img');
        icon.src='assets/'+panels[slot].id+'.svg';
        icon.alt='';
        by.append(icon,document.createTextNode(source));
        const quote=element('blockquote','',text);
        quote.dir='auto';
        if (edited.has(source)) {
          const heading = element('div','cx-citation-heading');
          heading.append(by,editBadge());
          row.append(heading);
        } else row.append(by);
        row.append(quote);
        box.append(row);
      }
    });
    parent.append(box);
  }
  function report(data,model,info,edited) {
    const container = get('#cxReport');
    const question = current().question;
    const label = t(demo ? '가상 답변 비교' : '답변 비교')+(info.total?' · '+excerptLabel(info):'');
    const sources = element('div','cx-sub',label+'  ·  ');
    data.columns.forEach((name,i)=>{
      if (i) sources.append(' · ');
      const source = element('span','cx-report-source',name);
      if (edited.has(name)) source.append(editBadge());
      sources.append(source);
    });
    sources.append('  /  '+model);
    container.replaceChildren(element('h3','cx-report-title',question),sources);
    const lines = [label,question,data.columns.join(' / '),model];
    for (const [key,originalTitle] of Object.entries(titles)) {
      const title=t(originalTitle);
      const card = element('section','cx-card cx-'+key);
      const header = element('h4','',title);
      header.prepend(graphic(key));
      card.append(header);
      lines.push('',title);
      if (!data[key].length) {
        const none = t('해당 항목 없음');
        card.append(element('p','cx-sub',none));
        lines.push(none);
      } else if (key === 'conflicts') {
        const wrap = element('div','cx-table');
        const table = document.createElement('table');
        const tr = table.createTHead().insertRow();
        const fields = [t('비교 항목'),...data.columns];
        for (const text of fields) tr.append(element('th','',text));
        lines.push(fields.join(' | '));
        const tbody = table.createTBody();
        for (const {topic,values} of data.conflicts) {
          const row = tbody.insertRow();
          row.append(element('th','',topic));
          for (const val of values) row.append(element('td',val === '미언급' ? 'cx-sub' : '',val==='미언급'?t(val):val));
          lines.push([topic,...values.map(val=>val==='미언급'?t(val):val)].join(' | '));
        }
        wrap.append(table);
        card.append(wrap);
        addEvidence(card,data.evidence?.conflicts,edited,data.conflicts.map(row=>row.topic));
      } else if (key === 'summary') {
        const text = data.summary.join(' ');
        card.append(element('p','',text));
        lines.push(text);
      } else {
        const list = document.createElement('ul');
        for (const [index,item] of data[key].entries()) {
          const entry = document.createElement('li');
          if (key === 'unique') entry.append(element('strong','',item.source),' ',item.point);
          else entry.textContent = item;
          list.append(entry);
          lines.push('• '+entry.textContent);
          const refs=data.evidence?.[key]?.[index];
          if (refs) addEvidence(entry,[refs],edited);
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
      const info = {};
      const wire = makeWire(request,info);
      // Use the source identities from this exact request, never Answer A/B/C
      // positions, which change when a user repeats or narrows a comparison.
      const edited = new Set(request.slots.filter(isEdited).map(i=>labels[i]));
      // Keep the original Korean request shape. The language is metadata,
      // separate from the user's question and the shuffled answers.
      if (settings.language !== 'ko') wire.language = settings.language;
      previous = request.slots;
      if (networkOffline()) throw Error('OFFLINE');
      phase('busy');
      let response;
      try {
        response = await fetch('https://venn-api.namjeongjin003.workers.dev/compare',{
          method:'POST', credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
          headers:{'Content-Type':'application/json',Accept:'application/vnd.venn.evidence.v1+json, application/json'},
          body:JSON.stringify(alternate ? {...wire,alternate:true} : wire),signal:task.signal
        });
      } catch { throw Error(task.signal.aborted ? 'TIMEOUT' : 'OFFLINE'); }
      let body;
      try { body = await response.json(); } catch { throw Error('FORMAT'); }
      if (!response.ok) {
        canSwitch = body?.error === 'UNAVAILABLE' && body?.canSwitch === true;
        throw Error(body?.error || 'INVALID');
      }
      if (body?.result && Object.hasOwn(body.result,'questions')) throw Error('INVALID');
      const result = engine.restore(body?.result,request.slots,labels,settings.language,body?.evidence,wire.live.answers);
      if (task !== controller || !drawer.open) return;
      report(result,body.model || 'Gemini',info,edited);
      phase('report');
    } catch (err) {
      if (task !== controller || !drawer.open) return;
      phase(again ? 'report' : 'setup');
      if (!again) preview();
      else get('#cxInfo').textContent = t('이전 분석 결과를 유지했어요.');
      warn(task.signal.aborted ? 'TIMEOUT' : err.message);
      if (canSwitch && !task.signal.aborted) get('#cxAlternate').hidden = false;
    } finally {
      clearTimeout(timeout);
      if (controller === task) controller = null;
    }
  }
  function setup() { phase('setup'); preview(); }
  picker.onchange = preview;
  buildSources();
  document.addEventListener('preferences-updated',buildSources);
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
      get('#cxInfo').textContent = t('전체 결과를 복사했어요.');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(get('#cxReport'));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      get('#cxInfo').textContent = t('선택한 결과를 Ctrl+C로 복사하세요.');
    }
  };
})();
