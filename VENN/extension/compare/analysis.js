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
  // The Worker uses the same extractive algorithm. Nothing is generated or
  // sent to an extra model. Count Unicode code points, including the gap marks.
  const answerBudget = 60000;
  const sizeOf = s => /[\uD800-\uDBFF]/.test(s) ? Array.from(s).length : s.length;
  function excerpt(text, budget, terms) {
    const units = [];
    // Paragraphs, list rows and sentences stay intact where possible. Bound
    // unpunctuated runs so even a single very long line retains both ends.
    for (const part of text.split(/\n+|(?<=[.!?。！？])[ \t]+/u)) {
      const line = part.trim();
      if (!line) continue;
      if (line.length <= 600) units.push(line);
      else {
        const chars = Array.from(line);
        for (let pos=0; pos<chars.length;) {
          let end = Math.min(chars.length,pos+600);
          if (end<chars.length) {
            let cut=end;
            while (cut>pos+360 && !/[\s,;，。！？]/u.test(chars[cut-1])) cut--;
            if (cut>pos+360) end=cut;
          }
          const piece=chars.slice(pos,end).join('').trim();
          if (piece) units.push(piece);
          pos=end;
        }
      }
    }
    const seen = new Set();
    const ranked = units.map((body,i)=>{
      const key=body.toLowerCase().replace(/\s+/g,' ');
      let score=0;
      if (/핵심|결론|요약|따라서|결과|주요|원인|영향|전망|summary|conclu|therefore|finding|key point/i.test(body)) score+=6;
      if (/다만|하지만|예외|반면|한계|불확실|아니|않[다은는습]|however|except|unless|caveat|\bnot\b/i.test(body)) score+=5;
      if (/근거|출처|연구|보고서|자료|통계|https?:\/\/|evidence|source|study|according to/i.test(body)) score+=5;
      if (/\d/.test(body)) score+=3;
      if (/^(?:#{1,6}\s|\d+[.)]\s|[-*•]\s)/.test(body)) score+=2;
      if (terms.some(term=>key.includes(term))) score+=4;
      if (seen.has(key)) score-=24;
      seen.add(key);
      if (i===0 || i===units.length-1) score=100;
      return {i,score,len:sizeOf(body)};
    });
    // Cover the entire answer, even when most highly scored facts are near
    // the start. Rank inside each band, then merge and restore source order.
    const stride=Math.ceil(units.length/20);
    for(let i=0;i<ranked.length;i+=stride){
      const band=ranked.slice(i,i+stride).sort((a,b)=>b.score-a.score);
      band.forEach((entry,j)=>{entry.score-=8*j/band.length;});
    }
    ranked.sort((a,b)=>b.score-a.score || a.i-b.i);
    const gap='\n[…]\n', keep=new Set();
    let remaining=budget;
    for (const {i,len} of ranked) {
      // Separated runs need an omission marker. Joining two runs removes one.
      let cost=len+(keep.size ? gap.length : 0);
      if (keep.has(i-1)) cost-=gap.length-1;
      if (keep.has(i+1)) cost-=gap.length-1;
      if (cost<=remaining) { keep.add(i); remaining-=cost; }
    }
    let result='';
    for (let i=0;i<units.length;i++) {
      if (!keep.has(i)) continue;
      if (result) result+=keep.has(i-1)?'\n':gap;
      result+=units[i];
    }
    return result;
  }
  function fitAnswers(question, answers, info) {
    if (info) { delete info.total; delete info.sent; }
    const lengths=answers.map(sizeOf);
    const total=lengths.reduce((sum,n)=>sum+n,0);
    if (total<=answerBudget) return answers;
    // Leave short answers unchanged. Share the remaining room equally among
    // long ones. The allocation must not depend on the randomized blind order.
    let left=answerBudget, count=answers.length;
    for (const n of [...lengths].sort((a,b)=>a-b)) {
      if (n>left/count) break;
      left-=n;
      count--;
    }
    const budget=Math.floor(left/count);
    const terms=[...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[])].slice(0,16);
    const fitted=answers.map((s,i)=>lengths[i]<=budget ? s : excerpt(s,budget,terms));
    const sent=fitted.reduce((sum,s)=>sum+sizeOf(s),0);
    if (sent>answerBudget || fitted.some(s=>!s)) fail('LONG');
    if (detect(fitted.filter((s,i)=>s!==answers[i]))) fail('PRIVACY');
    if (info) Object.assign(info,{total,sent});
    return fitted;
  }
  function prepare(request, info=null) {
    if (request && Object.keys(request).length === 1 && Object.hasOwn(request,'live')) {
      const live = request.live;
      if (!live || typeof live !== 'object' || Object.keys(live).sort().join() !== 'answers,question' ||
          !live.answers || typeof live.answers !== 'object' || Array.isArray(live.answers)) fail('INVALID');
      const n = Object.keys(live.answers).length;
      if (n < 2) fail('FEW');
      if (n > 3 || ids.slice(0,n).some(id=>!Object.hasOwn(live.answers,id))) fail('INVALID');
      const texts = [live.question,...ids.slice(0,n).map(id=>live.answers[id])];
      if (texts.some(s=>typeof s!=='string' || !s.trim() || s.includes('\0'))) fail('INVALID');
      if (sizeOf(live.question)>20000) fail('LONG');
      if (detect(texts)) fail('PRIVACY');
      const [question,...answers] = texts.map(clean);
      if (!question || answers.some(s=>!s)) fail('FEW');
      if (detect([question,...answers].filter((s,i)=>s!==texts[i]))) fail('PRIVACY');
      const fitted=fitAnswers(question,answers,info);
      return {question,answers:Object.fromEntries(fitted.map((s,i)=>[ids[i],s]))};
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
  function live(question,answers,slots,info=null) {
    if (!Array.isArray(slots) || slots.length < 2) fail('FEW');
    if (slots.length>3 || new Set(slots).size!==slots.length ||
        slots.some(i=>!Number.isInteger(i) || i<0 || i>2)) fail('INVALID');
    // Never send service names, slot indices, turn IDs or unselected content.
    return {live:prepare({live:{question,answers:Object.fromEntries(slots.map((slot,i)=>[ids[i],answers[slot]]))}},info)};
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
  function checked(result,labels,language='ko') {
    validate(result,schema(labels));
    const sentences = new Intl.Segmenter(language,{granularity:'sentence'});
    if (result.summary.reduce((count,s) => count + [...sentences.segment(s)].length,0) > 3) fail('FORMAT');
    // Map localized missing-value labels back to the existing table sentinel.
    const absent = {en:/^(?:notmentioned|notspecified|notstated|notprovided)$/i,
      fr:/^(?:non(?:mentionné|précisé|indiqué|renseigné)e?s?|absente?|aucunemention)$/iu,
      de:/^(?:nicht(?:erwähnt|genannt|angegeben|aufgeführt)|keineangabe[n]?)$/iu,
      es:/^(?:nosemenciona|nomencionad[oa]|noindicad[oa])$/i, 'pt-BR':/^(?:nãomencionad[oa]|nãoinformad[oa]|nãoconsta)$/i,
      ja:/^(?:言及なし|記載なし|明記なし|記述なし)$/, 'zh-CN':/^(?:未提及|未说明|未明确|未注明)$/}[language];
    const conflictWords = {en:/\b(?:conflict|disagree|differ|inconsisten|contradict|discrepan)\w*/i,
      fr:/contradic|contradis|diverg|désaccord|diff[èé]r|incompatib|conflit/i,
      de:/widerspr|abweich|unterschied|uneinig|unvereinbar|stimmen nicht überein/i,
      es:/contradic|conflicto|diferencia|discrepancia|incompatib|desacuerdo/i,
      'pt-BR':/contradi|conflito|diferença|divergência|incompatíve|discord/i,
      ja:/矛盾|食い違|相違|不一致|異な|違い/, 'zh-CN':/冲突|矛盾|不一致|分歧|不同|差异/}[language] || /상충|불일치|충돌|엇갈|다릅|다르|달라|차이/;
    const conflicts = [];
    const removed = [];
    for (const row of result.conflicts) {
      const values = Object.fromEntries(labels.map(id => {
        const text = row.values[id].trim();
        return [id,absent?.test(compact(text)) || /^(?:미명시|미기재|언급없음|명시되지않음|정보없음|미언급)$/.test(compact(text)) ? '미언급' : text];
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
      .filter(s => !(conflictWords.test(s) &&
        (!conflicts.length || terms.some(term => s.includes(term))))) : result.summary;
    if (!summary.length && !result.common.length) fail('FORMAT');
    return {...result,conflicts,summary:summary.length ? summary : result.common.slice(0,1)};
  }
  // Display only, after validation. Do not rewrite the prompt, the input
  // answers or the quantities used to decide whether two answers conflict.
  const measuredUnits = {
    도:['度','度'], 켈빈:['ケルビン','开尔文'],
    밀리미터:['ミリメートル','毫米'], 센티미터:['センチメートル','厘米'],
    미터:['メートル','米'], 킬로미터:['キロメートル','千米'],
    제곱미터:['平方メートル','平方米'], 제곱킬로미터:['平方キロメートル','平方千米'],
    세제곱미터:['立方メートル','立方米'], 리터:['リットル','升'], 밀리리터:['ミリリットル','毫升'],
    밀리그램:['ミリグラム','毫克'], 그램:['グラム','克'], 킬로그램:['キログラム','千克'], 톤:['トン','吨'],
    시간:['時間','小时'], 분:['分','分钟'], 초:['秒','秒'], 밀리초:['ミリ秒','毫秒'],
    파스칼:['パスカル','帕斯卡'], 킬로파스칼:['キロパスカル','千帕'], 헥토파스칼:['ヘクトパスカル','百帕'],
    헤르츠:['ヘルツ','赫兹'], 볼트:['ボルト','伏特'], 암페어:['アンペア','安培'],
    와트:['ワット','瓦'], 킬로와트:['キロワット','千瓦'], 킬로와트시:['キロワット時','千瓦时'],
    퍼센트:['%','%']
  };
  // Recognize a trailing particle without consuming or translating it. A
  // different Korean word (e.g. 1분기) must not be split into a unit.
  const unitEnd = '(?=(?:에서[는도의]?|[에으]로|으로는|에[서도는]?|[은는이가을를와과의만]|까지|부터|이?라는|이?라고|이면|이다|입니다)?(?![가-힣]))';
  const unitAfterNumber = new RegExp('(\\p{Nd}[^\\S\\r\\n]*)('+Object.keys(measuredUnits).join('|')+')'+unitEnd,'gu');
  const atmosphere = new RegExp('(?<![가-힣])(?:(표준|標準|标准)[ \\t]*)?(대기압|大기압|大[気气]압|기압|기[圧压]|[気气]압)'+unitEnd,'gu');
  function reportUnits(text,language) {
    if ((language!=='ja' && language!=='zh-CN') || !/[가-힣]/.test(text)) return text;
    const ja = language==='ja';
    // Protect URLs and literal code. Only known unit names are substituted,
    // never an isolated 압 or a Korean syllable inside an unrelated word.
    return text.split(/(https?:\/\/[^\s]+|`[^`]*`)/gu).map(part => {
      if (/^(?:https?:\/\/|`)/.test(part)) return part;
      return part
        .replace(atmosphere,
          (_,standard,unit)=>standard ? (ja?'標準大気圧':'标准大气压') :
            ja ? (/^[대大]/.test(unit)?'大気圧':'気圧') : '大气压')
        .replace(/(?<![가-힣])(섭씨|화씨)(?![가-힣])/gu, unit =>
          unit==='섭씨' ? (ja?'摂氏':'摄氏') : (ja?'華氏':'华氏'))
        .replace(unitAfterNumber,(_,number,unit)=>number+measuredUnits[unit][ja?0:1]);
    }).join('');
  }
  // Same numbering in the standalone Worker and browser. The ONLY input is
  // the selected, anonymized, possibly masked and excerpted request text.
  function numberSentences(answers) {
    const catalog = {};
    for (const [label,text] of Object.entries(answers)) {
      const rows = {};
      let n = 0;
      for (const raw of text.split(/\r?\n|(?<=[。！？])|(?<=[.!?])\s+/u)) {
        const sentence = raw.trim();
        if (!sentence || sentence==='[…]') continue;
        rows[label.slice(-1)+'-'+(++n)] = sentence;
      }
      catalog[label] = rows;
    }
    return catalog;
  }

  // A claim gets no citation if any required source is missing, repeated or
  // invalid. An absent conflict value neither needs nor accepts a citation.
  function evidenceIds(refs,required,catalog) {
    if (!Array.isArray(refs) || !required.length || refs.length!==required.length) return [];
    const found = new Map();
    for (const id of refs) {
      if (typeof id!=='string' || !/^[ABC]-[1-9]\d{0,4}$/.test(id)) return [];
      const label = 'Answer '+id[0];
      if (!required.includes(label) || found.has(label) || !Object.hasOwn(catalog[label],id)) return [];
      found.set(label,id);
    }
    return required.map(label=>found.get(label));
  }
  function validateEvidence(report,raw,catalog) {
    const labels = Object.keys(catalog);
    const safe = {};
    for (const key of ['common','unique','conflicts']) {
      const rows = raw?.[key];
      safe[key] = report[key].map((item,index)=>{
        if (!Array.isArray(rows) || rows.length!==report[key].length) return [];
        const required = key==='unique' ? [item.source] : key==='common' ? labels :
          labels.filter(label=>item.values[label]!=='미언급');
        return evidenceIds(rows[index],required,catalog);
      });
    }
    return safe;
  }
  function restore(result,slots,names,language='ko',evidence,answers) {
    const labels = ids.slice(0,slots.length);
    const data = checked(result,labels,language);
    const name = id => names[slots[labels.indexOf(id)]] || fail('FORMAT');
    // Some replies abbreviate "Answer A와 Answer C" as "Answer A와 C".
    // Only expand groups anchored by a response label. Leave source names
    // like "공고 A" and "공고 B" intact.
    const replace = text => reportUnits(text.trim(),language).replace(
      /(?:Answer\s+|답변\s*)([A-Z](?![A-Za-z])(?:\s*(?:와|과|및|,|·|\/|and)\s*[A-Z](?![A-Za-z]))*)/g,
      (_,group) => group.replace(/[A-Z]/g,letter => name('Answer '+letter)));
    const order = [...slots].sort((a,b) => a-b);
    const report = {
      columns:order.map(slot => names[slot]),
      common:data.common.map(replace),
      unique:data.unique.map(x => ({source:name(x.source),point:replace(x.point)})),
      conflicts:data.conflicts.map(row => ({topic:replace(row.topic),
        values:order.map(slot => replace(row.values[labels[slots.indexOf(slot)]]))})),
      verify:data.verify.map(replace),summary:data.summary.map(replace)
    };
    // Only resolve IDs against this exact POST. Never use a current panel,
    // the unmasked answer, a model-supplied quote or the previous run's order.
    if (evidence && answers) {
      const catalog = numberSentences(answers);
      const rows = validateEvidence(data,evidence,catalog);
      report.evidence = {};
      for (const [key,groups] of Object.entries(rows)) {
        report.evidence[key] = groups.map(refs=>refs.map(id=>{
          const label = 'Answer '+id[0];
          return {source:name(label),text:catalog[label][id],slot:slots[labels.indexOf(label)]};
        }).sort((a,b)=>a.slot-b.slot));
      }
    }
    return report;
  }
  const api = {prepare, plan, clean, live, schema, checked, restore, comparable};
  if (node) module.exports = api;
  else globalThis.comparisonEngine = api;
})();
