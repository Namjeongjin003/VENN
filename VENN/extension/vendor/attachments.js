// Adapted from Panelize modules/attachment-utils.js, MIT. See ../LICENSE.
const Attachments = (() => {
'use strict';
const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20 MB per image
const MAX_DOCUMENT_SIZE = 25 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_SIZE = 25 * 1024 * 1024; // 25 MB combined
const MAX_ATTACHMENT_COUNT = 10;
const MAX_DOCUMENT_COUNT = MAX_ATTACHMENT_COUNT;

const IMAGE_MIME_BY_EXTENSION = Object.freeze({
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif', '.jfif':'image/jpeg', '.jpe':'image/jpeg',
  '.heic':'image/heic', '.heif':'image/heif', '.tif':'image/tiff',
  '.tiff':'image/tiff', '.ico':'image/x-icon', '.apng':'image/apng'
});

// Treat SVG as a source file. VENN never inserts its markup into the page.
const BLOCKED_IMAGE_MIMES = new Set(['image/svg+xml']);
const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.dll',
  '.com',
  '.scr',
  '.lnk',
  '.dmg',
  '.app',
  '.bat',
  '.cmd',
  '.tar',
  '.gz',
  '.rar',
  '.7z'
]);

// Accept original files only. Never run source, render markup or unzip an archive.
// The target site's file picker is checked separately before dispatch.
const extraTypes = {};
const zipHeader = [0x50,0x4b,0x03,0x04];
const oleHeader = [0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1];
function register(suffixes,mimeType,signature=null,aliases=[]) {
  const isPlainText=signature===null;
  const allowedMimes=Object.freeze([mimeType,'','application/octet-stream',...aliases,
    ...(isPlainText?['text/plain']:[]),
    ...(signature===zipHeader?['application/zip','application/x-zip-compressed']:[])]);
  for (const suffix of suffixes.split(' ')) {
    const ext='.'+suffix;
    extraTypes[ext]=Object.freeze({ext,mimeType,allowedMimes,isPlainText,
      badge:suffix.toUpperCase(),badgeTone:'text',magicBytes:signature?Object.freeze(signature):null});
  }
}
register('doc dot','application/msword',oleHeader,['application/vnd.ms-word']);
register('xls','application/vnd.ms-excel',oleHeader,['application/msexcel']);
register('ppt','application/vnd.ms-powerpoint',oleHeader,['application/mspowerpoint']);
register('hwp','application/x-hwp',oleHeader,['application/haansofthwp','application/vnd.hancom.hwp','application/hwp']);
register('hwpx','application/vnd.hancom.hwpx',zipHeader,['application/haansofthwpx','application/x-hwpx','application/hwp+zip','application/hwp','application/hwpx']);
register('xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',zipHeader);
register('pptx','application/vnd.openxmlformats-officedocument.presentationml.presentation',zipHeader);
register('dotx','application/vnd.openxmlformats-officedocument.wordprocessingml.template',zipHeader);
register('ppsx','application/vnd.openxmlformats-officedocument.presentationml.slideshow',zipHeader);
register('odt','application/vnd.oasis.opendocument.text',zipHeader);
register('pages','application/vnd.apple.pages',zipHeader,['application/x-iwork-pages-sffpages']);
register('numbers','application/vnd.apple.numbers',zipHeader,['application/x-iwork-numbers-sffnumbers']);
register('key','application/vnd.apple.keynote',zipHeader,['application/x-iwork-keynote-sffkey','application/vnd.apple.keynote.13']);
register('ods','application/vnd.oasis.opendocument.spreadsheet',zipHeader);
register('odp','application/vnd.oasis.opendocument.presentation',zipHeader);
register('epub','application/epub+zip',zipHeader);
register('zip','application/zip',zipHeader,['application/x-zip']);
register('rtf','application/rtf',[123,92,114,116,102],['text/rtf']);
register('eml','message/rfc822',null,['application/eml']);
register('html htm','text/html');
register('xhtml','application/xhtml+xml');
register('svg','image/svg+xml',null,['application/xml','text/xml']);
register('css','text/css');
register('js mjs cjs jsx','text/javascript',null,['application/javascript','application/x-javascript','text/jsx']);
register('ts tsx','text/typescript',null,['application/typescript','video/mp2t','text/tsx']);
register('py pyw','text/x-python',null,['application/x-python','application/x-python-code']);
register('ipynb','application/x-ipynb+json',null,['application/json']);
register('jsonl ndjson','application/x-ndjson',null,['application/json','application/jsonl']);
register('json5','application/json5',null,['application/json']);
register('sql','application/sql',null,['text/x-sql']);
register('tex','application/x-tex',null,['text/x-tex']);
register('ics','text/calendar');
register('vcf vcard','text/vcard',null,['text/x-vcard']);
register('srt','application/x-subrip');
register('vtt','text/vtt');
register('text ascii rst adoc org rmd bib diff patch map ini cfg conf config properties toml graphql gql scss sass less vue svelte c cc cpp cxx h hh hpp hxx cs java kt kts swift go rs rb php pl lua r m mm scala dart sh zsh bash ps1 asm groovy gradle ex exs erl hs jl clj fs f90 pas proto mdx','text/plain');
register('mp3 mpga','audio/mpeg',[],['audio/mp3','audio/x-mp3']);
register('wav','audio/wav',[82,73,70,70],['audio/x-wav','audio/wave']);
register('flac','audio/flac',[102,76,97,67],['audio/x-flac']);
register('m4a','audio/mp4',[],['audio/m4a','audio/x-m4a','video/mp4']);
register('aac','audio/aac',[],['audio/x-aac']);
register('ogg oga opus','audio/ogg',[79,103,103,83],['application/ogg','audio/opus']);
register('pcm','audio/pcm',[]);
register('weba','audio/webm',[26,69,223,163]);
register('webm','video/webm',[26,69,223,163],['audio/webm']);
register('mp4 m4v','video/mp4',[],['audio/mp4','video/x-m4v']);
register('mov','video/quicktime',[]);
register('avi','video/x-msvideo',[82,73,70,70],['video/avi']);
register('mkv','video/x-matroska',[26,69,223,163]);
register('mpg mpeg','video/mpeg',[],['audio/mpeg']);
register('wmv','video/x-ms-wmv',[]);
register('3gp','video/3gpp',[],['audio/3gpp']);

