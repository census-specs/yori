/* ============================================================
   cards.js — Données des cartes, écran Collection & visionneuse
   Pierre Valdeze × Qwen Studio
   ============================================================ */
import { tap, whoosh } from './audio.js';

const $ = s => document.querySelector(s);

/* ---------- règles (prêtes pour le moteur de duel) ---------- */
export const AFFINITES = {
  force:     { nom:'Force',     bat:'strategie' },   // la force brise les plans
  vitesse:   { nom:'Vitesse',   bat:'force' },       // la vitesse esquive la force
  strategie: { nom:'Stratégie', bat:'vitesse' }      // la stratégie anticipe la vitesse
};
export const MULT_FORT = 1.5;      // dégâts x1.5 sur l'affinité battue
export const MULT_FAIBLE = 0.75;   // dégâts x0.75 sinon
export const PV_JOUEUR = 3000;
export const ANCRE_MAX = 10;       // +1 ancre par tour, max 10

export const FAMILLES = {
  nombre:'Chiffre', lettre:'Lettre', romain:'Chiffre romain',
  kanji:'Kanji', grec:'Lettre grecque'
};
const CATS = {
  monstre:   { nom:'Monstre',   icone:'⚔' },
  magie:     { nom:'Magie',     icone:'✦' },
  evenement: { nom:'Événement', icone:'☄' }
};

