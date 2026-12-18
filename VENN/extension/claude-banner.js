// Presentation only. Never submit a cookie choice or touch site storage.
(() => {
  'use strict';
  if (location.origin !== 'https://claude.ai' || parent === window || parent !== top ||
      location.ancestorOrigins.length !== 1 ||
      location.ancestorOrigins[0] !== chrome.runtime.getURL('').slice(0,-1)) return;

  // Apply before first paint and keep matching if Claude remounts the banner.
  // Leave preference forms, other notices and messages containing the link alone.
  const style = new CSSStyleSheet();
  style.replaceSync(`
    :is([role="region"],section):is(
      [aria-label="쿠키 설정"],[aria-label="Cookie settings" i],
      [aria-label="Cookie preferences" i],[aria-labelledby]
    ):has(:is(h1,h2,h3,h4,h5,h6,[role="heading"])):has(button):has(
      a[href="https://www.anthropic.com/legal/cookies"],
      a[href^="https://www.anthropic.com/legal/cookies?"]
    ):not(:has(input,textarea,[contenteditable],main,nav,article,[role="switch"],[role="dialog"],.standard-markdown)) {
      display: none !important;
    }
  `);
  document.adoptedStyleSheets.push(style);
})();
