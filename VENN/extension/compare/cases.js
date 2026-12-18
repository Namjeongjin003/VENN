// Fixed fictional inputs only. No access to panel frames, prompts or files.
(function () {
  'use strict';
  const cases = [
    {
      id: 'haebom', name: '해봄캠프 3기 · 모집 공고',
      question: '해봄캠프 3기, 신청 마감은 언제고 지원금은 얼마야?',
      answers: [
        '신청은 6월 30일 밤 11시 59분까지예요.\n\n출석 요건을 충족하면 3개월간 매월 최대 50만 원을 받을 수 있어요. 교육비는 무료예요.\n\n출처 · 6월 1일 최초 공고 A',
        '접수 마감은 6월 30일 오후 6시입니다. 접수 시스템 점검 때문에 마감 시간이 앞당겨졌습니다.\n\n교육비는 전액 무료입니다. 정정 공고에는 지원금 액수가 명시되어 있지 않습니다.\n\n출처 · 6월 24일 정정 공고 B',
        '6월 30일 23시 59분에 접수가 끝납니다.\n\n지원금은 출석 조건 충족 시 3개월간 총 최대 150만 원입니다. 교육비는 0원입니다.\n\n출처 · 6월 1일 최초 공고 A'
      ]
    },
    {
      id: 'agree', name: '새봄 장학금 · 조건과 총액',
      question: '새봄 장학금 신청 조건과 지원 규모를 알려 줘.',
      answers: [
        '출석률이 80% 이상이면 신청할 수 있습니다. 월 50만 원씩 3개월 지급합니다.',
        '출석률 80% 이상이 신청 기준입니다. 3개월 동안 받는 금액은 총 150만 원이에요.',
        '신청 자격은 80% 이상 출석입니다. 매달 500,000원씩 3개월, 총 1,500,000원을 받아요.'
      ]
    },
    {
      id: 'dates', name: '여름 창작 교실 · 일정과 비용',
      question: '여름 창작 교실 접수 마감과 수강료는 얼마인가요?',
      answers: [
        '7월 5일 오후 6시까지 온라인 접수하며 수강료는 8만 원입니다. 재료비가 포함됩니다.',
        '온라인 접수는 7월 8일 오후 5시 마감합니다. 수강료는 10만 원입니다.',
        '7월 10일 18시에 온라인 접수를 마감합니다. 수강료는 12만 원이며 학생 할인은 없습니다.'
      ]
    },
    {
      id: 'eligibility', name: '별빛 인턴십 · 지원 자격',
      question: '재학생도 별빛 인턴십에 지원할 수 있나요?',
      answers: [
        '재학생도 지원 가능합니다. 지원자는 온라인으로 신청해야 합니다.',
        '졸업자만 지원 가능하므로 재학생은 신청할 수 없습니다. 온라인 접수만 받습니다.',
        '재학 중이어도 지원할 수 있습니다. 온라인 신청 시 재학증명서를 제출합니다.'
      ]
    }
  ];
  for (const entry of cases) { Object.freeze(entry.answers); Object.freeze(entry); }
  Object.freeze(cases);
  if (typeof module === 'object') module.exports = cases;
  else globalThis.comparisonCases = cases;
})();