/* ---------- les 16 cartes ---------- */
export const CARTES = [
  { id:'n1', symbole:'1', famille:'nombre', nom:"L'Unité", categorie:'monstre',
    affinite:'vitesse', cout:1, atk:500, def:400, effet:null,
    description:'Le premier pas de toute chose.',
    anecdote:"1 n'est ni premier ni composé : c'est une unité. C'est le seul nombre qui multiplie tout sans rien changer (n × 1 = n). Longtemps, les mathématiciens se sont demandé s'il méritait vraiment le nom de nombre." },

  { id:'n7', symbole:'7', famille:'nombre', nom:'Le Sept', categorie:'monstre',
    affinite:'force', cout:3, atk:1400, def:900, effet:null,
    description:'Un guerrier porte-bonheur, seul face au monde.',
    anecdote:"Entre 1 et 10, 7 est le seul chiffre qui n'est ni multiple ni diviseur d'un autre : un vrai solitaire. C'est aussi la réponse la plus donnée au monde quand on demande de choisir un chiffre au hasard." },

  { id:'n0', symbole:'0', famille:'nombre', nom:'Le Zéro', categorie:'magie',
    affinite:'strategie', cout:2, atk:null, def:null,
    effet:{ txt:'Annule la prochaine carte magie adverse.' },
    description:'Tout ce qui le rencontre retourne au néant.',
    anecdote:"Inventé en Inde vers le Ve siècle, le zéro a voyagé par le monde arabe avant d'arriver en Europe, où l'Église s'est longtemps méfiée de ce « chiffre du rien ». Aujourd'hui, sans lui, rien ne fonctionne : les ordinateurs le parlent couramment." },

  { id:'n42', symbole:'42', famille:'nombre', nom:'La Grande Réponse', categorie:'monstre',
    affinite:'strategie', cout:5, atk:1800, def:2000, effet:null,
    description:'Il connaît la réponse, mais a oublié la question.',
    anecdote:"Dans « Le Guide du voyageur galactique », 42 est « la réponse à la grande question sur la vie ». En vrai, 42 = 2 × 3 × 7… et c'est aussi l'angle, en degrés, sous lequel on voit un arc-en-ciel." },

  { id:'lA', symbole:'A', famille:'lettre', nom:"L'Initiale", categorie:'monstre',
    affinite:'vitesse', cout:1, atk:600, def:300, effet:null,
    description:'Toujours le premier à charger.',
    anecdote:"A vient de l'aleph phénicien, qui signifiait « bœuf » : sa forme d'origine était une tête de bœuf, retournée au fil des siècles ! Depuis 3 000 ans, A ouvre la plupart des alphabets du monde." },

  { id:'lZ', symbole:'Z', famille:'lettre', nom:'La Dernière', categorie:'monstre',
    affinite:'vitesse', cout:4, atk:1600, def:700, effet:null,
    description:'Elle ne recule jamais : elle est la dernière.',
    anecdote:"Z vient du zêta grec. En français, c'est l'une des lettres les plus rares dans les mots — c'est pour cela qu'elle vaut fièrement 10 points au Scrabble. Elle ferme l'alphabet comme A l'ouvre." },

  { id:'lY', symbole:'Y', famille:'lettre', nom:"L'Étincelle de Yori", categorie:'monstre',
    affinite:'force', cout:4, atk:1700, def:1100, effet:null,
    description:"L'étincelle choisie par la flamme.",
    anecdote:"Les pythagoriciens dessinaient le Y pour symboliser le carrefour de la vie : la branche de droite mène à la vertu, celle de gauche à la facilité. C'est aussi la lettre de Yori — ce n'est pas un hasard." },

  { id:'rIV', symbole:'IV', famille:'romain', nom:'La Garde de Quatre', categorie:'monstre',
    affinite:'strategie', cout:2, atk:600, def:1600, effet:null,
    description:'Un mur ne recule pas, il attend.',
    anecdote:"Sur beaucoup d'horloges anciennes, 4 heures s'écrit IIII plutôt que IV : la notation soustractive a longtemps hésité à s'imposer. Ce n'est qu'au Moyen Âge qu'elle est devenue la norme." },

  { id:'rIX', symbole:'IX', famille:'romain', nom:'Le Neuvième', categorie:'monstre',
    affinite:'vitesse', cout:3, atk:1300, def:800, effet:null,
    description:'Un pas avant la perfection.',
    anecdote:"IX signifie « un avant dix » : c'est la notation soustractive. Les Romains écrivaient plutôt VIIII, et IX ne s'est imposé qu'au Moyen Âge. Neuf est aussi le plus grand chiffre à un seul symbole." },

  { id:'rC', symbole:'C', famille:'romain', nom:'La Centurie', categorie:'monstre',
    affinite:'force', cout:4, atk:1200, def:1900, effet:null,
    description:'Cent hommes, un seul serment.',
    anecdote:"C vient du latin centum, « cent », qui a donné « cent » et « siècle ». Dans l'armée romaine, le centurion commandait une centurie : une unité d'une centaine d'hommes." },

  { id:'k-honoo', symbole:'炎', famille:'kanji', nom:'La Flamme', categorie:'monstre',
    affinite:'force', cout:5, atk:2100, def:1200, effet:null,
    description:"Deux feux n'en font qu'un, plus grand.",
    anecdote:"Deux feux 火 posés l'un sur l'autre : voilà le secret de 炎, « la flamme, le brasier ». En japonais, il se lit « honoo ». Un feu réchauffe ; deux feux dévorent." },

  { id:'k-kaze', symbole:'風', famille:'kanji', nom:'Le Vent', categorie:'monstre',
    affinite:'vitesse', cout:3, atk:1500, def:600, effet:null,
    description:"On ne frappe pas ce qu'on ne voit pas.",
    anecdote:"Au Japon, Fūjin est le dieu du vent : il porte sur son dos un grand sac rempli de tempêtes. Le kanji 風 apparaît dans 風景, « paysage » — littéralement : le visage du vent." },

  { id:'k-en', symbole:'縁', famille:'kanji', nom:'Le Lien du Destin', categorie:'evenement',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ txt:'Chaque joueur pioche 2 cartes.' },
    description:'Ce qui doit arriver arrive.',
    anecdote:"Dans le bouddhisme japonais, 縁 (en) désigne les liens invisibles qui relient les êtres et les choses : rien n'arrive seul, tout se tient. C'est aussi le kanji qui donne son nom au héros, Yori." },

  { id:'gPI', symbole:'π', famille:'grec', nom:"L'Infini Rond", categorie:'magie',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ txt:'+314 ATK à un monstre allié.' },
    description:'Il ne s'arrête jamais.',
    anecdote:"π est le rapport entre la circonférence d'un cercle et son diamètre, et il ne s'arrête jamais : 3,14159…, sans motif, pour toujours. On en a calculé plus de 100 000 milliards de décimales — sans jamais trouver la fin." },

  { id:'gPSI', symbole:'ψ', famille:'grec', nom:"L'Écho de l'Âme", categorie:'magie',
    affinite:'vitesse', cout:2, atk:null, def:null,
    effet:{ txt:'Inflige 500 dégâts à un monstre adverse.' },
    description:'Une voix traverse le champ de bataille.',
    anecdote:"Psi est la première lettre de ψυχή, « psychè », qui signifie l'âme en grec — c'est elle qui a donné « psychologie ». En physique, ψ désigne la fonction d'onde des particules : la mathématique du possible." },

  { id:'gOM', symbole:'Ω', famille:'grec', nom:'La Fin de Tout', categorie:'evenement',
    affinite:'force', cout:6, atk:null, def:null,
    effet:{ txt:'Détruit le monstre le plus puissant de chaque camp.' },
    description:'Toute chose a une fin.',
    anecdote:"Oméga ferme l'alphabet grec comme alpha l'ouvre — d'où l'expression « l'alpha et l'oméga », le début et la fin. En physique, Ω mesure la résistance électrique ; en cosmologie, la densité de l'univers." }
];