const DOCUMENT_TYPE_REGISTRY = Object.freeze({
  ...extraTypes,
  '.pdf': Object.freeze({
    ext: '.pdf',
    mimeType: 'application/pdf',
    allowedMimes: Object.freeze(['application/pdf', 'application/x-pdf', '', 'application/octet-stream']),
    isPlainText: false,
    badge: 'PDF',
    badgeTone: 'pdf',
    magicBytes: Object.freeze([0x25, 0x50, 0x44, 0x46, 0x2d]) // %PDF-
  }),
  '.docx': Object.freeze({
    ext: '.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    allowedMimes: Object.freeze([
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '',
      'application/octet-stream',
      'application/zip',
      'application/x-zip-compressed'
    ]),
    isPlainText: false,
    badge: 'DOCX',
    badgeTone: 'docx',
    magicBytes: Object.freeze([0x50, 0x4b, 0x03, 0x04]) // PK\x03\x04
  }),
  '.txt': Object.freeze({
    ext: '.txt',
    mimeType: 'text/plain',
    allowedMimes: Object.freeze(['text/plain', '']),
    isPlainText: true,
    badge: 'TXT',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.md': Object.freeze({
    ext: '.md',
    mimeType: 'text/markdown',
    allowedMimes: Object.freeze(['text/markdown', 'text/x-markdown', 'text/plain', '']),
    isPlainText: true,
    badge: 'MD',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.markdown': Object.freeze({
    ext: '.markdown',
    mimeType: 'text/markdown',
    allowedMimes: Object.freeze(['text/markdown', 'text/x-markdown', 'text/plain', '']),
    isPlainText: true,
    badge: 'MD',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.csv': Object.freeze({
    ext: '.csv',
    mimeType: 'text/csv',
    allowedMimes: Object.freeze([
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
      ''
    ]),
    isPlainText: true,
    badge: 'CSV',
    badgeTone: 'csv',
    magicBytes: null
  }),
  '.json': Object.freeze({
    ext: '.json',
    mimeType: 'application/json',
    allowedMimes: Object.freeze(['application/json', 'text/json', 'text/plain', '']),
    isPlainText: true,
    badge: 'JSON',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.yaml': Object.freeze({
    ext: '.yaml',
    mimeType: 'text/yaml',
    allowedMimes: Object.freeze([
      'text/yaml',
      'application/yaml',
      'application/x-yaml',
      'text/x-yaml',
      'text/plain',
      ''
    ]),
    isPlainText: true,
    badge: 'YAML',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.yml': Object.freeze({
    ext: '.yml',
    mimeType: 'text/yaml',
    allowedMimes: Object.freeze([
      'text/yaml',
      'application/yaml',
      'application/x-yaml',
      'text/x-yaml',
      'text/plain',
      ''
    ]),
    isPlainText: true,
    badge: 'YAML',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.xml': Object.freeze({
    ext: '.xml',
    mimeType: 'application/xml',
    allowedMimes: Object.freeze(['application/xml', 'text/xml', 'text/plain', '']),
    isPlainText: true,
    badge: 'XML',
    badgeTone: 'text',
    magicBytes: null
  }),
  '.tsv': Object.freeze({
    ext: '.tsv',
    mimeType: 'text/tab-separated-values',
    allowedMimes: Object.freeze(['text/tab-separated-values', 'text/plain', '']),
    isPlainText: true,
    badge: 'TSV',
    badgeTone: 'csv',
    magicBytes: null
  }),
  '.log': Object.freeze({
    ext: '.log',
    mimeType: 'text/plain',
    allowedMimes: Object.freeze(['text/plain', '']),
    isPlainText: true,
    badge: 'LOG',
    badgeTone: 'text',
    magicBytes: null
  })
});

