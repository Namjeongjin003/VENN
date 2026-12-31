// Local, conservative pattern checks. A negative result is not proof of anonymity.
(function () {
  'use strict';
  const rules = [
    ['이메일', /[\p{L}\d._%+-]{1,128}@[\p{L}\d.-]{1,255}\.[\p{L}]{2,}/iu],
    ['주민등록번호', /(?<!\d)\d{6}[\s-]?[1-8]\d{6}(?!\d)/],
    ['전화번호', /(?<!\d)(?:(?:\+?82[ .-]?(?:\(0\))?|0)(?:1[016789]|2|[3-6]\d|70|50\d?)[ .)-]?\s?\d{3,4}[ .-]?\d{4}|\+\d{1,3}[ .-]?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{4})(?!\d)/],
    ['카드 번호', /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/],
    ['계좌번호', /(?:계좌\s*번호|\baccount[\s_-]*(?:number|no\.?|#))(?:는|은|가|를|이)?[\s:=#*_\x60"'()\[\]|-]*\d|\d[ \t]*(?:\([ \t]*)?(?:계좌[ \t]*번호|\baccount[ \t_-]*(?:number|no\b\.?|#))/i],
    ['상세 주소', /[가-힣\d·.]{1,30}(?:대로|로|길)\s*\d{1,5}(?:-\d+)?(?:번길\s*\d+)?(?![\d%°℃원도배명개회가지분시간년월일])|[가-힣]{1,15}(?:동|리|가)\s*(?:산\s*)?\d+(?:-\d+|번지)|\d+동\s*\d+호|(?:주소|address)\s*[:=]\s*\S{2,}|\b\d{1,5}\s+[\w. ]{2,40}\s(?:street|st|road|rd|ave|avenue|blvd)\b/i],
    ['인증 정보', /(?:api[ _-]?key|api\s*키|인증\s*토큰|(?:access|auth|refresh|id)[ _-]?token|token|authorization|password|비밀번호)\s*["']?\s*[:=은는]?\s*["']?[A-Za-z\d._~+/=-]{6,}|(?:bearer|basic)\s+\S{6,}|AIza[\w-]{20,}|(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|ya29\.|AQ\.)[\w.-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+|-----BEGIN [A-Z ]*PRIVATE KEY-----/i]
  ];
  // Keep this block identical in extension/compare/privacy.js and worker/venn.mjs.
  // The rules above are broad on purpose. Drop a match only when the surrounding
  // words show an ordinary quantity, date list or phrase; otherwise keep it.
  const josa = '(?:이|을|를|은|는|의|에|로|도|만|간|이상|이하|이내|쯤|마다|씩|부터|까지|짜리|입니다|이며|이고|이에요|예요)?(?![가-힣])';
  const unitWord = '(?:(?:만|천|억|조)\\s*(?:원|명|개|건|회|자)?|개월|개년|개|달|주|일|년|월|시간|분|초|급|강|단계|과목|문제|문항|점|명|번|회독|회|배|장|권|가지|차|세|살|원|퍼센트|프로|kg|km|cm|mm|gb|mb|tb|kcal|ml)';
  const quantity = new RegExp('^(?:[.,]\\d+)*\\s*(?:[~∼〜-]\\s*\\d+(?:[.,]\\d+)*\\s*)?(?:%|(?:'+unitWord+'|(?<=\\d)(?:자|위|시))(?:\\s*정도)?'+josa+')','i');
  const adverb = /(?:[가-힣]으로|^(?:주로|바로|서로|새로|별도로|따로|실제로|대체로|그대로|이대로|절대로|제대로|최대로|최소로|순서대로|차례대로|차례로|예정대로|무료로|유료로|추가로|스스로|참고로|반대로|의외로|때로))$/;
  const region = /[가-힣](?:시|도|군|구|읍|면)\s+$/;
  const dateList = /^(?:(?:19|20)\d{2}(?:[ -](?:0?[1-9]|1[0-2])[ -](?:0?[1-9]|[12]\d|3[01]))?(?:[ -]|$))+$/;
  function ordinary(label, text, match) {
    const value = match[0], end = match.index+value.length;
    if (label==='카드 번호') return dateList.test(value);
    if (label==='인증 정보') {
      // Korean labels, separators and quotes keep the strict rule.
      const phrase = value.match(/^(?:(bearer|basic)\s+|(?:api[ _-]?key|(?:access|auth|refresh|id)[ _-]?token|token|authorization|password)\s*)([^\s:="'은는].*)$/i);
      if (!phrase || /[:=]\s*$/.test(text.slice(Math.max(0,match.index-3),match.index))) return false;
      const secret = phrase[2];
      return !(/\d|[a-z][A-Z]|[=+/~]/.test(secret) || secret.length>=20 ||
        (/^bearer$/i.test(phrase[1] || '') && /[-_.]/.test(secret)));
    }
    if (label!=='상세 주소') return false;
    if (/^\d+동\s*\d+호$/.test(value)) return /^(?:기|선|점|차)(?![가-힣])/.test(text.slice(end,end+2));
    if (/^\d{1,5}\s+(?:minutes?|mins?|hours?|days?|weeks?|months?|years?|miles?|km|meters?|people|percent|steps?)\b/i.test(value)) return true;
    const word = value.match(/^([가-힣\d·.]*(?:대로|로|길|동|리|가))\s*\d+/);
    if (!word || /번길|번지/.test(value)) return false;
    const after = match.index+word[0].length, tail = text.slice(after,after+40);
    if (/(?:동|리)$/.test(word[1]) && /^-\d+\s*번/.test(tail)) return false;
    if (/적으로$/.test(word[1]) || quantity.test(tail)) return true;
    return adverb.test(word[1]) && !region.test(text.slice(Math.max(0,match.index-20),match.index));
  }
  function findPrivate(label, pattern, text) {
    const found = [], scan = new RegExp(pattern.source,pattern.flags.replace('g','')+'g');
    for (let match; (match = scan.exec(text));) {
      if (!ordinary(label,text,match)) found.push(match);
      // A dropped phrase can overlap a real secret that follows it.
      else if (label!=='상세 주소') scan.lastIndex = match.index+1;
    }
    return found;
  }
  function normalized(raw) {
    return raw.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/[‐–—]/g,'-');
  }
  // The blocking rules also run on the Worker. A trigger can match only part of
  // a value, so expand that match locally before replacing any characters.
  const addressField = /(?:주소|address)\s*[:=]\s*(?:(?:[가-힣\d·.]{1,30}[ \t]+){0,5}[가-힣\d·.]{1,30}(?:대로|로|길|동|리|가)[ \t]*(?:산[ \t]*)?\d{1,5}(?:-\d+|번지)?(?:번길\s*\d+)?|(?:\d{1,5}\s+)?[\w. ]{2,40}\s(?:street|st|road|rd|ave|avenue|blvd)\b|\S{2,})/i;
  const credentialField = /(?:api[ _-]?key|api\s*키|인증\s*토큰|(?:access|auth|refresh|id)[ _-]?token|token|authorization|password|비밀번호)["']?\s*[:=]\s*(?:(?:bearer|basic)\s+[^\s"',;|]+|"[^"\n]+"|'[^'\n]+'|[^\s"',;|]+)/i;
  const checks = [...rules, ['인증 정보',credentialField]];
  function detect(values) {
    for (const raw of values) {
      const text = normalized(raw);
      for (const [label, pattern] of checks) {
        // Cheap prerequisites on the normalized text avoid costly scans of long answers.
        if (label==='이메일' && !text.includes('@')) continue;
        if (label==='상세 주소' && !/\d|주소|address/i.test(text)) continue;
        if (findPrivate(label,pattern,text).length) return label;
      }
    }
    return null;
  }
  const markers = {
    '이메일':'[이메일 가림]', '주민등록번호':'[주민등록번호 가림]', '전화번호':'[전화번호 가림]',
    '카드 번호':'[카드 번호 가림]', '계좌번호':'[계좌번호 가림]', '상세 주소':'[주소 가림]', '인증 정보':'[인증 정보 가림]'
  };
  function privateRanges(text) {
    const ranges = [];
    for (const [label,pattern] of [...checks,['상세 주소',addressField]]) {
      if (label==='이메일' && !text.includes('@')) continue;
      if (label==='상세 주소' && !/\d|주소|address/i.test(text)) continue;
      for (const match of findPrivate(label,pattern,text)) {
        let start=match.index, end=start+match[0].length;
        if (label==='계좌번호') {
          // The label can precede or follow a number. Cover every digit group.
          if (/\d$/.test(match[0])) {
            while (end<text.length && /[\d \t.·–−-]/.test(text[end])) end++;
            while (end>start && !/\d/.test(text[end-1])) end--;
          } else {
            while (start>0 && /[\d \t.·–−-]/.test(text[start-1])) start--;
            while (start<end && !/\d/.test(text[start])) start++;
            if (match[0].includes('(') && text[end]===')') end++;
          }
        } else if (label==='인증 정보') {
          if (match[0].startsWith('-----BEGIN ')) {
            const stop=match[0].replace('BEGIN','END');
            const pos=text.indexOf(stop,end);
            end=pos<0 ? text.length : pos+stop.length;
          } else if (!/["']$/.test(match[0])) {
            // A key or password can contain punctuation beyond its detected prefix.
            while (end<text.length && !/[\s"',;|]/.test(text[end])) end++;
          }
        }
        ranges.push({start,end,label});
      }
    }
    // A labelled account can also look like a card or phone. Never leave part
    // of the longer match in the preview, even when a second rule overlaps.
    const spans=[];
    ranges.sort((a,b)=>a.start-b.start || b.end-a.end);
    for (const [i,r] of ranges.entries()) {
      // A word ending in 동/로/길 directly before a phone or ID can look like
      // an address. Keep the word and mask the complete numeric match.
      if (r.label==='상세 주소') {
        const next=ranges[i+1];
        if (next && next.label!=='상세 주소' && next.start<r.end && next.end>=r.end &&
            /^[가-힣]+(?:동|로|길|리|가)\s+$/.test(text.slice(r.start,next.start))) continue;
      }
      const last=spans.at(-1);
      if (last && r.start<last.end) {
        last.end=Math.max(last.end,r.end);
        if (r.label==='인증 정보' || (r.label==='계좌번호' && last.label!=='인증 정보')) last.label=r.label;
      } else spans.push(r);
    }
    return spans;
  }
  detect.categories = raw => [...new Set(privateRanges(normalized(raw)).map(r=>r.label))];
  detect.mask = (raw,translate = value=>value) => {
    const text=normalized(raw);
    const spans=privateRanges(text);
    if (!spans.length) return raw;
    // Use original offsets so normalization never changes unrelated names,
    // typography or numbers in the user's comparison copy.
    if (text!==raw) {
      const offsets=[];
      const segments=new Intl.Segmenter('ko',{granularity:'grapheme'});
      for (const {segment,index} of segments.segment(raw)) {
        const length=normalized(segment).length;
        for (let n=0;n<length;n++) offsets.push({start:index,end:index+segment.length});
      }
      if (offsets.length!==text.length) return raw;
      for (const r of spans) {
        r.start=offsets[r.start].start;
        r.end=offsets[r.end-1].end;
      }
    }
    let result='', cursor=0;
    for (const {start,end,label} of spans) {
      result+=raw.slice(cursor,start)+translate(markers[label]);
      cursor=end;
    }
    return result+raw.slice(cursor);
  };
  if (typeof module === 'object') module.exports = detect;
  else globalThis.comparisonPrivacy = detect;
})();
