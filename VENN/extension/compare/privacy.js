// Local, conservative pattern checks. A negative result is not proof of anonymity.
(function () {
  'use strict';
  const rules = [
    ['이메일', /[\p{L}\d._%+-]{1,128}@[\p{L}\d.-]{1,255}\.[\p{L}]{2,}/iu],
    ['주민등록번호', /(?<!\d)\d{6}[\s-]?[1-8]\d{6}(?!\d)/],
    ['전화번호', /(?<!\d)(?:(?:\+?82[ .-]?(?:\(0\))?|0)(?:1[016789]|2|[3-6]\d|70|50\d?)[ .)-]?\s?\d{3,4}[ .-]?\d{4}|\+\d{1,3}[ .-]?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{4})(?!\d)/],
    ['카드 번호', /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/],
    ['계좌번호', /(?:계좌|은행|입금처|송금|account)[^\d\n]{0,16}\d(?:[\d -]{6,22})\d|(?<!\d)\d{2,6}[- ]\d{2,6}[- ]\d{3,8}(?:[- ]\d{1,6})?(?!\d)|(?<!\d)\d{10,16}(?!\d)/i],
    ['상세 주소', /[가-힣\d·.]{1,30}(?:대로|로|길)\s*\d{1,5}(?:-\d+)?(?:번길\s*\d+)?(?![\d%°℃원도배명개회가지분시간년월일])|[가-힣]{1,15}(?:동|리|가)\s*(?:산\s*)?\d+(?:-\d+|번지)|\d+동\s*\d+호|(?:주소|address)\s*[:=]\s*\S{2,}|\b\d{1,5}\s+[\w. ]{2,40}\s(?:street|st|road|rd|ave|avenue|blvd)\b/i],
    ['인증 정보', /(?:api[ _-]?key|api\s*키|인증\s*토큰|(?:access|auth|refresh|id)[ _-]?token|token|authorization|password|비밀번호)\s*["']?\s*[:=은는]?\s*["']?[A-Za-z\d._~+/=-]{6,}|(?:bearer|basic)\s+\S{6,}|AIza[\w-]{20,}|(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-|ya29\.|AQ\.)[\w.-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+|-----BEGIN [A-Z ]*PRIVATE KEY-----/i]
  ];
  function detect(values) {
    for (const raw of values) {
      const text = raw.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/[‐–—]/g,'-');
      for (const [label, pattern] of rules) if (pattern.test(text)) return label;
    }
    return null;
  }
  if (typeof module === 'object') module.exports = detect;
  else globalThis.comparisonPrivacy = detect;
})();