const SUPPORTED_DOCUMENT_EXTENSIONS = Object.freeze(Object.keys(DOCUMENT_TYPE_REGISTRY));
const SUPPORTED_PLAIN_TEXT_EXTENSIONS = Object.freeze(
  SUPPORTED_DOCUMENT_EXTENSIONS.filter(ext => DOCUMENT_TYPE_REGISTRY[ext].isPlainText)
);

const UNIFIED_FILE_INPUT_ACCEPT = [
  'image/*',
  ...Object.keys(IMAGE_MIME_BY_EXTENSION),
  ...SUPPORTED_DOCUMENT_EXTENSIONS
].join(',');

/**
 * Strips MIME parameters (e.g. "; charset=utf-8") and normalizes case.
 *
 * @param {string} mimeType
 * @returns {string}
 */
function normalizeMimeType(mimeType) {
  if (typeof mimeType !== 'string') {
    return '';
  }
  return mimeType.split(';')[0].trim().toLowerCase();
}

/**
 * Extracts lowercase extension with leading dot (e.g. ".pdf"), or "" if none.
 *
 * @param {string} filename
 * @returns {string}
 */
function getFileExtension(filename) {
  if (typeof filename !== 'string') {
    return '';
  }
  const trimmed = filename.trim();
  const baseName = trimmed.split(/[/\\]/).pop() || '';
  const dotIndex = baseName.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === baseName.length - 1) {
    return '';
  }
  return baseName.slice(dotIndex).toLowerCase();
}

function resolveAttachmentExtension(item) {
  if (typeof item?.ext === 'string' && /^\.[a-z0-9]+$/i.test(item.ext.trim())) {
    return item.ext.trim().toLowerCase();
  }
  return getFileExtension(item?.name || '');
}

/**
 * Normalizes an attachment's kind ('image' or 'document').
 *
 * @param {object} item
 * @returns {'image' | 'document'}
 */