/* ---------- icône ancre ---------- */
const ANCRE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.6"/><path d="M12 7.6V21"/><path d="M5 13c0 4.5 3 8 7 8s7-3.5 7-8"/><path d="M5 13l-2-1.2M5 13l2.4-.6M19 13l2-1.2M19 13l-2.4-.6"/></svg>`;

/* ---------- fabrication du DOM d'une carte ---------- */
export function buildCarte(c){
  const shell = document.createElement('div');
  shell.className = `carte-shell aff-${c.affinite}`;
  const bas = c.categorie === 'monstre'
    ? `<div class="c-stats"><span class="c-atk">ATK ${c.atk}</span><span class="c-def">DEF ${c.def}</span></div>
       <div class="c-desc">${c.description}</div>`
    : `<div class="c-effet">${c.effet.txt}</div>`;
  shell.innerHTML = `
    <div class="carte fam-${c.famille} cat-${c.categorie}">
      <div class="c-face c-recto">
        <div class="c-top">
          <span class="c-cost">${ANCRE_SVG}<b>${c.cout}</b></span>
          <span class="c-affdot"></span>
        </div>
        <div class="c-sym">${c.symbole}</div>
        <div class="c-name${c.nom.length>15?' long':''}">${c.nom}</div>
        <div class="c-sep"></div>
        ${bas}
        <div class="c-cat">${CATS[c.categorie].icone} ${CATS[c.categorie].nom}</div>
      </div>
      <div class="c-face c-verso">
        <div class="c-v-top"><span class="c-v-sym">${c.symbole}</span><span class="c-v-name">${c.nom}</span></div>
        <div class="c-v-sub">${FAMILLES[c.famille]} ・ ${AFFINITES[c.affinite].nom}</div>
        <div class="c-v-label">✦ Anecdote ✦</div>
        <p class="c-v-text">${c.anecdote}</p>
        <div class="c-v-foot">YORI ・ 遺産</div>
      </div>
    </div>`;
  return shell;
}

/* ---------- écran Collection ---------- */
let carteVue = null;   // élément .carte actuellement dans la visionneuse

export function initCollection(){
  const grid = $('#colGrid');
  CARTES.forEach((c, i) => {
    const cell = document.createElement('div');
    cell.className = 'col-cell';
    cell.style.setProperty('--i', i);
    cell.appendChild(buildCarte(c));
    cell.addEventListener('click', () => openViewer(c.id));
    grid.appendChild(cell);
  });
  $('#colCount').textContent = `${CARTES.length} cartes`;
  $('#colBack').addEventListener('click', closeCollection);
  $('#cvClose').addEventListener('click', closeViewer);
  $('#cvStage').addEventListener('click', () => {
    if(carteVue) carteVue.classList.toggle('flipped');
  });
}

export function openCollection(){
  const s = $('#scr5');
  s.classList.remove('gone'); s.classList.add('live');
  whoosh(.08); tap();
}
export function closeCollection(){
  const s = $('#scr5');
  s.classList.add('gone'); s.classList.remove('live');
  tap();
}
export function isCollectionOpen(){ return !$('#scr5').classList.contains('gone'); }

/* ---------- visionneuse plein écran ---------- */
function openViewer(id){
  const c = CARTES.find(x => x.id === id);
  if(!c) return;
  const stage = $('#cvStage');
  stage.innerHTML = '';
  const shell = buildCarte(c);
  stage.appendChild(shell);
  carteVue = shell.querySelector('.carte');
  $('#cardView').classList.add('open');
  tap();
}
export function closeViewer(){
  $('#cardView').classList.remove('open');
  tap();
}
export function isViewerOpen(){ return $('#cardView').classList.contains('open'); }
