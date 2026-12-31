// Shared lookup for ChatGPT's main composer, used by every ChatGPT content script.
// Loaded before the other ChatGPT scripts (see manifest.json), so they can read
// window.PanelizeChatgptComposer when they need the composer.

(function() {
  'use strict';

  // Current desktop composer first, narrow/mobile Octane composer second, and
  // `#prompt-textarea` last for legacy layouts still served to some accounts.
  const EDITOR_SELECTORS = Object.freeze([
    'form[data-chatgpt-composer] [data-composer-markdown][contenteditable="true"]',
    'form[data-mobile-composer] textarea[data-mobile-composer-prompt]',
    '#mobile-composer-prompt',
    '#prompt-textarea'
  ]);

  // Some signed-in accounts get a composer with none of the names above.
  // Fall back only to an editable field that clearly belongs to the composer.
  const FIELD = 'textarea,[contenteditable]:not([contenteditable="false"])';
  const COMPOSER = 'form,[data-testid*="composer"],[id*="composer"],#thread-bottom,#thread-bottom-container';
  const NOT_COMPOSER = 'nav,aside,article,dialog,[role=dialog],[role=search],[role=navigation],' +
    '[data-message-author-role],[data-turn],[data-testid^="conversation-turn"],' +
    '[hidden],[inert],[aria-hidden=true]';

  function findUnlistedEditor() {
    const choices = [];
    for (const node of document.querySelectorAll(FIELD)) {
      if (!node.getClientRects().length || getComputedStyle(node).visibility === 'hidden' ||
          node.matches(':disabled,[readonly],[aria-disabled=true],[role=searchbox]') ||
          node.parentElement?.isContentEditable || node.closest(NOT_COMPOSER)) continue;
      const label = ['aria-label', 'aria-placeholder', 'placeholder', 'data-placeholder', 'title']
        .map(name => node.getAttribute(name) || '').join(' ') + ' ' +
        (node.querySelector('[data-placeholder]')?.getAttribute('data-placeholder') || '');
      if (/검색|search|rename|이름 변경|제목/i.test(label)) continue;
      // ChatGPT adds the names above conditionally, but always marks its chat form.
      const score = (node.closest('form[data-chatgpt-composer],form[data-thread-find-composer]') ? 4 : 0) +
        (node.closest(COMPOSER) ? 2 : 0) + (/chatgpt|ask anything|무엇이든/i.test(label) ? 1 : 0);
      if (score) choices.push([score, node]);
    }
    choices.sort((a, b) => b[0] - a[0]);
    // Never guess between two equally likely fields.
    return choices.length && choices[0][0] !== choices[1]?.[0] ? choices[0][1] : null;
  }

  function isRendered(element) {
    return element.offsetParent !== null && element.getAttribute('aria-hidden') !== 'true';
  }

  function isEditor(element) {
    return Boolean(element?.matches) && (EDITOR_SELECTORS.some(selector => element.matches(selector)) ||
      (element.matches(FIELD) && element === findEditor()));
  }

  // ChatGPT can keep more than one composer in the DOM (for example per
  // placement), so prefer a rendered one over whichever comes first.
  function findEditor() {
    let firstMatch = null;
    for (const selector of EDITOR_SELECTORS) {
      for (const element of document.querySelectorAll(selector)) {
        if (isRendered(element)) {
          return element;
        }
        firstMatch = firstMatch || element;
      }
    }
    return findUnlistedEditor() || firstMatch;
  }

  // The form holding `editor`, where its own send button lives.
  function findForm(editor = findEditor()) {
    return editor?.closest('form') || null;
  }

  window.PanelizeChatgptComposer = Object.freeze({
    EDITOR_SELECTORS,
    isEditor,
    findEditor,
    findForm
  });
})();
