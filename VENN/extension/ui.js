'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const demo = location.protocol !== 'chrome-extension:';
const sampleQuestion = '해봄캠프 3기, 신청 마감은 언제고 지원금은 얼마야?';
const providers = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', colors: ['#49e5bf', '#05b498', '#64d9d6'] },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', colors: ['#54bcff', '#6585ff', '#b780fa'] },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', colors: ['#ffbe76', '#f48662', '#ffa887'] }
];
const paths = {
  popup:'M14 4h5a1 1 0 0 1 1 1v5M20 4l-7 7M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M3 10h5',
  restore:'M14 3v7h7m-7 0 7-7M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  left:'M14 6l-6 6 6 6', right:'M10 6l6 6-6 6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M2.5 12h19M12 2.5c5 5 5 14 0 19-5-5-5-14 0-19Z',
  panes:'M3 6q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2ZM9 4v16m6-16v16',
  keyboard:'M2 7q0-2 2-2h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM6 9h.2M10 9h.2M14 9h.2M18 9h.2M6 12h.2M10 12h.2M14 12h.2M18 12h.2M8 15.5h8',
  refresh: 'M21 4v6h-6 M20.5 10A8.7 8.7 0 1 0 20 16',
  settings: 'M9.2 4.2 10 2h4l.8 2.2 2.3 1.3 2.3-.4 2 3.5-1.5 1.9v3l1.5 1.9-2 3.5-2.3-.4-2.3 1.3L14 22h-4l-.8-2.2-2.3-1.3-2.3.4-2-3.5 1.5-1.9v-3L2.6 8.6l2-3.5 2.3.4z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  new: 'M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6 M17 3.5a2.5 2.5 0 0 1 3.5 3.5L12 15.5l-4 1 1-4z',
  external: 'M14 3h7v7m0-7L10 14m0-10H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-4',
  expand: 'M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4',
  shrink: 'M3 9h4a2 2 0 0 0 2-2V3m6 0v4a2 2 0 0 0 2 2h4m0 6h-4a2 2 0 0 0-2 2v4m-6 0v-4a2 2 0 0 0-2-2H3',
  clip: 'M20.4 10.8 11.2 20a6 6 0 1 1-8.5-8.5l9-9a4.1 4.1 0 1 1 5.8 5.8l-9 9a2.1 2.1 0 1 1-3-3l8.1-8.1',
  bookmark: 'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z',
  send: 'M12 20V4M5 11l7-7 7 7',
  spinner: 'M21 12a9 9 0 1 1-9-9',
  x: 'M6 6l12 12M18 6 6 18',
  delete: 'M3 6h18M9 6V3h6v3M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14M10 10v7m4-7v7'
};

