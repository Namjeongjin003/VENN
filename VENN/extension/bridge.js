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
  // A guest composer can be fully editable. Trust the site's visible sign-in
  // controls, never the wording of a conversation, prompt or search result.
  const ignoreAuth = '[hidden],[inert],[aria-hidden=true],article,[contenteditable=true],'+
    '[data-message-author-role],[data-turn],[data-testid="user-message"],[data-testid="assistant-message"],'+
    'user-query,model-response,message-content,.markdown,.standard-markdown,.font-claude-response,.font-user-message,'+
    'a[href^="/c/"],a[href^="/chat/"],a[href^="/app/"],[data-test-id="conversation"]';
  // Provider language can differ from VENN's own language. Match the entire
  // control label, never a substring such as "Sign in history".
  const loginLabels = new Set([
    '로그인','로그인하기','로그인 하기',
    'log in','login','log-in','sign in','signin','sign-in',
    'ログイン','ログインする','サインイン',
    '登录','登入','登錄','登陆',
    'iniciar sesión','iniciar sesion','inicia sesión','acceder',
    'entrar','fazer login','faça login','iniciar sessão',
    'se connecter','connexion',
    'anmelden','einloggen','jetzt anmelden'
  ]);
  function isLoginLabel(label) {
    if (!label || label.length > 96) return false;
    const text = label.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g,'')
      .trim().replace(/\s+/g,' ').toLowerCase();
    return loginLabels.has(text);
  }
  const loginFields = 'form input[type=email],form input[type=password]';
  const authControls = 'button,a[href],[role=button],[role=link],'+loginFields;
  function accessIssue() {
    if (find('#challenge-running, #challenge-stage, #challenge-form')) return 'verify';
    if (/^\/(?:login|sign-in|signin|auth)(?:\/|$)/i.test(location.pathname)) return 'login';
    for (const el of document.querySelectorAll(authControls)) {
      const auth = el.matches(loginFields+',[data-testid="login-button"],[data-test-id="login-button"]') ||
        [el.getAttribute('aria-label'),el.getAttribute('title'),el.textContent].some(isLoginLabel) ||
        (el.tagName==='A' && ((el.origin===location.origin && /^\/(?:auth\/)?(?:login|sign-in|signin)(?:\/|$)/i.test(el.pathname)) ||
          (gemini && el.hostname==='accounts.google.com' && /^\/(?:ServiceLogin|signin)(?:\/|$)/i.test(el.pathname))));
      if (auth && !el.closest(ignoreAuth) && visible(el)) return 'login';
    }
    return null;
  }
  class AccessError extends Error {}
  function checkAccess() {
    if (interrupted || !navigator.onLine) throw new AccessError('offline');
    const issue = accessIssue();
    if (issue) throw new AccessError(issue);
  }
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
  const geminiTools = 'button[aria-label*="업로드 및 도구"],button[aria-label*="upload and tools" i],button[aria-label*="도구 및 업로드"],button[aria-label*="tools and upload" i],button[aria-label="Upload & tools" i],button[aria-label="음성기록"]';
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
      // Quill keeps an off-screen paste buffer beside the real editor.
      if (node.matches('.ql-clipboard')) continue;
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
  // Prefer Claude's named composer. Message edits, artifacts and dialogs can
  // hold editors of the same kind, so never settle for the first one on the page.
  function claudeEditor() {
    const named = find('[data-testid=chat-input][contenteditable=true]');
    if (named) return named;
    const outside = 'nav,aside,article,dialog,[role=dialog],[role=search],[role=navigation],[hidden],[inert],[aria-hidden=true],'+
      '[data-testid="user-message"],[data-testid="user-message-container"],[data-testid="assistant-message"],[data-message-author-role],'+
      '.font-user-message,.font-claude-response';
    const box = 'form,fieldset,[data-testid^="chat-input"]';
    const choices = [];
    for (const node of document.querySelectorAll('[contenteditable]:not([contenteditable="false"]),textarea')) {
      if (!enabled(node) || node.parentElement?.isContentEditable || node.closest(outside)) continue;
      const label = fieldLabel(node)+' '+(node.querySelector('[data-placeholder]')?.getAttribute('data-placeholder') || '');
      if (/검색|search|rename|이름 변경|제목/i.test(label)) continue;
      const score = (node.matches('.ProseMirror') ? 1 : 0) + (node.closest(box) ? 2 : 0) + (/claude/i.test(label) ? 2 : 0);
      if (score) choices.push([score,node]);
    }
    choices.sort((a,b) => b[0]-a[0]);
    return choices.length && choices[0][0] !== choices[1]?.[0] ? choices[0][1] : null;
  }
  function editor() {
    const input = gpt ? window.PanelizeChatgptComposer.findEditor()
      : gemini ? geminiEditor()
      : claudeEditor();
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
      if (gemini || claude) {
        const matches = [...scope.querySelectorAll('button, [role=button]')].filter(node => {
          if (!enabled(node)) return false;
          const label = (node.getAttribute('aria-label') || node.title || node.getAttribute('data-tooltip') || '').trim();
          return /^(?:(?:메시지|프롬프트|질문|채팅)\s*(?:보내기|전송|제출)|전송|보내기|제출|send(?: message| prompt)?|submit)(?:\s*[（(]Enter[）)])?$/i.test(label);
        });
        if (matches.length === 1) return matches[0];
      }
    }
    if (gpt) {
      // The current composer names its main button without a test id. The same
      // slot can hold voice or stop, neither of which may ever be clicked here.
      const primary = [...root.querySelectorAll('button[data-composer-primary-action]:not([data-composer-voice-start])')]
        .filter(node => enabled(node) && !/voice|audio|음성|stop|중지|중단|停止|detener|parar|arrêter|stopp|beenden/i.test(fieldLabel(node)));
      if (primary.length === 1) return primary[0];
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
  function matchesPrompt(input, expected) {
    if (draft(input) === expected) return true;
    // Some Gemini editors nest all line blocks under one wrapper.
    return gemini && input.isContentEditable && expected.includes('\n') &&
      normalize(input.innerText) === expected;
  }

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
    if (gemini && text.includes('\n') &&
        (!input.isConnected || document.activeElement!==input || draft(input))) return;
    if (input.matches('textarea,input')) {
      // Use a browser edit for controlled multi-line fields. A synthetic
      // value + input event can be rolled back on the next render.
      if (gemini && text.includes('\n') && input.tagName==='TEXTAREA') {
        input.select();
        if (document.execCommand('insertText', false, text) || draft(input)) return;
      }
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
    if (gemini && text.includes('\n') && !input.matches('.ql-editor')) {
      // Give the site's editor one plain-text paste instead of a sequence
      // of partial paragraph edits. This never reads the user's clipboard.
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const paste = new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true,composed:true});
      if (!input.dispatchEvent(paste) || !input.isConnected || draft(input)) return;
    }
    if (!document.execCommand('insertText', false, text) && !draft(input)) {
      input.replaceChildren(document.createTextNode(text));
      input.dispatchEvent(new InputEvent('input', {bubbles:true, data:text, inputType:'insertText'}));
    }
  }

  const fileCards = [
    'uploader-file-preview', 'file-preview', '.file-preview-chip', 'file-chip',
    'uploaded-file','file-preview-item','[data-test-id="file-chip"]','.file-preview-container:not(:empty)',
    '.attachment-preview-wrapper > *:not(:empty)', '[data-test-id="file-preview"]',
    '[data-test-id="image-preview"]', '[data-testid="attachment"]', '[data-testid*="file-preview"]',
    '[data-testid*="file-thumbnail"]', '[data-testid*="file-upload-card"]', '[data-file-name]',
  ].join(',');
  const removeFileButtons = [
    '[data-testid*="remove-file"]', '[data-testid*="remove-attachment"]',
    'button[aria-label^="Remove file" i]', 'button[aria-label^="Remove attachment" i]',
    'button[aria-label^="Remove image" i]', 'button[aria-label*="파일 삭제"]',
    'button[aria-label*="파일 제거"]','button[aria-label*="이미지 삭제"]','button[aria-label*="이미지 제거"]',
    'button[aria-label*="첨부 삭제"]','button[aria-label*="첨부 제거"]',
  ].join(',');
  const attachmentSelector = [fileCards,removeFileButtons,'img[src^="blob:"]','[style*="background-image"][style*="blob:"]'].join(',');
  function uploadArea(input) {
    if (gemini) return input.closest('input-container,input-area-v2,.input-area-container,form') || composer(input);
    if (gpt) return input.closest('[data-testid="composer-container"],#thread-bottom-container') || composer(input);
    return composer(input);
  }
  // Signed-in Gemini can render its attachment list beside the editor.
  // Both the thumbnail and its remove button can be icon-only, with the
  // filename available only in their accessible names.
  function geminiAttachmentList(input) {
    if (!gemini) return null;
    const history='article,user-query,model-response,[data-testid="user-query"],[data-test-id="user-query"],[aria-label^="나("],[aria-label^="You ("],[role=log],[role=feed],nav,aside,[hidden],[aria-hidden=true]';
    let inside=input;
    for(let scope=input.parentElement;scope && !scope.matches('html,body');inside=scope,scope=scope.parentElement){
      for(const list of scope.querySelectorAll('ul,ol,[role=list]')){
        if(inside.contains(list) || list.contains(input) || list.closest(history))continue;
        const rows=[...list.querySelectorAll('li,[role=listitem]')].filter(item=>
          item.closest('ul,ol,[role=list]')===list && (visible(item) || find('button,[role=button]',item)));
        if(!rows.length)continue;
        const named=/첨부(?:된)?\s*파일|업로드(?:된|한)?\s*파일|attached files|attachments|uploaded files/i.test(fieldLabel(list));
        const remove=rows.every(row=>[...row.querySelectorAll('button,[role=button]')].some(button=>
          /(\.\w{1,8}\s*(삭제|제거)|(?:remove|delete)\s+.+\.\w{1,8})/i.test(fieldLabel(button))));
        if(named || remove)return {list,rows};
      }
      for (const strip of scope.querySelectorAll('.attachment-preview-wrapper, .file-previews, uploader-file-preview-list, [data-test-id="attached-files"]')) {
        if(inside.contains(strip) || strip.contains(input) || strip.closest(history))continue;
        const cards=[...strip.querySelectorAll(fileCards)].filter(visible);
        const rows=cards.filter(n=>!cards.some(other=>other!==n && n.contains(other)));
        if(rows.length && rows.every(n=>/\.\w{1,10}\b/.test([n.innerText,n.title,n.ariaLabel,n.dataset.fileName].join(' '))))return {list:strip,rows};
      }
      if(scope.matches('main,[role=main]'))break;
    }
    return null;
  }
  const fileLabel = s=>normalize(s).normalize('NFC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').toLowerCase();
  function fileMention(label,name) {
    // A document can be labelled "report.pdf, PDF, 42 KB" or split across
    // filename/type lines. Avoid matching report.pdf inside old-report.pdf.
    const value=fileLabel(label).replace(/\s+/g,' ');
    const key=name.replace(/\s+/g,' ');
    let pos=value.indexOf(key);
    while(pos>=0) {
      const pre=value.slice(0,pos), post=value.slice(pos+key.length);
      if ((!pre || /[\s:«"'“‘(\[]$/.test(pre)) &&
          (!post || /^[\s,;:»"'”’)\]·•]/.test(post))) return true;
      pos=value.indexOf(key,pos+1);
    }
    return false;
  }
  function matchesGeminiFiles(rows,names) {
    if(rows.length!==names.length)return false;
    const remaining=rows.map(row=>[row,...row.querySelectorAll('button,[role=button],img,[aria-label],[title],[data-file-name],[data-filename],[mattooltip],[data-tooltip],.file-name,.filename')].flatMap(n=>
      [n.ariaLabel,n.title,n.alt,n.dataset.fileName,n.dataset.filename,n.getAttribute('mattooltip'),
        n.getAttribute('data-tooltip'),n.innerText,fieldLabel(n)].filter(s=>typeof s==='string' && s)));
    for(const name of names.slice().sort((a,b)=>b.length-a.length)) {
      const dot=name.lastIndexOf('.');
      const match=remaining.findIndex(labels=>labels.some(label=>fileMention(label,name)) ||
        (dot>0 && labels.some(label=>fileMention(label,name.slice(0,dot))) &&
          labels.some(label=>fileMention(label,name.slice(dot+1)))));
      if(match<0)return false;
      remaining.splice(match,1);
    }
    return true;
  }
  const hasExistingFiles = input => !!(geminiAttachmentList(input) || find(attachmentSelector,uploadArea(input)));
  const uploadButtons = [
    'button[data-testid="composer-attach-button"]', 'button[aria-label="Upload & tools"]',
    'button[aria-label="Open upload file menu"]', 'button[aria-label="Add files"]',
    'button[aria-label="파일 추가"]', 'button[aria-label="파일 등 추가"]','button[aria-label="파일 업로드 메뉴 열기"]',
    'button[aria-label="파일 첨부"]', 'button[aria-label="Upload file"]',
    'button[aria-label="Attach file"]', 'input-container button.upload-card-button', 'input-container .add-button'
  ].join(',');
  const isPhoto = f=>f.type.startsWith('image/') && f.type!=='image/svg+xml';
  function fileInput(input, files) {
    const root=uploadArea(input);
    const photos=files.every(isPhoto);
    const choices=[];
    for (const node of document.querySelectorAll('input[type=file]:not([capture])')) {
      if (node.matches(':disabled,[aria-disabled=true]') || (!node.multiple && files.length>1) ||
          !files.every(file=>Attachments.matchesInputAccept(node,file))) continue;
      if (node.closest('nav,aside,[role=navigation],header') ||
          /avatar|profile|camera|프로필|카메라/i.test(node.id+' '+node.name+' '+fieldLabel(node))) continue;
      const local=root.contains(node);
      if (!local && node.form && node.form!==input.closest('form')) continue;
      const photoPicker=photos && (/photos-input/.test(node.id) ||
        /(^|,)\s*image\/\*\s*(,|$)/i.test(node.accept));
      const dedicated=node.matches('[data-testid="file-upload-input"],[id*="composer-"],#upload-file,.hidden-file-input') ||
        node.closest('images-files-uploader,uploader');
      if (!local && !dedicated && !claude) continue;
      // Gemini exposes two document inputs with the very same accept list.
      // Prefer the desktop uploader, not the nested mobile menu or camera.
      const desktop=gemini && !photos && node.matches('uploader > input.hidden-file-input') &&
        !node.closest('.mobile-buttons-row');
      const explicit=files.every(f=>node.accept.toLowerCase().split(',').some(a=>a.trim().startsWith('.') && f.name.toLowerCase().endsWith(a.trim())));
      const score=(local?16:0)+(photoPicker?8:0)+(dedicated?4:0)+(node.accept?2:0)+(node.multiple?1:0)+
        (desktop?14:0)+(explicit?5:0)-(gemini && !photos && node.closest('.mobile-buttons-row')?18:0);
      choices.push({node,score});
    }
    return choices.sort((a,b)=>b.score-a.score)[0]?.node;
  }
  function countDistinct(root, selector) {
    const nodes=[...root.querySelectorAll(selector)].filter(visible);
    return nodes.filter(node=>!nodes.some(other=>node!==other && node.contains(other))).length;
  }
  function previewCounts(root) {
    // Different views of a single upload (image, remove button and name)
    // must never add up to multiple attached files.
    return [fileCards,'img[src], [style*="background-image"]',
      removeFileButtons+',button[aria-label="삭제"],button[aria-label="제거"],button[aria-label="Remove" i]']
      .map(selector=>countDistinct(root,selector));
  }
  function uploading(root) {
    return [...root.querySelectorAll('[role=progressbar],progress,[aria-busy=true],.uploading,mat-progress-spinner,mat-progress-bar,[data-status=uploading],[data-state=uploading]')].some(n=>
      visible(n) && !(n.matches('progress') && n.position===1) &&
      !(n.hasAttribute('aria-valuenow') && +n.getAttribute('aria-valuenow') >= +(n.getAttribute('aria-valuemax') || 100)));
  }
  function rejected(root) {
    if(find('[data-state=error], [data-status=error], [data-status=failed], [data-state=failed], .upload-error, [data-test-id="upload-error"]',root))return true;
    return [...document.querySelectorAll('[role=alert],mat-snack-bar-container,[data-sonner-toast]')].some(n=>
      visible(n) && /실패|오류|할 수 없|초과|지원하지|지원되지|허용되지|너무 (?:크|많)|error|failed|unable|cannot|unsupported|not supported|couldn.t (?:attach|upload)|too large|limit reached/i.test(n.innerText));
  }
  function geminiUploadDialog() {
    if (!gemini) return false;
    return [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],mat-dialog-container')].some(el=>
      visible(el) && /이미지 및 파일에서 콘텐츠 생성|업로드하는 이미지 또는 파일|create content (?:from|with) images and files|images or files you upload/i.test(el.innerText));
  }
  function batches(input,files) {
    if(fileInput(input,files))return [files];
    if((gpt || gemini) && files.every(isPhoto))return [files];
    // Preflight every file before staging any part of a mixed selection.
    // Adjacent items that share a picker go through a single change event.
    const groups=[];
    for(const file of files) {
      const last=groups.at(-1);
      if(last && fileInput(input,[...last,file]))last.push(file);
      else if(fileInput(input,[file]))groups.push([file]);
      else return null;
    }
    return groups;
  }
  // In Gemini's signed-in layout "Upload files" can open the OS picker
  // directly. There is no persistent document input in the composer.
  // Use the composer drop zone in that layout, keeping the picker path
  // for versions that advertise specific document types.
  function geminiDropZone(input) {
    if(!gemini)return false;
    const area=uploadArea(input);
    if(!find(geminiTools,area) || area.querySelector('uploader,images-files-uploader'))return false;
    return [...area.querySelectorAll('input[type=file]:not([capture])')].every(node=>
      node.accept && node.accept.split(',').every(t=>/^(image|video)\//i.test(t.trim())));
  }
  async function dropOnGemini(input,transfer,url,previous) {
    input.focus({preventScroll:true});
    for(const type of ['dragenter','dragover','drop']) {
      checkAccess();
      const target=editor();
      if(!target || location.href!==url || editorText(target)!==previous || isBusy() ||
          hasExistingFiles(target) || geminiUploadDialog())return false;
      const rect=target.getBoundingClientRect();
      const clientX=rect.left+rect.width/2, clientY=rect.top+rect.height/2;
      const over=document.elementFromPoint(clientX,clientY);
      // A drag can mount a drop overlay over the prompt. Never dispatch
      // to a different editor, menu, dialog or conversation.
      const surface=over && over!==target && !target.contains(over) &&
        !over.closest('nav,aside,dialog,[role=dialog],[role=menu],article') &&
        /drop|여기에.*(?:파일|놓)|파일.*놓/i.test([over.className,over.ariaLabel,over.innerText?.slice(0,100)].join(' ')) ? over : target;
      surface.dispatchEvent(new DragEvent(type,{bubbles:true,composed:true,cancelable:true,
        clientX,clientY,dataTransfer:transfer}));
      if(type!=='drop')await delay(65);
    }
    return true;
  }
  async function attach(input, files, id) {
    const url=location.href, previous=editorText(input);
    let groups=batches(input,files);
    const drop=!groups && geminiDropZone(input);
    if(drop)groups=[files];
    if (!groups) {
      const area=uploadArea(input);
      const menu=find(uploadButtons,area) || (gemini && find(geminiTools,area));
      if (!menu || !enabled(menu)) return 'unsupported';
      menu.click();
      groups=await until(()=>{ const current=editor();return current && batches(current,files); },1600);
      if (!groups) return 'unsupported';
    }
    input=editor();
    if(!input || location.href!==url || editorText(input)!==previous || hasExistingFiles(input))return 'edited';
    const root=uploadArea(input);
    const counts=previewCounts(root);
    const names=[];
    const before=fileLabel(root.innerText);
    // A site can recreate its entire composer during upload. Re-read it
    // instead of treating a detached element as a failed upload.
    let sawList=false;
    const hasAttachments=()=>{
      const current=editor();
      if(!current)return false;
      const area=uploadArea(current);
      if(rejected(area))return 'error';
      if(uploading(area))return false;
      const attached=geminiAttachmentList(current);
      if(attached){
        sawList=true;
        if(rejected(attached.list))return 'error';
        return !uploading(attached.list) && matchesGeminiFiles(attached.rows,names);
      }
      if(sawList)return false;
      const text=fileLabel(area.innerText);
      const named=new Set(names).size===names.length && names.every(name=>!fileMention(before,name) &&
        fileMention(text,name) && !fileMention(draft(current),name));
      const cards=[...area.querySelectorAll(fileCards)].filter(visible);
      if(gemini && cards.some(n=>/\.\w{1,10}$/.test(n.dataset.fileName || ''))){
        const leaves=cards.filter(n=>!cards.some(other=>other!==n && n.contains(other)));
        return matchesGeminiFiles(leaves,names);
      }
      const after=previewCounts(area);
      return named || after.some((count,i)=>count===counts[i]+names.length &&
        (i!==1 || files.every(isPhoto)));
    };
    let prompted=false, deadline=Date.now()+60000;
    for(const batch of groups) {
      checkAccess();
      const target=editor();
      if(!target || location.href!==url || editorText(target)!==previous || isBusy())return 'edited';
      if(names.length && hasAttachments()!==true)return 'upload';
      const picker=fileInput(target,batch);
      const transfer=new DataTransfer();
      batch.forEach(file=>transfer.items.add(file));
      names.push(...batch.map(f=>fileLabel(f.name)));
      if (!picker && drop) {
        if(!await dropOnGemini(target,transfer,url,previous))return 'edited';
      } else if (!picker) {
        if (!(gpt || gemini) || !batch.every(isPhoto))return 'unsupported';
        target.focus({preventScroll:true});
        checkAccess();
        target.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,composed:true,clipboardData:transfer}));
      } else {
        picker.files=transfer.files;
        if(picker.files.length!==batch.length)return 'upload';
        picker.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
        picker.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
      }
      let stableSince=0, complete=false;
      while(Date.now()<deadline){
        checkAccess();
        if(location.href!==url)return 'edited';
        // Wait for the user's decision. Never click a consent control.
        if (geminiUploadDialog()) {
          if (prompted) return 'consent';
          prompted=true;
          stableSince=0;
          notify('UPLOAD_CONFIRMATION',{id,waiting:true});
          const closed=await until(()=>{checkAccess();return !geminiUploadDialog();},90000);
          if(!closed)return 'consent';
          notify('UPLOAD_CONFIRMATION',{id,waiting:false});
          deadline=Date.now()+60000;
        }
        const state=hasAttachments();
        if(state==='error') return 'rejected';
        if(!state)stableSince=0;
        else {
          stableSince ||= Date.now();
          if(Date.now()-stableSince>=600){complete=true;break;}
        }
        await delay(120);
      }
      if(!complete)return 'upload';
    }
    return hasAttachments;
  }
  async function submit({id, text, files, turn}) {
    checkAccess();
    if (isBusy()) return 'busy';
    let input = await until(editor, 6600);
    checkAccess();
    if (!input) return 'missing';
    const startURL = location.href;
    if (hasExistingFiles(input)) return 'attached';
    // A restore may arrive between the first ready notification and our next poll.
    rememberInitial(input);
    const previous = editorText(input);
    const restored = Boolean(normalize(previous));
    if (restored && !await holdInitial(id, previous)) return 'draft';
    checkAccess();
    const safeToFill = () => input.isConnected && editor() === input &&
      (editorText(input) === previous || (gemini && !restored && !draft(input))) && (!restored || (chatHome() && !edited && previous === initialText));
    if (!safeToFill() || isBusy()) return 'edited';
    if (hasExistingFiles(input)) return 'attached';
    const hasAttachments = files.length ? await attach(input, files, id) : null;
    if (typeof hasAttachments==='string') return hasAttachments;
    if (files.length && typeof hasAttachments!=='function') return 'upload';
    if (hasAttachments) {
      const current=editor();
      if (!current || location.href!==startURL) return 'edited';
      input=current;
    }
    const geminiLines = gemini && text.includes('\n');
    if (geminiLines || (gemini && hasAttachments)) {
      // The initial Gemini field can be replaced on focus. Never write over
      // another draft or move into a different conversation during the swap.
      input.focus({preventScroll:true});
      await delay(100);
      const current=await until(editor,1200);
      if (!current || location.href!==startURL || draft(current)) return 'edited';
      input=current;
      if (!hasAttachments && hasExistingFiles(input)) return 'attached';
    }
    if (!safeToFill() || isBusy()) return 'edited';
    checkAccess();
    if(hasAttachments && hasAttachments()!==true)return 'upload';
    initialText = '';
    // A single-line HTML input silently strips LF. Preserve line boundaries
    // there with a Unicode line separator, which comparison treats as whitespace.
    const content = geminiLines && input.tagName==='INPUT' ? text.replace(/\r?\n/g,'\u2028') : text;
    if (!restored || previous !== text) fill(input, content);
    await delay(140);
    const expected = normalize(content);
    const button = await until(() => {
      checkAccess();
      const current=editor();
      if (!input.isConnected && (hasAttachments || geminiLines) && current) input=current;
      if (!input.isConnected || current!==input || location.href!==startURL || !matchesPrompt(input,expected) || isBusy()) return null;
      if (hasAttachments && (geminiUploadDialog() || hasAttachments() !== true)) return null;
      if (!files.length && hasExistingFiles(input)) return null;
      return sendButton(input);
    }, 6800);
    if (!button) return !matchesPrompt(input,expected) ? 'edited' : 'button';
    checkAccess();
    comparisonTurn.markSubmission(turn);
    button.click();
    // A click alone isn't confirmation. Don't retry when state is ambiguous.
    const changed = await until(() => isBusy() || !input.isConnected || !draft(input), 3500);
    // Keep a click with a late acknowledgement eligible for a read-only
    // comparison. Never infer success on time alone or click again.
    return changed ? 'submitted' : 'unconfirmed';
  }

  function notify(type, extra = {}) { parent.postMessage({type, ...extra}, host); }
  // A loaded frame may still be a sign-in or verification page. Only report
  // readiness when this document has an actual, editable chat composer.
  let previousState;
  function reportState(force = false, checkId) {
    let state = accessIssue() || 'loading';
    const input = state === 'loading' && editor();
    if (input) {
      rememberInitial(input);
      state = 'ready';
    }
    else if (state === 'loading' && document.querySelector('iframe[src*="challenges.cloudflare.com"], .cf-turnstile')) state = 'verify';
    if (force || previousState !== state) notify('PANEL_STATE', {state, checkId});
    previousState = state;
  }
  function watchEditor() {
    reportState();
    setTimeout(watchEditor, previousState === 'ready' ? 2500 : 600);
  }
  let working = false;
  // A brief outage during upload must not turn into a delayed send.
  let interrupted = false;
  window.addEventListener('offline', () => { if (working) interrupted = true; });
  window.addEventListener('message', async event => {
    if (!event.isTrusted || event.source !== parent || event.origin !== host) return;
    const msg = event.data;
    if (gpt && msg?.type === 'INITIAL_HELD' && hold && msg.id === hold.id) {
      hold.done(msg.ok === true);
      return;
    }
    if (msg?.type === 'CHECK_PANEL') { reportState(true, msg.checkId); return; }
    if (msg?.type === 'REQUEST_RELOAD' && event.ports.length === 1) {
      // Only this frame knows the current conversation URL. Keep it here.
      const port = event.ports[0];
      const url = location.href;
      function risk() {
        if (working) return 'working';
        const input = editor();
        if (input && (draft(input) || hasExistingFiles(input))) return 'draft';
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
    interrupted = !navigator.onLine;
    working = true;
    let result = 'unknown';
    try { result = await submit(msg); }
    catch (error) { result = error instanceof AccessError ? error.message : 'unknown'; }
    finally {
      working = false;
      notify('PANEL_RESULT', {id:msg.id, result});
    }
  });
  watchEditor();
})();
