'use strict';

const question = $('#question');
const send = $('#send');
const files = [];
let sending = false;
let reading = false;

function updateSendState() {
  send.disabled = sending || reading || networkOffline() || !question.value.trim();
}
function refresh() {
  updateSendState();
  question.readOnly = sending;
  $('#clip').disabled = $('#library').disabled = sending || reading;
  $('#settings').disabled = sending;
  $('#newAll').disabled = sending;
  $('#files').replaceChildren();
  for (const file of files) {
    const tag = element('div','file');
    tag.title = file.name;
    const remove = icon(element('button','icon'), 'x', file.name + ' ' +t('삭제'));
    remove.type = 'button';
    remove.disabled = sending || reading;
    remove.onclick = () => { files.splice(files.indexOf(file), 1); refresh(); question.focus(); };
    tag.append(element('span','',file.name), element('small','', Attachments.formatFileSize(file.size)), remove);
    $('#files').append(tag);
  }
}
function usePrompt(text) {
  if (sending) return;
  const value = question.value;
  question.value = value.trim() ? value + '\n\n' + text : text;
  question.focus();
  question.selectionStart = question.selectionEnd = question.value.length;
  refresh();
}
$('#sample').onclick = () => {
  $('#about').close();
  usePrompt(sampleQuestion);
};

const fileErrors = {
  'max-count': '최대 10개까지 첨부할 수 있어요.',
  'max-document-count': '최대 10개까지 첨부할 수 있어요.',
  'document-too-large': '파일은 25MB 이하만 가능해요.',
  'image-too-large': '이미지는 20MB 이하만 가능해요.',
  'total-size-exceeded': '전체 첨부 용량은 25MB까지예요.',
  'invalid-file-content': '파일 내용을 확인해 주세요.'
};
async function addFiles(selected) {
  if (reading || sending || !selected.length) return;
  reading = true;
  refresh();
  try {
    for (const file of selected) {
      const checked = await Attachments.validateAttachmentFile(file, files);
      if (!checked.ok) { toast(file.name + ' · ' + t(fileErrors[checked.errorCode] || '지원하지 않는 형식이에요.')); continue; }
      if (files.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) {
        toast('이미 첨부한 파일이에요.'); continue;
      }
      // A disk-backed File can lose its read grant when a cross-origin
      // composer is remounted. Share a bounded in-memory snapshot instead.
      const bytes=checked.bytes || await file.arrayBuffer();
      files.push(new File([bytes],file.name,{type:checked.mimeType || file.type,lastModified:file.lastModified}));
    }
  } catch { toast('파일을 읽을 수 없어요. 다시 선택해 주세요.'); }
  finally { reading = false; refresh(); question.focus(); }
}
$('#upload').accept = Attachments.UNIFIED_FILE_INPUT_ACCEPT;
$('#clip').onclick = () => $('#upload').click();
$('#upload').onchange = event => {
  addFiles([...event.target.files]);
  event.target.value = '';
};
question.onpaste = event => {
  if (event.clipboardData.files.length) {
    event.preventDefault();
    addFiles([...event.clipboardData.files]);
  }
};
const composer = $('#composer');
composer.ondragover = event => {
  if (event.dataTransfer.types.includes('Files')) {
    event.preventDefault();
    composer.classList.add('drag');
  }
};
composer.ondragleave = event => {
  if (!composer.contains(event.relatedTarget)) composer.classList.remove('drag');
};
composer.ondrop = event => {
  composer.classList.remove('drag');
  if (event.dataTransfer.files.length) {
    event.preventDefault();
    addFiles([...event.dataTransfer.files]);
  }
};

question.oninput = updateSendState;
window.addEventListener('offline',updateSendState);
window.addEventListener('online',updateSendState);
question.onkeydown = event => {
  if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.isComposing || event.keyCode === 229) return;
  if (settings.hotkey === 'ctrl' && !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  if (!event.repeat && !send.disabled) composer.requestSubmit();
};
composer.onsubmit = async event => {
  event.preventDefault();
  if (send.disabled || sending || networkOffline() || !question.value.trim()) return;
  if (panels.some(p=>p.refreshing)) return toast('새로고침이 끝나면 전송하세요.');
  if (panels.some(p => p.pending)) return toast('이전 전송이 끝날 때까지 기다려 주세요.');
  // Freeze one message for every recipient, manual copy, retry and comparison.
  const original = question.value;
  const text = settings.instructions ? settings.instructions + '\n' + original : original;
  const request = { text, original, files: [...files] };
  sending = true;
  refresh();
  toggleWide(null);
  icon(send, 'spinner', t('전송 중')).classList.add('loading');
  try {
    await frameSetup;
    if (!demo && panels.every(p=>p.state==='login')) {
      panels.forEach(p=>p.connection('login'));
      return toast('전송하려면 먼저 로그인하세요.');
    }
    if (!demo) {
      request.turn = crypto.randomUUID();
      comparisonTurn.begin(request.turn, request.text);
    }
    const results = await Promise.allSettled(panels.map(panel => panel.deliver(request)));
    if (results.some(result => result.value)) {
      question.value = '';
      files.length = 0;
    } else {
      toast(panels.every(p=>p.state==='login') ? '전송하려면 먼저 로그인하세요.' : '전송을 확인할 수 없어요. 각 패널을 확인하세요.');
    }
  } finally {
    sending = false;
    icon(send, 'send', '동시에 전송').classList.remove('loading');
    refresh();
    applySettings();
    question.focus();
  }
};
document.addEventListener('labels-updated',refresh);

