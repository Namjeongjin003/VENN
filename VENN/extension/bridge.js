// Adapted from Panelize content-scripts/text-injection-all-providers.js (MIT).
// Only the extension tab directly embedding this document may initiate a send.
(() => {
  'use strict';
  const host = chrome.runtime.getURL('').replace(/\/+$/, '');
  if (parent === window || parent !== top || location.ancestorOrigins.length !== 1 ||
      location.ancestorOrigins[0] !== host) return;

  const service = location.hostname;
  const gpt = service === 'chatgpt.com';
  const gemini = service === 'gemini.google.com';
  const claude = service === 'claude.ai';
  if (!gpt && !gemini && !claude) return;

  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = node => node?.getClientRects().length && node.getAttribute('aria-hidden') !== 'true' &&
    getComputedStyle(node).visibility !== 'hidden';
  const enabled = node => visible(node) && !node.matches(':disabled,[aria-disabled=true],[readonly]');
  const find = (selector, root = document) => [...root.querySelectorAll(selector)].find(visible);
  async function until(test, ms) {
    const deadline = Date.now() + ms;
    do {
      const result = test();
      if (result) return result;
      await delay(100);
    } while (Date.now() < deadline);
    return null;
  }
  const geminiField = 'textarea, [contenteditable]:not([contenteditable="false"]), input[type="text"]';
  const geminiContainer = 'input-container, input-area-v2, .input-area-container, .input-area, form, [data-testid="composer"]';
  const geminiTools = 'button[aria-label*="도구 및 업로드"],button[aria-label*="tools and upload" i],button[aria-label="Upload & tools" i],button[aria-label="음성기록"]';
  function fieldLabel(node) {
    const root = node.getRootNode();
    const refs = (node.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    return ['aria-label','aria-placeholder','placeholder','data-placeholder','title']
      .map(name => node.getAttribute(name) || '')
      .concat(refs.map(id => root.getElementById(id)?.textContent || '')).join(' ');
  }
  function geminiEditor() {
    // Gemini serves different editors to signed-in and guest users. Prefer
    // the prompt's own accessible name over a particular editor library.
    const choices = [];
    for (const node of document.querySelectorAll(geminiField)) {
      if (!enabled(node) || node.closest('nav,aside,[role=search],[role=navigation],[aria-hidden=true],[hidden],[inert]')) continue;
      if (node.parentElement?.isContentEditable || node.getAttribute('role') === 'searchbox') continue;
      const label = fieldLabel(node) + ' ' + fieldLabel(node.parentElement);
      if (/검색|search|rename|제목 수정|채팅 이름/i.test(label)) continue;
      if (/gemini\s*에게\s*물어|ask\s+gemini|message\s+gemini|prompt for gemini/i.test(label)) return node;
      if (node.matches('input')) continue;
      if (node.matches('.ql-editor, rich-textarea [role=textbox], rich-textarea [contenteditable]')) {
        choices.push([3, node]);
      } else if (/gemini|프롬프트 입력|enter a prompt/i.test(label) || node.closest('input-container, input-area-v2, .input-area-container')) {
        choices.push([2, node]);
      } else if (node.closest('main,[role=main]') && !node.closest('[role=dialog],dialog')) {
        const container = geminiComposer(node);
        if (container.querySelector(geminiTools)) choices.push([1, node]);
      }
    }
    choices.sort((a,b) => b[0] - a[0]);
    return choices.length && choices[0][0] !== choices[1]?.[0] ? choices[0][1] : null;
  }
  function geminiComposer(input) {
    const root = input.closest(geminiContainer);
    if (root) return root;
    // The newer layout places the upload and send controls beside the field.
    for (let node = input.parentElement, i = 0; node && i < 7; node = node.parentElement, i++) {
      if (node.matches('body, main, [role=main]')) break;
      if (node.querySelector(geminiTools + ',button.send-button,button[aria-label*="보내기"],button[aria-label*="전송"],button[aria-label^="send" i]')) return node;
    }
    return input.parentElement;
  }
  function editor() {
    const input = gpt ? window.PanelizeChatgptComposer.findEditor()
      : gemini ? geminiEditor()
      : find('[data-testid=chat-input][contenteditable=true], .ProseMirror[contenteditable=true]');
    return input && enabled(input) && (input.isContentEditable || input.tagName === 'TEXTAREA' || (gemini && input.tagName === 'INPUT')) ? input : null;
  }
  function composer(input) {
    if (gpt) return window.PanelizeChatgptComposer.findForm(input) || input.closest('main') || input.parentElement;
    if (gemini) return geminiComposer(input);
    return input.closest('form, fieldset, [data-testid=chat-input-container], [data-testid=chat-input-grid]')
      || input.parentElement.parentElement;
  }
  const sendSelectors = [
    ...(gpt ? ['button[data-testid="send-button"]', 'button[data-testid="fruitjuice-send-button"]'] : []),
    ...(gemini ? ['button.send-button', 'button[data-testid="send-button"]', 'button[data-test-id="send-button"]',
      'button[mattooltip="Send message"]', 'button[mattooltip="전송"]', 'button[aria-label="프롬프트 보내기"]',
      'button:has(mat-icon[fonticon="arrow_upward"])'] : []),
    ...(claude ? ['button[data-testid="send-button"]'] : []),
    'button[aria-label="Send prompt" i]', 'button[aria-label="Send message" i]', 'button[aria-label="Send" i]',
    'button[aria-label="보내기"]', 'button[aria-label="전송"]', 'button[aria-label="메시지 보내기"]',
    'button[aria-label="프롬프트 전송"]', 'button[aria-label="메시지 전송"]',
    ...(gemini ? ['button[aria-label="Submit"]'] : [])
  ];
  function isBusy() {
    return find('button[data-testid="stop-button"], button[aria-label^="Stop " i], button[aria-label="Stop" i], button[aria-label*="중지"], button[aria-label*="중단"], button.stop-button');
  }
  function sendButton(input) {
    if (isBusy()) return null;
    const root = composer(input);
    for (const scope of gpt ? [root] : [root, document]) {
      for (const selector of sendSelectors) {
        const button = [...scope.querySelectorAll(selector)].find(enabled);
        if (button) return button;
      }
      if (gemini) {
        const matches = [...scope.querySelectorAll('button, [role=button]')].filter(node => {
          if (!enabled(node)) return false;
          const label = (node.getAttribute('aria-label') || node.title || node.getAttribute('data-tooltip') || '').trim();
          return /^(?:(?:메시지|프롬프트|질문|채팅)\s*(?:보내기|전송|제출)|전송|보내기|제출|send(?: message| prompt)?|submit)(?:\s*[（(]Enter[）)])?$/i.test(label);
        });
        if (matches.length === 1) return matches[0];
      }
    }
    if (gpt && root.tagName === 'FORM') {
      const submit = find('button[type=submit]', root);
      if (enabled(submit) && !/voice|audio|음성/i.test(submit.getAttribute('aria-label'))) return submit;
    }
    return null;
  }

  const normalize = str => str.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').trim();
  function editorText(input) {
    if (input.matches('textarea,input')) return input.value;
    // ProseMirror and Quill use separate block elements for each line.
    const clone = input.cloneNode(true);
    clone.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    let text = '';
    for (const node of clone.childNodes) {
      if (/^(P|DIV|LI)$/.test(node.nodeName)) {
        if (text && !text.endsWith('\n')) text += '\n';
        text += node.textContent.replace(/\n$/, '') + '\n';
      } else text += node.textContent;
    }
    return text.replace(/\n$/, '');
  }
  const draft = input => normalize(editorText(input));

  // ChatGPT sometimes rehydrates an old sent prompt on the new-chat page.
  // Only the initial plain text qualifies. Once the user edits it, protect it.
  let initialText = null;
  let mountedAt;
  let edited = false;
  let hold;
  const chatHome = () => gpt && location.pathname === '/';
  if (gpt) {
    const markEdit = event => {
      if (event.isTrusted && event.composedPath().some(window.PanelizeChatgptComposer.isEditor)) edited = true;
    };
    for (const type of ['beforeinput', 'input', 'paste', 'cut', 'drop']) {
      document.addEventListener(type, markEdit, true);
    }
  }
  function rememberInitial(input) {
    if (!chatHome() || edited || initialText !== null || !input) return;
    mountedAt ??= Date.now();
    if (Date.now() - mountedAt > 6000) return;
    if (input.isContentEditable && [...input.querySelectorAll('*')].some(n => !n.matches('p,div,br,span'))) return;
    const raw = editorText(input);
    if (normalize(raw)) initialText = raw;
  }
  async function holdInitial(id, text) {
    if (!text || text !== initialText || edited || !chatHome()) return false;
    // Wait for this extension tab to acknowledge the backup before replacing it.
    return new Promise(resolve => {
      const timer = setTimeout(() => { hold = null; resolve(false); }, 1500);
      hold = {id, done(ok) { clearTimeout(timer); hold = null; resolve(ok); }};
      notify('HOLD_INITIAL', {id, text});
    });
  }
  function fill(input, text) {
    input.focus({preventScroll:true});
    if (input.matches('textarea,input')) {
      const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(input, text);
      input.dispatchEvent(new InputEvent('input', {bubbles:true, data:text, inputType:'insertText'}));
      input.dispatchEvent(new Event('change', {bubbles:true}));
      return;
    }
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(input);
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
    if (!document.execCommand('insertText', false, text) && !draft(input)) {
      input.replaceChildren(document.createTextNode(text));
      input.dispatchEvent(new InputEvent('input', {bubbles:true, data:text, inputType:'insertText'}));
    }
  }

  const attachmentSelector = [
    'uploader-file-preview', '.file-preview-chip', 'mat-basic-chip', '[data-test-id="file-preview"]',
    '[data-test-id="image-preview"]', '[data-testid="attachment"]', '[data-testid*="file-preview"]',
    '[data-testid*="file-thumbnail"]', '[data-testid*="file-upload-card"]', '[data-file-name]',
    'button[aria-label^="Remove file" i]', 'button[aria-label^="Remove attachment" i]',
    'button[aria-label^="Remove image" i]', 'button[aria-label*="파일 삭제"]',
    'button[aria-label*="첨부파일 제거"]'
  ].join(',');
  const previewSelector = attachmentSelector + ', img[src^="blob:"], img[src^="data:image/"]';
  const uploadButtons = [
    'button[data-testid="composer-attach-button"]', 'button[aria-label="Upload & tools"]',
    'button[aria-label="Open upload file menu"]', 'button[aria-label="Add files"]',
    'button[aria-label="파일 추가"]', 'button[aria-label="파일 업로드 메뉴 열기"]',
    'button[aria-label="파일 첨부"]', 'button[aria-label="Upload file"]',
    'button[aria-label="Attach file"]', 'input-container button.upload-card-button', 'input-container .add-button'
  ].join(',');
  function fileInput(input, files) {
    for (const root of [composer(input), document]) {
      const nodes = [...root.querySelectorAll('input[type=file]:not([capture])')];
      const usable = nodes.filter(n => !n.disabled && (n.multiple || files.length === 1) &&
        files.every(file => Attachments.matchesInputAccept(n, file)));
      if (usable.length) return usable.find(n => n.dataset.testid === 'file-upload-input') || usable[0];
    }
  }
  function previewCount(root) {
    const nodes = [...root.querySelectorAll(previewSelector)].filter(visible);
    return nodes.filter(node => !nodes.some(other => node !== other && other.contains(node))).length;
  }
  const uploading = root => find('[role=progressbar], progress, [aria-busy=true], .uploading, mat-progress-spinner', root);
  const rejected = root => find('[role=alert], [data-state=error], [data-status=error], .upload-error', root);
  async function attach(input, files) {
    let picker = fileInput(input, files);
    if (!picker) {
      const menu = find(uploadButtons, composer(input)) || (gemini ?
        find('button[aria-label*="도구 및 업로드"],button[aria-label*="tools and upload" i]', composer(input)) : null);
      if (!enabled(menu)) return false;
      menu.click();
      picker = await until(() => fileInput(input, files), 1400);
      if (!picker) return false;
    }
    const transfer = new DataTransfer();
    files.forEach(file => transfer.items.add(file));
    picker.files = transfer.files;
    if (picker.files.length !== files.length) return false;
    const root = composer(input);
    const count = previewCount(root);
    const names = files.map(f => f.name.toLowerCase());
    const before = root.innerText.toLowerCase();
    picker.dispatchEvent(new Event('input', {bubbles:true, composed:true}));
    picker.dispatchEvent(new Event('change', {bubbles:true, composed:true}));
    // Never silently continue with a text-only message after a failed upload.
    const hasAttachments = () => {
      if (!input.isConnected || rejected(root)) return 'error';
      if (uploading(root)) return false;
      const text = root.innerText.toLowerCase();
      const named = new Set(names).size === names.length && names.every(name => !before.includes(name) && text.includes(name));
      return named || previewCount(root) >= count + files.length;
    };
    const ready = await until(hasAttachments, 16000);
    if (ready !== true) return false;
    await delay(400);
    return hasAttachments() === true ? hasAttachments : false;
  }
  async function submit({id, text, files, turn}) {
    if (isBusy()) return 'busy';
    const input = await until(editor, 6600);
    if (!input) return 'missing';
    const root = composer(input);
    if (find(attachmentSelector, root)) return 'attached';
    // A restore may arrive between the first ready notification and our next poll.
    rememberInitial(input);
    const previous = editorText(input);
    const restored = Boolean(normalize(previous));
    if (restored && !await holdInitial(id, previous)) return 'draft';
    const safeToFill = () => input.isConnected && editor() === input &&
      editorText(input) === previous && (!restored || (chatHome() && !edited && previous === initialText));
    if (!safeToFill() || isBusy()) return 'edited';
    if (find(attachmentSelector, root)) return 'attached';
    const hasAttachments = files.length ? await attach(input, files) : null;
    if (files.length && !hasAttachments) return 'upload';
    if (!safeToFill() || isBusy()) return 'edited';
    initialText = '';
    if (!restored || previous !== text) fill(input, text);
    await delay(140);
    const expected = normalize(text);
    const button = await until(() => {
      if (!input.isConnected || draft(input) !== expected || isBusy()) return null;
      if (hasAttachments && hasAttachments() !== true) return null;
      if (!files.length && find(attachmentSelector, root)) return null;
      return sendButton(input);
    }, 6800);
    if (!button) return draft(input) !== expected ? 'edited' : 'button';
    comparisonTurn.markSubmission(turn);
    button.click();
    // A click alone isn't confirmation. Don't retry when state is ambiguous.
    const changed = await until(() => isBusy() || !input.isConnected || !draft(input), 3500);
    return changed ? 'submitted' : 'unknown';
  }

  function notify(type, extra = {}) { parent.postMessage({type, ...extra}, host); }
  // A loaded frame may still be a sign-in or verification page. Only report
  // readiness when this document has an actual, editable chat composer.
  let previousState;
  function reportState(force = false) {
    let state = 'loading';
    const input = editor();
    if (input) {
      rememberInitial(input);
      state = 'ready';
    }
    else if (document.querySelector('iframe[src*="challenges.cloudflare.com"], #challenge-running, #challenge-stage, #challenge-form, .cf-turnstile')) state = 'verify';
    else if (/^\/(login|sign-in|signin|auth)(\/|$)/i.test(location.pathname) ||
        find('form input[type=email], form input[type=password], a[href*="/login"]')) state = 'login';
    if (force || previousState !== state) notify('PANEL_STATE', {state});
    previousState = state;
  }
  function watchEditor() {
    reportState();
    setTimeout(watchEditor, previousState === 'ready' ? 2500 : 600);
  }
  let working = false;
  window.addEventListener('message', async event => {
    if (!event.isTrusted || event.source !== parent || event.origin !== host) return;
    const msg = event.data;
    if (gpt && msg?.type === 'INITIAL_HELD' && hold && msg.id === hold.id) {
      hold.done(msg.ok === true);
      return;
    }
    if (msg?.type === 'CHECK_PANEL') { reportState(true); return; }
    if (msg?.type === 'REQUEST_RELOAD' && event.ports.length === 1) {
      // Only this frame knows the current conversation URL. Keep it here.
      const port = event.ports[0];
      const url = location.href;
      function risk() {
        if (working) return 'working';
        const input = editor();
        if (input && (draft(input) || find(attachmentSelector,composer(input)))) return 'draft';
        return isBusy() ? 'streaming' : 'ready';
      }
      const before = risk();
      const cleanup = setTimeout(()=>port.close(),120000);
      port.onmessage = ({data}) => {
        clearTimeout(cleanup);
        const agreed = data==='reload' && before!=='working' && url===location.href && risk()===before;
        if (!agreed) port.postMessage('cancelled');
        port.close();
        if (agreed) location.reload();
      };
      port.postMessage(before);
      return;
    }
    if (msg?.type === 'READ_CURRENT_ANSWER' && event.ports.length === 1) {
      const port = event.ports[0];
      try { port.postMessage(await comparisonTurn.readFrame(msg, () => working || isBusy())); }
      catch { port.postMessage({state:'missing'}); }
      finally { port.close(); }
      return;
    }
    if (msg?.type !== 'INJECT_TEXT' || typeof msg.id !== 'string' || typeof msg.text !== 'string' ||
        !msg.text.trim() || !Array.isArray(msg.files) || !msg.files.every(f => f instanceof File)) return;
    if (working) return notify('PANEL_RESULT', {id:msg.id, result:'busy'});
    working = true;
    let result = 'unknown';
    try { result = await submit(msg); }
    catch { result = 'unknown'; }
    finally {
      working = false;
      notify('PANEL_RESULT', {id:msg.id, result});
    }
  });
  watchEditor();
})();
