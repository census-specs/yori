/* ============================================================
   progression.js — Sauvegarde locale du Mode Histoire & Sceau Imbu
   ============================================================ */

const STORAGE_KEY = 'yori_story_progress_v1';
const DECK_STORAGE_KEY = 'yori_custom_deck_v1';
const listeners = new Set();

export const DECK_MIN_CARDS = 15;
export const DECK_MAX_CARDS = 20;
export const DECK_INK_LIMIT = 50;
export const DECK_MAX_COPIES = 2;

const DEFAULT_PROGRESS = {
  ch1Done: false,
  ch2Done: false,
  imbuUnlocked: false,
  ch3Done: false
};

function notifyListeners(prog = getStoryProgress()){
  listeners.forEach(fn => {
    try { fn(prog); } catch {}
  });
}

export function getStoryProgress(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      ch1Done: Boolean(parsed?.ch1Done),
      ch2Done: Boolean(parsed?.ch2Done),
      imbuUnlocked: Boolean(parsed?.imbuUnlocked),
      ch3Done: Boolean(parsed?.ch3Done)
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

function saveStoryProgress(next){
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Stockage local indisponible
  }
  notifyListeners(next);
  return next;
}

export function markChapter1Done(){
  const cur = getStoryProgress();
  if(cur.ch1Done) return cur;
  return saveStoryProgress({ ...cur, ch1Done: true });
}

export function markChapter2Done(){
  const cur = getStoryProgress();
  if(cur.ch1Done && cur.ch2Done && cur.imbuUnlocked) return cur;
  return saveStoryProgress({
    ...cur,
    ch1Done: true,
    ch2Done: true,
    imbuUnlocked: true
  });
}

export function markChapter3Done(){
  const cur = getStoryProgress();
  if(cur.ch1Done && cur.ch2Done && cur.imbuUnlocked && cur.ch3Done) return cur;
  return saveStoryProgress({
    ch1Done: true,
    ch2Done: true,
    imbuUnlocked: true,
    ch3Done: true
  });
}

export function isImbuUnlocked(){
  return getStoryProgress().imbuUnlocked;
}

export function getCustomDeckIds(){
  try {
    const raw = localStorage.getItem(DECK_STORAGE_KEY);
    if(!raw) return null;
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return null;
    return parsed.filter(id => typeof id === 'string');
  } catch {
    return null;
  }
}

export function saveCustomDeckIds(ids){
  if(!Array.isArray(ids)) return null;
  const clean = ids.filter(id => typeof id === 'string');
  try {
    localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Stockage local indisponible
  }
  notifyListeners();
  return clean;
}

export function resetCustomDeckIds(){
  try {
    localStorage.removeItem(DECK_STORAGE_KEY);
  } catch {
    // Stockage local indisponible
  }
  notifyListeners();
}

export function onProgressChange(fn){
  if(typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
