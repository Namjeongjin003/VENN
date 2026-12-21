'use strict';

chrome.action.onClicked.addListener(() => {
  // Only toolbar launches use the saved mode. The page reads its local
  // preferences before activating or detaching this newly created tab.
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html#launch'), active: false });
});
