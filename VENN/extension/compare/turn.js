// One opt-in read, limited to a specific common turn. No timers watching messages,
// storage, clipboard access, web requests, or access to site-internal state.
(() => {
  'use strict';
  const digest = async text => {
    const normal = text.normalize('NFC').replace(/[\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim();
    const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normal));
    return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
  };

  if (location.protocol === 'chrome-extension:' || location.protocol === 'file:') {
    let current;
    function ask(panel,turn,hash,signal) {
      const eligible = () => turn==='manual' ? !current && panel.root.classList.contains('active') :
        current?.turn===turn && panel.turn===turn;
      if (!panel.frame || !eligible() || panel.pending) return {state:'missing'};
      const frame = panel.frame.contentWindow;
      return new Promise(resolve=>{
        const {port1,port2} = new MessageChannel();
        const timer = setTimeout(()=>finish({state:'missing'}),4000);
        const abort = () => finish({state:'cancelled'});
        function finish(value) {
          clearTimeout(timer);
          signal.removeEventListener('abort',abort);
          port1.close();
          resolve(value);
        }
        if (signal.aborted) return abort();
        signal.addEventListener('abort',abort,{once:true});
        port1.onmessage = event=>{
          const data = event.data;
          if (panel.frame?.contentWindow !== frame || !eligible()) return abort();
          if (!hash && data?.state==='prompt' && typeof data.prompt==='string' && data.prompt.trim() && data.prompt.length<=8000) {
            return finish({state:'prompt',prompt:data.prompt});
          }
          if (data?.state==='ready' && typeof data.answer==='string' && data.answer.trim() && data.answer.length<=20000) {
            finish({state:'ready',answer:data.answer});
          } else finish({state:['busy','mismatch','long'].includes(data?.state) ? data.state : 'missing'});
        };
        try { frame.postMessage({type:'READ_CURRENT_ANSWER',turn,hash},panel.origin,[port2]); }
        catch { finish({state:'missing'}); }
      });
    }
    globalThis.comparisonTurn = Object.freeze({
      begin(turn,text) { current = {turn,text}; },
      clear() { current = null; },
      get latest() { return current; },
      async read(panels,signal) {
        let {turn,text} = current || {turn:'manual'};
        if (!current) {
          if (panels.filter(p=>p.root.classList.contains('active')).length < 2) return {answers:[]};
          // Reopened conversations: compare only when two last prompts agree.
          const found = await Promise.all(panels.map(p=>ask(p,turn,null,signal)));
          const hashes = await Promise.all(found.map(p=>p.prompt && digest(p.prompt)));
          const match = hashes.findIndex(h=>h && hashes.filter(v=>v===h).length>=2);
          if (match<0 || signal.aborted) return {answers:[],different:true};
          text = found[match].prompt;
        }
        const hash = await digest(text);
        return {text,answers:await Promise.all(panels.map(p=>ask(p,turn,hash,signal)))};
      }
    });
    return;
  }

  if (parent === window || parent !== top ||
      location.ancestorOrigins[0] !== chrome.runtime.getURL('').slice(0,-1)) return;
  const profile = {
    'chatgpt.com':{
      user:'[data-message-author-role="user"],[data-turn="user"],[data-testid="user-message"]',
      prompt:'.whitespace-pre-wrap,[data-message-author-role="user"],.user-message-bubble-color',
      reply:'[data-message-author-role="assistant"],[data-turn="assistant"],[data-testid="assistant-message"]',
      body:'.markdown,[data-message-author-role="assistant"],.prose'
    },
    'gemini.google.com':{
      user:'user-query,user-query-content,[data-test-id="user-query"],[data-testid="user-query"],.user-query-container,.query-text,[role="region"][aria-label^="나("],section[aria-label^="나("]',
      prompt:'.query-text,.user-query-text,user-query-content,.query-text-line',
      reply:'model-response,response-container,.model-response-text,message-content,.response-content,[data-test-id="model-response"],[role="region"][aria-label^="Gemini("],section[aria-label^="Gemini("]',
      body:'message-content .markdown,.model-response-text .markdown,message-content,.model-response-text,.markdown,.response-content'
    },
    'claude.ai':{
      user:'[data-testid="user-message"],[data-message-author-role="user"],.font-user-message,[data-testid="user-message-container"]',
      prompt:'[data-testid="user-message"],.font-user-message,.whitespace-pre-wrap',
      reply:'[data-testid="assistant-message"],[data-message-author-role="assistant"],.font-claude-response,.font-claude-response-body,[data-is-streaming] .standard-markdown,.standard-markdown,[data-testid="assistant-message-container"],[data-testid="assistant-response"]',
      body:'.standard-markdown,.font-claude-response-body,.prose,.markdown'
    }
  }[location.hostname];
  if (!profile) return;
  const excluded = 'nav,aside,form,dialog,[role=dialog],[role=navigation],[contenteditable=true],textarea,script,style,noscript,svg,[hidden],[aria-hidden=true],[inert]';
  const controls = 'button,[role=button],[role=toolbar],.sr-only,.cdk-visually-hidden,model-thoughts,thinking-panel,[data-testid=thinking-block],[data-testid=thinking-summary],.thoughts-container,.response-footer,feedback-buttons';
  const visible = n=>!n.closest(excluded) && (n.checkVisibility({visibilityProperty:true,opacityProperty:true}) ||
    (getComputedStyle(n).display==='contents' && [...n.children].some(el=>el.getClientRects().length)));
  function lastUser() {
    const all = [...document.querySelectorAll(profile.user)].filter(visible);
    const leaf = all.at(-1);
    return leaf && all.find(n=>n.contains(leaf));
  }
  function renderedText(root) {
    const chunks = [];
    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) { chunks.push(node.nodeValue); return; }
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded+','+controls)) return;
      const style = getComputedStyle(node);
      if (style.display==='none' || style.visibility==='hidden' || style.opacity==='0') return;
      const block = /^(P|BR|LI|UL|OL|H[1-6]|DIV|PRE|BLOCKQUOTE|TR|SECTION|TABLE)$/.test(node.tagName);
      if (block) chunks.push('\n');
      for (const child of node.childNodes) walk(child);
      if (block) chunks.push('\n');
      if (node.matches('th,td')) chunks.push('\t');
    }
    walk(root);
    return chunks.join('').replace(/\u00a0/g,' ').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  function contents(root,selectors) {
    for (const selector of selectors.split(',')) {
      const matches = [...root.querySelectorAll(selector)].filter(visible).filter(el=>!el.closest(controls));
      const top = matches.filter(node=>!matches.some(n=>n!==node && n.contains(node)));
      const text = top.map(renderedText).filter(Boolean).join('\n\n');
      if (text) return text;
    }
    return renderedText(root);
  }
  // ChatGPT's compact layout may expose headings and action buttons without
  // message-role attributes. Keep each range inside its own heading/action pair.
  function between(from,to) {
    const range = document.createRange();
    range.setStartAfter(from);
    range.setEndBefore(to);
    const fragment = range.cloneContents();
    fragment.querySelectorAll(excluded+','+controls).forEach(el=>el.remove());
    fragment.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
    fragment.querySelectorAll('p,div,li,pre,tr').forEach(block=>block.append('\n'));
    return fragment.textContent.replace(/\n{3,}/g,'\n\n').trim();
  }
  function chatHeadings() {
    if (location.hostname!=='chatgpt.com') return null;
    // Compact translated layouts can put two localized labels and direction
    // marks in the same heading. A message can itself contain markdown headings.
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')]
      .filter(n=>!n.closest(excluded+',pre,code,.markdown') &&
        (n.matches('h4,.sr-only') || n.textContent.length<65));
    const label = el=>el.textContent.replace(/\p{Cf}/gu,'').replace(/\s+/g,' ').trim();
    const user = headings.findLast(el=>/내가 한 말|You said|^(사용자|You)[:：]?$/i.test(label(el)));
    if (!user) return null;
    const after = (first,next) => Boolean(first.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING);
    const bot = headings.find(el=>after(user,el) && /ChatGPT\s*(답변|said)|^(ChatGPT|Assistant)[:：]?$/i.test(label(el)));
    if (!bot) return {user,question:''};
    const actions = [...document.querySelectorAll('button,[role=button]')].filter(el=>
      !el.closest('pre,code,nav,aside,form,[hidden]'));
    function copyButton(start,end) {
      return actions.find(el=>after(start,el) && (!end || after(el,end)) &&
        (el.dataset.testid==='copy-turn-action-button' ||
          /복사|^Copy\b/i.test((el.ariaLabel || el.title || label(el)).trim())));
    }
    const question = between(user,copyButton(user,bot) || bot);
    const button = copyButton(bot);
    const section = bot.closest('section,article');
    return {user,question,body:()=>{
      if (button) return between(bot,button);
      if (!section || section.contains(user) || section.querySelector('form,[contenteditable=true]')) return '';
      return renderedText(section).replace(/^ChatGPT\s*(답변|said)[:：]?\s*/i,'').trim();
    }};
  }
  function trimSiteText(text) {
    if (location.hostname!=='gemini.google.com') return text.trim();
    return text.replace(/(?:Gemini는 AI이며[\s\S]{0,140}?실수를 할 수 있습니다\.?|Gemini can make mistakes[^\n]{0,140})\s*(?:개인\s*정보 보호 및 Gemini|Your privacy (?:and|&) Gemini)?\s*$/i,'').trim();
  }
  let previous, submission;
  async function snapshot(msg,busy) {
    if (busy()) return {state:'busy'};
    const user = lastUser();
    const heading = chatHeadings();
    if (!user && !heading) return {state:'missing'};
    if (user && submission === msg.turn && previous?.deref() === user) return {state:'mismatch'};
    const question = heading?.question || (user && contents(user,profile.prompt));
    if (!msg.hash) return {state:'prompt',prompt:question};
    if (heading?.question && await digest(heading.question) === msg.hash) {
      const answer = heading.body();
      if (answer) return answer.length>20000 ? {state:'long'} : {state:'ready',answer};
    }
    if (!user) return {state:'missing'};
    const direct = contents(user,profile.prompt);
    if (await digest(direct) !== msg.hash && await digest(renderedText(user)) !== msg.hash) {
      // Some layouts put an accessible heading or a file badge next to the prompt.
      // Compare only the last user's own visible text blocks, never older turns.
      const blocks = [...user.querySelectorAll('p,div,span')].filter(visible).slice(-48);
      const matches = await Promise.all(blocks.map(el=>digest(el.innerText)));
      if (!matches.includes(msg.hash)) return {state:'mismatch'};
    }
    const following = [...document.querySelectorAll(profile.reply)].filter(el=>
      visible(el) && !el.closest(controls) && !user.contains(el) && !el.contains(user) &&
      Boolean(user.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
    const nodes = following.filter(el=>!following.some(p=>p!==el && p.contains(el)));
    if (!nodes.length) return {state:'missing'};
    if (nodes.some(el=>el.closest('[aria-busy=true],[data-is-streaming=true],.result-streaming') ||
        el.querySelector('[aria-busy=true],[data-is-streaming=true],.result-streaming'))) return {state:'busy'};
    const answer = trimSiteText(nodes.map(n=>contents(n,profile.body)).filter(Boolean).join('\n\n'));
    if (answer.length > 20000) return {state:'long'};
    if (!answer || !user.isConnected || user !== lastUser()) return {state:'missing'};
    return {state:'ready',answer};
  }
  globalThis.comparisonTurn = Object.freeze({
    markSubmission(turn) {
      // A DOM identity guard only: do not read any question or answer on send.
      submission = turn;
      const node = lastUser();
      previous = node ? new WeakRef(node) : null;
    },
    async readFrame(msg,busy) {
      if (typeof msg.turn !== 'string' || (!(msg.turn==='manual' && msg.hash===null) &&
          !/^[0-9a-f]{64}$/.test(msg.hash))) return {state:'missing'};
      const first = await snapshot(msg,busy);
      if (first.state !== 'ready') return first;
      // One delayed check within this click, so a changing answer is not submitted.
      await new Promise(resolve=>setTimeout(resolve,350));
      const last = await snapshot(msg,busy);
      return last.answer === first.answer ? last : {state:'busy'};
    }
  });
})();
