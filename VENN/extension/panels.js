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
  unsupported: '이 입력창에 첨부할 수 없는 파일이 있어요. 형식을 확인하세요.',
  rejected: '사이트가 첨부를 거절했어요. 파일 형식과 용량, 사용 한도를 확인하세요.',
  consent: 'Gemini의 첫 업로드 안내를 확인한 뒤 첨부 상태를 확인하세요.',
  edited: '입력 내용을 확인하고 직접 보내세요.',
  button: '입력창에서 직접 보내세요.',
  unknown: '전송 여부를 확인하세요.',
  offline: '전송이 중단됐어요. 입력창을 확인한 뒤 다시 보내세요.'
};
const connectionIssues = {
  verify: ['보안 확인', '사이트에서 보안 확인을 마친 뒤 다시 연결하세요.'],
  login: ['로그인 필요', '새 탭에서 로그인한 뒤 다시 연결하세요.'],
  missing: ['연결 확인', '입력창을 찾지 못했어요. 로그인과 연결을 확인하세요.']
};
const connectionWaitMs = 25000;
const delayMessage = '새 탭에서 {0}를 열고 돌아오면 자동으로 다시 연결해요.';
// Only open fixed, first-party sign-in pages, never a link supplied by chat content.
const signInPages = {
  chatgpt: 'https://chatgpt.com/auth/login',
  gemini: 'https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fgemini.google.com%2Fapp',
  claude: 'https://claude.ai/login'
};
const allPanels = [];
const networkOffline = () => !demo && !navigator.onLine;
const panels = []; // Only enabled panels, in the current visual order.
function layoutPanels(){
  const active=visibleProviders().map(p=>allPanels.find(panel=>panel.id===p.id));
  panels.splice(0,panels.length,...active);
  const grid=$('#panels');
  grid.style.setProperty('--panel-count',String(panels.length));
  for(const p of allPanels){
    p.root.hidden=!panels.includes(p);
    if(p.root.hidden){p.stopWaiting();p.root.classList.remove('wide');}
  }
  // Moving live iframe elements via appendChild would reload their documents.
  panels.forEach((panel,index)=>{
    if(grid.children[index]!==panel.root) grid.moveBefore(panel.root,grid.children[index]);
  });
  $('#newAll').hidden=!panels.some(p=>p.root.classList.contains('active'));
}

function setupPanelDrag() {
  const grid = $('#panels');
  let drag;
  function locked() {
    return sending || reading || $('dialog[open]') || grid.querySelector('.wide') ||
      panels.some(panel => panel.pending || panel.refreshing);
  }
  function hit(event) {
    // Pointer capture keeps events on the grid, even over a different site's frame.
    const root = document.elementFromPoint(event.clientX, event.clientY)?.closest('.panel');
    return panels.find(panel => panel.root === root && panel !== drag.source);
  }
  function cancel() {
    if (!drag) return;
    const {pointerId, target, badge} = drag;
    drag = null;
    if (grid.hasPointerCapture(pointerId)) grid.releasePointerCapture(pointerId);
    grid.classList.remove('reordering');
    target?.root.classList.remove('drop-target');
    badge?.remove();
  }
  grid.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0 || !event.target.closest('.toolbar') ||
        event.target.closest('button,a') || locked()) return;
    const source = panels.find(panel => panel.root.contains(event.target));
    if (!source) return;
    event.preventDefault();
    grid.setPointerCapture(event.pointerId);
    drag = {source, pointerId:event.pointerId, x:event.clientX, y:event.clientY};
  });
  grid.addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!(event.buttons & 1) || locked()) return cancel();
    const {clientX:x, clientY:y} = event;
    if (!drag.badge) {
      if (Math.hypot(x-drag.x, y-drag.y) < 6) return;
      grid.classList.add('reordering');
      const badge = element('div', 'panel-drag-badge', drag.source.name);
      badge.setAttribute('aria-hidden', 'true');
      badge.prepend(drag.source.get('.identity img').cloneNode());
      document.body.append(badge);
      drag.badge = badge;
    }
    const badgeX = Math.max(60, Math.min(x, innerWidth-60));
    drag.badge.style.transform = `translate(${badgeX}px, ${Math.max(50, y)}px)`;
    const target = hit(event);
    if (target !== drag.target) {
      drag.target?.root.classList.remove('drop-target');
      target?.root.classList.add('drop-target');
      drag.target = target;
    }
  });
  grid.addEventListener('pointerup', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const source = drag.source;
    const target = drag.badge && !locked() && hit(event);
    cancel();
    if (!target) return;
    // Only visible slots move. A disabled agent keeps its place when re-enabled.
    const visible = moveAgent(panels.map(p=>p.id), panels.indexOf(source), panels.indexOf(target));
    let i = 0;
    const order = settings.order.map(id => id === settings.off ? id : visible[i++]);
    savePreferences({...settings, order});
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    grid.addEventListener(type, event => {
      if (drag?.pointerId === event.pointerId) cancel();
    });
  }
  window.addEventListener('blur', cancel);
  window.addEventListener('resize', cancel);
  document.addEventListener('preferences-updated', cancel);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') cancel();
  });
}

