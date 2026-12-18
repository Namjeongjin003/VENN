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
  refresh: 'M21 4v6h-6 M20.5 10A8.7 8.7 0 1 0 20 16',
  settings: 'M9.2 4.2 10 2h4l.8 2.2 2.3 1.3 2.3-.4 2 3.5-1.5 1.9v3l1.5 1.9-2 3.5-2.3-.4-2.3 1.3L14 22h-4l-.8-2.2-2.3-1.3-2.3.4-2-3.5 1.5-1.9v-3L2.6 8.6l2-3.5 2.3.4z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  new: 'M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6 M17 3.5a2.5 2.5 0 0 1 3.5 3.5L12 15.5l-4 1 1-4z',
  external: 'M14 3h7v7m0-7L10 14m0-10H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-4',
  expand: 'M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4',
  shrink: 'M3 9h4a2 2 0 0 0 2-2V3m6 0v4a2 2 0 0 0 2 2h4m0 6h-4a2 2 0 0 0-2 2v4m-6 0v-4a2 2 0 0 0-2-2H3',
  clip: 'M20.4 10.8 11.2 20a6 6 0 1 1-8.5-8.5l9-9a4.1 4.1 0 1 1 5.8 5.8l-9 9a2.1 2.1 0 1 1-3-3l8.1-8.1',
  book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15',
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
  node.textContent = message;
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
  catch { alert('이 브라우저에 저장할 수 없습니다. 사이트 저장 공간을 확인해 주세요.'); return false; }
}
// Older installs may have a custom display name. Only load current preferences.
const {theme='light', hotkey='enter', claudeAuto=true} = read('preferences', {});
let settings = {theme, hotkey, claudeAuto};
const darkMode = matchMedia('(prefers-color-scheme: dark)');
function applySettings() {
  document.documentElement.dataset.theme = settings.theme === 'system' ? (darkMode.matches ? 'dark' : 'light') : settings.theme;
  const manual = !demo && !settings.claudeAuto;
  $('#question').placeholder = manual ? '공통 질문을 입력하세요' : '세 AI에게 동시에 물어보세요';
  const label = manual ? 'ChatGPT·Gemini 전송 및 Claude 복사 준비' : '동시에 전송';
  $('#send').title = label + ' (' + (settings.hotkey === 'ctrl' ? 'Ctrl + ' : '') + 'Enter)';
  $('#send').setAttribute('aria-label', label);
}
document.querySelectorAll('[data-icon]').forEach(button => icon(button));
applySettings();
darkMode.onchange = applySettings;
document.querySelectorAll('dialog').forEach(dialog => {
  $('.close', dialog).onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog && !dialog.matches(':hover')) dialog.close();
  });
});
$('#access').hidden = demo;
$('#preview').hidden = !demo;
if (demo && location.hash !== '#preview') {
  $('#previewOnly').onclick = () => $('#install').close();
  $('#copyExtensions').onclick = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      $('#copyExtensions').textContent = '복사 완료';
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('#install code'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('#copyExtensions').textContent = 'Ctrl + C로 복사';
    }
  };
  $('#install').showModal();
}
$('#preview').onclick = () => $('#about').showModal();
$('#settings').onclick = () => {
  $('#theme').value = settings.theme;
  $('#hotkey').value = settings.hotkey;
  $('#claudeAuto').checked = settings.claudeAuto;
  $('#preferences').showModal();
};
$('#settingsForm').onsubmit = event => {
  event.preventDefault();
  const next = { theme: $('#theme').value,
    hotkey: $('#hotkey').value, claudeAuto: $('#claudeAuto').checked };
  if (!write('preferences', next)) return;
  const changedMode = settings.claudeAuto !== next.claudeAuto;
  settings = next;
  applySettings();
  $('#preferences').close();
  if (changedMode) document.dispatchEvent(new Event('preferences-updated'));
};
