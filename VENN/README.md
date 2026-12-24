# VENN v0.3.37

Chrome·Edge에서 ChatGPT, Gemini, Claude에 같은 질문을 보내고 실제 답변을 비교하는 Panelize 기반 확장 프로그램입니다.

1. **설치한 VENN**을 열어 아래 공통 입력창에 질문을 보내세요.
2. 답변이 끝나면 **답변 비교하기**를 누르세요. 최근 공통 질문과 그 답변을 미리 볼 수 있습니다.
3. 두 곳 이상을 선택하고 **분석 시작**을 누르세요. 공통 의견, 고유 의견, 상충 정보, 추가 검증 필요, 종합 답변이 표시됩니다.

세 사이트에서 채팅하고 답변을 읽는 데는 별도 서버가 필요 없습니다. **분석 시작**은 VENN 공용 서버(Cloudflare Workers)를 거쳐 Google Gemini API로 처리되므로, 사용자가 서버를 실행하거나 API 키를 설정할 필요가 없습니다. 만 18세 이상 테스트용이며 사용량 한도는 공동으로 적용됩니다.

[설치 안내](설치안내.md) · [변경 파일과 검증 결과](변경사항및테스트.md) · [비교 화면 미리보기](comparison-preview.png)

![모의 사이트를 연결한 Chrome 테스트 화면](preview.png)

## 설치하지 않고 먼저 보기

