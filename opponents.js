/* ============================================================
   opponents.js — Deck de départ (20 cartes) & 10 Adversaires
   Pierre Valdeze × Qwen Studio
   ============================================================ */

/* Deck de départ fixe du joueur : 20 cartes (majorité communes + quelques rares) */
export const STARTER_DECK_IDS = [
  'n1', 'n1',
  'n2', 'n3',
  'lA', 'lA',
  'lB', 'lK',
  'rI', 'rI',
  'rIV', 'rV',
  'k-hi', 'k-tsuki',
  'gAL',
  'n9', 'k-mizu',
  'gPSI', 'k-kokoro',
  'lV'
];

/* Table des 10 adversaires avec spécialité, style IA et deck de 20 cartes */
export const OPPONENTS = [
  {
    id: 'renji',
    nom: 'Renji',
    kanji: '数',
    titre: 'Apprenti des Chiffres',
    specialite: 'Chiffres · Communes',
    difficulte: 'Initié',
    aiStyle: 'balanced',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_renji_human_1796640307788.jpg',
    accent: '#f59e0b',
    quote: 'Chaque nombre a sa place sur le boulier.',
    deck: [
      'n1','n1','n2','n2','n3','n3','n5','n5','n9','n9',
      'n12','n12','n7','n0','gPSI','k-kokoro','rI','lA','n3','n5'
    ]
  },
  {
    id: 'sora',
    nom: 'Sora',
    kanji: '疾',
    titre: 'Éclaireuse du Vent',
    specialite: 'Vitesse · Frappes rapides',
    difficulte: 'Initié',
    aiStyle: 'speed',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_sora_human_1796640308878.jpg',
    accent: '#38bdf8',
    quote: 'Trop rapide pour que ton pinceau me suive !',
    deck: [
      'n1','n1','n2','lA','lA','lK','lK','k-tsuki','k-tsuki','gAL',
      'gAL','rIX','lZ','lV','k-kaze','gTH','gPSI','gLAM','lK','n2'
    ]
  },
  {
    id: 'sextus',
    nom: 'Sextus',
    kanji: '羅',
    titre: 'Centurion de Rome',
    specialite: 'Chiffres Romains · Défense',
    difficulte: 'Normal',
    aiStyle: 'defense',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_sextus_human_1796640308802.jpg',
    accent: '#ef4444',
    quote: 'La tortue romaine ne plie jamais sous l’assaut.',
    deck: [
      'rI','rI','rI','rIV','rIV','rV','rV','rIX','rIX','rX',
      'rX','rL','rL','rC','rC','rVII','rVII','rD','k-kokoro','rIV'
    ]
  },
  {
    id: 'aoi',
    nom: 'Aoi',
    kanji: '文',
    titre: 'Scribe des Lettres',
    specialite: 'Alphabet · Polyvalence',
    difficulte: 'Normal',
    aiStyle: 'balanced',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_aoi_human_1796640310095.jpg',
    accent: '#a78bfa',
    quote: 'Les mots bien choisis brisent les plus lourdes épées.',
    deck: [
      'lA','lA','lB','lB','lE','lE','lK','lK','lM','lM',
      'lZ','lZ','lQ','lQ','lV','lX','gPSI','k-kokoro','lE','lK'
    ]
  },
  {
    id: 'tetsuo',
    nom: 'Tetsuo',
    kanji: '剛',
    titre: 'Poing de Braise',
    specialite: 'Force · Assaut brutal',
    difficulte: 'Normal',
    aiStyle: 'force',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_tetsuo_human_1796640309631.jpg',
    accent: '#f97316',
    quote: 'À quoi bon calculer quand on peut frapper plus fort ?',
    deck: [
      'k-hi','k-hi','rI','rI','n5','n5','n9','n9','rX','rX',
      'rC','rVII','rVII','n7','k-honoo','gDEL','rD','lY','n5','k-hi'
    ]
  },
  {
    id: 'euclide',
    nom: 'Euclide',
    kanji: '幾',
    titre: 'Géomètre d’Alexandrie',
    specialite: 'Lettres Grecques · Synergie',
    difficulte: 'Avancé',
    aiStyle: 'strategy',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_euclide_human_1796640309865.jpg',
    accent: '#34d399',
    quote: 'Tout duel se démontre comme un théorème.',
    deck: [
      'gAL','gAL','gMU','gMU','gTH','gTH','gPSI','gPSI','gLAM','gPI',
      'gPI','gSIG','gSIG','gDEL','gPHI','n3','n12','k-kokoro','gSIG','gAL'
    ]
  },
  {
    id: 'kage',
    nom: 'Maître Kage',
    kanji: '影',
    titre: 'Gardien des Ombres',
    specialite: 'Stratégie · Pièges & Contres',
    difficulte: 'Avancé',
    aiStyle: 'strategy',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_kage_1796637812688.jpg',
    accent: '#818cf8',
    quote: 'Tu frappes déjà dans le piège que j’ai tracé.',
    deck: [
      'rIV','rIV','lE','lE','gMU','n3','k-mizu','k-mizu','k-yama','lM',
      'n0','n0','lQ','k-kage','k-kage','k-kokoro','gPI','n42','k-en','k-mizu'
    ]
  },
  {
    id: 'kenji',
    nom: 'Maître Kenji',
    kanji: '漢',
    titre: 'Calligraphe des Kanjis',
    specialite: 'Kanjis · Élémentaire',
    difficulte: 'Difficile',
    aiStyle: 'force',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_kenji_1796637813355.jpg',
    accent: '#ef4444',
    quote: 'Chaque trait d’encre porte le poids des éléments.',
    deck: [
      'k-hi','k-hi','k-tsuki','k-tsuki','k-mizu','k-mizu','k-yama','k-yama',
      'k-kokoro','k-kokoro','k-kage','k-kaze','k-kaze','k-en','k-honoo','k-honoo',
      'k-ryu','n5','rVII','k-hi'
    ]
  },
  {
    id: 'hypatie',
    nom: 'Hypatie',
    kanji: '∞',
    titre: 'Oracle des Nombres',
    specialite: 'Mathématiques · Contrôle',
    difficulte: 'Difficile',
    aiStyle: 'strategy',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_hypatie_1796637813796.jpg',
    accent: '#22d3ee',
    quote: 'L’infini ne se combat pas, il se contemple.',
    deck: [
      'n2','n2','n3','n7','n7','n9','n12','n0','n0','n42',
      'gSIG','gSIG','gPI','gPI','gPHI','gDEL','nINF','gOM','k-kokoro','gMU'
    ]
  },
  {
    id: 'yori',
    nom: 'Maître Yori',
    kanji: '炎',
    titre: 'L’Héritier de la Flamme',
    specialite: 'Maîtrise Totale · Légendaires',
    difficulte: 'Grand Maître',
    aiStyle: 'master',
    portraitType: 'image',
    portrait: '/src/assets/images/portrait_yori_1796637812433.jpg',
    accent: '#fbbf24',
    quote: 'Montre-moi la valeur de ton encre autour du feu.',
    deck: [
      'n1','lA','k-hi','rIV','k-tsuki','lV','k-kaze','gSIG','n7','k-kage',
      'n0','k-en','lX','lY','n42','k-honoo','gPHI','rM','k-ryu','gOM'
    ]
  }
];

export function getOpponentById(id){
  return OPPONENTS.find(o => o.id === id) || OPPONENTS[0];
}
