'use strict';
const path = require('node:path');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const {parseEnv} = require('node:util');
const defaultModel = 'gemini-3.5-flash-lite';
function extensionId(folder) {
  const win = process.platform === 'win32';
  const location = win ? folder.replace(/^[a-z]:/,s => s.toUpperCase()) : folder;
  return createHash('sha256').update(location, win ? 'utf16le' : 'utf8')
    .digest('hex').slice(0,32).replace(/./g,c => String.fromCharCode(97+parseInt(c,16)));
}
function settings() {
  const env = path.join(__dirname,'.env');
  const read = () => fs.existsSync(env) ? parseEnv(fs.readFileSync(env,'utf8')) : {};
  const local = read();
  const id = (process.env.EXTENSION_ID || local.EXTENSION_ID)?.trim() || extensionId(path.resolve(__dirname,'../extension'));
  if (!/^[a-p]{32}$/.test(id)) throw Error('ID');
  const model = (process.env.GEMINI_MODEL || local.GEMINI_MODEL)?.trim() || defaultModel;
  if (!/^gemini-[a-z0-9.-]{1,64}$/.test(model)) throw Error('MODEL');
  // A key rotated in .env takes effect on the next explicit request.
  return {origin:'chrome-extension://'+id, model,
    get apiKey() { return (process.env.GEMINI_API_KEY || read().GEMINI_API_KEY)?.trim(); }};
}
module.exports = {settings,defaultModel,extensionId};
