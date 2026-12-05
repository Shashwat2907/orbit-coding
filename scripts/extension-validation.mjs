import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

// Chromium's IsStringUTF8 rejects Unicode noncharacters as well as malformed
// bytes. A normal UTF-8 decoder alone would accept KaTeX's literal U+FFFF.
export function validateExtensionText(bytes, label = 'script') {
  let text;
  try { text = new TextDecoder('utf-8', {fatal:true}).decode(bytes); }
  catch { throw new Error(`${label}: malformed UTF-8`); }
  for (const character of text) {
    const point = character.codePointAt(0);
    if ((point >= 0xFDD0 && point <= 0xFDEF) || (point & 0xFFFE) === 0xFFFE) {
      throw new Error(`${label}: Chromium rejects literal U+${point.toString(16).toUpperCase()}; emit a JavaScript escape instead`);
    }
  }
  return text;
}

// Use the parser/printer to escape literals without changing their runtime
// value, regex ranges, template escapes, or tagged-template raw strings.
export const extensionMinification = {
  minify:'terser',
  terserOptions:{maxWorkers:1,format:{ascii_only:true}},
};

export function validateExtensionScripts(root) {
  const scripts = [];
  function visit(directory) {
    for (const entry of readdirSync(directory,{withFileTypes:true})) {
      const path = join(directory,entry.name);
      if (entry.isDirectory()) visit(path);
      else if (/\.(?:js|mjs)$/.test(entry.name)) {
        validateExtensionText(readFileSync(path),path);
        scripts.push(path);
      }
    }
  }
  visit(root);
  const manifest = JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
  for (const resource of [manifest.background?.service_worker,...(manifest.background?.scripts||[]),manifest.action?.default_popup,
    ...manifest.content_scripts.flatMap(script => [...(script.js || []),...(script.css || [])])].filter(Boolean)) {
    readFileSync(join(root,resource));
  }
  return scripts;
}
