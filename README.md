# VENN

> 질문은 한 번, 답변은 여러 AI에게서.

ChatGPT·Gemini·Claude에 같은 질문을 한 번에 보내고, AI 이름을 가린 블라인드 분석으로 답변의 **공통 의견**과 **상충 정보**, **추가 검증이 필요한 부분**을 정리해 주는 교차검증 도구입니다. 사용자는 이미 쓰고 있는 AI 계정(무료·유료)을 그대로 쓰고, API 키 발급이나 추가 결제 없이 사용합니다.

---

## 설치 및 사용 방법 (v0.3.37)

### 설치

1. 이 저장소를 내려받습니다. (**Code → Download ZIP** 후 압축 풀기)
2. Chrome 또는 Microsoft Edge 145 이상에서 주소창에 `chrome://extensions`(Edge는 `edge://extensions`)를 엽니다.
3. **개발자 모드**를 켜고 **압축해제된 확장 프로그램을 로드합니다**(Edge는 **압축 풀린 파일 로드**)를 누릅니다.
4. [`VENN/extension`](VENN/extension) 폴더(`manifest.json`이 들어 있는 폴더)를 선택합니다. 사용 중에는 이 폴더를 지우거나 옮기지 마세요.
5. 같은 브라우저 프로필의 일반 탭에서 [ChatGPT](https://chatgpt.com/), [Gemini](https://gemini.google.com/app), [Claude](https://claude.ai/new)에 로그인합니다.

### 사용

1. 브라우저의 확장 프로그램 메뉴에서 **VENN**을 엽니다.
2. 아래 공통 입력창에 질문을 입력하고 Enter(또는 ↑)를 누르면 세 AI에 동시에 전송됩니다. 줄바꿈은 Shift + Enter, 파일은 클립 아이콘으로 첨부합니다.
3. 답변이 끝나면 **답변 비교하기**를 누르고, 비교할 답변을 두 개 이상 선택합니다.
4. 전송 내용 미리보기를 확인하고(필요하면 **개인정보 가리기**), **분석 시작**을 누릅니다.
5. 공통 의견, 고유 의견, 상충 정보, 추가 검증 필요, 종합 답변을 확인합니다. **원문 근거 보기**를 누르면 판단의 근거가 된 답변 문장을 볼 수 있습니다.

- 분석은 VENN 공용 서버(Cloudflare Workers)를 거쳐 Google Gemini API로 처리되므로, 별도 서버 실행이나 API 키 설정이 필요 없습니다. 만 18세 이상 테스트용이며 사용량 한도는 공동으로 적용됩니다.
- 무료 API의 입력과 출력은 제품 개선에 사용될 수 있으니 개인정보, 기밀정보, 인증 정보를 넣지 마세요.

자세한 내용은 [설치 안내](VENN/설치안내.md)와 [VENN README](VENN/README.md)를 참고하세요.

## 답변 비교 통계

VENN은 서비스 안정성을 점검하기 위해 답변 비교 요청을 Cloudflare D1에 한 시간 단위로 집계합니다. 성공·차단 건수와 오류 유형별 건수, 총 처리 시간, 설정 언어, 비교한 답변 수, 서버 버전, 모델 선택 방식, 모델별 호출 횟수와 번역 보정 횟수를 집계합니다.

일반 채팅은 집계하지 않습니다. 이 통계에는 질문·답변·분석 결과의 원문, 첨부파일, IP 주소, 사용자 식별자를 저장하지 않습니다. 매일 집계표에서 30일이 지난 항목을 삭제합니다.

<details>
<summary>English · 日本語 · 简体中文 · Español · Português (Brasil) · Français · Deutsch</summary>

### English · Answer comparison statistics

To monitor service reliability, VENN aggregates answer comparison requests by hour in Cloudflare D1. The statistics cover successful and blocked requests, counts by error type, total processing time, the selected language, the number of answers compared, the server version, how the model was selected, calls per model and translation corrections.

Regular chats are excluded. These statistics do not store the text of questions, answers or analyses, attachments, IP addresses or user identifiers. Each day, VENN deletes entries older than 30 days from the statistics table.

### 日本語 · 回答比較の統計

VENN はサービスの安定性を確認するため、回答の比較リクエストを Cloudflare D1 で 1 時間ごとに集計します。集計項目は成功件数、ブロック件数、エラーの種類別の件数、合計処理時間、設定言語、比較した回答数、サーバーのバージョン、モデルの選択方法、モデル別の呼び出し回数、翻訳の修正回数です。

通常のチャットは集計対象外です。この統計には、質問・回答・分析結果の本文、添付ファイル、IP アドレス、ユーザー識別子を保存しません。毎日、30 日を過ぎたデータを集計表から削除します。

### 简体中文 · 回答对比统计

为监测服务的稳定性，VENN 在 Cloudflare D1 中按小时汇总回答对比请求。统计项目包括成功和被拦截的请求数、各类错误的次数、总处理时间、所选语言、参与对比的回答数量、服务器版本、模型选择方式、各模型的调用次数及翻译修正次数。

普通聊天不计入统计。这些统计数据不包含问题、回答或分析结果的原文，也不包含附件、IP 地址或用户标识符。VENN 每天从统计表中删除超过 30 天的记录。

### Español · Estadísticas de comparación de respuestas

Para supervisar la estabilidad del servicio, VENN agrupa por hora las solicitudes de comparación de respuestas en Cloudflare D1. Las estadísticas incluyen el número de solicitudes completadas y bloqueadas, el recuento por tipo de error, el tiempo total de procesamiento, el idioma elegido, la cantidad de respuestas comparadas, la versión del servidor, cómo se eligió el modelo, las llamadas por modelo y el número de correcciones de traducción.

Los chats habituales quedan fuera de estas estadísticas. En ellas no se guardan los textos de las preguntas, las respuestas ni los análisis, los archivos adjuntos, las direcciones IP ni los identificadores de usuario. Cada día, VENN elimina de la tabla de estadísticas los registros de más de 30 días.

### Português (Brasil) · Estatísticas de comparação de respostas

Para monitorar a estabilidade do serviço, o VENN agrupa por hora as solicitações de comparação de respostas no Cloudflare D1. As estatísticas incluem o número de solicitações concluídas e bloqueadas, a contagem por tipo de erro, o tempo total de processamento, o idioma escolhido, a quantidade de respostas comparadas, a versão do servidor, como o modelo foi escolhido, as chamadas por modelo e o número de correções de tradução.

As conversas comuns ficam fora dessas estatísticas. Elas não armazenam o texto das perguntas, respostas ou análises, arquivos anexos, endereços IP nem identificadores de usuário. Todos os dias, o VENN exclui da tabela de estatísticas os registros com mais de 30 dias.

### Français · Statistiques de comparaison des réponses

Pour surveiller la stabilité du service, VENN regroupe par heure les demandes de comparaison de réponses dans Cloudflare D1. Les statistiques couvrent le nombre de demandes traitées avec succès ou bloquées, le nombre d’erreurs par type, le temps de traitement total, la langue choisie, le nombre de réponses comparées, la version du serveur, le mode de sélection du modèle, le nombre d’appels par modèle et le nombre de corrections de traduction.

Les conversations ordinaires sont exclues de ces statistiques. Celles-ci ne contiennent ni le texte des questions, des réponses ou des analyses, ni les pièces jointes, les adresses IP ou les identifiants des utilisateurs. Chaque jour, VENN supprime de la table des statistiques les entrées de plus de 30 jours.

### Deutsch · Statistiken zum Antwortvergleich

Um die Stabilität des Dienstes zu prüfen, fasst VENN Anfragen zum Antwortvergleich in Cloudflare D1 stündlich zusammen. Erfasst werden die Anzahl erfolgreicher und blockierter Anfragen, die Anzahl der Fehler je Fehlertyp, die gesamte Verarbeitungszeit, die eingestellte Sprache, die Anzahl der verglichenen Antworten, die Serverversion, die Art der Modellauswahl, die Aufrufe je Modell und die Anzahl der Übersetzungskorrekturen.

Gewöhnliche Chats fließen nicht in die Statistik ein. VENN speichert darin weder den Wortlaut von Fragen, Antworten oder Analysen noch Anhänge, IP-Adressen oder Benutzerkennungen. VENN löscht täglich alle Einträge aus der Statistiktabelle, die älter als 30 Tage sind.

</details>

---

## 1. 문제 정의

AI에게 질문하는 사람들이 여러 AI에 교차검증하는 과정에서 같은 질문을 여러 번 입력하는 현상이 발생한다.

**왜 이 문제를 골랐나**

1. AI 이용자는 하나의 AI 답변을 온전히 신뢰하지 못해, 같은 질문을 여러 AI에 반복 입력하며 교차검증한다.
2. 대부분의 이용자는 AI를 유료 결제 없이 사용해, 여러 AI를 비교하려면 각 서비스를 직접 오가야 한다.
3. 기존 비교 서비스는 잘 알려지지 않았거나, 무료 사용량이 적거나, 답변을 나란히 보여 줄 뿐 차이점을 정리해 주지 않는다.

## 2. 시장 근거

| 자료 | 기관 | 핵심 수치 |
|---|---|---|
| 2025 인터넷이용실태조사 | 과학기술정보통신부·NIA | 생성형 AI 경험률 44.5%, 유료 구독 7.9% |
| AI 검색 트렌드 리포트 2026 | 오픈서베이 | ChatGPT 답변 불만족 시 "다른 생성형 AI 사용" 17.7% → 30.0% |
| 2025 한국의 소비생활지표 | 한국소비자원 | AI 이용자 중 유료 구독 24.3% (4명 중 3명은 무료) |

**시장 규모 (추정)**

- **TAM:** 국내 생성형 AI 경험자 약 2,200만 명
- **SAM:** 무료로 쓰면서 여러 AI를 오가는 이용자 약 500만 명 *[가정]*
- **SOM:** 초기 타깃(대학생·사회초년생) 1년 내 약 5만 명 *[가정]*

## 3. 타깃 사용자

- **초기 사용자:** 과제·업무 자료의 정확성을 위해 2개 이상의 AI를 번갈아 쓰는 대학생·사회초년생

## 4. 핵심 기능

### 기본 기능
- 질문 한 번으로 여러 AI(ChatGPT·Claude·Gemini)에 동시에 질문하고 답변을 나란히 표시

### 차별화 기능: 답변 교차분석
**답변 비교하기**를 누르면 AI 이름을 가리고 순서를 섞은 블라인드 분석으로 다섯 가지를 정리합니다.
1. **공통 의견** – 모든 답변이 함께 말한 내용
2. **고유 의견** – 한 AI만 제시한 정보
3. **상충 정보** – 서로 다른 날짜·금액·수치·주장을 표로 비교 (단위만 다른 같은 정보는 상충으로 보지 않음)
4. **추가 검증 필요** – 출처가 불분명하거나 최신성 확인이 필요한 내용
5. **종합 답변** – 일치하는 내용과 불확실한 내용을 나눠 3문장 이내로 정리

공통 의견, 고유 의견, 상충 정보에는 **원문 근거 보기**가 있어, 각 AI 답변의 어느 문장에서 나온 판단인지 바로 확인할 수 있습니다.

전송 전 미리보기에서 **개인정보 가리기**로 이메일·전화번호·계좌번호 등을 비교용 사본에서만 가릴 수 있습니다.

## 5. 기존 방식의 한계

| 방식 | 한계 |
|---|---|
| 유료 비교 서비스 | 무료 사용량이 적어 금방 소진되고, 계속 쓰려면 구독이 필요함 |
| 여러 모델을 한 앱에서 쓰는 서비스 | 동시 비교가 핵심 기능이 아님 |
| 무료 동시 입력 도구 | 답변을 나란히 보여 줄 뿐 차이점 분석·요약은 사용자 몫 |

**차별점:** 기존 방식은 답변을 나란히 보여 주는 데 그친다. VENN은 공통 의견과 상충 정보, 추가 검증이 필요한 부분을 정리해 "어떤 답을 믿을지" 판단을 돕는다.

## 6. 구현 방향

- **형태:** Chrome·Edge 브라우저 확장 프로그램
- **AI 연결:** 사용자가 각 AI 사이트에 직접 로그인한 계정을 그대로 사용 (본인 계정의 무료 한도 사용, 운영비 최소화)
- **기반 코드:** MIT 라이선스 오픈소스 기반 – 라이선스 고지 유지
- **데이터:** AI 답변 텍스트(사용자가 **답변 비교하기**를 누를 때만 읽음)
- **분석:** VENN 공용 서버(Cloudflare Workers)를 거쳐 Gemini API 무료 등급으로 처리 – 사용자는 서버 실행·API 키 불필요

### ⚠️ 해결해야 할 과제: 이용약관

사용자가 각 AI 사이트(claude.ai, chatgpt.com 등)를 직접 띄워 쓰는 방식이므로, 구독 로그인 토큰을 외부 앱에서 쓰는 문제(Anthropic이 금지)와는 다르다. 다만 아래 지점은 약관상 회색지대이거나 위험이 있다.

| 구분 | 내용 | 위험도 |
|---|---|---|
| 로그인 | 사용자가 공식 사이트에 직접 로그인해 사용 | 낮음 |
| 질문 자동 입력 | 확장 프로그램이 각 사이트에 질문을 대신 입력. Anthropic 약관은 승인되지 않은 자동 접근 도구를 금지 | 회색지대 |
| 답변 텍스트 읽기 | 답변 교차분석에는 답변 텍스트가 필요. OpenAI 약관은 출력물 자동 추출을, Anthropic 약관은 크롤링·스크래핑을 금지 | 높음 |

> 지금 비슷한 확장 프로그램이 문제없이 쓰이고 있다는 것은 단속 대상이 아니라는 뜻이지, 허용되었다는 뜻은 아니다.

**위험을 줄이는 설계 원칙**
1. **사용자 실행:** 사용자가 **답변 비교하기**를 누를 때만 현재 화면에 보이는 답변을 읽는다. 백그라운드 자동 수집은 하지 않는다.
2. **확인한 사본만 전송:** 사용자가 미리보기에서 확인하고 **분석 시작**을 누른 질문과 선택한 답변의 사본만 공용 서버로 보낸다. 원본 대화·첨부파일·미전송 초안은 보내지 않으며, VENN 서버는 질문·답변과 분석 결과의 원문을 별도로 보관하지 않는다. Gemini 요청은 `store: false`로 보낸다.
3. **공식 API로 분석:** 교차분석은 공식 API(Gemini API 무료 등급)로 처리한다.
4. **사용자 고지:** 각 AI의 이용약관이 사용자 계정에 적용되며 계정 제재 가능성이 있음을 설치 시 안내한다.

크롬 웹스토어 공개 배포 전에는 각 사의 최신 이용약관을 다시 확인한다.

## 7. 가설

1. 여러 AI에 같은 질문을 하는 무료 이용자는 답변을 나란히 보는 것만으로는 서로 다른 부분을 빨리 찾지 못한다. 공통 의견과 상충 정보를 표로 정리해 주면 결론 정리 시간이 절반 이하로 줄 것이다.
   - 검증: **답변 비교하기** 결과가 있을 때와 없을 때 정리 시간 비교
2. 교차검증을 하고 싶지만 추가 결제는 원하지 않는 무료 이용자는, API 키 발급이나 결제 없이 확장 프로그램 설치만으로 동시 질문과 답변 비교를 쓸 수 있으면 계속 사용할 것이다.
   - 검증: 배포 후 2주 내 재사용률 30% 이상

## 8. 인터뷰 요약 (2명)

| | 대상 1 | 대상 2 |
|---|---|---|
| 사용 AI | GPT, Claude, Gemini | GPT, Claude, Gemini, Suno |
| 교차검증 | 해 본 적 없음 | 항상 함 |
| 유료 결제 | 없음 | 결제 중 |
| AI 신뢰 | 100% 믿지는 않음 | 100% 믿지 않아 검증함 |
| 비교 서비스 인지 | 들어본 적 없음 | 들어본 적 없음 |

**도출한 요구**
1. AI 답변이 맞는지 쉽게 확인하고 싶다.
2. 따로 수고를 들이지 않고도 여러 AI의 답을 한 번에 비교하고 싶다.
3. 이미 쓰는 AI 계정 그대로, 추가 결제 없이 비교하고 싶다.

## 9. 성공 지표

*목표치는 모두 가정이며, 참가자 테스트로 측정할 예정입니다.*

1. 질문 후 결론 정리까지 걸리는 시간 기존 방식 대비 50% 단축
2. 동시 질문 중 **답변 비교하기**로 교차분석까지 실행한 비율 40% 이상
3. 첫 사용 후 2주 내 재방문율 30%

## 참고 자료

- [2025 인터넷이용실태조사 (KDI 경제정보센터)](https://eiec.kdi.re.kr/policy/materialView.do?num=278744)
- [오픈서베이 AI 검색 트렌드 리포트 2026](https://blog.opensurvey.co.kr/trendreport/ai-search-2026/)
