'use strict';
// Only VENN's own UI strings go through this dictionary. Prompt, file and reply
// content stays in its original language, including Korean example conversations.
const english = new Map([
 ['설정','Settings'],['화면 테마','Theme'],['라이트','Light'],['다크','Dark'],['시스템 설정','System'],
 ['언어','Language'],['에이전트','Agents'],['기본 배치','Reset layout'],['전송 키','Send with'],
 ['아이콘 클릭 시','On icon click'],['새 탭','New tab'],['새 창','New window'],['팝업 창','Pop-up window'],
 ['공통 답변 지침','Shared instructions'],['예) 한국어로 결론부터 간단히 답해 주세요.','Example: Keep it brief and start with the conclusion.'],
 ['질문 앞에 자동으로 붙습니다. 비워 두면 적용되지 않아요.','Added before each shared question. Leave blank to turn off.'],
 ['공통 답변 지침 포함','Includes shared instructions'],
 ['새 창을 열지 못해 탭으로 열었어요.','Could not open a window. Opened in a tab instead.'],
 ['드래그하여 위치 변경','Drag to reorder'],
 ['화살표로 순서를 바꾸고, 스위치로 한 곳을 끌 수 있어요.','Use the arrows to reorder agents. You can turn one off.'],
 ['Claude 동시 전송','Send to Claude'],['이 웹 자동 접근을 별도로 허용한 경우에만 사용하세요. 끄면 Claude에는 질문을 복사해 직접 보낼 수 있어요.',' must authorize automated web access. Turn this off to copy and send to Claude manually.'],
 ['저장','Save'],['취소','Cancel'],['닫기','Close'],['모두 새 대화','New chats'],['새 대화','New chat'],
 ['팝업으로 열기','Open in pop-up'],['탭으로 돌아가기','Return to tab'],['새로고침','Refresh'],['크게 보기','Expand'],
 ['나란히 보기','Side by side'],['새 탭에서 열기','Open in a new tab'],['AI 대화창','AI chats'],['ChatGPT 초안','ChatGPT draft'],
 ['공통 질문','Question'],['동시에 전송','Send to all active agents'],['공통 질문을 입력하세요','Enter a shared question'],
 ['AI에게 동시에 물어보세요.','Ask all agents at once.'],['파일 첨부','Attach files'],['프롬프트 저장소','Prompt library'],
 ['검색','Search'],['프롬프트 검색','Search prompts'],['+ 새 프롬프트','+ New prompt'],['제목','Title'],['내용','Prompt'],
 ['입력창에 넣기','Insert prompt'],['검색 결과가 없어요.','No results.'],['자주 쓰는 질문을 저장해 보세요.','Save a prompt to reuse it here.'],
 ['제목과 내용을 입력해 주세요.','Enter a title and a prompt.'],['설치 안내 닫기','Close installation guide'],['삭제','Remove'],['수정','Edit'],
 ['임시 보관한 이전 ChatGPT 입력 보기','Show the recovered ChatGPT draft'],['이전 ChatGPT 입력','Recovered ChatGPT draft'],
 ['ChatGPT가 새 대화에 불러온 글입니다. 이 탭을 닫거나 새로고침하면 임시 보관이 끝납니다.','ChatGPT restored this text in a new chat. Closing or reloading this tab clears the backup.'],
 ['보관한 입력 선택','Select recovered draft'],['복사','Copy'],['이전 입력을 복사했어요.','Draft copied.'],
 ['사이트 열기','Open site'],['다시 연결','Reconnect'],['질문 복사','Copy question'],['다시 전송','Retry'],['안내 닫기','Dismiss'],
 ['대기 중','Ready'],['연결 중','Connecting'],['연결됨','Connected'],['연결 확인','Check connection'],['연결 실패','Offline'],
 ['직접 전송','Manual'],['전송 중','Sending'],['전송 요청','Sent'],['확인 필요','Check panel'],['로그인 필요','Sign-in required'],
 ['로그인하기','Sign in'],['전송하려면 먼저 로그인하세요.','Sign in before sending.'],
 ['초안 있음','Draft'],['첨부 있음','Attached'],['응답 중','Busy'],['보안 확인','Verify'],['다시 연결 중…','Reconnecting…'],
 ['응답이 끝난 뒤 다시 시도하세요.','Wait for the reply to finish and retry.'],
 ['작성 중인 글을 남겨 뒀어요. 입력창을 비운 뒤 다시 전송하세요.','Your draft is safe. Clear the input and retry.'],
 ['이미 첨부된 파일이 있어요. 파일을 확인한 뒤 다시 전송하세요.','Check the existing attachment before retrying.'],
 ['동의 대기','Awaiting consent'],['Gemini의 첫 업로드 안내를 확인한 뒤 첨부 상태를 확인하세요.','Review Gemini’s initial upload notice and check the attachment.'],
 ['첨부를 확인하세요. 자동 전송을 멈췄어요.','Upload unconfirmed. Check the file before sending.'],
 ['이 입력창에 첨부할 수 없는 파일이 있어요. 형식을 확인하세요.','This composer cannot accept all files. Check the file types.'],
 ['사이트가 첨부를 거절했어요. 파일 형식과 용량, 사용 한도를 확인하세요.','Upload rejected. Check the file type, size and usage limits.'],
 ['입력 내용을 확인하고 직접 보내세요.','Check the text and send it manually.'],['입력창에서 직접 보내세요.','Send from this panel.'],
 ['전송 여부를 확인하세요.','Check whether this was sent.'],['연결을 확인하고 새 대화를 열어 주세요.','Check your connection and open a new chat.'],
 ['사이트에서 보안 확인을 마친 뒤 다시 연결하세요.','Complete verification on the site and reconnect.'],
 ['새 탭에서 로그인한 뒤 다시 연결하세요.','Sign in using a separate tab and reconnect.'],
 ['입력창을 찾지 못했어요. 로그인과 연결을 확인하세요.','No chat input found. Check sign-in and connectivity.'],
 ['질문을 복사했어요. 입력창에 붙여넣어 주세요.','Question copied. Paste it in the chat.'],
 ['복사할 수 없어요. 브라우저의 클립보드 권한을 확인하세요.','Copy failed. Check clipboard access.'],
 ['새로고침이 끝나면 다시 전송하세요.','Retry after the refresh.'],['이전 전송이 끝날 때까지 기다려 주세요.','Wait for the previous send to finish.'],
 ['설치한 확장 프로그램에서 현재 대화를 새로고침할 수 있어요.','Refresh is available in the installed extension.'],
 ['연결 상태를 확인한 뒤 다시 시도하세요.','Check your connection and retry.'],['잠시 후 다시 시도하세요.','Please try again shortly.'],
 ['작성 중인 글이나 첨부파일이 사라질 수 있어요.','Unsaved text or attachments may be lost.'],['작성 중인 답변이 중단될 수 있어요.','This will interrupt the current reply.'],
 ['새로고침할까요?','Refresh?'],['화면이 열리지 않으면 연결을 확인하세요.','Check the connection if this panel stays blank.'],['연결을 확인하세요.','Check your connection.'],
 ['연결됐어요. 이전 질문을 이곳에만 보낼 수 있어요.','Connected. Retry here to send only to this agent.'],
 ['질문을 붙여넣고 파일을 직접 첨부하세요.','Paste the question and attach the files manually.'],['붙여넣은 뒤 직접 전송하세요.','Paste the question and send manually.'],
 ['패널을 열 수 없어요. 브라우저 버전과 확장 프로그램 권한을 확인하세요.','Unable to open panels. Check your browser version and extension permissions.'],
 ['질문을 복사한 뒤 직접 전송하세요.','Copy and send the question manually.'],['이전 질문을 이곳에만 보낼 수 있어요.','Retry here to send only to this agent.'],
 ['새로고침이 끝나면 새 대화를 여세요.','Wait for the refresh before starting a new chat.'],['전송 중입니다.','Sending…'],
 ['최대 10개까지 첨부할 수 있어요.','Up to 10 files.'],
 ['파일은 25MB 이하만 가능해요.','Up to 25 MB per file.'],['이미지는 20MB 이하만 가능해요.','Up to 20 MB per image.'],
 ['전체 첨부 용량은 25MB까지예요.','Up to 25 MB in total.'],['파일 내용을 확인해 주세요.','Check the file contents.'],
 ['지원하지 않는 형식이에요.','Unsupported format.'],['이미 첨부한 파일이에요.','File already attached.'],
 ['파일을 읽을 수 없어요. 다시 선택해 주세요.','Could not read the file. Choose it again.'],
 ['새로고침이 끝나면 전송하세요.','Wait for the refresh before sending.'],['전송을 확인할 수 없어요. 각 패널을 확인하세요.','Send not confirmed. Check each panel.'],
 ['답변 비교하기','Compare answers'],['최근 공통 질문의 답변 비교하기','Compare responses to your last question'],['비교 닫기','Close comparison'],
 ['최근 공통 질문','Last question'],['답변 다시 읽기','Read again'],['분석 대상','Answers'],['질문·답변 수정 또는 직접 붙여넣기','Edit or paste the question and replies'],
 ['질문','Question'],['여러 AI에 보낸 공통 질문','Question asked across agents'],['전송 내용 미리보기','Preview before sending'],['블라인드 분석','Blind comparison'],
 ['Google이 무료 API 입력을 검토하거나 제품 개선에 사용할 수 있어요. 개인정보와 기밀은 지워 주세요.','Google may review free API inputs or use them to improve products. Remove personal and confidential data.'],
 ['답변을 비교하고 있어요','Comparing answers'],['공통점과 차이점, 확인할 내용을 정리하고 있어요.','Finding agreements, differences and points to verify.'],
 ['Gemini 3.1 Flash-Lite로 한 번 분석','Use Gemini 3.1 Flash-Lite once'],
 ['질문과 선택한 답변만 VENN 공용 서버를 거쳐 Google Gemini API로 보냅니다. 첨부파일과 이전 대화는 제외됩니다.','Only the question and selected replies go to Gemini via VENN. Files and earlier messages are excluded.'],
 ['분석 시작','Compare'],['대상 변경','Edit selection'],['전체 결과 복사','Copy results'],['다시 분석하기','Compare again'],
 ['답변을 두 개 이상 선택해 주세요.','Select at least two answers.'],['공통 질문과 답변 두 개 이상이 필요합니다.','Enter a question and at least two replies.'],
 ['질문은 8,000자까지 입력할 수 있어요. 답변은 합계 60,000자를 넘으면 핵심 내용을 발췌합니다.','Questions are limited to 8,000 characters. We use key excerpts when selected answers exceed 60,000 characters in total.'],
 ['개인정보나 인증 정보가 의심되어 전송을 차단했어요. 내용을 수정하거나 해당 답변을 제외하세요.','Possible private data or credentials detected. Edit or exclude the affected reply.'],
 ['개인정보 의심','Possible private data'],['개인정보 가리기','Hide personal info'],
 ['내용을 수정하거나 해당 답변을 제외하세요.','Edit or exclude the affected reply.'],
 ['비교용 사본에서만 감지된 정보를 가립니다.','Only the comparison copy will be edited.'],
 ['감지된 개인정보를 가렸어요. 미리보기를 확인하세요.','Detected personal info hidden. Check the preview.'],
 ['상세 주소','Street address'],['인증 정보','Credentials'],['계좌번호','Account number'],
 ['전화번호','Phone number'],['이메일','Email'],['카드 번호','Card number'],['주민등록번호','Resident ID number'],
 ['이미 분석이 진행 중이에요. 완료 후 다시 시도하세요.','A comparison is already in progress.'],
 ['VENN 공용 서버에 연결할 수 없어요. 인터넷 연결을 확인하고 잠시 후 다시 시도해 주세요.','Cannot reach VENN. Check your connection and try again.'],
 ['VENN 공용 서버 설정이 누락됐어요. 운영자에게 알려 주세요.','VENN is missing a server setting. Contact the operator.'],
 ['Gemini가 운영자 키를 거절했어요. 운영자에게 알려 주세요.','Gemini rejected the server credential. Contact the operator.'],
 ['Gemini가 분석 요청을 거절했어요. 운영자에게 알려 주세요.','Gemini rejected the comparison. Contact the operator.'],
 ['분석 시간이 초과됐어요. 잠시 후 다시 시도하세요.','Comparison timed out. Try again shortly.'],
 ['Gemini API에 연결하지 못했어요. 네트워크 상태를 확인하세요.','Cannot reach the Gemini API. Check the connection.'],
 ['Gemini 모델이 혼잡하거나 일시적으로 응답할 수 없어요. 잠시 후 다시 시도하세요.','Gemini is busy. Try again shortly.'],
 ['공용 분석 한도에 도달했어요. 잠시 후 또는 한도 갱신 후 시도해 주세요.','Shared usage limit reached. Try again when the quota resets.'],
 ['분석 결과가 지정된 JSON 형식과 달라 표시할 수 없어요.','The response has an unexpected format.'],
 ['전송할 내용과 VENN 버전을 확인해 주세요.','Check the text and the VENN version.'],
 ['같은 네트워크에서 요청이 몰렸어요. 10초 후 다시 시도해 주세요.','Too many requests from this network. Wait 10 seconds.'],
 ['공용 서버가 이 버전을 허용하지 않습니다. 배포용 VENN을 설치해 주세요.','Install the release version of VENN to connect.'],
 ['파일 미리보기에서는 전송하지 않아요. 설치한 VENN에서 분석을 시작하세요.','Install VENN to compare replies. Preview stays offline.'],
 ['먼저 공통 입력창에서 질문을 보내세요.','Send a question from the shared input first.'],
 ['답변 작성 중','Still replying'],['다른 질문','Different question'],['답변 미확인','No answer found'],['길이 초과','Too long'],['다시 확인 필요','Read again'],
 ['직접 수정한 내용을 지우고 현재 답변을 다시 읽을까요?','Discard edits and read the answers again?'],['현재 답변 확인 중…','Reading answers…'],
 ['같은 질문을 찾지 못했어요. 두 곳 이상에서 같은 대화를 열거나 직접 붙여넣으세요.','No matching question. Open the same question in at least two panels or paste the replies.'],
 ['직접 붙여넣어 비교할 수도 있습니다.','You can also paste replies.'],['세 답변을 확인했어요.','Found all three replies.'],['두 답변을 확인했어요.','Found both replies.'],
 ['답변이 끝나면 다시 읽거나 직접 붙여넣으세요.','Read again when complete or paste the reply.'],['수정한 내용을 미리보기에서 확인하세요.','Check your changes in the preview.'],
 ['공통 의견','Agreement'],['고유 의견','Unique points'],['상충 정보','Conflicts'],['추가 검증 필요','To verify'],['종합 답변','Summary'],
 ['가상 답변 비교','Sample comparison'],['답변 비교','Comparison'],['해당 항목 없음','None'],['비교 항목','Topic'],['미언급','Not mentioned'],
 ['이전 분석 결과를 유지했어요.','Previous results retained.'],['새로고침이 끝나면 비교하세요.','Wait for the refresh before comparing.'],
 ['질문 전송이 끝난 뒤 비교하세요.','Wait for sending to finish before comparing.'],['전체 결과를 복사했어요.','Results copied.'],
 ['선택한 결과를 Ctrl+C로 복사하세요.','Press Ctrl+C to copy the selection.'],
 ['미리보기 안내','About preview'],['미리보기','Preview'],['오프라인 예시','Offline example'],['가상 사례','Example'],
 ['시연용 가상 답변','Sample reply'],['미리보기 · 외부 전송 없음','Preview · No data sent'],['예시 불러오기','Load example'],
 ['이 화면에서는 질문과 파일을 외부로 보내지 않아요. 해봄캠프 예시를 불러온 뒤 전송하면 가상의 답변 세 개를 비교할 수 있어요.','This preview stays offline. Load the Korean example and send it to view the sample replies.'],
 ['이 브라우저에 저장할 수 없습니다. 사이트 저장 공간을 확인해 주세요.','Unable to save. Check browser storage.']
]);
function t(text,language=settings.language) {
  return language==='en' ? english.get(text) ?? text : text;
}
// Register static controls once, before any user or chat content is inserted.
const staticLabels=[];
function registerLabels(root) {
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const key=node.data.trim();
    if(english.has(key)) {
      const raw=node.data;
      staticLabels.push(lang=>node.data=raw.replace(key,t(key,lang)));
    }
  }
  for(const el of root.querySelectorAll('[title],[aria-label],[placeholder]')){
    for(const attr of ['title','aria-label','placeholder']){
      const key=el.getAttribute(attr);
      if(english.has(key))staticLabels.push(lang=>el.setAttribute(attr,t(key,lang)));
    }
  }
}
function applyLanguage(language) {
  document.documentElement.lang=language;
  staticLabels.forEach(update=>update(language));
}
