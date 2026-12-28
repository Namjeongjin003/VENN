# VENN API

VENN 공용 서버의 API 문서입니다. 서버 버전 0.3.18 기준이며, 코드는 [worker/venn.mjs](worker/venn.mjs)에 있습니다.

- **기본 주소:** `https://venn-api.namjeongjin003.workers.dev`
- **형식:** 요청과 응답 모두 JSON (UTF-8)

| 메서드 | 주소 | 기능 | 호출할 수 있는 곳 |
| --- | --- | --- | --- |
| GET | `/` | 서버 상태 확인 | 누구나 |
| POST | `/compare` | AI 답변 2~3개 비교 분석 | VENN 확장 프로그램 |

그 밖의 주소나 메서드는 `403`과 `{"error":"DENIED"}`를 돌려줍니다.

## 서버 상태 확인: `GET /`

입력값과 인증이 필요 없습니다. 브라우저 주소창에 기본 주소를 넣어도 됩니다.

```bash
curl https://venn-api.namjeongjin003.workers.dev/
```

응답 `200`:

```json
{"service":"VENN","version":"0.3.18","keyConfigured":true}
```

`keyConfigured`는 서버에 Gemini 키가 설정되어 있는지만 알려 줍니다. 키 값은 보여 주지 않습니다.

## 답변 비교: `POST /compare`

질문 하나와 그 질문에 대한 답변 2~3개를 보내면 공통 의견, 고유 의견, 상충 정보, 추가 검증이 필요한 내용, 종합 답변을 돌려줍니다.

### 요청 헤더

| 헤더 | 필수 | 값 |
| --- | --- | --- |
| `Content-Type` | 예 | `application/json` |
| `Accept` | 아니오 | `application/vnd.venn.evidence.v1+json`을 넣으면 근거 문장 번호도 받습니다. |

`Origin` 헤더는 브라우저가 자동으로 넣습니다. VENN 확장 프로그램에서 온 요청이 아니면 `403`입니다.

### 요청 본문

| 항목 | 형식 | 필수 | 범위 |
| --- | --- | --- | --- |
| `live.question` | 문자 | 예 | 1~20,000자, 공백만 보내면 오류 |
| `live.answers` | 객체 | 예 | `Answer A`, `Answer B`, `Answer C` 순서로 2~3개, 빈 답변은 오류 |
| `language` | 문자 | 아니오 | `ko`(기본), `en`, `ja`, `zh-CN`, `es`, `pt-BR`, `fr`, `de` |
| `alternate` | 참/거짓 | 아니오 | `true`만 가능. 보조 모델(gemini-3.1-flash-lite)로 분석 |

- 답변 합계가 60,000자를 넘으면 오류를 내지 않고 핵심 문장만 발췌해 분석합니다.
- 요청 본문 전체는 420,000바이트까지 받습니다.
- 표에 없는 항목을 함께 보내면 `400`입니다.

### 호출 예시

VENN을 설치하고 VENN 화면을 연 뒤, 개발자 도구(F12)의 Console에서 실행합니다. 다른 사이트의 Console에서는 `403`이 나옵니다. 한 번 실행할 때마다 공용 Gemini 사용량을 씁니다.

```js
const response = await fetch('https://venn-api.namjeongjin003.workers.dev/compare', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/vnd.venn.evidence.v1+json, application/json'
  },
  body: JSON.stringify({
    live: {
      question: '캠프 회비와 모집 인원을 알려줘',
      answers: {
        'Answer A': '회비는 3만원입니다. 환불은 7일 전까지 가능합니다. 모집 인원은 20명입니다.',
        'Answer B': '회비는 3만원입니다. 모집 인원은 30명입니다.'
      }
    }
  })
});
console.log(response.status, await response.json());
```

### 응답 `200`

형식을 보여 주는 예시입니다. 분석 문장은 요청할 때마다 달라질 수 있습니다.

```json
{
  "result": {
    "common": ["회비는 3만원입니다."],
    "unique": [{"source": "Answer A", "point": "환불은 7일 전까지 가능합니다."}],
    "conflicts": [{"topic": "모집 인원", "values": {"Answer A": "20명", "Answer B": "30명"}}],
    "verify": ["모집 인원은 공식 안내에서 확인해야 합니다."],
    "summary": ["회비는 같지만 모집 인원이 서로 다릅니다."]
  },
  "model": "gemini-3.5-flash-lite",
  "evidence": {
    "common": [["A-1", "B-1"]],
    "unique": [["A-2"]],
    "conflicts": [["A-3", "B-2"]]
  }
}
```

