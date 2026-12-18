// Shared by the browser and the local server. Live input is plain text only.
(function () {
  'use strict';
  const node = typeof module === 'object';
  const cases = node ? require('./cases.js') : globalThis.comparisonCases;
  const detect = node ? require('./privacy.js') : globalThis.comparisonPrivacy;
  const ids = ['Answer A', 'Answer B', 'Answer C'];
  function fail(code) { throw new Error(code); }
  const provider = /(?:OpenAI(?:의)?\s*|Google(?:의)?\s*|Anthropic(?:의)?\s*)?(?:Chat\s*GPT|GPT(?:-?\d[\w.-]*)?|Gemini|Claude|챗지피티|클로드|제미나이|지피티)(?:[ -]?\d+(?:\.\d+)?(?:[ -](?:flash|pro|opus|sonnet|lite))*)?/gi;
  function clean(text) {
    return text.replace(provider, '〔AI〕')
      .replace(/^(?:안녕하세요[!,.\s]*)?(?:(?:저는|나는)\s*)?〔AI〕(?:입니다|예요|이에요|로서|로써|가 답변드립니다)[!.,\s]*/i, '')
      .replace(/^(?:hello[,! ]*)?(?:I am|I'm|As)\s+〔AI〕[.! ,\s]*/i, '')
      .replace(/^〔AI〕\s*[:：-]\s*/, '').replaceAll('〔AI〕','AI').trim();
  }
  function plan(example, selected, previous = []) {
    if (selected.length < 2) fail('FEW');
    if (selected.length > 3 || new Set(selected).size !== selected.length) fail('INVALID');
    const slots = [...selected];
    // With at most three sources, sampling permutations is cheap. Exclude
    // the previous order when re-running the same selection.
    const permutations = xs => xs.length < 2 ? [xs] :
      xs.flatMap((x,i) => permutations(xs.filter((_,j) => j !== i)).map(tail => [x,...tail]));
    const choices = permutations(slots).filter(x => x.join() !== previous.join());
    const pick = crypto.getRandomValues(new Uint32Array(1))[0] % choices.length;
    return {example, slots:choices[pick]};
  }
  function prepare(request) {
    if (request && Object.keys(request).length === 1 && Object.hasOwn(request,'live')) {
      const live = request.live;
      if (!live || typeof live !== 'object' || Object.keys(live).sort().join() !== 'answers,question' ||
          !live.answers || typeof live.answers !== 'object' || Array.isArray(live.answers)) fail('INVALID');
      const n = Object.keys(live.answers).length;
      if (n < 2) fail('FEW');
      if (n > 3 || ids.slice(0,n).some(id=>!Object.hasOwn(live.answers,id))) fail('INVALID');
      const texts = [live.question,...ids.slice(0,n).map(id=>live.answers[id])];
      if (texts.some(s=>typeof s!=='string' || !s.trim() || s.includes('\0'))) fail('INVALID');
      if (texts.some((s,i)=>s.length>(i===0 ? 8000 : 20000))) fail('LONG');
      if (detect(texts)) fail('PRIVACY');
      const [question,...answers] = texts.map(clean);
      if (!question || answers.some(s=>!s)) fail('FEW');
      if (detect([question,...answers])) fail('PRIVACY');
      return {question,answers:Object.fromEntries(answers.map((s,i)=>[ids[i],s]))};
    }
    if (!request || Object.keys(request).sort().join() !== 'example,slots') fail('INVALID');
    const {example, slots} = request;
    const item = cases.find(c => c.id === example);
    if (!item || !Array.isArray(slots) || slots.length > 3 ||
        slots.some(i => !Number.isInteger(i) || i < 0 || i >= 3) || new Set(slots).size !== slots.length) fail('INVALID');
    if (slots.length < 2) fail('FEW');
    const raw = [item.question,...slots.map(i => item.answers[i])];
    if (detect(raw)) fail('PRIVACY');
    const [question,...body] = raw.map(clean);
    if (detect([question,...body])) fail('PRIVACY');
    return {question, answers:Object.fromEntries(body.map((text,i) => [ids[i],text]))};
  }
  function live(question,answers,slots) {
    if (!Array.isArray(slots) || slots.length < 2) fail('FEW');
    if (slots.length>3 || new Set(slots).size!==slots.length ||
        slots.some(i=>!Number.isInteger(i) || i<0 || i>2)) fail('INVALID');
    // Never send service names, slot indices, turn IDs or unselected content.
    return {live:prepare({live:{question,answers:Object.fromEntries(slots.map((slot,i)=>[ids[i],answers[slot]]))}})};
  }
  // The schema contains only anonymous labels. Unselected sources do not exist.
  function schema(labels) {
    const str = {type:'string'};
    const obj = properties => ({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
    const list = (items,maxItems,minItems=0) => ({type:'array',items,minItems,maxItems});
    return obj({
      common:list(str,3),
      unique:list(obj({source:{type:'string',enum:labels},point:str}),6),
      conflicts:list(obj({topic:str,values:obj(Object.fromEntries(labels.map(id => [id,str])))}),6),
      verify:list(str,4), summary:list(str,3,1)
    });
  }
  function validate(value, spec) {
    if (spec.type === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value) ||
          Object.keys(value).length !== spec.required.length) fail('FORMAT');
      for (const k of spec.required) {
        if (!Object.hasOwn(value,k)) fail('FORMAT');
        validate(value[k],spec.properties[k]);
      }
    } else if (spec.type === 'array') {
      if (!Array.isArray(value) || value.length < spec.minItems || value.length > spec.maxItems) fail('FORMAT');
      value.forEach(v => validate(v,spec.items));
    } else if (typeof value !== 'string' || !value.trim() || value.length > 600 ||
               (spec.enum && !spec.enum.includes(value))) fail('FORMAT');
  }
  // Guard against spurious conflict rows for bare, equivalent figures.
  // Don't collapse amounts with differing conditions, qualifiers or periods.
  function amount(s) {
    const period = s.match(/^(\d+)개월(?:간|동안)?/) || s.match(/(?:[x×*]|씩)?\(?(\d+)개월(?:간|동안)?\)?$/i);
    const months = period ? Number(period[1]) : 0;
    const core = period ? s.replace(period[0],'') : s;
    const m = core.match(/^(최대|최소)?(매월|월|총|합계)?(최대|최소)?(\d+(?:\.\d+)?)(만)?원(씩)?$/);
    if (!m || (m[1] && m[3])) return null;
    const monthly = m[2]?.endsWith('월') || m[6];
    if (monthly && !months) return null;
    const won = Number(m[4]) * (m[5] ? 10000 : 1) * (monthly ? months : 1);
    return {total:(m[1] || m[3] || '') + Math.round(won) + '원', months};
  }
  const compact = value => value.replace(/(\d),(?=\d{3})/g,'$1').replace(/\s/g,'');
  function comparable(value) {
    const s = compact(value);
    const money = amount(s);
    if (money) return money.total;
    const clock = s.match(/^(?:(\d+)월(\d+)일)?(오전|오후|밤)?(\d{1,2})(?:시|:)(\d{1,2})?분?$/);
    if (clock) {
      const hour = Number(clock[4]);
      const h = clock[3] ? hour%12 + (clock[3] === '오전' ? 0 : 12) : hour;
      return [Number(clock[1] || 0),Number(clock[2] || 0),h,Number(clock[5] || 0)].join(':');
    }
    return s;
  }
  function checked(result,labels) {
    validate(result,schema(labels));
    const sentences = new Intl.Segmenter('ko',{granularity:'sentence'});
    if (result.summary.reduce((count,s) => count + [...sentences.segment(s)].length,0) > 3) fail('FORMAT');
    const conflicts = [];
    const removed = [];
    for (const row of result.conflicts) {
      const values = Object.fromEntries(labels.map(id => {
        const text = row.values[id].trim();
        return [id,/^(?:미명시|미기재|언급없음|명시되지않음|정보없음|미언급)$/.test(compact(text)) ? '미언급' : text];
      }));
      const mentioned = Object.values(values).filter(x => x !== '미언급');
      const durations = mentioned.map(v => amount(compact(v))?.months).filter(Boolean);
      if (new Set(mentioned.map(comparable)).size >= 2 || new Set(durations).size > 1) {
        conflicts.push({topic:row.topic,values});
      } else removed.push(row.topic);
    }
    // Never repeat an unsupported conflict from a rejected row in the summary.
    // Keep the model's remaining statements, without inventing a replacement.
    const terms = removed.flatMap(topic => topic.split(/\s+/)).filter(word => word.length >= 2);
    const summary = removed.length ? result.summary.flatMap(s => [...sentences.segment(s)].map(part => part.segment.trim()))
      .filter(s => !(/상충|불일치|충돌|엇갈|다릅|다르|달라|차이/.test(s) &&
        (!conflicts.length || terms.some(term => s.includes(term))))) : result.summary;
    if (!summary.length && !result.common.length) fail('FORMAT');
    return {...result,conflicts,summary:summary.length ? summary : result.common.slice(0,1)};
  }
  function restore(result,slots,names) {
    const labels = ids.slice(0,slots.length);
    const data = checked(result,labels);
    const name = id => names[slots[labels.indexOf(id)]] || fail('FORMAT');
    // Some replies abbreviate "Answer A와 Answer C" as "Answer A와 C".
    // Only expand groups anchored by a response label. Leave source names
    // like "공고 A" and "공고 B" intact.
    const replace = text => text.trim().replace(
      /(?:Answer\s+|답변\s*)([A-Z](?![A-Za-z])(?:\s*(?:와|과|및|,|·|\/|and)\s*[A-Z](?![A-Za-z]))*)/g,
      (_,group) => group.replace(/[A-Z]/g,letter => name('Answer '+letter)));
    const order = [...slots].sort((a,b) => a-b);
    return {
      columns:order.map(slot => names[slot]),
      common:data.common.map(replace),
      unique:data.unique.map(x => ({source:name(x.source),point:replace(x.point)})),
      conflicts:data.conflicts.map(row => ({topic:replace(row.topic),
        values:order.map(slot => replace(row.values[labels[slots.indexOf(slot)]]))})),
      verify:data.verify.map(replace),summary:data.summary.map(replace)
    };
  }
  const api = {prepare, plan, clean, live, schema, checked, restore, comparable};
  if (node) module.exports = api;
  else globalThis.comparisonEngine = api;
})();