function normalizeAttachmentKind(item) {
  if (!item || typeof item !== 'object') {
    return 'document';
  }
  if (item.kind === 'image' || item.kind === 'document') {
    return item.kind;
  }
  const mime = normalizeMimeType(item.type || item.mimeType || '');
  if (mime.startsWith('image/') && !BLOCKED_IMAGE_MIMES.has(mime)) {
    return 'image';
  }
  if (typeof item.dataUrl === 'string' && /^data:image\/(?!svg\+xml)/i.test(item.dataUrl)) {
    return 'image';
  }
  const ext = getFileExtension(item.name || '');
  if (ext && Object.prototype.hasOwnProperty.call(IMAGE_MIME_BY_EXTENSION, ext)) {
    return 'image';
  }
  return 'document';
}

function isImageAttachment(item) {
  return normalizeAttachmentKind(item) === 'image';
}

function isDocumentAttachment(item) {
  return normalizeAttachmentKind(item) === 'document';
}

/**
 * Checks whether an attachment is a supported UTF-8 plain-text document.
 *
 * @param {object} item
 * @returns {boolean}
 */
function isPlainTextDocument(item) {
  if (!item || typeof item !== 'object') {
    return false;
  }
  if (isImageAttachment(item)) {
    return false;
  }
  if (item.isPlainText === true) {
    return true;
  }
  if (item.isPlainText === false) {
    return false;
  }
  const ext = resolveAttachmentExtension(item);
  if (ext && Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_REGISTRY, ext)) {
    return DOCUMENT_TYPE_REGISTRY[ext].isPlainText;
  }
  const mime = normalizeMimeType(item.type || item.mimeType || '');
  return (
    mime === 'text/plain' ||
    mime === 'text/markdown' ||
    mime === 'text/x-markdown' ||
    mime === 'text/csv' ||
    mime === 'application/csv' ||
    mime === 'application/json' ||
    mime === 'text/yaml' ||
    mime === 'application/yaml' ||
    mime === 'application/xml' ||
    mime === 'text/xml' ||
    mime === 'text/tab-separated-values'
  );
}

/**
 * Synchronously classifies a File/file-like candidate by extension and MIME.
 *
 * @param {{ name?: string, type?: string, size?: number }} file
 * @returns {object}
 */
