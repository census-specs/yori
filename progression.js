/* ============================================================
   progression.js — Sauvegarde locale du Mode Histoire & Sceau Imbu
   ============================================================ */

const STORAGE_KEY = 'yori_story_progress_v1';
const listeners = new Set();

const DEFAULT_PROGRESS = {
  ch1Done: false,
  ch2Done: false,
  imbuUnlocked: false,
  ch3Done: false
};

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
  listeners.forEach(fn => {
    try { fn(next); } catch {}
  });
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

export function onProgressChange(fn){
  if(typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