const library = $('#prompts');
const search = $('#search');
const editor = $('#editPrompt');
const initialPrompts = [
  ...(demo ? [{title:'해봄캠프 · 시연용 질문', text:sampleQuestion}] : []),
  {title:'모집 공고 확인', text:'접수 마감일과 시각, 자격과 예외, 교육비, 지원금의 월액과 총액, 지급 조건을 항목별로 정리해 주세요. 각 항목에 원문 링크와 수정일을 붙이고, 알 수 없는 내용은 ‘미확인’으로 표시해 주세요.'},
  {title:'핵심 요약', text:'핵심 내용을 세 문장으로 요약하고, 판단에 영향을 주는 숫자와 조건은 따로 정리해 주세요.'},
  {title:'출처 대조', text:'원문 출처와 게시일을 함께 제시해 주세요. 서로 다른 내용이 있으면 차이가 나는 부분과 확인해야 할 근거를 알려 주세요.'}
];
// Legacy entries have no ID. Their original positions are only used until
// the first locked update persists stable IDs for the whole list.
function storedPrompts() {
  const raw = localStorage.getItem('prompts');
  const items = raw === null ? initialPrompts : JSON.parse(raw);
  if (!Array.isArray(items) || items.some(p => typeof p?.title !== 'string' || typeof p.text !== 'string')) {
    throw Error('Invalid prompt library');
  }
  return items.map((p,i) => ({...p, id:p.id || 'legacy-'+i}));
}
let prompts = [];
let editing = null;
let savingPrompt = false;
function refreshPrompts() {
  try { prompts = storedPrompts(); }
  catch { alert(t('프롬프트를 불러올 수 없어요. 기존 저장 내용은 유지됩니다.')); return false; }
  listPrompts();
  return true;
}
window.addEventListener('storage', event => {
  if ((event.key === 'prompts' || event.key === null) && library.open && editor.hidden) refreshPrompts();
});

// Re-read inside the same-origin lock. Never write an old tab's entire list.
async function changePrompt(original, item) {
  if (savingPrompt) return;
  savingPrompt = true;
  const saveButton = $('.primary',editor);
  saveButton.disabled = true;
  try {
    const commit = target => navigator.locks.request('venn-prompts', () => {
      const next = storedPrompts();
      if (target) {
        const i = next.findIndex(p => p.id === target.id);
        if (i < 0 || next[i].title !== target.title || next[i].text !== target.text) return 'conflict';
        if (item) next[i] = {...next[i],...item};
        else next.splice(i,1);
      } else next.unshift({...item,id:crypto.randomUUID()});
      return write('prompts',next) ? 'saved' : 'failed';
    });
    let result = await commit(original);
    if (result === 'conflict') {
      if (!item) {
        alert(t('다른 창에서 변경된 프롬프트입니다. 최신 목록을 확인해 주세요.'));
        refreshPrompts();
        return;
      }
      if (!confirm(t('다른 창에서 수정하거나 삭제한 프롬프트입니다. 작성한 내용을 새 프롬프트로 저장할까요?'))) return;
      result = await commit(null);
    }
    if (result !== 'saved') return;
    if (item) search.value = '';
    refreshPrompts();
  } catch { alert(t('프롬프트를 불러올 수 없어요. 기존 저장 내용은 유지됩니다.')); }
  finally { savingPrompt = false; saveButton.disabled = false; }
}

function listPrompts() {
  editor.hidden = true;
  $('#browse').hidden = false;
  const list = $('#promptList');
  list.replaceChildren();
  const filter = search.value.trim().toLowerCase();
  prompts.forEach(prompt => {
    const {title, text} = prompt;
    if (!(title + ' ' + text).toLowerCase().includes(filter)) return;
    const row = element('div','prompt');
    const use = element('button','use');
    use.title = t('입력창에 넣기');
    use.append(element('strong','',title), element('small','',text));
    use.onclick = () => { library.close(); usePrompt(text); };
    const edit = icon(element('button','icon'),'new', title + ' ' +t('수정'));
    edit.onclick = () => editPrompt(prompt);
    const remove = icon(element('button','icon'),'delete',title + ' ' +t('삭제'));
    remove.onclick = () => {
      if (!confirm(messageText('‘{0}’ 프롬프트를 삭제할까요?',[title]))) return;
      changePrompt(prompt,null);
    };
    row.append(use, edit, remove);
    list.append(row);
  });
  if (!list.childElementCount) list.append(element('p','help', t(filter ? '검색 결과가 없어요.' : '자주 쓰는 질문을 저장해 보세요.')));
}
function editPrompt(prompt) {
  editing = prompt;
  $('#browse').hidden = true;
  editor.hidden = false;
  $('#promptTitle').value = prompt?.title || '';
  $('#promptText').value = prompt?.text ?? question.value;
  $('#promptTitle').focus();
}
$('#library').onclick = () => {
  search.value = '';
  if (!refreshPrompts()) return;
  library.showModal();
  search.focus();
};
search.oninput = listPrompts;
$('#addPrompt').onclick = () => editPrompt(null);
$('#cancel').onclick = refreshPrompts;
editor.onsubmit = event => {
  event.preventDefault();
  const item = {title:$('#promptTitle').value.trim(), text:$('#promptText').value};
  if (!item.title || !item.text.trim()) { alert(t('제목과 내용을 입력해 주세요.')); return; }
  changePrompt(editing,item);
};
refresh();