| 항목 | 내용 |
| --- | --- |
| `result.common` | 모든 답변의 공통 의견, 최대 3개 |
| `result.unique` | 한 답변에만 있는 의견, 최대 6개 |
| `result.conflicts` | 서로 다른 정보, 최대 6개. 언급하지 않은 답변은 `미언급` |
| `result.verify` | 추가 검증이 필요한 내용, 최대 4개 |
| `result.summary` | 종합 답변, 1~3문장 |
| `model` | 분석에 사용한 모델 |
| `evidence` | 근거 문장 번호. `A-2`는 Answer A의 두 번째 문장. `Accept` 헤더를 넣었을 때만 포함되며, 근거를 확인하지 못한 항목은 빈 배열. 60,000자를 넘어 발췌한 요청에는 포함되지 않음 |

### 모델 전환

- 기본 모델은 `gemini-3.5-flash-lite`입니다.
- 기본 모델의 하루 한도가 차면 서버가 `gemini-3.1-flash-lite`로 자동 전환합니다.
- 기본 모델이 혼잡하면(`503 UNAVAILABLE`) 자동으로 전환하지 않습니다. 응답의 `canSwitch`가 `true`이면 `alternate: true`를 넣어 다시 요청할 수 있습니다.

## 오류

오류 응답에는 `error`가 들어 있고, `DENIED`를 뺀 오류에는 `canSwitch`도 있습니다.

```json
{"error":"LONG","canSwitch":false}
```

| 상태 | `error` | 원인 | 해결 방법 |
| --- | --- | --- | --- |
| 400 | `INVALID` | JSON 형식, 항목 이름, 언어 값이 잘못됐거나 질문·답변이 비어 있음 | 요청 본문을 표와 비교해 고칩니다. |
| 400 | `FEW` | 답변이 2개보다 적음 | 답변을 2~3개 보냅니다. |
| 403 | `DENIED` | 허용하지 않은 주소·메서드이거나 VENN 밖에서 호출함 | 주소와 메서드를 확인하고 VENN에서 호출합니다. |
| 413 | `LONG` | 질문이 20,000자 또는 본문이 420,000바이트를 넘음 | 내용을 줄입니다. |
| 422 | `PRIVACY` | 전화번호, 이메일 등 개인정보로 의심되는 내용이 있음 | 해당 내용을 지우거나 가립니다. |
| 429 | `RATE` | 10초 안에 요청이 5번을 넘음 | 10초 뒤 다시 요청합니다. |
| 429 | `QUOTA` | Gemini 사용량 한도에 도달함 | 잠시 후 또는 한도가 갱신된 뒤 요청합니다. |
| 502 | `FORMAT` | 분석 결과의 형식이 잘못됨 | 다시 요청합니다. |
| 502 | `NETWORK` | Gemini에 연결하지 못함 | 잠시 후 다시 요청합니다. |
| 502 | `CONFIG` | Gemini가 요청을 거절함 | 운영자에게 알립니다. |
| 503 | `UNAVAILABLE` | Gemini 모델이 혼잡함 | 잠시 후 요청하거나 보조 모델로 바꿉니다. |
| 503 | `KEY`, `NO_KEY` | 서버의 Gemini 키에 문제가 있음 | 운영자에게 알립니다. |
| 504 | `TIMEOUT` | 분석이 제한 시간(35초)을 넘김 | 잠시 후 다시 요청합니다. |

## 이용 안내

### 인증

로그인과 API 키가 필요 없습니다. 대신 `/compare`는 VENN 확장 프로그램에서 온 요청만 받습니다. 이 확인은 사용자 인증이 아닙니다. Gemini 키는 서버에만 보관합니다.

### 개인정보

- 질문과 답변은 분석을 위해 Google Gemini API로 전달됩니다. 무료 API에 보낸 내용은 [Google 약관](https://aistudio.google.com/docs/terms#unpaid-services)에 따라 제품 개선과 검토에 쓰일 수 있으니 개인정보와 기밀정보를 넣지 마세요.
- 이메일, 전화번호, 주민등록번호, 카드·계좌번호, 상세 주소, 인증 정보로 의심되는 일부 패턴은 Gemini로 보내기 전에 차단합니다. 사람 이름처럼 걸러 내지 못하는 정보도 있습니다.
- VENN 통계에는 질문·답변·분석 결과의 원문, IP 주소, 사용자 식별자를 저장하지 않습니다. 시간별 건수와 처리 시간 등만 30일 동안 보관합니다.

### 한계

- 횟수 제한은 여러 서버가 각각 세기 때문에, 10초에 5번을 넘겨도 통과하는 요청이 있습니다. 2026년 12월 24일 시험에서는 30번을 동시에 보내 10번만 제한됐습니다.
- Gemini 무료 한도를 모든 사용자가 함께 씁니다. 두 모델의 한도가 모두 차면 갱신될 때까지 분석할 수 없습니다.
- AI가 만든 분석이라 틀릴 수 있습니다. 중요한 내용은 원문과 공식 자료로 확인하세요.
- 다른 서비스가 `/compare`를 직접 호출하는 기능은 아직 없습니다.

### 문의

[GitHub Issues](https://github.com/Namjeongjin003/VENN/issues)에 남겨 주세요. 공개되는 곳이니 개인정보와 질문·답변 원문은 적지 마세요.
