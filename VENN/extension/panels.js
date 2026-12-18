'use strict';

// Panelize's frame-header-rules.js and rules/bypass-headers.json, restricted to
// these three HTTPS origins and only subframes under our own extension.
async function prepareFrames() {
  const dnr = chrome.declarativeNetRequest;
  const rules = providers.map(({ url }, i) => ({
    id: 3001 + i, priority: 1,
    action: { type: 'modifyHeaders', responseHeaders:
      ['X-Frame-Options', 'Content-Security-Policy'].map(header => ({header, operation: 'remove'})) },
    condition: { urlFilter: '|' + new URL(url).origin + '/', resourceTypes: ['sub_frame'],
      topDomains: [chrome.runtime.id] }
  }));
  await dnr.updateSessionRules({removeRuleIds: rules.map(rule => rule.id), addRules: rules});
}

const answers = {
  chatgpt: '신청은 6월 30일 밤 11시 59분까지예요.\n\n출석 요건을 충족하면 3개월간 매월 최대 50만 원을 받을 수 있어요. 교육비는 무료예요.\n\n출처 · 6월 1일 최초 공고 A',
  gemini: '접수 마감은 6월 30일 오후 6시입니다. 접수 시스템 점검 때문에 마감 시간이 앞당겨졌습니다.\n\n교육비는 전액 무료입니다. 정정 공고에는 지원금 액수가 명시되어 있지 않습니다.\n\n출처 · 6월 24일 정정 공고 B',
  claude: '6월 30일 23시 59분에 접수가 끝납니다.\n\n지원금은 출석 조건 충족 시 3개월간 총 최대 150만 원입니다. 교육비는 0원입니다.\n\n출처 · 6월 1일 최초 공고 A'
};
const failures = {
  busy: '응답이 끝난 뒤 다시 시도하세요.',
  draft: '작성 중인 글을 남겨 뒀어요. 입력창을 비운 뒤 다시 전송하세요.',
  attached: '이미 첨부된 파일이 있어요. 파일을 확인한 뒤 다시 전송하세요.',
  upload: '첨부를 확인하세요. 자동 전송을 멈췄어요.',
  edited: '입력 내용을 확인하고 직접 보내세요.',
  button: '입력창에서 직접 보내세요.',
  unknown: '전송 여부를 확인하세요.',
  offline: '연결을 확인하고 새 대화를 열어 주세요.'
};
const connectionIssues = {
  verify: ['보안 확인', '사이트에서 보안 확인을 마친 뒤 다시 연결하세요.'],
  login: ['로그인 필요', '새 탭에서 로그인한 뒤 다시 연결하세요.'],
  missing: ['연결 확인', '입력창을 찾지 못했어요. 로그인과 연결을 확인하세요.']
};
const panels = [];
function toggleWide(target) {
  for (const pane of panels) {
    const wide = pane === target && !pane.root.classList.contains('wide');
    pane.root.classList.toggle('wide', wide);
    icon(pane.get('.expand'), wide ? 'shrink' : 'expand', pane.name + (wide ? ' 나란히 보기' : ' 크게 보기'));
  }
}