function classifyAttachmentCandidate(file) {
  if (!file || typeof file !== 'object') {
    return { ok: false, errorCode: 'unsupported-type' };
  }

  const name = typeof file.name === 'string' ? file.name : '';
  const ext = getFileExtension(name);
  const rawMime = normalizeMimeType(file.type || '');

  if (BLOCKED_EXTENSIONS.has(ext) || (BLOCKED_IMAGE_MIMES.has(rawMime) && ext!=='.svg')) {
    return { ok: false, errorCode: 'unsupported-type', ext, mimeType: rawMime };
  }

  // Supported document by extension
  if (ext && Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_REGISTRY, ext)) {
    const spec = DOCUMENT_TYPE_REGISTRY[ext];
    const textSource=spec.isPlainText && (rawMime==='application/octet-stream' ||
      rawMime.startsWith('text/') || (spec.mimeType==='text/plain' && /^application\/(?:x-|toml|json|xml|graphql)/.test(rawMime)));
    if (!spec.allowedMimes.includes(rawMime) && !textSource) {
      return { ok: false, errorCode: 'unsupported-type', ext, mimeType: rawMime };
    }
    return {
      ok: true,
      kind: 'document',
      ext: spec.ext,
      mimeType: /^(audio|video)\//.test(rawMime) && /^(audio|video)\//.test(spec.mimeType) ? rawMime : spec.mimeType,
      isPlainText: spec.isPlainText,
      badge: spec.badge,
      badgeTone: spec.badgeTone,
      magicBytes: spec.magicBytes
    };
  }

  // Supported image by MIME or extension (with empty/octet-stream MIME fallback)
  if (rawMime.startsWith('image/') && (!ext || Object.hasOwn(IMAGE_MIME_BY_EXTENSION,ext))) {
    return {
      ok: true,
      kind: 'image',
      ext: ext || '',
      mimeType: rawMime,
      isPlainText: false,
      badge: 'IMG',
      badgeTone: 'image',
      magicBytes: null
    };
  }

  if (
    ext &&
    Object.prototype.hasOwnProperty.call(IMAGE_MIME_BY_EXTENSION, ext) &&
    (rawMime === '' || rawMime === 'application/octet-stream')
  ) {
    return {
      ok: true,
      kind: 'image',
      ext,
      mimeType: IMAGE_MIME_BY_EXTENSION[ext],
      isPlainText: false,
      badge: 'IMG',
      badgeTone: 'image',
      magicBytes: null
    };
  }

  // Clipboard/nameless document with explicit canonical MIME (e.g. text/plain, application/pdf)
  if (!ext && rawMime) {
    if (rawMime === 'application/pdf') {
      const spec = DOCUMENT_TYPE_REGISTRY['.pdf'];
      return {
        ok: true,
        kind: 'document',
        ext: spec.ext,
        mimeType: spec.mimeType,
        isPlainText: false,
        badge: spec.badge,
        badgeTone: spec.badgeTone,
        magicBytes: spec.magicBytes
      };
    }
    if (rawMime === DOCUMENT_TYPE_REGISTRY['.docx'].mimeType) {
      const spec = DOCUMENT_TYPE_REGISTRY['.docx'];
      return {
        ok: true,
        kind: 'document',
        ext: spec.ext,
        mimeType: spec.mimeType,
        isPlainText: false,
        badge: spec.badge,
        badgeTone: spec.badgeTone,
        magicBytes: spec.magicBytes
      };
    }
  }

  return { ok: false, errorCode: 'unsupported-type', ext, mimeType: rawMime };
}

/**
 * Validates raw document bytes with magic-byte or UTF-8 non-binary probing.
 *
 * @param {ArrayBuffer | Uint8Array} inputBytes
 * @param {object} classification - Output from classifyAttachmentCandidate.
 * @returns {{ ok: boolean, errorCode?: string, textContent?: string }}
 */
function validateAttachmentBytes(inputBytes, classification) {
  if (!classification || !classification.ok) {
    return { ok: false, errorCode: 'unsupported-type' };
  }
  if (classification.kind === 'image') {
    return { ok: true };
  }

  const view = inputBytes instanceof Uint8Array
    ? inputBytes
    : inputBytes instanceof ArrayBuffer
      ? new Uint8Array(inputBytes)
      : ArrayBuffer.isView(inputBytes)
        ? new Uint8Array(inputBytes.buffer, inputBytes.byteOffset, inputBytes.byteLength)
        : null;

  if (!view || !view.length || (view[0]===77 && view[1]===90 && view[2]===144) ||
      (view[0]===127 && view[1]===69 && view[2]===76 && view[3]===70)) {
    return { ok: false, errorCode: 'invalid-file-content' };
  }

  if (Array.isArray(classification.magicBytes)) {
    const magic = classification.magicBytes;
    if (magic && magic.length > 0) {
      if (view.byteLength < magic.length) {
        return { ok: false, errorCode: 'invalid-file-content' };
      }
      for (let i = 0; i < magic.length; i += 1) {
        if (view[i] !== magic[i]) {
          return { ok: false, errorCode: 'invalid-file-content' };
        }
      }
      return { ok: true };
    }
  }

  if (classification.isPlainText) {
    // Preserve Korean legacy encodings; no text conversion is needed for upload.
    const utf16=(view[0]===255 && view[1]===254)||(view[0]===254 && view[1]===255);
    if (!utf16 && view.includes(0)) {
      return { ok: false, errorCode: 'invalid-file-content' };
    }
  }

  return { ok: true };
}

/**
 * Estimates byte size of an attachment item (from size, ArrayBuffer, or dataUrl).
 *
 * @param {object} item
 * @returns {number}
 */