function toggleWide(target) {
  for (const pane of panels) {
    const wide = pane === target && !pane.root.classList.contains('wide');
    pane.root.classList.toggle('wide', wide);
    icon(pane.get('.expand'), wide ? 'shrink' : 'expand', pane.name + ' ' + t(wide ? '나란히 보기' : '크게 보기'));
  }
}

class Panel {
  constructor(provider, index) {
    Object.assign(this, provider);
    this.origin = new URL(this.url).origin;
    this.root = $('#pane').content.firstElementChild.cloneNode(true);
    this.root.classList.add(this.id);
    registerLabels(this.root);
    this.root.setAttribute('aria-label', this.name);
    this.get = selector => $(selector, this.root);
    this.content = this.get('.content');
    this.notice = this.get('.notice');
    this.get('.ribbon').innerHTML = ribbon(provider, index);
    for (const img of this.root.querySelectorAll('img')) img.src = 'assets/' + this.id + '.svg';
    this.get('.launch span').textContent = this.get('strong').textContent = this.name;
    this.root.querySelectorAll('[data-icon]').forEach(btn => {btn.dataset.label=btn.title; icon(btn);});
    this.get('.external').href = this.url;
    this.get('.login').href = this.url;
    this.get('.reconnect').onclick = () => this.reconnect();
    const trackVisit = event => {
      if (!event.isTrusted || event.defaultPrevented || event.button > 1 || !this.canRecover()) return;
      clearTimeout(this.returnTimer);
      this.returnVisit = {frame:this.frame, left:false};
    };
    for (const link of [this.get('.login'), this.get('.external')]) {
      link.addEventListener('click', trackVisit);
      link.addEventListener('auxclick', trackVisit);
    }
    this.get('.expand').onclick = () => toggleWide(this);
    this.get('.refresh').onclick = () => this.refreshPanel();
    this.get('.reset').onclick = () => this.reset();
    this.get('.dismiss').onclick = () => this.closeNotice();
    this.get('.launch').onclick = () => {
      if (demo) $('#question').focus();
      else {
        this.reveal();
        // Let the user inspect the underlying site, keeping recovery available.
        this.placeNotice(false);
      }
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
  stopWaiting() {
    clearTimeout(this.timer);
    this.timer = null;
    this.returnVisit = null;
    clearTimeout(this.returnTimer);
    if (this.delayed) {
      this.delayed = false;
      this.placeNotice(false);
      if (this.noticeLabel === delayMessage) this.notice.hidden = true;
    }
  }
  canRecover() {
    return this.delayed && this.state === 'missing' && this.frame && !this.root.hidden &&
      !this.manual && !this.pending && !this.refreshing && !networkOffline();
  }
  checkReturn(tabActivated = false) {
    const visit = this.returnVisit;
    if (!visit) return;
    if (!tabActivated && (document.hidden || !document.hasFocus())) {
      visit.left = true;
      return;
    }
    if (!tabActivated && !visit.left) return;
    this.returnVisit = null;
    if (this.frame !== visit.frame || !this.canRecover()) return;
    // A late editor may already have appeared. Probe before replacing anything.
    if (this.bridgeSeen) this.frame.contentWindow.postMessage({type:'CHECK_PANEL'},this.origin);
    this.returnTimer = setTimeout(() => {
      if (this.frame !== visit.frame || !this.canRecover()) return;
      if (document.hidden) {
        this.returnVisit = {frame:this.frame, left:true};
        return;
      }
      // A previously usable frame can contain a conversation or a site draft.
      // Never replace it automatically. Its live editor can answer CHECK_PANEL.
      if (!this.wasReady && !this.turn && !this.unconfirmedTurn) this.reconnect();
    }, 800);
  }
  reconnect() {
    if (this.pending || this.refreshing || this.root.hidden || networkOffline() ||
        (this.manual && this.state !== 'login')) return;
    // Preserve a failed request for an explicit retry. Never resubmit on return.
    this.stopWaiting();
    this.frame = null;
    this.noticeLabel = '다시 연결 중…';
    this.get('.notice span').textContent = t(this.noticeLabel);
    this.get('.reconnect').disabled = true;
    this.load();
  }
  placeNotice(center) {
    const target = center ? this.get('.welcome') : this.root;
    // Only the notice moves. Reparenting an iframe would reload its page.
    if (this.notice.parentElement !== target) target.append(this.notice);
  }
  status(label, kind) {
    this.statusLabel=label;
    this.statusKind=kind;
    this.renderStatus();
  }
  renderStatus() {
    // Keep login, drafts and retry notices intact under the transient warning.
    const offline = networkOffline();
    const status = this.get('.status');
    status.textContent = t(offline ? '인터넷 연결 끊김' : this.statusLabel);
    status.dataset.kind = offline ? 'offline' : this.statusKind;
    status.classList.toggle('needs-login', !offline && this.statusLabel === '로그인 필요');
    this.get('.network-warning').hidden = !offline;
  }
  updateSiteLink() {
    const login = this.state === 'login';
    const link = this.get('.login');
    link.textContent = t(login ? '로그인하기' : this.delayed ? '새 탭에서 열기' : '사이트 열기');
    if (this.delayed) link.append(this.get('.external svg').cloneNode(true));
    link.href = login ? signInPages[this.id] : this.url;
    if (this.noticeLabel) this.get('.notice span').textContent = messageText(this.noticeLabel,[this.name]);
  }
  showNotice(text, request, retry = false, reconnect = false) {
    this.connectionNotice = reconnect;
    this.last = request;
    this.noticeLabel=text;
    this.updateSiteLink();
    this.placeNotice(text === delayMessage && !this.wasReady);
    this.get('.login').hidden = this.get('.reconnect').hidden = !reconnect;
    this.get('.reconnect').disabled = false;
    this.get('.retry').hidden = !retry;
    this.get('.copy').hidden = !request?.text || this.state === 'login';
    this.notice.hidden = false;
  }
  closeNotice() {
    this.placeNotice(false);
    this.notice.hidden = true;
    this.last = null;
    this.connectionNotice = false;
  }
  refreshPanel() {
    if (demo) return toast('설치한 확장 프로그램에서 현재 대화를 새로고침할 수 있어요.');
    if (networkOffline()) return toast('인터넷 연결을 확인해 주세요.');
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
      if (message) toast(this.name+' · '+t(message));
    };
    const loaded = () => {
      finish();
      frame.contentWindow.postMessage({type:'CHECK_PANEL'},this.origin);
    };
    let timer = setTimeout(()=>finish('연결 상태를 확인한 뒤 다시 시도하세요.'),2500);
    port1.onmessage = ({data}) => {
      clearTimeout(timer);
      if (!['ready','draft','streaming'].includes(data)) return finish('잠시 후 다시 시도하세요.');
      const warning = data==='draft' ? '작성 중인 글이나 첨부파일이 사라질 수 있어요.' :
        data==='streaming' ? '작성 중인 답변이 중단될 수 있어요.' : '';
      if (warning && !confirm(this.name+' · '+t(warning)+' '+t('새로고침할까요?'))) {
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
    this.unconfirmedTurn = null;
    if (!demo && !panels.some(p=>p.turn)) comparisonTurn.clear();
    this.stopWaiting();
    this.closeNotice();
    this.root.classList.remove('active');
    this.content.replaceChildren();
    this.frame = null;
    this.state = 'loading';
    $('#newAll').hidden = !panels.some(p=>p.root.classList.contains('active'));
    if (demo) this.status('대기 중', 'ok');
    else if (this.manual) this.status('직접 전송', 'manual');
    else this.load();
  }
  load() {
    if (this.root.hidden || this.frame || !framesEnabled || networkOffline()) return;
    this.wasReady = false;
    this.bridgeSeen = false;
    this.frame = document.createElement('iframe');
    this.frame.title = this.name;
    this.frame.src = this.url;
    this.frame.tabIndex = this.root.classList.contains('active') ? 0 : -1;
    this.frame.inert = this.frame.tabIndex === -1;
    this.content.replaceChildren(this.frame);
    if (this.manual && this.state !== 'login') return;
    this.connection('loading');
  }
  reveal() {
    if (!this.frame && networkOffline()) return;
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
  simulate({text, original, files}) {
    this.content.classList.add('preview-log');
    const bubble = element('div', 'bubble', text);
    for (const file of files) bubble.append(element('small', '', file.name));
    this.content.append(bubble);
    if (original.trim() === sampleQuestion) {
      this.content.append(element('b', '', t('시연용 가상 답변')), element('p', '', answers[this.id]));
    } else {
      this.content.append(element('b', '', t('미리보기 · 외부 전송 없음')));
    }
    this.content.scrollTop = this.content.scrollHeight;
    this.status('미리보기', 'ok');
    return true;
  }
  connection(state, checkId) {
    // Repeated loading reports (including send preflights) share the original
    // deadline. A late loading report must not dismiss a timed-out panel.
    if (state === 'loading' && this.delayed) return;
    if (state !== 'loading' && state !== 'missing') this.stopWaiting();
    if (state === 'ready') this.wasReady = true;
    const wasLoading = this.state === 'loading';
    this.state = state;
    if (this.manual && state !== 'login' && state !== 'loading') {
      this.status('직접 전송','manual');
      if (this.connectionNotice && this.last) this.showNotice('질문을 복사한 뒤 직접 전송하세요.',this.last);
      else if (this.connectionNotice) this.closeNotice();
      return;
    }
    if (state === 'loading') {
      if (!this.pending) this.status('연결 중', 'busy');
      if (!this.timer && !this.manual && !this.root.hidden && !networkOffline()) {
        this.timer = setTimeout(() => {
          this.timer = null;
          if (this.root.hidden || this.manual || networkOffline() || this.pending?.posted) return;
          this.delayed = true;
          this.connection('missing');
        }, connectionWaitMs);
      }
    } else if (state === 'ready') {
      if (this.pending) {
        if (this.pending.posted) return;
        // A periodic readiness update may predate sign-out. Require a fresh
        // check for this request before passing any text or files to the frame.
        if (checkId === this.pending.id) return this.dispatch();
        if (wasLoading) this.checkBeforeSend();
        return;
      }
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
      const [label, help] = this.delayed ? ['연결 지연',delayMessage] : connectionIssues[state];
      this.status(label, 'error');
      if (state === 'login' || this.notice.hidden || this.connectionNotice) this.showNotice(help, this.last, false, true);
      if (this.timer && !this.delayed && state === 'missing') this.get('.login').hidden = true;
    }
  }
  receive(message) {
    if (this.manual && message.type !== 'PANEL_STATE') return;
    if (message.type === 'HOLD_INITIAL' && this.id === 'chatgpt' && this.pending?.posted &&
        message.id === this.pending.id && typeof message.text === 'string' && message.text) {
      // Keep a recoverable copy in this tab. Never put it in the common prompt,
      // in persistent storage, or in a message to a different provider.
      const list = $('#previousList');
      list.value = message.text;
      if (list.selectedIndex === -1) list.add(new Option(messageText('입력 {0}',[list.length+1]), message.text, false, true));
      list.hidden = list.length < 2;
      list.onchange();
      $('#recoverDraft').hidden = false;
      const ok = $('#previousText').value === message.text;
      this.frame.contentWindow.postMessage({type:'INITIAL_HELD', id:message.id, ok}, this.origin);
      return;
    }
    if (message.type==='UPLOAD_CONFIRMATION' && this.id==='gemini' && this.pending?.posted &&
        message.id===this.pending.id && this.pending.request.files.length){
      const job=this.pending;
      if(message.waiting===true && !job.prompted){
        job.prompted=true;
        clearTimeout(job.timer);
        // The bridge allows up to 90 s for a decision plus upload and send.
        job.timer=setTimeout(()=>this.finish('unknown'),170000);
        this.status('동의 대기','busy');
      }else if(message.waiting===false && job.prompted)this.status('전송 중','busy');
      return;
    }
    if (message.type === 'PANEL_STATE' && ['loading','ready','login','verify'].includes(message.state)) {
      this.bridgeSeen = true;
      this.connection(message.state, message.checkId);
    }
    if (message.type === 'PANEL_RESULT' && message.id === this.pending?.id && this.pending) {
      this.finish(message.result);
    }
  }
  checkBeforeSend() {
    this.frame.contentWindow.postMessage({type:'CHECK_PANEL', checkId:this.pending.id}, this.origin);
  }
  dispatch() {
    const job = this.pending;
    if (!job || job.posted || this.state !== 'ready' || this.manual) return;
    if (networkOffline()) return this.finish('offline');
    job.posted = true;
    clearTimeout(job.timer);
    job.timer = setTimeout(() => this.finish('unknown'), job.request.files.length ? 85000 : 48000);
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
    if (result === 'unconfirmed') {
      this.unconfirmedTurn = job.request.turn;
      result = 'unknown';
    }
    const success = result === 'submitted';
    if (success) this.turn = job.request.turn;
    const label = {draft:'초안 있음', attached:'첨부 있음', busy:'응답 중'}[result];
    this.status(success ? '전송 요청' : (label || '확인 필요'), success ? 'ok' : 'error');
    if (Object.hasOwn(connectionIssues, result)) {
      this.last = job.request;
      this.connection(result);
    } else if (!success) {
      this.showNotice(failures[result] || failures.unknown, job.request, ['busy','draft','attached','upload','consent','unsupported','rejected','offline'].includes(result));
    }
    job.resolve(success);
  }
  confirmFromComparison(turn) {
    if (this.unconfirmedTurn !== turn || this.pending) return;
    this.unconfirmedTurn = null;
    this.turn = turn;
    if (this.last?.turn === turn && this.noticeLabel === failures.unknown) this.closeNotice();
    if (this.state === 'ready') this.status('연결됨','ok');
  }
  async deliver(request) {
    if (this.root.hidden || !request || this.pending || this.refreshing || networkOffline()) return false;
    this.unconfirmedTurn = null;
    if (this.state === 'login') {
      this.last = request;
      this.connection('login');
      return false;
    }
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
      else this.checkBeforeSend();
    });
  }
}

let framesEnabled = false;
let frameSetup;
$('#recoverDraft').onclick = () => $('#previousInput').showModal();
$('#previousList').onchange = () => { $('#previousText').value = $('#previousList').value; };
$('#copyPrevious').onclick = async () => {
  const field = $('#previousText');
  try {
    await navigator.clipboard.writeText(field.value);
    $('#previousInput').close();
    toast('이전 입력을 복사했어요.');
  } catch { field.select(); }
};
providers.forEach((provider, i) => allPanels.push(new Panel(provider, i)));
layoutPanels();
setupPanelDrag();
function updatePanelLabels() {
  Array.from($('#previousList').options).forEach((option,i)=>{option.text=messageText('입력 {0}',[i+1]);});
  for(const p of allPanels){
    for(const btn of p.root.querySelectorAll('[data-icon]')){
      const label=btn.dataset.icon==='expand' && p.root.classList.contains('wide') ? '나란히 보기' : btn.dataset.label;
      btn.title=p.name+' '+t(label);
      btn.setAttribute('aria-label',btn.title);
    }
    p.renderStatus();
    p.updateSiteLink();
  }
}
applyLanguage(settings.language);
applySettings();
updatePanelLabels();
document.addEventListener('labels-updated',updatePanelLabels);
document.addEventListener('preferences-updated',({detail:old})=>{
  if(old.off===settings.off && old.order.join()===settings.order.join())return;
  toggleWide(null);
  layoutPanels();
  if(old.off && old.off!==settings.off){
    const pane=panels.find(p=>p.id===old.off);
    if(!demo && !pane.manual){
      if(!pane.frame)pane.load();
      else {
        pane.connection('loading');
        pane.frame.contentWindow.postMessage({type:'CHECK_PANEL'},pane.origin);
      }
    } else if(pane.manual) {
      if(pane.frame) pane.frame.contentWindow.postMessage({type:'CHECK_PANEL'},pane.origin);
      else pane.status('직접 전송','manual');
    }
  }
});
if (!demo) {
  // Window focus can stay unchanged across tabs. Only an activation of this
  // VENN tab counts, and only after a delayed panel's own link was used.
  chrome.tabs.getCurrent(tab => {
    if (tab) chrome.tabs.onActivated.addListener(({tabId}) => {
      if (tabId === tab.id) panels.forEach(pane => pane.checkReturn(true));
    });
  });
  const checkReturns = () => panels.forEach(pane => pane.checkReturn());
  document.addEventListener('visibilitychange', checkReturns);
  window.addEventListener('blur', checkReturns);
  window.addEventListener('focus', checkReturns);
  window.addEventListener('offline', () => {
    for (const pane of allPanels) {
      pane.stopWaiting();
      if (pane.pending && !pane.pending.posted) pane.finish('offline');
      pane.renderStatus();
    }
  });
  window.addEventListener('online', () => {
    for (const pane of allPanels) {
      pane.renderStatus();
      if (!framesEnabled || pane.root.hidden || pane.pending || pane.refreshing) continue;
      // Only start a panel that never loaded. Check live frames in place so
      // conversations, site drafts and attachments survive a connection loss.
      if (!pane.frame) {
        if (!pane.manual) pane.load();
      } else {
        if (!pane.manual) pane.connection('loading');
        pane.frame.contentWindow.postMessage({type:'CHECK_PANEL'},pane.origin);
      }
    }
  });
  window.addEventListener('message', event => {
    const pane = panels.find(p => p.frame && p.frame.contentWindow === event.source && p.origin === event.origin);
    if (event.isTrusted && pane && event.data) pane.receive(event.data);
  });
  frameSetup = waitForTransferNotice().then(prepareFrames).then(() => {
    framesEnabled = true;
    panels.forEach(panel => panel.reset());
  }).catch(() => {
    panels.forEach(panel => panel.status('연결 실패', 'error'));
    toast('패널을 열 수 없어요. 브라우저 버전과 확장 프로그램 권한을 확인하세요.');
  });
  document.addEventListener('preferences-updated', ({detail:old}) => {
    if(old.claudeAuto===settings.claudeAuto || settings.off==='claude')return;
    const claude = panels.find(p => p.id === 'claude');
    if (claude.state === 'login') return claude.connection('login');
    if (claude.manual) {
      claude.status('직접 전송', 'manual');
      if (claude.connectionNotice && claude.last) claude.showNotice('질문을 복사한 뒤 직접 전송하세요.', claude.last);
      else if (claude.connectionNotice) claude.closeNotice();
      claude.state = 'loading';
      claude.stopWaiting();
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
