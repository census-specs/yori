/* ============================================================
   opponents.js — Deck de départ (20 cartes) & 12 Adversaires
   Pierre Valdeze × Google AI Studio
   ============================================================ */

/* Deck de départ du joueur : 20 cartes avec Ascension, Sceau de Terrain, États & Synergies */
export const STARTER_DECK_IDS = [
  'n1', 'n2',
  'n3', 'nE',
  'lA', 'lB',
  'lK', 'lJ',
  'rI', 'rIV',
  'rV', 'k-hi',
  'k-tsuki', 'k-koori',
  'gAL', 'gBET',
  'k-kokoro', 'lV',
  'rLXX', 'lW'
];

/* Table des 12 adversaires avec Kanji calligraphique, spécialité, style IA et deck de 20 cartes */
export const OPPONENTS = [
  {
    id: 'renji',
    nom: 'Renji',
    kanji: '数',
    titre: 'Apprenti des Chiffres',
    specialite: 'Chiffres · Synergies',
    difficulte: 'Initié',
    aiStyle: 'balanced',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#f59e0b',
    quote: 'Chaque nombre a sa place sur le boulier.',
    deck: [
      'n1','n1','n2','n2','n3','n3','n5','nE','n9','n9',
      'n12','n12','n7','n0','gPSI','k-kokoro','rI','lA','n3','n5'
    ]
  },
  {
    id: 'sora',
    nom: 'Sora',
    kanji: '疾',
    titre: 'Éclaireuse du Vent',
    specialite: 'Vitesse · Vortex Véloce',
    difficulte: 'Initié',
    aiStyle: 'speed',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#38bdf8',
    quote: 'Trop rapide pour que ton pinceau me suive !',
    deck: [
      'n1','n2','lA','lA','lK','lK','k-tsuki','k-tsuki','gAL','gAL',
      'rIX','lZ','lV','k-kaze','k-koori','gRHO','gPSI','gLAM','lW','n2'
    ]
  },
  {
    id: 'sextus',
    nom: 'Sextus',
    kanji: '羅',
    titre: 'Centurion de Rome',
    specialite: 'Chiffres Romains · Entrave',
    difficulte: 'Normal',
    aiStyle: 'defense',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#ef4444',
    quote: 'La tortue romaine ne plie jamais sous l’assaut.',
    deck: [
      'rI','rI','rIV','rIV','rV','rV','rIX','rX','rX','rL',
      'rL','rC','rXX','rXX','rVII','rVII','rD','rLXX','k-kokoro','rIV'
    ]
  },
  {
    id: 'aoi',
    nom: 'Aoi',
    kanji: '文',
    titre: 'Scribe des Lettres',
    specialite: 'Alphabet · Ascension',
    difficulte: 'Normal',
    aiStyle: 'balanced',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#a78bfa',
    quote: 'Les mots bien choisis brisent les plus lourdes épées.',
    deck: [
      'lA','lA','lB','lB','lE','lE','lK','lK','lM','lM',
      'lZ','lJ','lJ','lQ','lV','lW','lX','gPSI','k-kokoro','lE'
    ]
  },
  {
    id: 'tetsuo',
    nom: 'Tetsuo',
    kanji: '剛',
    titre: 'Poing de Braise',
    specialite: 'Force · Brasier & Brûlure',
    difficulte: 'Normal',
    aiStyle: 'force',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#f97316',
    quote: 'À quoi bon calculer quand on peut frapper plus fort ?',
    deck: [
      'k-hi','k-hi','rI','rI','n5','n5','n9','rX','rX','rC',
      'rVII','rVII','n7','k-eniki','k-honoo','n108','gDEL','rD','lY','k-hi'
    ]
  },
  {
    id: 'euclide',
    nom: 'Euclide',
    kanji: '幾',
    titre: 'Géomètre d’Alexandrie',
    specialite: 'Lettres Grecques · Sceaux',
    difficulte: 'Avancé',
    aiStyle: 'strategy',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#34d399',
    quote: 'Tout duel se démontre comme un théorème.',
    deck: [
      'gAL','gAL','gBET','gBET','gMU','gTH','gPSI','gLAM','gPI','gSIG',
      'gSIG','gGAM','gGAM','gDEL','gPHI','rLXX','nE','k-kokoro','gSIG','gAL'
    ]
  },
  {
    id: 'kage',
    nom: 'Maître Kage',
    kanji: '影',
    titre: 'Gardien des Ombres',
    specialite: 'Stratégie · Sanctuaire d’Ombre',
    difficulte: 'Avancé',
    aiStyle: 'strategy',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#818cf8',
    quote: 'Tu frappes déjà dans le piège que j’ai tracé.',
    deck: [
      'rIV','lE','gMU','nE','k-mizu','k-mizu','k-yama','rXX','n0','n0',
      'lQ','lJ','k-koori','k-kage','k-kage','k-kageiki','k-kokoro','n42','k-en','k-mizu'
    ]
  },
  {
    id: 'haku',
    nom: 'Haku',
    kanji: '氷',
    titre: 'Sage du Givre',
    specialite: 'Contrôle · Gel & Scellement',
    difficulte: 'Avancé',
    aiStyle: 'frost',
    isBoss: false,
    portraitType: 'kanji',
    accent: '#7dd3fc',
    traitId: 'givre_initial',
    traitLabel: 'Présence Glacée : débute le duel avec 4 Encres et confère +200 DEF à ses monstres tant qu’aucun Sceau d’Arène n’est actif.',
    quote: 'Sous la glace immobile, même la flamme la plus vive s’endort.',
    deck: [
      'k-mizu','k-mizu','k-koori','k-koori','lJ','lJ','gGAM','gGAM','rXX','rXX',
      'rIV','rIV','k-yama','k-yama','n0','n0','nE','gMU','k-en','k-kage'
    ]
  },
  {
    id: 'kenji',
    nom: 'Maître Kenji',
    kanji: '漢',
    titre: 'Calligraphe des Kanjis',
    specialite: 'Kanjis · Élémentaire & Brasier',
    difficulte: 'Difficile',
    aiStyle: 'force',
    isBoss: true,
    portraitType: 'kanji',
    accent: '#ef4444',
    quote: 'Chaque trait d’encre porte le poids des éléments.',
    deck: [
      'k-hi','k-hi','k-tsuki','k-tsuki','k-mizu','k-yama','k-kokoro','k-kage',
      'k-kaze','k-kaze','k-koori','k-koori','k-eniki','k-en','k-honoo','k-honoo',
      'k-ryu','n108','rVII','k-hi'
    ]
  },
  {
    id: 'akane',
    nom: 'Dame Akane',
    kanji: '紅',
    titre: 'Alchimiste Pourpre',
    specialite: 'Magies & Alchimie Pourpre',
    difficulte: 'Difficile',
    aiStyle: 'alchemy',
    isBoss: true,
    portraitType: 'kanji',
    accent: '#f43f5e',
    traitId: 'alchimie_pourpre',
    traitLabel: 'Alchimie Pourpre : chaque Magie ou Événement qu’elle résout inflige 250 dégâts directs à votre Scribe.',
    quote: 'Chaque sortilège distille quelques gouttes de ta vitalité.',
    deck: [
      'k-hi','k-hi','gPSI','gPSI','gTH','gLAM','gPI','gDEL','rVII','rVII',
      'lY','lV','n7','n42','k-honoo','k-eniki','n108','gOM','k-kokoro','lW'
    ]
  },
  {
    id: 'hypatie',
    nom: 'Hypatie',
    kanji: '∞',
    titre: 'Oracle des Nombres',
    specialite: 'Mathématiques · Ascension & Contrôle',
    difficulte: 'Difficile',
    aiStyle: 'strategy',
    isBoss: true,
    portraitType: 'kanji',
    accent: '#22d3ee',
    quote: 'L’infini ne se combat pas, il se contemple.',
    deck: [
      'n2','n3','nE','nE','n7','n7','n12','n0','n0','n42',
      'n108','gSIG','gGAM','gPI','gPHI','rLXX','nINF','gOM','k-kokoro','gBET'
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
    isBoss: true,
    portraitType: 'kanji',
    accent: '#fbbf24',
    quote: 'Montre-moi la valeur de ton encre autour du feu.',
    deck: [
      'n1','lA','k-hi','gBET','rIV','k-koori','lJ','k-kaze','gSIG','rXX',
      'k-kage','n0','k-en','lW','lY','n42','k-eniki','n108','rM','k-ryu'
    ]
  }
];

export function getOpponentById(id){
  return OPPONENTS.find(o => o.id === id) || OPPONENTS[0];
}
