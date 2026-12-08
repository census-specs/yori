/* ============================================================
   scripts/check-dist.js — Vérification post-build du dossier dist/
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');

function toDistRel(rawRef, baseDir = DIST_DIR){
  if(!rawRef) return null;
  const clean = rawRef.split('#')[0].split('?')[0].trim();
  if(!clean || clean.includes('${')) return null;
  if(/^(https?:|data:|mailto:|tel:|javascript:|\/\/)/i.test(clean)) return null;

  if(clean === '/') return 'index.html';
  if(clean.startsWith('/')){
    return clean.replace(/^\/+/, '');
  }
  const abs = path.resolve(baseDir, clean);
  return path.relative(DIST_DIR, abs).replace(/\\/g, '/');
}

function collectJsFiles(dir){
  const out = [];
  if(!fs.existsSync(dir)) return out;
  for(const entry of fs.readdirSync(dir, { withFileTypes: true })){
    const full = path.join(dir, entry.name);
    if(entry.isDirectory()){
      out.push(...collectJsFiles(full));
    } else if(entry.isFile() && entry.name.endsWith('.js')){
      out.push(full);
    }
  }
  return out;
}

function extractHtmlRefs(htmlPath){
  const html = fs.readFileSync(htmlPath, 'utf8');
  const refs = new Set();
  const attrRe = /\b(?:href|src)\s*=\s*(['"])([^'"]+)\1/gi;
  for(const m of html.matchAll(attrRe)){
    const rel = toDistRel(m[2]);
    if(rel) refs.add(rel);
  }
  return [...refs];
}

function extractSwPrecacheRefs(swPath){
  if(!fs.existsSync(swPath)) return ['sw.js'];
  const sw = fs.readFileSync(swPath, 'utf8');
  const blockMatch = sw.match(/const\s+PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/);
  if(!blockMatch) return [];
  const refs = new Set();
  const strRe = /(['"`])([^'"`\n]+)\1/g;
  for(const m of blockMatch[1].matchAll(strRe)){
    const rel = toDistRel(m[2]);
    if(rel) refs.add(rel);
  }
  return [...refs];
}

function extractJsRelativeImports(jsPath){
  const code = fs.readFileSync(jsPath, 'utf8');
  const dir = path.dirname(jsPath);
  const refs = new Set();

  const staticRe = /\b(?:import|export)\b[^'"`]*?\bfrom\s*(['"])(\.[^'"]+)\1/g;
  const sideEffectRe = /^\s*import\s*(['"])(\.[^'"]+)\1/gm;
  const dynamicRe = /\bimport\s*\(\s*(['"])(\.[^'"]+)\1\s*\)/g;

  for(const re of [staticRe, sideEffectRe, dynamicRe]){
    for(const m of code.matchAll(re)){
      const target = toDistRel(m[2], dir);
      if(target) refs.add(target);
    }
  }
  return [...refs];
}

function main(){
  if(!fs.existsSync(DIST_DIR)){
    console.error('ERREUR BUILD : le dossier dist/ est introuvable.');
    process.exit(1);
  }

  const indexPath = path.join(DIST_DIR, 'index.html');
  if(!fs.existsSync(indexPath)){
    console.error('ERREUR BUILD : fichiers manquants dans dist/ → index.html');
    process.exit(1);
  }

  const missing = new Set();
  const checkTarget = rel => {
    const abs = path.resolve(DIST_DIR, rel);
    const inDist = abs === DIST_DIR || abs.startsWith(DIST_DIR + path.sep);
    if(!inDist || !fs.existsSync(abs)){
      missing.add(rel);
    }
  };

  const htmlRefs = extractHtmlRefs(indexPath);
  for(const rel of htmlRefs) checkTarget(rel);

  const swRefs = extractSwPrecacheRefs(path.join(DIST_DIR, 'sw.js'));
  for(const rel of swRefs) checkTarget(rel);

  const jsFiles = collectJsFiles(DIST_DIR);
  let jsImportCount = 0;
  for(const jsFile of jsFiles){
    const imports = extractJsRelativeImports(jsFile);
    jsImportCount += imports.length;
    for(const rel of imports) checkTarget(rel);
  }

  if(missing.size > 0){
    console.error(`ERREUR BUILD : fichiers manquants dans dist/ → ${[...missing].join(', ')}`);
    process.exit(1);
  }

  console.log(
    `Vérification dist/ réussie : ${htmlRefs.length} références HTML, ` +
    `${swRefs.length} entrées Service Worker et ${jsImportCount} imports ES relatifs validés.`
  );
}

main();