1. [미리보기](extension/index.html#preview)를 Chrome에서 엽니다. 파일을 직접 열었다면 설치 안내에서 **미리보기만 열기**를 선택하세요. 로고 옆에 **미리보기**가 보이면 오프라인 시연 화면입니다.
2. **미리보기 → 예시 불러오기 → ↑**를 누릅니다. 이전 노트에 있던 해봄캠프 질문과 가상의 답변 세 개를 볼 수 있습니다.
3. 다른 질문도 입력해 보세요. 세 칸에 같은 질문과 첨부파일 이름이 표시됩니다. 미리보기에서 입력한 내용은 외부로 전송하지 않습니다.

## Chrome·Edge에 설치하기

1. Chrome 또는 Microsoft Edge 145 이상에서 주소창에 `chrome://extensions`(Edge는 `edge://extensions`)를 입력합니다.
2. **개발자 모드**를 켜고 **압축해제된 확장 프로그램을 로드합니다**(Edge는 **압축 풀린 파일 로드**)를 누릅니다.
3. 이 프로젝트의 [extension 폴더](extension)를 선택합니다. ZIP을 받았다면 먼저 압축을 풀고 `manifest.json`이 바로 보이는 폴더를 선택하세요. 설치 뒤에는 그 폴더를 유지하세요.
4. VENN을 설치한 프로필의 일반 탭에서 각 AI에 로그인합니다. 확장 프로그램 메뉴에서 **VENN**을 누르면 열립니다(새 탭·새 창·팝업 창은 설정에서 선택).

## 사용법

- **전송**은 Enter 또는 ↑, **줄바꿈**은 Shift + Enter입니다. 조합 중인 한글이나 작성 중인 문장은 전송하지 않습니다.
- **답변 다시 읽기**로 완료된 답변을 다시 확인할 수 있습니다. 누락이 있으면 **질문·답변 수정 또는 직접 붙여넣기**를 펼치세요. 새 탭에서 기존 대화들을 열었다면 마지막 질문이 같은 두 곳 이상을 비교할 수 있습니다.
- 결과의 공통 의견, 고유 의견, 상충 정보에서 **원문 근거 보기**를 누르면 근거가 된 답변 문장이 AI 이름과 함께 펼쳐집니다. 맞는 문장을 확인하지 못한 항목은 **근거 확인 불가**로 표시합니다. **전체 결과 복사**에는 근거 문장이 들어가지 않습니다.
- **분석 시작**과 **다시 분석하기**는 각각 새 요청을 보냅니다. 기본은 Gemini 3.5 Flash-Lite입니다. 모델 혼잡 안내가 뜨면 사용자가 직접 선택한 요청 한 번에만 3.1 Flash-Lite를 씁니다.
- 새 설치에서는 한 번의 전송으로 ChatGPT, Gemini, Claude에 같은 질문과 첨부파일을 보냅니다. 각 서비스의 실제 전송 시점은 로딩과 업로드 시간에 따라 다릅니다. 같은 폴더에서 업데이트하면 이전 버전에서 저장한 **설정 → Claude 동시 전송** 값은 유지합니다.
- ChatGPT가 새 대화에 자동으로 채운 글은 공통 질문을 보낼 때 **이전 입력**에 임시 보관합니다. 저장할 글은 탭을 닫거나 새로고침하기 전에 복사하세요. 직접 수정한 글이나 첨부가 있으면 **초안 있음** 또는 **첨부 있음**으로 표시합니다. 내용을 보관하고 입력창을 비운 뒤 그 칸에서 **다시 전송**을 누르세요.
- [Anthropic 소비자 약관 제3조](https://www.anthropic.com/legal/consumer-terms)는 API 키 사용 또는 별도 허용이 없는 자동 접근을 제한합니다. 이 시제품은 웹 입력창을 제어합니다. Claude 웹 자동 접근 허용을 받지 않은 경우 **첫 전송 전에 설정 → Claude 동시 전송**을 끄세요. Claude 패널에서 **질문 복사**를 눌러 직접 붙여넣고 파일을 첨부하면 됩니다.
- **클립**으로 파일을 고르거나 파일을 입력창에 끌어 놓습니다. 파일 옆 ×를 누르면 제외됩니다. 질문도 함께 입력하세요. 시제품 한도는 한 번에 최대 10개, 파일 한 개당 25MB(일반 이미지는 20MB), 합계 25MB입니다. 선택할 수 있는 형식 157개는 `extension/START-KO.txt`에 있습니다. 사이트별 형식과 용량 한도가 우선합니다.
- **책 아이콘**은 프롬프트 저장소입니다. 질문을 입력한 채 **+ 새 프롬프트**를 누르면 내용이 채워집니다. 제목을 붙여 저장하고 다음에는 목록에서 선택하세요. 기존 질문이 있으면 아래에 덧붙입니다.
- **톱니바퀴**에서 화면 테마, 메뉴·분석 결과 언어(8개 언어), 전송 키, 패널 순서와 사용할 서비스, 아이콘 클릭 시 여는 방식, 공통 답변 지침, Claude 동시 전송을 설정할 수 있습니다. 패널은 상단을 끌어서 순서를 바꿀 수도 있습니다. 서비스 이름은 VENN으로 고정됩니다.
- **새로고침**은 각 패널의 새 대화 왼쪽에 있는 원형 화살표입니다. 해당 사이트의 현재 주소를 다시 열며, 다른 패널과 공통 입력창은 유지됩니다. 작성 중인 글·첨부·진행 중인 답변을 감지하면 먼저 확인합니다. 서비스에 저장되지 않은 대화는 새로고침하면 사라질 수 있습니다.
- **Claude 쿠키 안내**는 VENN의 Claude 패널에서만 숨겨집니다. 동의나 거부를 대신 선택하지 않습니다. 쿠키 설정을 관리하려면 Claude를 일반 탭으로 여세요.
- **패널 중앙 로고**를 누르면 해당 사이트가 보입니다. 오른쪽 위의 ↗는 일반 탭, 네 모서리는 확대와 복귀입니다. 한 칸을 확대한 상태에서도 공통 전송은 세 칸으로 돌아옵니다. 연필 모양 버튼으로 한 칸 또는 모두 새 대화를 엽니다.
- **연결됨**은 해당 사이트의 입력창을 찾았다는 의미입니다. 보안 확인 또는 로그인이 필요한 경우 **사이트 열기**로 일반 탭에서 직접 확인한 뒤 해당 패널의 **다시 연결**을 누르세요. 이전 질문이 남아 있으면 **다시 전송**으로 그 칸에만 보냅니다. 전송 여부가 모호하면 실제 대화를 먼저 확인하세요. 중복 전송을 피하기 위해 자동 재시도하지 않습니다.

## 처리 범위

**답변 비교하기** 또는 **답변 다시 읽기**를 누르면 열린 패널에서 최근 공통 질문과 일치하는 답변을 확인합니다. 전송 전까지는 이 과정이 브라우저 안에서 이루어집니다. 답변 순서를 섞고 서비스 이름을 가린 질문 및 답변을 전송 미리보기에 표시합니다. 개인정보로 의심되는 일부 패턴은 차단됩니다. 민감한 내용이 남아 있는지 직접 확인하세요.

분석을 요청하면 미리보기의 질문과 선택한 답변만 VENN 공용 서버(`venn-api.namjeongjin003.workers.dev`, Cloudflare Workers)를 거쳐 Google Gemini API로 전달됩니다. 선택한 답변 합계가 60,000자를 넘으면 긴 답변의 핵심 문장을 발췌합니다. **개인정보 가리기**로 전화번호·이메일·주민등록번호·카드·계좌번호·상세 주소·인증 정보를 비교용 사본에서 한 번에 가릴 수 있습니다(사람 이름은 남습니다). 무료 API의 입력과 출력은 [Google 약관](https://aistudio.google.com/docs/terms#unpaid-services)에 따라 제품 개선과 검토에 사용될 수 있으니 개인정보·기밀정보·인증 정보를 넣지 마세요. 전체 대화 기록, 공통 입력창에 남은 초안, 첨부파일 자체, 저장한 프롬프트 목록은 보내지 않습니다. 질문이나 답변에 포함된 인용문과 파일 내용은 함께 전달될 수 있습니다. Google 측 처리는 Gemini API 정책에 따릅니다.

설정과 저장한 프롬프트는 해당 브라우저의 로컬 저장소에 남습니다. 파일로 여는 미리보기와 설치한 확장 프로그램의 저장 공간은 별개입니다. 대화와 첨부파일은 확장 프로그램이 디스크에 따로 저장하지 않습니다. 재시도나 복사를 위한 데이터는 탭 메모리에만 남습니다. 각 AI 사이트 자체의 기록과 업로드 정책은 별도로 적용됩니다. 전송 버튼을 누르면 대상 사이트에서 답변이 시작되기 전에 파일 업로드가 먼저 진행될 수 있습니다.

사이트 권한은 `chatgpt.com`, `gemini.google.com`, `claude.ai` 세 곳과 분석 서버(`venn-api.namjeongjin003.workers.dev`)입니다. Panelize의 내장 화면 방식을 적용하기 위해 이 확장 탭의 세 사이트 하위 프레임 응답에서만 X-Frame-Options와 Content-Security-Policy 헤더를 제거합니다. 해당 프레임의 보안 정책이 완화되므로 개인 시연 범위에서 사용하세요. 일반 탭이나 외부 사이트에서 임의로 임베드하는 경우에는 이 규칙이 적용되지 않습니다. 쿠키 읽기, 클립보드 읽기, 방문 기록 조회, 외부 동기화 기능은 없습니다.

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

## 개발 기록 · 2026-12-17

[Panelize v2.4.0, efb0af9](https://github.com/Manho/Panelize/tree/efb0af930627b2043c70a0dbdadf4bcc4ce29fd6)의 MIT 고지와 [Lobe Icons](https://github.com/lobehub/lobe-icons) 고지를 설치 폴더에 포함했습니다. 실제 사이트 이용 시 [OpenAI](https://openai.com/policies/row-terms-of-use/), [Google](https://policies.google.com/terms?hl=ko&gl=KR), [Anthropic](https://www.anthropic.com/legal/consumer-terms) 조건을 별도로 확인하세요.

| 위치 | 담당 기능 |
| --- | --- |
| `extension/vendor/` | Panelize의 ChatGPT 입력창 탐색과 첨부파일 검사 코드 |
| `extension/panels.js`, `bridge.js` | Panelize의 프레임 규칙, 출처 확인, 입력·전송 방식을 세 사이트에 맞게 수정. 기존 초안 보호와 실패한 칸의 재전송 처리 |
| `extension/index.html`, `style.css`, `ui.js`, `app.js` | 새 한국어 화면, 설정, 프롬프트 저장소, 공통 채팅바, 파일 목록 |
| `extension/assets/` | VENN 원본 로고와 확장 아이콘, 세 서비스 SVG, 아이콘 라이선스 |
| `extension/compare/` | 패널별 질문 대조, 답변 추출, 개인정보 검사·가리기, 미리보기, 분석 서버 요청 및 결과 표시 |
| `extension/language.js` | 메뉴·분석 결과 언어 전환(한국어·영어·일본어·중국어 간체·스페인어·포르투갈어 브라질·프랑스어·독일어) |
| `tests/` | Chrome에서 재현하는 미리보기, 확장 연동, 공개 페이지 확인 테스트 |

아래 테스트는 v0.3.4 기준으로 Chrome 158 임시 프로필에서 확인한 기록입니다. v0.3.36에서는 다시 실행하지 않았습니다. 테스트를 다시 실행하려면 Node.js와 Playwright, Chrome이 필요합니다. 사용자는 Chrome 또는 Edge만으로 채팅과 분석을 모두 사용할 수 있습니다.

| 실행 | 확인한 범위 |
| --- | --- |
| `node tests/preview.cjs` | 화면 크기 5종, 예시, 한글 조합 이벤트, 줄바꿈, 파일 검사·삭제, 프롬프트 저장·편집·검색·삭제, VENN 표시, 기존 설정 유지, 테마 변경, 미리보기의 외부 요청 없음 |
| `node tests/extension.cjs` | 실제 확장 프로그램을 로드한 뒤 세 사이트를 로컬 모의 화면으로 대체. 첫 전송부터 세 곳 동시 전송, 동일한 한글 여러 줄과 파일, 초안 보호, 개별 재시도, 첨부 거절, Claude 직접 전송 설정 저장과 복귀 |
| `node tests/public-pages.cjs` | 네트워크 필요. 로그인하지 않은 ChatGPT와 Gemini 실제 첫 화면의 패널 로드와 입력창 탐색만 확인. 질문과 파일 전송 없음 |
| `node tests/connection.cjs` | 세 사이트의 공개 화면을 임시 프로필에서 엽니다. 환경변수 `CHECK_INPUT=1`을 설정하면 페이지를 불러온 뒤 네트워크를 차단하고 입력창과 버튼 클릭을 검사합니다. 사이트에서 실제 요청을 처리하기 전에 클릭을 취소합니다. |

v0.3.4에서 실제 세 사이트의 답변을 Gemini 3.5 Flash-Lite로 분석한 기록과 시험 범위·한계는 [검증 기록](변경사항및테스트.md)에 있습니다.