function icon(button, key = button.dataset.icon, label = button.title) {
  button.title = label;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  return button;
}
function element(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

// Two layers of fine curves. Only static palette values and numbers are interpolated.
function ribbon({ id, colors: [left, mid, right] }, index) {
  const spread = [0, 17, -15][index];
  const paths = Array.from({ length: 38 }, (_, i) => {
    const t = i / 37;
    const a = 57 + spread + 98*t, b = 151 - 133*t, c = 94 + 5*t;
    const d = 36 + spread + 117*t, e = 152 - 106*t, f = 75 + 84*t;
    return `<path d="M-5 ${a} C100 ${b} 155 ${b} 247 ${c} S402 ${d} 505 ${e}"/>
      <path opacity=".57" d="M-5 ${f} C160 ${130-98*t} 275 ${1+215*t} 505 ${145-83*t}"/>`;
  }).join('');
  return `<svg viewBox="0 0 500 180" preserveAspectRatio="none">
    <defs>
      <linearGradient id="ink-${id}"><stop stop-color="${left}"/><stop offset=".47" stop-color="${mid}"/><stop offset="1" stop-color="${right}"/></linearGradient>
      <linearGradient id="fade-${id}" x2="0" y2="1">
        <stop stop-color="${mid}" stop-opacity="0"/><stop offset=".63" stop-color="${mid}" stop-opacity=".075"/>
        <stop offset="1" stop-color="${left}" stop-opacity=".04"/>
      </linearGradient>
    </defs>
    <rect width="500" height="180" fill="url(#fade-${id})"/>
    <g stroke-width=".75" stroke-opacity=".33" stroke="url(#ink-${id})" fill="none">${paths}</g>
  </svg>`;
}
let toastTimer;
function toast(message) {
  const node = $('#toast');
  node.textContent = t(message);
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.hidden = true, 3600);
}

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { alert(t('이 브라우저에 저장할 수 없습니다. 사이트 저장 공간을 확인해 주세요.')); return false; }
}
// Keep display order separate from provider identity. Persist only known IDs.
const providerIds = providers.map(p=>p.id);
function sharedPreferences(value) {
  return {
    launch:['window','popup'].includes(value?.launch) ? value.launch : 'tab',
    instructions:typeof value?.instructions==='string' ? value.instructions.trim() : ''
  };
}
const prefs = read('preferences', {});
let settings = {
  ...sharedPreferences(prefs),
  theme:['dark','system'].includes(prefs.theme) ? prefs.theme : 'light',
  hotkey:prefs.hotkey==='ctrl' ? 'ctrl' : 'enter',
  claudeAuto:prefs.claudeAuto!==false,
  language:['en','ja','zh-CN','es','pt-BR','fr','de'].includes(prefs.language)?prefs.language:'ko',
  order:Array.isArray(prefs.order) && prefs.order.length===3 && providerIds.every(id=>prefs.order.includes(id)) ? prefs.order : providerIds.slice(),
  off:providerIds.includes(prefs.off)?prefs.off:null
};
const darkMode = matchMedia('(prefers-color-scheme: dark)');
const compactComposer = matchMedia('(max-width: 460px)');
compactComposer.addEventListener('change',applySettings);
const visibleProviders = () => settings.order.filter(id=>id!==settings.off).map(id=>providers.find(p=>p.id===id));
function applySettings() {
  document.documentElement.dataset.theme = settings.theme === 'system' ? (darkMode.matches ? 'dark' : 'light') : settings.theme;
  const active=visibleProviders(), en=settings.language==='en';
  const manual=!demo && !settings.claudeAuto && settings.off!=='claude';
  const dest=active.filter(p=>!manual||p.id!=='claude').map(p=>p.name).join(en?' & ':' · ');
  const label=manual ? messageText('{0} 전송 및 Claude 복사 준비',[dest]) :
    settings.off ? messageText('{0} 동시 전송',[dest]) : t('동시에 전송');
  $('#question').placeholder = compactComposer.matches ? t('질문 입력') :
    settings.off ? (manual ? label : messageText('{0}에게 물어보세요',[dest])) :
    t(manual?'공통 질문을 입력하세요':'AI에게 동시에 물어보세요.');
  const sendLabel = settings.instructions ? label+' · '+t('공통 답변 지침 포함') : label;
  $('#send').title = sendLabel + ' (' + (settings.hotkey === 'ctrl' ? 'Ctrl + ' : '') + 'Enter)';
  $('#send').setAttribute('aria-label', sendLabel);
}
// Keep these fields current in other open VENN tabs and on layout saves.
window.addEventListener('storage',event=>{
  if(event.key!=='preferences')return;
  const next=sharedPreferences(read('preferences',{}));
  for(const key of Object.keys(next)){
    const input=$('#'+key);
    if($('#preferences').open && input.value===settings[key])input.value=next[key];
    settings[key]=next[key];
  }
  applySettings();
});
const popup=$('#popup');
let popupMode=false, previousWindow;
function popupIcon() {
  icon(popup,popupMode?'restore':'popup',t(popupMode?'탭으로 돌아가기':'팝업으로 열기'));
  popup.setAttribute('aria-pressed',String(popupMode));
}
async function detectWindow() {
  if(!demo)popupMode=(await chrome.windows.getCurrent()).type==='popup';
  popupIcon();
}
async function openPopup(tab) {
  previousWindow=tab.windowId;
  const width=Math.min(screen.availWidth,settings.off?980:1260);
  const height=Math.min(screen.availHeight,810);
  // Detach first. A resize rejected by Chrome must not prevent the move.
  const detached=await chrome.windows.create({type:'popup',tabId:tab.id,focused:true});
  await chrome.windows.update(detached.id,{width,height}).catch(()=>{});
}
async function launchWindow() {
  if(demo || location.hash!=='#launch')return detectWindow();
  history.replaceState(null,'',location.pathname);
  popup.disabled=true;
  const tab=await chrome.tabs.getCurrent();
  try {
    if(settings.launch==='popup')await openPopup(tab);
    else if(settings.launch==='window')await chrome.windows.create({type:'normal',tabId:tab.id,focused:true});
    else await chrome.tabs.update(tab.id,{active:true});
  }catch{
    await chrome.tabs.update(tab.id,{active:true});
    toast(t('새 창을 열지 못해 탭으로 열었어요.'));
  }finally{popup.disabled=false;await detectWindow();}
}
popup.onclick=async()=>{
  if (demo) return toast('팝업 모드는 설치한 VENN에서 사용할 수 있어요.');
  if(popup.disabled)return;
  popup.disabled=true;
  try {
    const tab=await chrome.tabs.getCurrent();
    const win=await chrome.windows.get(tab.windowId);
    if(win.type==='popup'){
      const normal=await chrome.windows.getAll({windowTypes:['normal']});
      const target=normal.find(w=>w.id===previousWindow&&w.incognito===win.incognito);
      let moved=false;
      if(target){
        try {await chrome.tabs.move(tab.id,{windowId:target.id,index:-1});moved=true;} catch {}
      }
      if(moved){
        await chrome.tabs.update(tab.id,{active:true});
        await chrome.windows.update(target.id,{focused:true});
      }else await chrome.windows.create({type:'normal',tabId:tab.id,focused:true});
    }else await openPopup(tab);
  }catch{
    toast('창을 옮기지 못했어요. 다시 시도해 주세요.');
  }finally{popup.disabled=false;await detectWindow();}
};
document.querySelectorAll('[data-icon]').forEach(button => icon(button));
document.querySelectorAll('[data-symbol]').forEach(el=>{
  el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[el.dataset.symbol]+'"/></svg>';
});
registerLabels(document.body);
applyLanguage(settings.language);
applySettings();
launchWindow();
darkMode.onchange = applySettings;
document.querySelectorAll('dialog:not(#transferNotice)').forEach(dialog => {
  $('.close', dialog).onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog && !dialog.matches(':hover')) dialog.close();
  });
});
for (const button of document.querySelectorAll('[data-document]')) {
  const dialog = document.getElementById(button.dataset.document);
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', dialog.id);
  button.onclick = () => {
    dialog.showModal();
    $('.document-body', dialog).scrollTop = 0;
  };
}

