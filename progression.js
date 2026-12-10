/* ============================================================
   progression.js — Sauvegarde locale du Mode Histoire & Sceau Imbu
   ============================================================ */

const STORAGE_KEY = 'yori_story_progress_v1';
const LEGACY_DECK_STORAGE_KEY = 'yori_custom_deck_v1';
const DECKS_STORAGE_KEY = 'yori_decks_v2';
const SURVIVAL_BEST_KEY = 'yori_survival_best_v1';
const listeners = new Set();

export const DECK_MIN_CARDS = 15;
export const DECK_MAX_CARDS = 20;
export const DECK_INK_LIMIT = 50;
export const DECK_MAX_COPIES = 2;
export const DECK_SLOT_COUNT = 3;

const DEFAULT_PROGRESS = {
  ch1Done: false,
  ch2Done: false,
  imbuUnlocked: false,
  ch3Done: false,
  ch4Done: false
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
      ch3Done: Boolean(parsed?.ch3Done),
      ch4Done: Boolean(parsed?.ch4Done)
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
    ...cur,
    ch1Done: true,
    ch2Done: true,
    imbuUnlocked: true,
    ch3Done: true
  });
}

export function markChapter4Done(){
  const cur = getStoryProgress();
  if(cur.ch1Done && cur.ch2Done && cur.imbuUnlocked && cur.ch3Done && cur.ch4Done) return cur;
  return saveStoryProgress({
    ch1Done: true,
    ch2Done: true,
    imbuUnlocked: true,
    ch3Done: true,
    ch4Done: true
  });
}

export function isImbuUnlocked(){
  return getStoryProgress().imbuUnlocked;
}

/* ---------- Record Survie Infinie ---------- */
export function getSurvivalBestStreak(){
  try {
    const raw = localStorage.getItem(SURVIVAL_BEST_KEY);
    const num = Math.floor(Number(raw));
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveSurvivalBestStreak(streak){
  const clean = Math.max(0, Math.floor(Number(streak) || 0));
  const best = Math.max(getSurvivalBestStreak(), clean);
  try {
    localStorage.setItem(SURVIVAL_BEST_KEY, String(best));
  } catch {
    // Stockage local indisponible
  }
  notifyListeners();
  return best;
}

/* ---------- 3 Emplacements de Decks Sauvegardés ---------- */
function sanitizeSlotIndex(idx){
  const n = Math.floor(Number(idx));
  if(!Number.isFinite(n) || n < 0 || n >= DECK_SLOT_COUNT) return 0;
  return n;
}

function sanitizeSlotName(name, idx){
  const fallback = `Deck ${idx + 1}`;
  if(typeof name !== 'string') return fallback;
  const trimmed = name.trim().replace(/\s+/g, ' ').slice(0, 14);
  return trimmed || fallback;
}

function sanitizeCardIds(ids){
  if(!Array.isArray(ids)) return null;
  return ids.filter(id => typeof id === 'string');
}

function buildDefaultDeckSlotsState(){
  return {
    activeSlot: 0,
    slots: Array.from({ length: DECK_SLOT_COUNT }, (_, idx) => ({
      name: `Deck ${idx + 1}`,
      ids: null
    }))
  };
}

function persistDeckSlotsState(state){
  try {
    localStorage.setItem(DECKS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Stockage local indisponible
  }
}

export function getDeckSlotsState(){
  try {
    const raw = localStorage.getItem(DECKS_STORAGE_KEY);
    if(raw){
      const parsed = JSON.parse(raw);
      const activeSlot = sanitizeSlotIndex(parsed?.activeSlot);
      const rawSlots = Array.isArray(parsed?.slots) ? parsed.slots : [];
      const slots = Array.from({ length: DECK_SLOT_COUNT }, (_, idx) => {
        const entry = rawSlots[idx];
        return {
          name: sanitizeSlotName(entry?.name, idx),
          ids: sanitizeCardIds(entry?.ids)
        };
      });
      return { activeSlot, slots };
    }

    // Migration transparente depuis l'ancien deck unique v1 vers l'emplacement 1
    const migrated = buildDefaultDeckSlotsState();
    const legacyRaw = localStorage.getItem(LEGACY_DECK_STORAGE_KEY);
    if(legacyRaw){
      const parsedLegacy = sanitizeCardIds(JSON.parse(legacyRaw));
      if(parsedLegacy){
        migrated.slots[0].ids = parsedLegacy;
        persistDeckSlotsState(migrated);
      }
    }
    return migrated;
  } catch {
    return buildDefaultDeckSlotsState();
  }
}

export function setActiveDeckSlot(slotIdx){
  const state = getDeckSlotsState();
  state.activeSlot = sanitizeSlotIndex(slotIdx);
  persistDeckSlotsState(state);
  notifyListeners();
  return state;
}

export function saveDeckSlot(slotIdx, ids, name){
  const clean = sanitizeCardIds(ids);
  if(!clean) return null;
  const idx = sanitizeSlotIndex(slotIdx);
  const state = getDeckSlotsState();
  state.activeSlot = idx;
  state.slots[idx] = {
    name: name !== undefined ? sanitizeSlotName(name, idx) : state.slots[idx].name,
    ids: clean
  };
  persistDeckSlotsState(state);
  notifyListeners();
  return [...clean];
}

export function renameDeckSlot(slotIdx, name){
  const idx = sanitizeSlotIndex(slotIdx);
  const state = getDeckSlotsState();
  state.slots[idx].name = sanitizeSlotName(name, idx);
  persistDeckSlotsState(state);
  notifyListeners();
  return state;
}

export function resetDeckSlot(slotIdx){
  const idx = sanitizeSlotIndex(slotIdx);
  const state = getDeckSlotsState();
  state.slots[idx].ids = null;
  persistDeckSlotsState(state);
  notifyListeners();
  return state;
}

export function getCustomDeckIds(){
  const state = getDeckSlotsState();
  const slot = state.slots[state.activeSlot];
  return slot?.ids ? [...slot.ids] : null;
}

export function saveCustomDeckIds(ids){
  const state = getDeckSlotsState();
  return saveDeckSlot(state.activeSlot, ids);
}

export function resetCustomDeckIds(){
  const state = getDeckSlotsState();
  return resetDeckSlot(state.activeSlot);
}

export function onProgressChange(fn){
  if(typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
