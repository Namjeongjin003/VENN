// Test-only Gemini response. Never imported or distributed with the app.
const make = input => {
  const labels = Object.keys(input.answers);
  const times = Object.fromEntries(Object.entries(input.answers).map(([id,text]) =>
    [id, text.includes('오후 6시') ? '오후 6시' : text.includes('밤 11시') ? '밤 11시 59분' : '23시 59분']));
  const special = labels.find(id => input.answers[id].includes('점검')) || labels[0];
  return {
    common:['교육비가 무료입니다.','접수 마감일은 6월 30일입니다.'],
    unique:[{source:special,point:'접수 시스템 점검으로 마감 시간이 변경됐다고 설명합니다.'}],
    conflicts:[{topic:'접수 마감',values:times}],
    verify:['최신 정정 공고의 마감 시간과 지원금 지급 조건을 확인하세요.'],
    summary:['교육비는 무료입니다.','마감 시각은 최초 공고와 정정 공고가 달라 확인이 필요합니다.']
  };
};
const envelope = value => Response.json({status:'completed',steps:[
  {type:'model_output',content:[{type:'text',text:JSON.stringify(value)}]}
]});
module.exports = {make,envelope};