class Panel {
  constructor(provider, index) {
    Object.assign(this, provider);
    this.origin = new URL(this.url).origin;
    this.root = $('#pane').content.firstElementChild.cloneNode(true);
    this.root.classList.add(this.id);
    this.root.setAttribute('aria-label', this.name);
    this.get = selector => $(selector, this.root);
    this.content = this.get('.content');
    this.notice = this.get('.notice');
    this.get('.ribbon').innerHTML = ribbon(provider, index);
    for (const img of this.root.querySelectorAll('img')) img.src = 'assets/' + this.id + '.svg';
    this.get('.launch span').textContent = this.get('strong').textContent = this.name;
    this.root.querySelectorAll('[data-icon]').forEach(btn => icon(btn, btn.dataset.icon, this.name + ' ' + btn.title));
    this.get('.external').href = this.url;
    this.get('.login').href = this.url;
    this.get('.reconnect').onclick = () => {
      if (this.pending || this.manual || this.refreshing) return;
      // Reload this provider only. Preserve a failed request for a manual retry,
      // but never resubmit anything simply because a user signed in.
      this.frame = null;
      this.get('.notice span').textContent = '다시 연결 중…';
      this.get('.reconnect').disabled = true;
      this.load();
    };
    this.get('.expand').onclick = () => toggleWide(this);
    this.get('.refresh').onclick = () => this.refreshPanel();
    this.get('.reset').onclick = () => this.reset();
    this.get('.dismiss').onclick = () => this.closeNotice();
    this.get('.launch').onclick = () => {
      if (demo) $('#question').focus();
      else this.reveal();
    };
    this.get('.copy').onclick = async () => {
      try { await navigator.clipboard.writeText(this.last.text); toast('질문을 복사했어요. 입력창에 붙여넣어 주세요.'); }
      catch { toast('복사할 수 없어요. 브라우저의 클립보드 권한을 확인하세요.'); }
    };
    this.get('.retry').onclick = async () => {
      if (this.refreshing) return toast('새로고침이 끝나면 다시 전송하세요.');
      if (panels.some(p => p.pending)) return toast('이전 전송이 끝날 때까지 기다려 주세요.');
      await this.deliver(this.last);
    };
    $('#panels').append(this.root);
    this.status(demo ? '대기 중' : '연결 중', demo ? 'ok' : 'busy');
  }
  get manual() { return !demo && this.id === 'claude' && !settings.claudeAuto; }
  status(label, kind) {
    this.get('.status').textContent = label;
    this.get('.status').dataset.kind = kind;
  }
  showNotice(text, request, retry = false, reconnect = false) {
    this.connectionNotice = reconnect;
    this.last = request;
    this.get('.notice span').textContent = text;
    this.get('.login').hidden = this.get('.reconnect').hidden = !reconnect;
    this.get('.reconnect').disabled = false;
    this.get('.retry').hidden = !retry;
    this.get('.copy').hidden = !request?.text;
    this.notice.hidden = false;
  }
  closeNotice() {
    this.notice.hidden = true;
    this.last = null;
    this.connectionNotice = false;
  }
  refreshPanel() {
    if (demo) return toast('설치한 확장 프로그램에서 현재 대화를 새로고침할 수 있어요.');
    if (this.pending || this.refreshing || sending) return;
    const frame = this.frame;
    if (!frame) return this.reveal();
    // Reload in place. Keep the common prompt, current turn and any retry
    // request intact. Never infer the current conversation from iframe.src.
    const button = this.get('.refresh');
    this.refreshing = true;
    button.disabled = this.get('.reset').disabled = true;
    button.setAttribute('aria-busy','true');
    const {port1,port2} = new MessageChannel();
    const finish = (message) => {
      clearTimeout(timer);
      port1.close();
      frame.removeEventListener('load',loaded);
      this.refreshing = false;
      button.disabled = this.get('.reset').disabled = false;
      button.removeAttribute('aria-busy');
      if (message) toast(this.name+' · '+message);
    };
    const loaded = () => {
      finish();
      if (!this.manual) frame.contentWindow.postMessage({type:'CHECK_PANEL'},this.origin);
    };
    let timer = setTimeout(()=>finish('연결 상태를 확인한 뒤 다시 시도하세요.'),2500);
    port1.onmessage = ({data}) => {
      clearTimeout(timer);
      if (!['ready','draft','streaming'].includes(data)) return finish('잠시 후 다시 시도하세요.');
      const warning = data==='draft' ? '작성 중인 글이나 첨부파일이 사라질 수 있어요.' :
        data==='streaming' ? '작성 중인 답변이 중단될 수 있어요.' : '';
      if (warning && !confirm(this.name+' · '+warning+' 새로고침할까요?')) {
        port1.postMessage('cancel');
        return finish();
      }
      frame.addEventListener('load',loaded,{once:true});
      timer = setTimeout(()=>finish('화면이 열리지 않으면 연결을 확인하세요.'),15000);
      port1.postMessage('reload');
    };
    try { frame.contentWindow.postMessage({type:'REQUEST_RELOAD'},this.origin,[port2]); }
    catch { finish('연결을 확인하세요.'); }
  }
  reset() {
    if (this.pending || this.refreshing) return;
    this.turn = null;
    if (!demo && !panels.some(p=>p.turn)) comparisonTurn.clear();
    clearTimeout(this.timer);
    this.closeNotice();
    this.root.classList.remove('active');
    this.content.replaceChildren();
    this.frame = null;
    this.state = 'loading';
    $('#newAll').hidden = !$('.panel.active');
    if (demo) this.status('대기 중', 'ok');
    else if (this.manual) this.status('직접 전송', 'manual');
    else this.load();
  }
  load() {
    if (this.frame || !framesEnabled) return;
    this.frame = document.createElement('iframe');
    this.frame.title = this.name;
    this.frame.src = this.url;
    this.frame.tabIndex = this.root.classList.contains('active') ? 0 : -1;
    this.frame.inert = this.frame.tabIndex === -1;
    this.content.replaceChildren(this.frame);
    if (this.manual) return;
    this.connection('loading');
  }
  reveal() {
    this.root.classList.add('active');
    $('#newAll').hidden = false;
    if (!demo) {
      this.load();
      if (this.frame) {
        this.frame.tabIndex = 0;
        this.frame.inert = false;
      } else this.showNotice(failures.offline);
    }
  }
  simulate({text, files}) {
    this.content.classList.add('preview-log');
    const bubble = element('div', 'bubble', text);
    for (const file of files) bubble.append(element('small', '', file.name));
    this.content.append(bubble);
    if (text.trim() === sampleQuestion) {
      this.content.append(element('b', '', '시연용 가상 답변'), element('p', '', answers[this.id]));
    } else {
      this.content.append(element('b', '', '미리보기 · 외부 전송 없음'));
    }
    this.content.scrollTop = this.content.scrollHeight;
    this.status('미리보기', 'ok');
    return true;
  }
  connection(state) {
    if (this.manual) return;
    clearTimeout(this.timer);
    this.state = state;
    if (state === 'loading') {
      if (!this.pending) this.status('연결 중', 'busy');
      this.timer = setTimeout(() => this.connection('missing'), 12000);
    } else if (state === 'ready') {
      if (this.pending) return this.dispatch();
      this.status('연결됨', 'ok');
      if (this.connectionNotice) {
        if (this.last) this.showNotice('연결됐어요. 이전 질문을 이곳에만 보낼 수 있어요.', this.last, true);
        else this.closeNotice();
      }
    } else if (Object.hasOwn(connectionIssues, state)) {
      if (this.pending) {
        if (!this.pending.posted) this.finish(state);
        return;
      }
      const [label, help] = connectionIssues[state];
      this.status(label, 'error');
      if (this.notice.hidden || this.connectionNotice) this.showNotice(help, this.last, false, true);
    }
  }
  receive(message) {
    if (this.manual) return;
    if (message.type === 'HOLD_INITIAL' && this.id === 'chatgpt' && this.pending?.posted &&
        message.id === this.pending.id && typeof message.text === 'string' && message.text) {
      // Keep a recoverable copy in this tab. Never put it in the common prompt,
      // in persistent storage, or in a message to a different provider.
      const list = $('#previousList');
      list.value = message.text;
      if (list.selectedIndex === -1) list.add(new Option('입력 ' + (list.length + 1), message.text, false, true));
      list.hidden = list.length < 2;
      list.onchange();
      this.get('.previous').hidden = false;
      this.get('.previous').onclick = () => $('#previousInput').showModal();
      const ok = $('#previousText').value === message.text;
      this.frame.contentWindow.postMessage({type:'INITIAL_HELD', id:message.id, ok}, this.origin);
      return;
    }
    if (message.type === 'PANEL_STATE' && ['loading','ready','login','verify'].includes(message.state)) {
      this.connection(message.state);
    }
    if (message.type === 'PANEL_RESULT' && message.id === this.pending?.id && this.pending) {
      this.finish(message.result);
    }
  }
  dispatch() {
    const job = this.pending;
    if (!job || job.posted || this.state !== 'ready' || this.manual) return;
    job.posted = true;
    clearTimeout(job.timer);
    job.timer = setTimeout(() => this.finish('unknown'), 48000);
    // Panelize message contract. Never deliver to an unexpected redirect origin.
    this.frame.contentWindow.postMessage({ type: 'INJECT_TEXT', id: job.id,
      text: job.request.text, files: job.request.files, turn: job.request.turn }, this.origin);
  }
  finish(result) {
    const job = this.pending;
    if (!job) return;
    this.pending = null;
    this.get('.refresh').disabled = this.get('.reset').disabled = false;
    clearTimeout(job.timer);
    const success = result === 'submitted';
    if (success) this.turn = job.request.turn;
    const label = {draft:'초안 있음', attached:'첨부 있음', busy:'응답 중'}[result];
    this.status(success ? '전송 요청' : (label || '확인 필요'), success ? 'ok' : 'error');
    if (Object.hasOwn(connectionIssues, result)) {
      this.last = job.request;
      this.connection(result);
    } else if (!success) {
      this.showNotice(failures[result] || failures.unknown, job.request, ['busy','draft','attached'].includes(result));
    }
    job.resolve(success);
  }
  async deliver(request) {
    if (!request || this.pending || this.refreshing) return false;
    this.closeNotice();
    this.reveal();
    if (demo) return this.simulate(request);
    if (!this.frame) { this.showNotice(failures.offline, request); return false; }
    if (this.manual) {
      this.turn = request.turn;
      this.showNotice(request.files.length ? '질문을 붙여넣고 파일을 직접 첨부하세요.' : '붙여넣은 뒤 직접 전송하세요.', request);
      return false;
    }
    this.status('전송 중', 'busy');
    this.get('.refresh').disabled = this.get('.reset').disabled = true;
    return new Promise(resolve => {
      this.pending = { id: crypto.randomUUID(), request, resolve, posted: false,
        timer: setTimeout(() => this.finish('missing'), 10500) };
      if (Object.hasOwn(connectionIssues, this.state)) this.finish(this.state);
      else this.frame.contentWindow.postMessage({type:'CHECK_PANEL'}, this.origin);
    });
  }
}

