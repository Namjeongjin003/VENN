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
      const recover = turn!=='manual' && panel.unconfirmedTurn===turn;
      const eligible = () => turn==='manual' ? !current && panel.root.classList.contains('active') :
        current?.turn===turn && (recover
          ? panel.unconfirmedTurn===turn && !panel.pending && panel.state==='ready'
          : panel.turn===turn);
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
          if (!hash && data?.state==='prompt' && typeof data.prompt==='string' && data.prompt.trim() &&
              data.prompt.length<=40000 && Array.from(data.prompt).length<=20000) {
            return finish({state:'prompt',prompt:data.prompt});
          }
          if (data?.state==='ready' && typeof data.answer==='string' && data.answer.trim()) {
            if (recover) panel.confirmFromComparison(turn);
            finish({state:'ready',answer:data.answer});
          } else finish({state:['busy','mismatch','long'].includes(data?.state) ? data.state : 'missing'});
        };
        try { frame.postMessage({type:'READ_CURRENT_ANSWER',turn,hash,recover},panel.origin,[port2]); }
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
  const gpt = location.hostname==='chatgpt.com';
  const profile = {
    'chatgpt.com':{
      user:'[data-message-author-role="user"],[data-turn="user"],[data-testid="user-message"],.user-message-bubble-color',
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
  const visibleUsers = () => [...document.querySelectorAll(profile.user)].filter(visible);
  const countQuestions = nodes => nodes.filter(n=>!n.parentElement?.closest(profile.user)).length;
  function lastUser(all=visibleUsers()) {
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
  const outermost = items=>items.filter(node=>!items.some(other=>other!==node && other.contains(node)));
  function contents(root,selectors) {
    for (const selector of selectors.split(',')) {
      const matches = [...root.querySelectorAll(selector)].filter(visible).filter(el=>!el.closest(controls));
      const top = outermost(matches);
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
  const headingsSelector = 'h1,h2,h3,h4,h5,h6,[role=heading]';
  const after = (first,next) => Boolean(first.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING);
  const streaming = '[aria-busy=true],[data-is-streaming=true],.result-streaming';
  const generating = el=>el.closest(streaming) || el.querySelector(streaming);
  // Compact ChatGPT may expose only accessible speaker headings. Match a
  // whole label (including pairs such as "내가 한 말: You said:"), not prose.
  const userLabel = /^(?:나의 말|내가 한 말|내 말|나|사용자|You(?: said)?|あなた(?:の発言)?|ユーザー|[你您](?:说|說)?|Tú(?: dijiste)?|Você(?: disse)?|Vous(?: avez dit)?|Du(?: hast gesagt)?)$/iu;
  const botLabel = /^(?:ChatGPT(?:\s*(?:의\s*)?(?:말|답변|응답|said|回答|の発言|の回答|说|說|dijo|disse|a dit|hat gesagt))?|Assistant)$/iu;
  function chatHeadings() {
    if (!gpt) return null;
    const headings = [...document.querySelectorAll(headingsSelector)]
      .filter(n=>!n.closest(excluded+',pre,code,.markdown,.prose,button,[role=button]') &&
        (n.matches('h4,.sr-only') || n.textContent.length<65));
    const label = el=>el.textContent.replace(/\p{Cf}/gu,'').replace(/\s+/g,' ').trim();
    const matches = (el,re)=>{
      const parts=label(el).split(/[:：]/).map(s=>s.trim()).filter(Boolean);
      return parts.length>0 && parts.every(s=>re.test(s));
    };
    const user = headings.findLast(el=>matches(el,userLabel));
    if (!user) return null;
    const bot = headings.find(el=>after(user,el) && matches(el,botLabel));
    if (!bot) return {user,question:''};
    const actions = [...document.querySelectorAll('button,[role=button]')].filter(el=>
      !el.closest('pre,code,nav,aside,form,[hidden],.markdown,.prose'));
    function copyButton(start,end) {
      return actions.find(el=>after(start,el) && (!end || after(el,end)) &&
        (el.dataset.testid==='copy-turn-action-button' ||
          /복사|^Copy\b/i.test((el.ariaLabel || el.title || label(el)).trim())));
    }
    const question = between(user,copyButton(user,bot) || bot);
    const button = copyButton(bot);
    const section = bot.closest('section,article');
    return {user,bot,question,body:()=>{
      if (button) return between(bot,button);
      if (!section || section.querySelector('form,[contenteditable=true]')) return '';
      // Copy controls may not have mounted yet. Stay inside this answer.
      if (section.contains(user)) {
        const body=[...section.querySelectorAll('.markdown,.prose,[data-message-content],p')]
          .filter(el=>after(bot,el) && !bot.contains(el) && visible(el) && !el.closest(controls));
        return outermost(body).map(renderedText).join('\n\n').trim();
      }
      return renderedText(section).replace(/^ChatGPT\s*(?:의\s*)?(?:말|답변|응답|said)[:：]?\s*/i,'').trim();
    }};
  }
  // Last resort only after a verified user prompt. Search the same turn
  // or its immediate response, never every piece of markdown on the page.
  function unlabelledBodies(user) {
    const rowSelector='article,[data-testid^="conversation-turn-"],section[data-turn-id],section[data-turn]';
    const row=user.closest(rowSelector);
    const scope=row || user.closest('section') || user.parentElement;
    if (!scope || scope===document.body) return [];
    const candidates=container=>[...container.querySelectorAll('.markdown,.prose,[data-message-content]')]
      .filter(el=>after(user,el) && !user.contains(el) && !el.contains(user) &&
        visible(el) && !el.closest(controls+',pre,code,'+profile.user));
    // Do not include cards elsewhere in a whole-page container.
    const inside=scope.matches('main,[role=main]')
      ? candidates(scope).filter(el=>user.nextElementSibling?.contains(el)) : candidates(scope);
    if (inside.length || !row) return inside;
    const next=row.nextElementSibling;
    if (!next?.matches(rowSelector+',section') || next.matches(profile.user) || next.querySelector(profile.user)) return [];
    return candidates(next);
  }
  function trimSiteText(text) {
    if (location.hostname!=='gemini.google.com') return text.trim();
    return text.replace(/(?:Gemini는 AI이며[\s\S]{0,140}?실수를 할 수 있습니다\.?|Gemini can make mistakes[^\n]{0,140})\s*(?:개인\s*정보 보호 및 Gemini|Your privacy (?:and|&) Gemini)?\s*$/i,'').trim();
  }
  let previous, submission, oldMarkers, oldMessageId, oldQuestionCount;
  function messageId(node) {
    return node?.closest('[data-message-id]')?.dataset.messageId ||
      node?.querySelector('[data-message-id]')?.dataset.messageId ||
      node?.closest('[data-turn-id]')?.dataset.turnId;
  }
  async function snapshot(msg,busy) {
    if (busy()) return {state:'busy'};
    if (msg.recover && (submission!==msg.turn || !msg.hash)) return {state:'missing'};
    const users = visibleUsers();
    let user = lastUser(users);
    let heading = chatHeadings();
    // A newer compact turn can follow a normal one, or vice versa.
    if (user && heading) {
      if (after(user,heading.user) && !user.contains(heading.user)) user = null;
      else if (!heading.bot || !after(user,heading.bot)) heading = null;
    }
    const anchor=user || heading?.user;
    if (!anchor) return {state:'missing'};
    if (submission===msg.turn) {
      const prior = previous?.deref();
      const id = (gpt || msg.recover) && messageId(anchor);
      const seen = (gpt || msg.recover) && (oldMarkers.has(anchor) || (id && id===oldMessageId));
      if (prior===anchor || seen) return {state:msg.recover?'missing':'mismatch'};
      // Re-rendering an ID-less conversation may replace every DOM node.
      // Without a prior marker or comparable IDs, require a new question row.
      if (msg.recover && !gpt && previous && !prior?.isConnected &&
          !(id && oldMessageId) && countQuestions(users)<=oldQuestionCount) return {state:'missing'};
    }
    const question = heading?.question || (user && contents(user,profile.prompt));
    if (!msg.hash) return {state:'prompt',prompt:question};
    const paired = heading?.question && await digest(heading.question)===msg.hash;
    if (!paired && !user) return {state:heading?.question?'mismatch':'missing'};
    if (!paired) {
      const direct = contents(user,profile.prompt);
      if (await digest(direct) !== msg.hash && await digest(renderedText(user)) !== msg.hash) {
        // Some layouts add a file badge or a heading next to the question.
        const blocks = [...user.querySelectorAll('p,div,span')].filter(visible).slice(-48);
        const matches = await Promise.all(blocks.map(el=>digest(el.innerText)));
        if (!matches.includes(msg.hash)) return {state:'mismatch'};
      }
    }
    const following = [...document.querySelectorAll(profile.reply)].filter(el=>
      visible(el) && !el.closest(controls) && !anchor.contains(el) && !el.contains(anchor) && after(anchor,el));
    const nodes = outermost(following);
    // A remounted question must not make an existing reply look new.
    if (msg.recover && !gpt && following.some(el=>oldMarkers.has(el))) return {state:'missing'};
    if (nodes.some(generating)) return {state:'busy'};
    let answer = trimSiteText(nodes.map(n=>contents(n,profile.body)).filter(Boolean).join('\n\n'));
    if (!answer && paired) {
      const section=heading.bot.closest('section,article');
      if (generating(heading.bot) || (section && !section.contains(anchor) && generating(section))) return {state:'busy'};
      answer = heading.body();
    }
    if (!answer && gpt && user) {
      const bodies=unlabelledBodies(user);
      if (bodies.some(generating)) return {state:'busy'};
      answer = outermost(bodies).map(renderedText).filter(Boolean).join('\n\n');
    }
    if (!answer || !anchor.isConnected || (user && user!==lastUser())) return {state:'missing'};
    return {state:'ready',answer};
  }
  globalThis.comparisonTurn = Object.freeze({
    markSubmission(turn) {
      // A DOM identity guard only: do not read any question or answer on send.
      submission = turn;
      const users = visibleUsers();
      const node = lastUser(users);
      if (!gpt) oldQuestionCount = countQuestions(users);
      previous = node ? new WeakRef(node) : null;
      const markers = profile.user+','+(gpt ? headingsSelector : profile.reply);
      oldMarkers = new WeakSet(document.querySelectorAll(markers));
      oldMessageId = messageId(node);
    },
    async readFrame(msg,busy) {
      if (typeof msg.turn !== 'string' || (!(msg.turn==='manual' && msg.hash===null) &&
          !/^[0-9a-f]{64}$/.test(msg.hash))) return {state:'missing'};
      let first = await snapshot(msg,busy);
      // Only while reading a requested comparison. Never resend or poll a site.
      if ((gpt || msg.recover) && msg.hash && first.state==='missing') {
        for (const delay of [350,750]) {
          await new Promise(resolve=>setTimeout(resolve,delay));
          first = await snapshot(msg,busy);
          if (first.state!=='missing') break;
        }
      }
      if (first.state !== 'ready') return first;
      // One delayed check within this click, so a changing answer is not submitted.
      await new Promise(resolve=>setTimeout(resolve,350));
      const last = await snapshot(msg,busy);
      return last.answer === first.answer ? last : {state:'busy'};
    }
  });
})();