// Acknowledgement is local to this profile and independent of settings and releases.
// Only a deliberate start opens external panels. Reading a document does not.
async function waitForTransferNotice() {
  const key = 'transferNoticeSeen';
  if (read(key, false) === true) return;
  const notice = $('#transferNotice');
  await new Promise(resolve => {
    function finish() {
      window.removeEventListener('storage', sync);
      $('#startVenn').onclick = null;
      notice.close();
      if (!$('dialog[open]')) $('#question').focus({preventScroll:true});
      resolve();
    }
    function sync(event) {
      if (event.key === key && read(key, false) === true) finish();
    }
    $('#startVenn').onclick = () => {
      write(key, true);
      finish();
    };
    window.addEventListener('storage', sync);
    notice.showModal();
  });
}
$('#access').hidden = demo;
$('#preview').hidden = !demo;
if (demo && location.hash !== '#preview') {
  // Browser detection is only for the offline installation guide.
  const address = $('#installAddress');
  if (navigator.userAgentData?.brands?.some(b=>b.brand==='Microsoft Edge') ||
      /\bEdg\//.test(navigator.userAgent)) {
    $('#installBrowser').textContent = 'Edge';
    address.textContent = 'edge://extensions';
    $('#installUnpacked').textContent = t('압축 풀린 파일 로드(Load unpacked)');
  }
  $('#previewOnly').onclick = () => $('#install').close();
  $('#copyExtensions').onclick = async () => {
    try {
      await navigator.clipboard.writeText(address.textContent);
      $('#copyExtensions').textContent = t('복사 완료');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('#copyExtensions').textContent = t('Ctrl + C로 복사');
    }
  };
  $('#install').showModal();
}
$('#preview').onclick = () => $('#about').showModal();
let orderDraft, offDraft, dragged;
const langSelect=$('#language');
const agentOrder=$('#agentOrder');
function moveAgent(order, from, to) {
  const next = order.slice();
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}
function reposition(id,target){
  const index=orderDraft.indexOf(id);
  if(index<0 || target<0 || target>=orderDraft.length || target===index)return;
  orderDraft=moveAgent(orderDraft,index,target);
  renderOrder();
  agentOrder.querySelector('[data-agent="'+id+'"]').focus();
}
function renderOrder(){
  const lang=langSelect.value;
  const list=[];
  orderDraft.forEach((id,index)=>{
    const {name}=providers.find(p=>p.id===id);
    const card=element('div','agent-card');
    card.dataset.agent=id;
    card.draggable=true;
    card.tabIndex=0;
    card.setAttribute('role','group');
    card.setAttribute('aria-label',(index+1)+' · '+name);
    card.classList.toggle('off',id===offDraft);
    const top=element('span','agent-title'),img=document.createElement('img');
    img.src='assets/'+id+'.svg';img.alt='';img.draggable=false;
    top.append(img,document.createTextNode(name));
    const controls=element('div','agent-controls');
    const toggle=document.createElement('input');
    toggle.type='checkbox';toggle.setAttribute('role','switch');
    toggle.checked=offDraft!==id;
    toggle.disabled=!!offDraft && toggle.checked;
    toggle.setAttribute('aria-label',messageText('{0} 표시',[name],lang));
    toggle.onchange=()=>{offDraft=toggle.checked?null:id;renderOrder();agentOrder.querySelector('[data-agent="'+id+'"] input').focus();};
    function arrow(direction){
      const prev=direction<0;
      const label=t(prev?'왼쪽으로':'오른쪽으로',lang);
      const btn=icon(element('button','icon'),prev?'left':'right',name+' · '+label);
      btn.type='button';
      btn.disabled=!orderDraft[index+direction];
      btn.onclick=()=>reposition(id,index+direction);
      return btn;
    }
    controls.append(arrow(-1),toggle,arrow(1));
    card.append(top,controls);
    card.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();reposition(id,index+(e.key==='ArrowLeft'?-1:1));
      }
    };
    card.ondragstart=e=>{dragged=id;e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';};
    card.ondragover=e=>{if(dragged){e.preventDefault();card.classList.add('target');}};
    card.ondragleave=e=>{if(!card.contains(e.relatedTarget))card.classList.remove('target');};
    card.ondrop=e=>{e.preventDefault();card.classList.remove('target');reposition(dragged,index);dragged=null;};
    card.ondragend=()=>{dragged=null;agentOrder.querySelectorAll('.target').forEach(node=>node.classList.remove('target'));};
    list.push(card);
  });
  agentOrder.replaceChildren(...list);
  $('#agentHint').textContent=offDraft?t('최소 두 곳은 켜 두세요. 끈 곳에는 질문과 파일을 보내지 않아요.',lang):
    t('화살표로 순서를 바꾸고, 스위치로 한 곳을 끌 수 있어요.',langSelect.value);
  $('#claudeAuto').disabled=offDraft==='claude';
}
function restoreUI(){
  applyLanguage(settings.language);
  applySettings();popupIcon();
  document.dispatchEvent(new Event('labels-updated'));
}
$('#settings').onclick = () => {
  if(panels.some(p=>p.pending||p.refreshing))return toast(t('잠시 후 다시 시도하세요.'));
  for(const name of ['theme','language','launch','instructions','hotkey'])$('#'+name).value=settings[name];
  $('#claudeAuto').checked = settings.claudeAuto;
  orderDraft=settings.order.slice();offDraft=settings.off;
  renderOrder();
  $('#preferences').showModal();
  $('#preferences').scrollTop=0;
};
langSelect.onchange=()=>{applyLanguage(langSelect.value);renderOrder();};
$('#resetLayout').onclick=()=>{orderDraft=providerIds.slice();offDraft=null;renderOrder();};
$('#cancelSettings').onclick=()=>$('#preferences').close();
$('#preferences').addEventListener('close',restoreUI);
function savePreferences(next) {
  if(!write('preferences',next))return false;
  const old=settings;
  settings=next;
  applySettings();
  document.dispatchEvent(new CustomEvent('preferences-updated',{detail:old}));
  return true;
}
$('#settingsForm').onsubmit = event => {
  event.preventDefault();
  const next={theme:$('#theme').value,language:langSelect.value,hotkey:$('#hotkey').value,
    launch:$('#launch').value,instructions:$('#instructions').value.trim(),
    claudeAuto:$('#claudeAuto').checked,order:orderDraft.slice(),off:offDraft};
  if(savePreferences(next))$('#preferences').close();
};