let framesEnabled = false;
let frameSetup;
$('#previousList').onchange = () => { $('#previousText').value = $('#previousList').value; };
$('#copyPrevious').onclick = async () => {
  const field = $('#previousText');
  try {
    await navigator.clipboard.writeText(field.value);
    $('#previousInput').close();
    toast('이전 입력을 복사했어요.');
  } catch { field.select(); }
};
providers.forEach((provider, i) => panels.push(new Panel(provider, i)));
if (!demo) {
  window.addEventListener('message', event => {
    const pane = panels.find(p => p.frame && p.frame.contentWindow === event.source && p.origin === event.origin);
    if (event.isTrusted && pane && event.data) pane.receive(event.data);
  });
  frameSetup = prepareFrames().then(() => {
    framesEnabled = true;
    panels.forEach(panel => panel.reset());
  }).catch(() => {
    panels.forEach(panel => panel.status('연결 실패', 'error'));
    toast('패널을 열 수 없어요. Chrome 버전과 확장 프로그램 권한을 확인하세요.');
  });
  document.addEventListener('preferences-updated', () => {
    const claude = panels.find(p => p.id === 'claude');
    if (claude.manual) {
      claude.status('직접 전송', 'manual');
      if (claude.connectionNotice && claude.last) claude.showNotice('질문을 복사한 뒤 직접 전송하세요.', claude.last);
      else if (claude.connectionNotice) claude.closeNotice();
      claude.state = 'loading';
      clearTimeout(claude.timer);
    } else if (!claude.frame) claude.load();
    else {
      if (claude.last) claude.showNotice('이전 질문을 이곳에만 보낼 수 있어요.', claude.last, true);
      else claude.closeNotice();
      claude.connection('loading');
      claude.frame.contentWindow.postMessage({type:'CHECK_PANEL'}, claude.origin);
    }
  });
}
$('#newAll').onclick = () => {
  if (panels.some(p=>p.refreshing)) return toast('새로고침이 끝나면 새 대화를 여세요.');
  if (panels.some(p => p.pending)) return toast('전송 중입니다.');
  toggleWide(null);
  panels.forEach(p => p.reset());
  $('#question').focus();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('dialog[open]')) toggleWide(null);
});