function estimateAttachmentBytes(item) {
  if (!item || typeof item !== 'object') {
    return 0;
  }
  if (typeof item.size === 'number' && Number.isFinite(item.size) && item.size >= 0) {
    return item.size;
  }
  if (item.bytes instanceof ArrayBuffer) {
    return item.bytes.byteLength;
  }
  if (ArrayBuffer.isView(item.bytes)) {
    return item.bytes.byteLength;
  }
  if (typeof item.dataUrl === 'string') {
    const commaIdx = item.dataUrl.indexOf(',');
    if (commaIdx !== -1) {
      const base64Len = item.dataUrl.length - commaIdx - 1;
      return Math.floor((base64Len * 3) / 4);
    }
    return item.dataUrl.length;
  }
  if (typeof item.textContent === 'string') {
    return new TextEncoder().encode(item.textContent).byteLength;
  }
  return 0;
}

async function readFileAsArrayBuffer(file) {
  if (typeof file.arrayBuffer === 'function') {
    return await file.arrayBuffer();
  }
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Full async validation of a candidate File against format, count, size, and content guardrails.
 *
 * @param {File} file
 * @param {Array<object>} [existingAttachments=[]]
 * @param {object} [options={}]
 * @returns {Promise<object>}
 */
async function validateAttachmentFile(file, existingAttachments = [], options = {}) {
  const maxImageSize = options.maxImageSize ?? MAX_IMAGE_SIZE;
  const maxDocumentSize = options.maxDocumentSize ?? MAX_DOCUMENT_SIZE;
  const maxTotalSize = options.maxTotalSize ?? MAX_TOTAL_ATTACHMENT_SIZE;
  const maxCount = options.maxCount ?? MAX_ATTACHMENT_COUNT;
  const maxDocumentCount = options.maxDocumentCount ?? MAX_DOCUMENT_COUNT;

  const classification = classifyAttachmentCandidate(file);
  if (!classification.ok) {
    return classification;
  }

  const existing = Array.isArray(existingAttachments) ? existingAttachments : [];
  if (existing.length >= maxCount) {
    return { ok: false, errorCode: 'max-count', maxCount };
  }

  if (classification.kind === 'document') {
    const currentDocumentCount = existing.filter(isDocumentAttachment).length;
    if (currentDocumentCount >= maxDocumentCount) {
      return { ok: false, errorCode: 'max-document-count', maxDocumentCount };
    }
  }

  const size = typeof file.size === 'number' && Number.isFinite(file.size) ? file.size : 0;
  if (classification.kind === 'image' && size > maxImageSize) {
    return { ok: false, errorCode: 'image-too-large', maxSize: maxImageSize, size };
  }
  if (classification.kind === 'document' && size > maxDocumentSize) {
    return { ok: false, errorCode: 'document-too-large', maxSize: maxDocumentSize, size };
  }

  const existingBytes = existing.reduce((sum, item) => sum + estimateAttachmentBytes(item), 0);
  if (existingBytes + size > maxTotalSize) {
    return {
      ok: false,
      errorCode: 'total-size-exceeded',
      maxTotalSize,
      totalSize: existingBytes + size
    };
  }

  if (classification.kind === 'document') {
    const bytes = await readFileAsArrayBuffer(file);
    const contentCheck = validateAttachmentBytes(bytes, classification);
    if (!contentCheck.ok) {
      return {
        ok: false,
        errorCode: contentCheck.errorCode || 'invalid-file-content',
        ext: classification.ext,
        mimeType: classification.mimeType
      };
    }

    return {
      ok: true,
      kind: 'document',
      ext: classification.ext,
      mimeType: classification.mimeType,
      isPlainText: classification.isPlainText,
      badge: classification.badge,
      badgeTone: classification.badgeTone,
      size: bytes.byteLength,
      bytes,
      ...(typeof contentCheck.textContent === 'string'
        ? { textContent: contentCheck.textContent }
        : {})
    };
  }

  return {
    ok: true,
    kind: 'image',
    ext: classification.ext,
    mimeType: classification.mimeType,
    isPlainText: false,
    badge: classification.badge,
    badgeTone: classification.badgeTone,
    size
  };
}

/**
 * Formats byte count into a human-readable compact string (e.g. "18 KB", "2.4 MB").
 *
 * @param {number} bytes
 * @returns {string}
 */
function formatFileSize(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) {
    return '0 B';
  }
  if (value < 1024) {
    return `${Math.round(value)} B`;
  }
  const kb = value / 1024;
  if (kb < 1024) {
    return kb < 10 ? `${kb.toFixed(1).replace(/\.0$/, '')} KB` : `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace(/\.0$/, '')} MB`;
}
/**
 * Standard HTML `<input type="file" accept="...">` matching algorithm.
 *
 * Accepts either a DOM input element (reading its `accept` attribute/property)
 * or a raw accept string, plus a File or attachment metadata object.
 *
 * @param {HTMLInputElement | string | null | undefined} inputOrAccept
 * @param {{ name?: string, type?: string, mimeType?: string, ext?: string }} fileOrMeta
 * @returns {boolean}
 */
function matchesInputAccept(inputOrAccept, fileOrMeta) {
  // An empty accept string is valid and means "any file", as for <input accept="">.
  if (inputOrAccept === null || inputOrAccept === undefined || !fileOrMeta) {
    return false;
  }

  let acceptAttr = '';
  if (typeof inputOrAccept === 'string') {
    acceptAttr = inputOrAccept;
  } else if (typeof inputOrAccept === 'object') {
    if (typeof inputOrAccept.getAttribute === 'function') {
      acceptAttr = inputOrAccept.getAttribute('accept') ?? inputOrAccept.accept ?? '';
    } else {
      acceptAttr = inputOrAccept.accept ?? '';
    }
  }

  const trimmedAccept = String(acceptAttr || '').trim();
  if (!trimmedAccept) {
    return true;
  }

  const fileName = typeof fileOrMeta.name === 'string' ? fileOrMeta.name : '';
  const fileExt = (
    typeof fileOrMeta.ext === 'string' && fileOrMeta.ext.startsWith('.')
      ? fileOrMeta.ext.toLowerCase()
      : getFileExtension(fileName)
  );

  let fileMime = normalizeMimeType(fileOrMeta.type || fileOrMeta.mimeType || '');
  if (!fileMime && fileExt) {
    if (Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_REGISTRY, fileExt)) {
      fileMime = DOCUMENT_TYPE_REGISTRY[fileExt].mimeType;
    } else if (Object.prototype.hasOwnProperty.call(IMAGE_MIME_BY_EXTENSION, fileExt)) {
      fileMime = IMAGE_MIME_BY_EXTENSION[fileExt];
    }
  }

  const tokens = trimmedAccept
    .split(',')
    .map(token => token.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.length === 0) {
    return true;
  }

  for (const token of tokens) {
    if (token === '*/*' || token === '*' || token === '.*') {
      return true;
    }
    if (token.startsWith('.')) {
      if (fileExt && fileExt === token) {
        return true;
      }
      // Also match when a file has canonical MIME matching the extension token
      if (!fileExt && fileMime) {
        const docSpec = DOCUMENT_TYPE_REGISTRY[token];
        if (docSpec && docSpec.mimeType === fileMime) {
          return true;
        }
        const imgMime = IMAGE_MIME_BY_EXTENSION[token];
        if (imgMime && imgMime === fileMime) {
          return true;
        }
      }
      continue;
    }
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1); // e.g. "image/" or "text/"
      if (fileMime && fileMime.startsWith(prefix)) {
        return true;
      }
      continue;
    }
    const normalizedToken = normalizeMimeType(token);
    if (normalizedToken && fileMime && fileMime === normalizedToken) {
      return true;
    }
  }

  return false;
}
return {validateAttachmentFile, formatFileSize, matchesInputAccept, UNIFIED_FILE_INPUT_ACCEPT};
})();
