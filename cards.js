/* ============================================================
   cards.js — Données des 63 cartes, Collection & visionneuse
   Pierre Valdeze × Google AI Studio
   ============================================================ */
import { tap, whoosh, playMusicScene } from './audio.js';
import { svgIcon } from './icons.js';
import { isImbuUnlocked, onProgressChange } from './progression.js';

const $ = s => document.querySelector(s);

/* ---------- règles (prêtes pour le moteur de duel) ---------- */
export const AFFINITES = {
  force:     { nom:'Force',     icon:'force',     bat:'strategie' },   // la force brise les plans
  vitesse:   { nom:'Vitesse',   icon:'vitesse',   bat:'force' },       // la vitesse esquive la force
  strategie: { nom:'Stratégie', icon:'strategie', bat:'vitesse' }      // la stratégie anticipe la vitesse
};
export const MULT_FORT = 1.5;      // dégâts x1.5 sur l'affinité battue
export const MULT_FAIBLE = 0.75;   // dégâts x0.75 sinon
export const PV_JOUEUR = 8000;
export const ANCRE_MAX = 10;       // +1 ancre par tour, max 10

export const FAMILLES = {
  nombre:'Chiffre', lettre:'Lettre', romain:'Chiffre romain',
  kanji:'Kanji', grec:'Lettre grecque'
};

export const CATS = {
  monstre:   { nom:'Monstre',   icon:'atk' },
  magie:     { nom:'Magie',     icon:'power' },
  evenement: { nom:'Événement', icon:'event' },
  terrain:   { nom:'Terrain',   icon:'terrain' }
};

export const RARETES = {
  commune:    { nom:'Commune',    sym:'•' },
  rare:       { nom:'Rare',       sym:'◆' },
  epique:     { nom:'Épique',     sym: svgIcon('power') },
  legendaire: { nom:'Légendaire', sym: svgIcon('star') }
};

/* ---------- les 50 cartes (10 par famille) ---------- */
export const CARTES = [
  /* ==================== CHIFFRES (10) ==================== */
  { id:'n1', symbole:'1', famille:'nombre', nom:"L'Unité", categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:1, atk:500, def:400, effet:null,
    description:'Le premier pas de toute chose.',
    anecdote:"1 n'est ni premier ni composé : c'est une unité. C'est le seul nombre qui multiplie tout sans rien changer (n × 1 = n). Longtemps, les mathématiciens se sont demandé s'il méritait vraiment le nom de nombre." },

  { id:'n2', symbole:'2', famille:'nombre', nom:'Le Pair', categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:1, atk:500, def:500, effet:null,
    description:'Le seul nombre premier à marcher par deux.',
    anecdote:"2 est le seul nombre premier pair de toutes les mathématiques : tous les autres nombres pairs sont divisibles par lui. En informatique, tout repose sur le binaire — des 0 et des 1 — une base de puissance 2." },

  { id:'n3', symbole:'3', famille:'nombre', nom:'La Triade', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:2, atk:900, def:700, effet:null,
    description:'Trois points suffisent pour tenir debout.',
    anecdote:"En géométrie, le triangle (3 côtés) est le seul polygone indéformable : c'est pourquoi ponts, grues et charpentes utilisent des triangles. Dans les contes, les vœux et les épreuves vont souvent par trois." },

  { id:'n5', symbole:'5', famille:'nombre', nom:'La Main', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:2, atk:1000, def:600, effet:null,
    description:'Cinq doigts serrés forment le poing.',
    anecdote:"Si nous comptons en base 10, c'est d'abord parce que nous avons cinq doigts par main ! Les Pythagoriciens vénéraient le 5 à travers le pentagramme, figure géométrique où apparaît naturellement le nombre d'or." },

  { id:'n0', symbole:'0', famille:'nombre', nom:'Le Zéro', categorie:'magie', rarete:'rare',
    affinite:'strategie', cout:2, atk:null, def:null,
    effet:{ type:'contre_magie', txt:'Annule la prochaine carte magie adverse.' },
    description:'Tout ce qui le rencontre retourne au néant.',
    anecdote:"Inventé en Inde vers le Ve siècle, le zéro a voyagé par le monde arabe avant d'arriver en Europe, où l'on s'est longtemps méfié de ce « chiffre du rien ». Aujourd'hui, sans lui, rien ne fonctionne : les ordinateurs le parlent couramment." },

  { id:'n7', symbole:'7', famille:'nombre', nom:'Le Sept', categorie:'monstre', rarete:'rare',
    affinite:'force', cout:3, atk:1400, def:900,
    effet:{ type:'solo_chiffre', txt:'Gagne +300 ATK si aucun autre Chiffre allié n’est sur le terrain.' },
    description:'Un guerrier porte-bonheur, seul face au monde.',
    anecdote:"Entre 1 et 10, 7 est le seul chiffre qui n'est ni multiple ni diviseur d'un autre : un vrai solitaire. C'est aussi la réponse la plus donnée au monde quand on demande de choisir un chiffre au hasard." },

  { id:'n9', symbole:'9', famille:'nombre', nom:'Le Carré Parfait', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:3, atk:1300, def:1000, effet:null,
    description:'Trois fois trois : l’ordre accompli.',
    anecdote:"En base 10, un nombre est divisible par 9 si et seulement si la somme de ses chiffres l'est — c'est la célèbre « preuve par 9 ». Dans de nombreuses traditions, 9 symbolise l'achèvement d'un cycle." },

  { id:'n12', symbole:'12', famille:'nombre', nom:'La Douzaine', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:4, atk:1400, def:1500, effet:null,
    description:'Douze heures, douze mois, un rempart régulier.',
    anecdote:"Les Babyloniens préféraient 12 à 10 car 12 se divise facilement par 2, 3, 4 et 6 ! C'est pour cela que nos horloges comptent 12 heures, que l'année compte 12 mois et que les œufs se vendent encore à la douzaine." },

  { id:'n42', symbole:'42', famille:'nombre', nom:'La Grande Réponse', categorie:'monstre', rarete:'epique',
    affinite:'strategie', cout:5, atk:1800, def:2000,
    effet:{ type:'pioche_revelation', txt:'À l’invocation : piochez 1 carte et révélez 1 carte posée adverse.' },
    description:'Il connaît la réponse, mais a oublié la question.',
    anecdote:"Dans « Le Guide du voyageur galactique », 42 est « la réponse à la grande question sur la vie ». En vrai, 42 = 2 × 3 × 7… et c'est aussi l'angle, en degrés, sous lequel on voit un arc-en-ciel." },

  { id:'nINF', symbole:'∞', famille:'nombre', nom:"L'Infini", categorie:'evenement', rarete:'legendaire',
    affinite:'strategie', cout:7, atk:null, def:null,
    effet:{ type:'encre_infinie', txt:'Restaure toute votre Encre et vous fait piocher 3 cartes.' },
    description:'Un ruban sans début ni fin qui déborde d’encre.',
    anecdote:"Le symbole ∞ (lemniscate) a été introduit en mathématiques par John Wallis en 1655. Georg Cantor a ensuite prouvé au XIXe siècle qu'il existe plusieurs tailles d'infini, certains strictement plus grands que d'autres !" },

  { id:'nE', symbole:'e', famille:'nombre', nom:"Constante d'Euler", categorie:'monstre', rarete:'rare',
    affinite:'strategie', cout:3, atk:1150, def:1450,
    effet:{ type:'regen_self', txt:'Régénération : restaure 250 PV par tour tant qu’elle reste sur le terrain.' },
    description:'Elle croît continuellement sans jamais s’épuiser.',
    anecdote:"Le nombre e (≈ 2,71828), découvert en étudiant les intérêts composés par Bernoulli puis nommé en hommage à Leonhard Euler, est la base naturelle de la croissance continue en mathématiques." },

  { id:'n108', symbole:'108', famille:'nombre', nom:'Le Cycle Sacré', categorie:'monstre', rarete:'epique',
    affinite:'force', cout:6, atk:2200, def:1800,
    effet:{ type:'brulure_invocation', txt:'À l’invocation : inflige Brûlure à un monstre adverse (-250 ATK/DEF et 200 PV par tour).' },
    description:'Cent huit coups de cloche purifient l’arène.',
    anecdote:"Dans les temples japonais, on sonne la cloche 108 fois la nuit du Nouvel An (Joya no Kane). En géométrie, 108° est aussi l’angle intérieur exact d’un pentagone régulier !" },

  /* ==================== LETTRES (10) ==================== */
  { id:'lA', symbole:'A', famille:'lettre', nom:"L'Initiale", categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:1, atk:600, def:300, effet:null,
    description:'Toujours le premier à charger.',
    anecdote:"A vient de l'aleph phénicien, qui signifiait « bœuf » : sa forme d'origine était une tête de bœuf, retournée au fil des siècles ! Depuis 3 000 ans, A ouvre la plupart des alphabets du monde." },

  { id:'lB', symbole:'B', famille:'lettre', nom:'Le Pilier', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:1, atk:400, def:700, effet:null,
    description:'Une demeure bâtie sur deux arches solides.',
    anecdote:"La lettre B vient du phénicien « beth », qui signifiait « maison ». En pivotant la lettre sur le côté, on devine encore l'ancien plan d'une maison à deux pièces." },

  { id:'lE', symbole:'E', famille:'lettre', nom:"L'Omniprésente", categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:2, atk:800, def:900, effet:null,
    description:'Discrète mais présente dans presque chaque mot.',
    anecdote:"En français comme en anglais, E est la lettre la plus fréquente : elle représente environ 17 % des lettres d'un texte français ! Georges Perec a pourtant écrit un roman entier, « La Disparition », sans jamais l'utiliser." },

  { id:'lK', symbole:'K', famille:'lettre', nom:'La Lame Franche', categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:2, atk:1100, def:500, effet:null,
    description:'Tranchante, directe, sans détour.',
    anecdote:"Issue du « kaph » phénicien qui représentait une paume ouverte, K a failli disparaître du latin au profit du C. En sciences, K symbolise aussi le kelvin (température absolue) et le potassium." },

  { id:'lQ', symbole:'Q', famille:'lettre', nom:"L'Énigme", categorie:'magie', rarete:'commune',
    affinite:'strategie', cout:2, atk:null, def:null,
    effet:{ type:'espionnage', txt:'Regardez 1 carte posée adverse et gagnez +1 Encre au tour suivant.' },
    description:'Elle ne voyage presque jamais sans son ombre U.',
    anecdote:"Q vient du « qoph » sémitique, associé au chas d'une aiguille. En français, elle est presque inséparable du U, sauf dans de rares mots comme « coq » ou « cinq ». En physique, Q désigne la charge électrique." },

  { id:'lM', symbole:'M', famille:'lettre', nom:'Les Vagues', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:3, atk:1100, def:1300, effet:null,
    description:"Elle ondule comme l'eau dont elle est née.",
    anecdote:"M vient de « mem », qui signifiait « eau » en phénicien : son dessin initial imitait les vagues de la mer. En chiffres romains, M vaut aussi mille (1000)." },

  { id:'lV', symbole:'V', famille:'lettre', nom:"L'Aile Victorieuse", categorie:'monstre', rarete:'rare',
    affinite:'vitesse', cout:3, atk:1350, def:850,
    effet:{ type:'charge_bonus', txt:'Gagne +250 ATK durant le tour où elle est invoquée.' },
    description:"Son signe trace l'élan de la victoire.",
    anecdote:"Pendant des siècles, U et V n'étaient qu'une seule et même lettre ! Ce n'est qu'au XVIe siècle que les imprimeurs de la Renaissance les ont séparées pour distinguer la voyelle U de la consonne V." },

  { id:'lZ', symbole:'Z', famille:'lettre', nom:'La Dernière', categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:4, atk:1600, def:700, effet:null,
    description:'Elle ne recule jamais : elle est la dernière.',
    anecdote:"Z vient du zêta grec. En français, c'est l'une des lettres les plus rares dans les mots — c'est pour cela qu'elle vaut fièrement 10 points au Scrabble. Elle ferme l'alphabet comme A l'ouvre." },

  { id:'lX', symbole:'X', famille:'lettre', nom:"L'Inconnue", categorie:'monstre', rarete:'epique',
    affinite:'strategie', cout:4, atk:1500, def:1500,
    effet:{ type:'copie_atk', txt:'À l’invocation : copie l’ATK du monstre adverse le plus fort.' },
    description:"Ce que l'on cherche sans encore le nommer.",
    anecdote:"En algèbre, René Descartes a popularisé x, y, z pour désigner les inconnues au XVIIe siècle : son imprimeur manquait moins de caractères x que d'autres lettres ! Depuis, X incarne tout mystère à résoudre." },

  { id:'lY', symbole:'Y', famille:'lettre', nom:"L'Étincelle de Yori", categorie:'monstre', rarete:'epique',
    affinite:'force', cout:4, atk:1700, def:1100,
    effet:{ type:'croisee_y', txt:'À l’invocation : choisissez +300 ATK ou +300 DEF permanent.' },
    description:"L'étincelle choisie par la flamme.",
    anecdote:"Les pythagoriciens dessinaient le Y pour symboliser le carrefour de la vie : la branche de droite mène à la vertu, celle de gauche à la facilité. C'est aussi la lettre de Yori — ce n'est pas un hasard." },

  { id:'lJ', symbole:'J', famille:'lettre', nom:"L'Étincelle Jumelle", categorie:'magie', rarete:'rare',
    affinite:'vitesse', cout:2, atk:null, def:null,
    effet:{ type:'applique_sceau', txt:'Applique Sceau (2 tours) à un monstre adverse : pouvoirs et bonus d’affinité annulés.' },
    description:'Elle scelle la voix de l’adversaire d’un trait vif.',
    anecdote:"J est la plus jeune lettre de l’alphabet latin moderne : issue d’un allongement du I par les imprimeurs humanistes de la Renaissance pour distinguer le son consonne." },

  { id:'lW', symbole:'W', famille:'lettre', nom:'La Double Lame', categorie:'monstre', rarete:'epique',
    affinite:'vitesse', cout:5, atk:1950, def:1200,
    effet:{ type:'ascension_fury', txt:'Si invoquée par Ascension : gagne +400 ATK et peut attaquer deux fois ce tour.' },
    description:'Deux ailes unies multiplient la cadence de frappe.',
    anecdote:"Apparue au Moyen Âge en Europe du Nord en doublant deux V (« double U / double V »), W symbolise l’élan dédoublé par la transmission." },

  /* ==================== CHIFFRES ROMAINS (10) ==================== */
  { id:'rI', symbole:'I', famille:'romain', nom:'Le Légionnaire', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:1, atk:600, def:400, effet:null,
    description:'Un seul trait dressé sur la ligne de front.',
    anecdote:"Chez les Romains, I représentait un seul doigt levé : c'est la plus simple des encoches gravées sur le bois ou la pierre pour compter les troupeaux ou les jours." },

  { id:'rVII', symbole:'VII', famille:'romain', nom:'Le Sceau de Rome', categorie:'magie', rarete:'commune',
    affinite:'force', cout:1, atk:null, def:null,
    effet:{ type:'boost_force', txt:'Augmente de +400 l’ATK d’un monstre Force allié durant ce tour.' },
    description:'Sept collines bénissent la charge.',
    anecdote:"Selon la légende, Rome fut fondée sur sept collines (Palatin, Capitole, Aventin, Caelius, Esquilin, Quirinal, Viminal). Le nombre VII possédait une valeur sacrée dans les rites de la cité." },

  { id:'rIV', symbole:'IV', famille:'romain', nom:'La Garde de Quatre', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:2, atk:600, def:1600, effet:null,
    description:'Un mur ne recule pas, il attend.',
    anecdote:"Sur beaucoup d'horloges anciennes, 4 heures s'écrit IIII plutôt que IV : la notation soustractive a longtemps hésité à s'imposer. Ce n'est qu'au Moyen Âge qu'elle est devenue la norme." },

  { id:'rV', symbole:'V', famille:'romain', nom:"Le Rempart d'Or", categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:2, atk:700, def:1400, effet:null,
    description:'Cinq boucliers unis en coin défensif.',
    anecdote:"On pense que V vient de la silhouette d'une main ouverte (cinq doigts), formée par le pouce écarté des quatre autres doigts. Un V est aussi exactement la moitié supérieure d'un X (10)." },

  { id:'rIX', symbole:'IX', famille:'romain', nom:'Le Neuvième', categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:3, atk:1300, def:800, effet:null,
    description:'Un pas avant la perfection.',
    anecdote:"IX signifie « un avant dix » : c'est la notation soustractive. Les Romains écrivaient plutôt VIIII, et IX ne s'est imposé qu'au Moyen Âge. Neuf est aussi le plus grand chiffre à un seul symbole arabe." },

  { id:'rX', symbole:'X', famille:'romain', nom:'La Décurie', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:3, atk:1350, def:1050, effet:null,
    description:'Dix lances avancent au même pas.',
    anecdote:"Le X romain vaut 10, car deux mains croisées ou deux V assemblés pointe contre pointe valent deux fois cinq. Une décurie comptait dix cavaliers romains commandés par un décurion." },

  { id:'rC', symbole:'C', famille:'romain', nom:'La Centurie', categorie:'monstre', rarete:'commune',
    affinite:'force', cout:4, atk:1200, def:1900, effet:null,
    description:'Cent hommes, un seul serment.',
    anecdote:"C vient du latin centum, « cent », qui a donné « cent » et « siècle ». Dans l'armée romaine, le centurion commandait une centurie : une unité d'une centaine d'hommes." },

  { id:'rL', symbole:'L', famille:'romain', nom:'La Cohorte', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:4, atk:1300, def:1800, effet:null,
    description:'Cinquante vétérans tiennent la position.',
    anecdote:"Le symbole étrusque pour 50 ressemblait à un trident inversé, simplifié peu à peu en L par les scribes romains. Sans zéro dans les chiffres romains, les multiplications écrites étaient un vrai casse-tête !" },

  { id:'rD', symbole:'D', famille:'romain', nom:"La Légion d'Airain", categorie:'monstre', rarete:'rare',
    affinite:'force', cout:5, atk:1950, def:1650,
    effet:{ type:'percant', txt:'Inflige le surplus d’ATK en dégâts directs même si le défenseur résiste.' },
    description:'Cinq cents boucliers écrasent la ligne.',
    anecdote:"À l'origine, 1000 s'écrivait CIƆ (un I encadré de deux C). La moitié droite IƆ ressemblait tellement à un D que 500 a pris la forme de la lettre D !" },

  { id:'rM', symbole:'M', famille:'romain', nom:'Le Millénaire', categorie:'monstre', rarete:'legendaire',
    affinite:'force', cout:7, atk:2600, def:2300,
    effet:{ type:'colosse_romain', txt:'Immunisé aux magies de coût ≤ 2. Gagne +200 ATK par autre Chiffre romain allié.' },
    description:"Mille ans de pierre et de fer que rien n'ébranle.",
    anecdote:"M vient du latin « mille » (1000). Avec seulement sept symboles (I, V, X, L, C, D, M), Rome a tenu ses comptes impériaux pendant plus d'un millénaire grâce aux abaques à cailloux (calculi, d'où vient « calcul »)." },

  { id:'rXX', symbole:'XX', famille:'romain', nom:'Bouclier Prétorien', categorie:'monstre', rarete:'rare',
    affinite:'strategie', cout:4, atk:1250, def:2050,
    effet:{ type:'entrave_riposte', txt:'En Défense : inflige Entrave au monstre qui l’attaque.' },
    description:'Vingt lances verrouillées immobilisent l’imprudent.',
    anecdote:"La XXe Légion Valeria Victrix était célèbre pour sa discipline en formation murale, capable d’immobiliser des charges entières de cavalerie." },

  { id:'rLXX', symbole:'LXX', famille:'romain', nom:"L'Édit Sénatorial", categorie:'terrain', rarete:'epique',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ type:'terrain_agora', txt:'Sceau d’Arène — Agora : tous les monstres gagnent +150 ATK/DEF ; l’avantage d’affinité passe à ×1.65.' },
    description:'La loi du Sénat amplifie chaque choc stratégique.',
    anecdote:"Soixante-dix (LXX) évoque la Septante d’Alexandrie, grande traduction antique où soixante-dix érudits unirent leurs savoirs dans la même agora." },

  /* ==================== KANJIS (10) ==================== */
  { id:'k-hi', symbole:'火', famille:'kanji', nom:"L'Étincelle", categorie:'monstre', rarete:'commune',
    affinite:'force', cout:1, atk:700, def:300, effet:null,
    description:'Une seule flamme suffit à embraser la nuit.',
    anecdote:"火 (hi / ka) est un pictogramme ancien représentant des flammes qui s'élèvent. C'est l'un des cinq éléments (Godai) de la tradition japonaise, et il nomme le mardi : Kayōbi (火曜日), le jour du feu." },

  { id:'k-tsuki', symbole:'月', famille:'kanji', nom:'Le Croissant', categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:2, atk:950, def:750, effet:null,
    description:'Silencieuse, elle veille sur le feu de camp.',
    anecdote:"月 (tsuki / getsu) représente un croissant de lune. Comme le calendrier traditionnel suivait les phases lunaires, ce même kanji sert aussi à dire « mois » : janvier s'écrit littéralement « un-lune » (一月)." },

  { id:'k-kokoro', symbole:'心', famille:'kanji', nom:'Le Cœur', categorie:'magie', rarete:'commune',
    affinite:'strategie', cout:2, atk:null, def:null,
    effet:{ type:'soin_pv', txt:'Restaure 500 PV à votre Scribe.' },
    description:"L'encre apaisée redonne souffle au duelliste.",
    anecdote:"心 (kokoro / shin) désigne à la fois le cœur, l'esprit et les émotions — au Japon, on pense avec son kokoro ! Sa forme ancienne imitait le contour et les cavités du cœur humain." },

  { id:'k-kage', symbole:'影', famille:'kanji', nom:"Le Voile d'Ombre", categorie:'magie', rarete:'rare',
    affinite:'strategie', cout:2, atk:null, def:null,
    effet:{ type:'piege_annule', txt:'Annule une attaque adverse et vous fait piocher 1 carte.' },
    description:"Là où brille la flamme, l'ombre veille.",
    anecdote:"影 (kage) réunit le paysage ensoleillé 景 et trois traits de pinceau 彡 évoquant une silhouette projetée. Dans l'art du sabre japonais comme au théâtre d'ombres, l'ombre est l'alliée de la feinte." },

  { id:'k-mizu', symbole:'水', famille:'kanji', nom:"L'Onde Calme", categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:3, atk:1150, def:1650, effet:null,
    description:"L'eau contourne le rocher et finit par l'user.",
    anecdote:"水 (mizu / sui) dessine à l'origine un courant central entouré d'éclaboussures. Mercredi se dit Suiyōbi (水曜日) au Japon, et en tant que radical (氵), il apparaît dans mer, rivière, vague et larme." },

  { id:'k-kaze', symbole:'風', famille:'kanji', nom:'Le Vent', categorie:'monstre', rarete:'rare',
    affinite:'vitesse', cout:3, atk:1500, def:600,
    effet:{ type:'rebond_magie', txt:'À l’invocation : renvoie 1 carte posée adverse dans la main de son propriétaire.' },
    description:"On ne frappe pas ce qu'on ne voit pas.",
    anecdote:"Au Japon, Fūjin est le dieu du vent : il porte sur son dos un grand sac rempli de tempêtes. Le kanji 風 apparaît dans 風景, « paysage » — littéralement : le visage du vent." },

  { id:'k-en', symbole:'縁', famille:'kanji', nom:'Le Lien du Destin', categorie:'evenement', rarete:'rare',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ type:'resurrection_main', txt:'Ramène 1 monstre de votre cimetière en main (sinon pioche 1 carte).' },
    description:'Ce qui doit arriver arrive, même depuis les cendres.',
    anecdote:"Dans le bouddhisme japonais, 縁 (en) désigne les liens invisibles qui relient les êtres et les choses : rien n'arrive seul, tout se tient. C'est aussi le kanji qui donne son nom au héros, Yori." },

  { id:'k-yama', symbole:'山', famille:'kanji', nom:'Le Bastion', categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:4, atk:1200, def:2100, effet:null,
    description:"Immobile comme la montagne sous l'orage.",
    anecdote:"山 (yama / san) montre littéralement trois sommets montagneux ! C'est l'un des plus anciens pictogrammes transmis au Japon, présent dans Fuji-san (富士山) et dans « kazan » (火山, montagne de feu = volcan)." },

  { id:'k-honoo', symbole:'炎', famille:'kanji', nom:'La Flamme', categorie:'monstre', rarete:'epique',
    affinite:'force', cout:5, atk:2100, def:1200,
    effet:{ type:'brulure_directe', txt:'À l’invocation : inflige 300 dégâts directs à l’adversaire (+200 s’il n’a pas de carte Force).' },
    description:"Deux feux n'en font qu'un, plus grand.",
    anecdote:"Deux feux 火 posés l'un sur l'autre : voilà le secret de 炎, « la flamme, le brasier ». En japonais, il se lit « honoo ». Un feu réchauffe ; deux feux dévorent." },

  { id:'k-ryu', symbole:'龍', famille:'kanji', nom:'Le Dragon Céleste', categorie:'monstre', rarete:'legendaire',
    affinite:'force', cout:7, atk:2700, def:2100,
    effet:{ type:'souffle_celeste', txt:'À l’invocation : détruit un monstre adverse ayant 1800 ATK ou moins.' },
    description:"Maître des nuées, né de la foudre et de l'encre.",
    anecdote:"龍 (ryū) est la forme traditionnelle du dragon oriental, symbole de sagesse, de pluie bienfaisante et de noblesse. En calligraphie japonaise, tracer 龍 d'un seul élan est une véritable épreuve de maîtrise." },

  { id:'k-koori', symbole:'氷', famille:'kanji', nom:'Le Givre Éternel', categorie:'magie', rarete:'rare',
    affinite:'vitesse', cout:2, atk:null, def:null,
    effet:{ type:'applique_entrave', txt:'Inflige -300 ATK et Entrave à un monstre adverse (bloqué pour son prochain tour).' },
    description:'Un souffle glacé fige l’élan du combattant.',
    anecdote:"Le kanji 氷 (kōri, la glace) ajoute un simple trait d’éclat cristallin au caractère de l’eau 水, montrant comment l’eau se fige." },

  { id:'k-eniki', symbole:'炎域', famille:'kanji', nom:"Brasier d'Encre", categorie:'terrain', rarete:'epique',
    affinite:'force', cout:3, atk:null, def:null,
    effet:{ type:'terrain_brasier', txt:'Sceau d’Arène — Brasier : Force +350 ATK ; 200 PV de brûlure en fin de tour si vous contrôlez un Force.' },
    description:'Tout le champ de bataille s’embrase sous les cendres.',
    anecdote:"En associant 炎 (flamme) et 域 (domaine), 炎域 désigne un territoire ardent où seule la puissance brute dicte sa loi." },

  { id:'k-kageiki', symbole:'影域', famille:'kanji', nom:"Sanctuaire d'Ombre", categorie:'terrain', rarete:'epique',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ type:'terrain_ombre', txt:'Sceau d’Arène — Ombre : Stratégie +400 DEF ; avec une carte posée, vos monstres résistent aux sorts directs.' },
    description:'Les pièges tissent un voile impénétrable autour des alliés.',
    anecdote:"Dans les arts du ninjutsu et du théâtre d’ombres japonais, maîtriser le terrain (域) permet de rendre toute frappe directe caduque." },

  { id:'s-imbu', symbole:'印符', famille:'kanji', nom:'Imbu, Sceau Divin', categorie:'evenement', rarete:'legendaire',
    affinite:'strategie', cout:4, atk:null, def:null, lockedUntilCh2:true,
    artImg:'/src/assets/images/imbu_sacred_seal_1796722821007.jpg',
    effet:{ type:'voix_des_dieux', txt:'Voix des Dieux : +800 PV, +400 ATK/DEF permanents à vos monstres alliés et piochez 1 carte.' },
    description:"Talisman sacré permettant au Scribe d'adresser sa parole aux Dieux.",
    anecdote:"Confié par Renji au Pavillon du Boulier après votre victoire au Chapitre 2, le Sceau Imbu (印符) relie l’encre mortelle au souffle des Dieux pour briser les lois de l’arène." },

  /* ==================== LETTRES GRECQUES (10) ==================== */
  { id:'gAL', symbole:'α', famille:'grec', nom:"L'Alpha", categorie:'monstre', rarete:'commune',
    affinite:'vitesse', cout:1, atk:550, def:450, effet:null,
    description:'Le tout premier trait du parchemin grec.',
    anecdote:"Alpha est la première lettre de l'alphabet grec : les Grecs l'ont empruntée à l'aleph phénicien tout en créant pour la première fois des voyelles écrites, donnant naissance au premier alphabet complet de l'Histoire !" },

  { id:'gMU', symbole:'μ', famille:'grec', nom:"L'Infime", categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:1, atk:300, def:800, effet:null,
    description:"Minuscule à l'œil, redoutable par la précision.",
    anecdote:"La lettre grecque Mu (μ) symbolise le préfixe « micro » (un millionième, 10⁻⁶), comme dans micromètre (µm). En physique mécanique, μ mesure aussi le coefficient de frottement entre deux surfaces." },

  { id:'gTH', symbole:'θ', famille:'grec', nom:"L'Angle Parfait", categorie:'magie', rarete:'commune',
    affinite:'vitesse', cout:1, atk:null, def:null,
    effet:{ type:'bouclier_tour', txt:'Protège un monstre allié contre la prochaine attaque ce tour.' },
    description:"L'inclinaison exacte dévie la lame.",
    anecdote:"Thêta (θ) sert universellement en trigonométrie pour noter un angle. Dans la Grèce antique, les jurys gravaient θ (initiale de thanatos, la mort) sur les tablettes de condamnation — d'où sa réputation de lettre fatale." },

  { id:'gPSI', symbole:'ψ', famille:'grec', nom:"L'Écho de l'Âme", categorie:'magie', rarete:'commune',
    affinite:'vitesse', cout:2, atk:null, def:null,
    effet:{ type:'degats_monstre', txt:'Inflige 500 dégâts à un monstre adverse.' },
    description:'Une voix traverse le champ de bataille.',
    anecdote:"Psi est la première lettre de ψυχή, « psychè », qui signifie l'âme en grec — c'est elle qui a donné « psychologie ». En physique quantique, ψ désigne la fonction d'onde des particules : la mathématique du possible." },

  { id:'gLAM', symbole:'λ', famille:'grec', nom:"La Longueur d'Onde", categorie:'magie', rarete:'rare',
    affinite:'vitesse', cout:2, atk:null, def:null,
    effet:{ type:'double_frappe', txt:'Un monstre Vitesse allié gagne +400 ATK et peut attaquer deux fois ce tour.' },
    description:"Plus courte est l'onde, plus vive est l'énergie.",
    anecdote:"Lambda majuscule (Λ) ornait les boucliers des Spartiates (pour Lakedaimōn). En physique, λ mesure la longueur d'onde ; en informatique, le lambda-calcul d'Alonzo Church fonde la programmation moderne." },

  { id:'gPI', symbole:'π', famille:'grec', nom:"L'Infini Rond", categorie:'magie', rarete:'rare',
    affinite:'strategie', cout:3, atk:null, def:null,
    effet:{ type:'buff_pi', txt:'+314 ATK à un monstre allié.' },
    description:"Il ne s'arrête jamais.",
    anecdote:"π est le rapport entre la circonférence d'un cercle et son diamètre, et il ne s'arrête jamais : 3,14159…, sans motif, pour toujours. On en a calculé plus de 100 000 milliards de décimales — sans jamais trouver la fin." },

  { id:'gSIG', symbole:'Σ', famille:'grec', nom:'La Somme', categorie:'monstre', rarete:'rare',
    affinite:'strategie', cout:3, atk:1200, def:1400,
    effet:{ type:'somme_alliee', txt:'Gagne +200 ATK pour chaque autre monstre allié sur le terrain.' },
    description:'Seul il est modeste ; ensemble il devient légion.',
    anecdote:"En mathématiques, le sigma majuscule Σ signifie « faire la somme » d'une suite de termes — une notation universelle popularisée par le génial Leonhard Euler en 1755." },

  { id:'gDEL', symbole:'Δ', famille:'grec', nom:'Le Delta', categorie:'monstre', rarete:'rare',
    affinite:'force', cout:5, atk:2100, def:1500,
    effet:{ type:'onde_delta', txt:'À l’invocation : inflige 400 dégâts à tous les monstres Stratégie adverses.' },
    description:'Trois côtés tranchants comme un fer de lance.',
    anecdote:"L'historien Hérodote donna le nom de Δ (Delta) à l'embouchure du Nil car ses bras forment un triangle ! En algèbre, Δ désigne une variation ou le célèbre discriminant d'une équation du second degré." },

  { id:'gPHI', symbole:'Φ', famille:'grec', nom:"Le Nombre d'Or", categorie:'monstre', rarete:'epique',
    affinite:'strategie', cout:5, atk:1618, def:1618,
    effet:{ type:'harmonie_dor', txt:'Tant que Φ est en jeu, vos cartes coûtent 1 Encre de moins (minimum 1).' },
    description:'La proportion divine : 1,618… gravée dans la nature.',
    anecdote:"Phi (Φ ≈ 1,618) est le nombre d'or, nommé en hommage au sculpteur grec Phidias qui bâtit le Parthénon. On retrouve sa spirale et la suite de Fibonacci dans les tournesols, les coquillages et les galaxies." },

  { id:'gOM', symbole:'Ω', famille:'grec', nom:'La Fin de Tout', categorie:'evenement', rarete:'legendaire',
    affinite:'force', cout:6, atk:null, def:null,
    effet:{ type:'destruction_apex', txt:'Détruit le monstre le plus puissant de chaque camp.' },
    description:'Toute chose a une fin.',
    anecdote:"Oméga ferme l'alphabet grec comme alpha l'ouvre — d'où l'expression « l'alpha et l'oméga », le début et la fin. En physique, Ω mesure la résistance électrique ; en cosmologie, la densité de l'univers." },

  { id:'gBET', symbole:'Β', famille:'grec', nom:"L'Harmonie Bêta", categorie:'monstre', rarete:'commune',
    affinite:'strategie', cout:2, atk:650, def:1100,
    effet:{ type:'regen_allie', txt:'À l’invocation : confère Régénération (+250 PV/tour) à un monstre allié.' },
    description:'La deuxième note accorde et soigne la ligne de front.',
    anecdote:"Bêta (Β) vient du phénicien beth et donne la deuxième place de l’alphabet grec. En biologie comme en physique, les ondes bêta rythment l’éveil et la concentration." },

  { id:'gGAM', symbole:'Γ', famille:'grec', nom:'Le Gamma', categorie:'monstre', rarete:'rare',
    affinite:'strategie', cout:4, atk:1550, def:1550,
    effet:{ type:'sceau_invocation', txt:'À l’invocation : applique Sceau (2 tours) à un monstre adverse.' },
    description:'Un angle droit tranche net les pouvoirs adverses.',
    anecdote:"Gamma (Γ) évoque l’équerre des bâtisseurs grecs et désigne en mathématiques une fonction fondamentale qui prolonge les factorielles." },

  { id:'gRHO', symbole:'Ρ', famille:'grec', nom:'Vortex Véloce', categorie:'terrain', rarete:'epique',
    affinite:'vitesse', cout:3, atk:null, def:null,
    effet:{ type:'terrain_vortex', txt:'Sceau d’Arène — Vortex : les monstres Vitesse coûtent 1 Encre de moins (min 1) et gagnent +250 ATK.' },
    description:'Un courant fulgurant accélère chaque invocation.',
    anecdote:"Rhô (Ρ) symbolise en physique la densité d’un fluide ou d’un flux en mouvement, inspirant l’élan tourbillonnant du duel." }
];

export function getCardById(id){
  return CARTES.find(c => c.id === id) || null;
}

/* ---------- fabrication du DOM d'une carte ---------- */
export function buildCarte(c, opts = {}){
  const shell = document.createElement('div');
  const rare = c.rarete || 'commune';
  const sealed = Boolean(opts.sealed);

  if(sealed){
    shell.className = 'carte-shell aff-strategie rar-legendaire imbu-sealed';
    shell.innerHTML = `
      <div class="carte fam-kanji cat-evenement">
        <div class="c-face c-recto">
          <div class="c-top">
            <span class="c-cost"><b>?</b></span>
            <span class="c-rar" title="Carte Sacrée Scellée">${svgIcon('star')}</span>
            <span class="c-affdot" title="Sceau Scellé">${svgIcon('power')}</span>
          </div>
          <div class="c-name">Sceau Scellé</div>
          <div class="c-art c-art-sealed">
            <span class="c-sealed-wm">印符</span>
            <span class="c-sealed-lock">
              <svg class="svg-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </span>
            <span class="c-tag">Chapitre 2 requis</span>
          </div>
          <div class="c-effet">Terminez le Chapitre 2 du Mode Histoire pour révéler cette carte sacrée.</div>
        </div>
        <div class="c-face c-verso">
          <div class="c-v-top"><span class="c-v-sym">印符</span><span class="c-v-name">Sceau Scellé</span></div>
          <div class="c-v-sub">Carte Sacrée ・ Chapitre 2</div>
          <p class="c-v-desc">« Un talisman scellé reliant l’encre mortelle au trône des Dieux. »</p>
          <div class="c-v-fx"><b>Épreuve :</b> Affrontez et battez Renji dans le Chapitre 2 du Mode Histoire.</div>
          <div class="c-v-label">${svgIcon('power')} <span>Mystère</span> ${svgIcon('power')}</div>
          <p class="c-v-text">Un talisman d’encre et d’or capable de porter la voix d’un mortel jusqu’au trône des Dieux. Son nom véritable reste scellé jusqu’à votre victoire face au Gardien des Chiffres.</p>
          <div class="c-v-foot">YORI ・ 封印</div>
        </div>
      </div>`;
    return shell;
  }

  shell.className = `carte-shell aff-${c.affinite} rar-${rare}${c.artImg ? ' has-art-img' : ''}${c.isGolden ? ' is-golden' : ''}`;
  const bas = c.categorie === 'monstre'
    ? `<div class="c-stats"><span class="c-atk">${svgIcon('atk')}<b>${c.atk}</b></span><span class="c-def">${svgIcon('def')}<b>${c.def}</b></span></div>`
    : `<div class="c-effet">${c.effet.txt}</div>`;
  const monFx = c.categorie === 'monstre' && c.effet
    ? `<span class="c-fx-tag">${svgIcon('power')}<span>Pouvoir</span></span>`
    : '';
  const versoFx = c.effet
    ? `<div class="c-v-fx"><b>Pouvoir :</b> ${c.effet.txt}</div>`
    : `<div class="c-v-fx muted">Carte classique — ${svgIcon('atk')} ${c.atk} / ${svgIcon('def')} ${c.def}</div>`;
  const symClass = c.symbole.length >= 3 ? ' multi multi3' : (c.symbole.length === 2 ? ' multi' : '');
  const goldenSeal = c.isGolden ? '<span class="c-golden-badge">金 DORÉE</span>' : '';
  const artInner = c.artImg
    ? `${goldenSeal}<img class="c-art-img" src="${c.artImg}" alt="${c.nom}" referrerpolicy="no-referrer"><span class="c-tag">${c.symbole} · Sceau Sacré</span>`
    : `${goldenSeal}<span class="c-sym${symClass}">${c.symbole}</span><span class="c-tag">${FAMILLES[c.famille]}</span>${monFx}`;

  shell.innerHTML = `
    <div class="carte fam-${c.famille} cat-${c.categorie}">
      <div class="c-face c-recto">
        <div class="c-top">
          <span class="c-cost"><b>${c.cout}</b></span>
          <span class="c-rar" title="${RARETES[rare].nom}">${RARETES[rare].sym}</span>
          <span class="c-affdot" title="${AFFINITES[c.affinite].nom}">${svgIcon(AFFINITES[c.affinite].icon)}</span>
        </div>
        <div class="c-name${c.nom.length>15?' long':''}">${c.nom}</div>
        <div class="c-art">
          ${artInner}
        </div>
        ${bas}
      </div>
      <div class="c-face c-verso">
        <div class="c-v-top"><span class="c-v-sym">${c.symbole}</span><span class="c-v-name">${c.nom}</span></div>
        <div class="c-v-sub">${FAMILLES[c.famille]} ・ ${AFFINITES[c.affinite].nom} ・ ${RARETES[rare].nom}</div>
        <p class="c-v-desc">« ${c.description} »</p>
        ${versoFx}
        <div class="c-v-label">${svgIcon('power')} <span>Anecdote</span> ${svgIcon('power')}</div>
        <p class="c-v-text">${c.anecdote}</p>
        <div class="c-v-foot">YORI ・ 遺産</div>
      </div>
    </div>`;
  return shell;
}

/* ---------- écran Collection & Visionneuse Plein Écran ---------- */
let carteVue = null;
let activeFamFilter = 'all';
let visibleCards = [...CARTES];
let viewerIdx = 0;
let viewerFlipped = false;

function getFilteredCards(){
  return activeFamFilter === 'all'
    ? CARTES
    : CARTES.filter(c => c.famille === activeFamFilter);
}

export function renderCollectionGrid(){
  const grid = $('#colGrid');
  if(!grid) return;
  grid.innerHTML = '';
  const imbuOpen = isImbuUnlocked();
  visibleCards = getFilteredCards();
  let revealed = 0;

  visibleCards.forEach((c, i) => {
    const sealed = Boolean(c.lockedUntilCh2 && !imbuOpen);
    if(!sealed) revealed++;
    const cell = document.createElement('div');
    cell.className = 'col-cell';
    cell.style.setProperty('--i', Math.min(i, 16));
    cell.appendChild(buildCarte(c, { sealed }));
    cell.addEventListener('click', () => openViewer(c.id, sealed));
    grid.appendChild(cell);
  });

  const countEl = $('#colCount');
  if(countEl){
    if(activeFamFilter === 'all'){
      countEl.textContent = imbuOpen
        ? `${CARTES.length} cartes`
        : `${revealed} / ${CARTES.length} révélées`;
    } else {
      const suffix = !imbuOpen && activeFamFilter === 'kanji' ? ` (${revealed} révélées)` : '';
      countEl.textContent = `${visibleCards.length} · ${FAMILLES[activeFamFilter]}${suffix}`;
    }
  }

  document.querySelectorAll('.col-filter-btn').forEach(btn => {
    const isAct = btn.dataset.fam === activeFamFilter;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });
}

function syncViewerSide(){
  if(carteVue) carteVue.classList.toggle('flipped', viewerFlipped);

  const rectoInfo = $('#cvRectoInfo');
  const versoInfo = $('#cvVersoInfo');
  const flipLbl = $('#cvFlipLabel');

  if(rectoInfo) rectoInfo.classList.toggle('hidden', viewerFlipped);
  if(versoInfo) versoInfo.classList.toggle('hidden', !viewerFlipped);
  if(flipLbl){
    flipLbl.textContent = viewerFlipped ? 'Voir le Recto' : 'Voir l’Anecdote';
  }
}

function setViewerFlipped(flipped){
  viewerFlipped = Boolean(flipped);
  syncViewerSide();
  whoosh(.04);
  tap();
}

function populateViewerInfo(c, sealed){
  const posEl = $('#cvPos');
  if(posEl) posEl.textContent = `${viewerIdx + 1} / ${visibleCards.length}`;

  const titleEl = $('#cvTitle');
  const metaEl = $('#cvMeta');
  const descEl = $('#cvDescTxt');
  const powerBox = $('#cvPowerBox');
  const versoHint = $('#cvVersoHint');

  if(sealed){
    if(titleEl) titleEl.textContent = 'Sceau Scellé';
    if(metaEl){
      metaEl.innerHTML = `<span>Kanji</span><span class="cv-meta-sep">·</span><span>Carte Sacrée</span><span class="cv-meta-sep">·</span><span>Chapitre 2 requis</span>`;
    }
    if(descEl) descEl.textContent = 'Battez Renji au Chapitre 2 du Mode Histoire pour révéler cette carte.';
    if(powerBox){
      powerBox.innerHTML = `<b>Pouvoir :</b> Scellé jusqu’à la victoire contre le Gardien des Chiffres.`;
    }
    if(versoHint) versoHint.textContent = 'Chapitre 2 requis · Touchez la carte pour revenir au recto';
    return;
  }

  const rare = c.rarete || 'commune';
  const aff = AFFINITES[c.affinite];
  const batAff = AFFINITES[aff.bat];

  if(titleEl) titleEl.textContent = c.nom;
  if(metaEl){
    metaEl.innerHTML = `
      <span>${FAMILLES[c.famille]}</span>
      <span class="cv-meta-sep">·</span>
      <span>${CATS[c.categorie].nom}</span>
      <span class="cv-meta-sep">·</span>
      <span>${RARETES[rare].nom}</span>
      <span class="cv-meta-sep">·</span>
      <span>${aff.nom}</span>
    `;
  }
  if(descEl) descEl.textContent = c.description;

  if(powerBox){
    if(c.effet){
      powerBox.innerHTML = `<b>Effet :</b> ${c.effet.txt}`;
    } else {
      powerBox.innerHTML = `<b>Combat :</b> ATK ${c.atk} / DEF ${c.def} · ${aff.nom} bat ${batAff.nom} (×1.5)`;
    }
  }
  if(versoHint){
    versoHint.textContent = `${FAMILLES[c.famille]} · Touchez la carte pour revenir au recto`;
  }
}

function renderViewerCard(c, sealed){
  const stage = $('#cvStage');
  if(!stage) return;
  stage.innerHTML = '';
  const shell = buildCarte(c, { sealed });
  stage.appendChild(shell);
  carteVue = shell.querySelector('.carte');
  populateViewerInfo(c, sealed);
  syncViewerSide();
}

function stepViewer(delta){
  if(!visibleCards.length) return;
  viewerIdx = (viewerIdx + delta + visibleCards.length) % visibleCards.length;
  const c = visibleCards[viewerIdx];
  const sealed = Boolean(c.lockedUntilCh2 && !isImbuUnlocked());
  viewerFlipped = false;
  renderViewerCard(c, sealed);
  whoosh(.05);
  tap();
}

export function initCollection(){
  renderCollectionGrid();
  onProgressChange(() => renderCollectionGrid());

  document.querySelectorAll('.col-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const fam = btn.dataset.fam || 'all';
      btn.scrollIntoView({ behavior:'smooth', inline:'center', block:'nearest' });
      if(fam === activeFamFilter) return;
      activeFamFilter = fam;
      tap();
      renderCollectionGrid();
      const grid = $('#colGrid');
      if(grid) grid.scrollTop = 0;
    });
  });

  $('#colBack').addEventListener('click', closeCollection);
  $('#cvClose').addEventListener('click', closeViewer);

  const stage = $('#cvStage');
  let touchStartX = 0;
  let touchStartY = 0;
  let suppressStageClickUntil = 0;

  stage.addEventListener('touchstart', e => {
    if(e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive:true });

  stage.addEventListener('touchend', e => {
    if(!isViewerOpen() || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if(Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35){
      suppressStageClickUntil = Date.now() + 300;
      stepViewer(dx < 0 ? 1 : -1);
    }
  }, { passive:true });

  stage.addEventListener('click', () => {
    if(Date.now() < suppressStageClickUntil) return;
    setViewerFlipped(!viewerFlipped);
  });

  $('#cvFlipBtn')?.addEventListener('click', () => setViewerFlipped(!viewerFlipped));
  $('#cvPrevBtn')?.addEventListener('click', () => stepViewer(-1));
  $('#cvNextBtn')?.addEventListener('click', () => stepViewer(1));

  addEventListener('keydown', e => {
    if(!isViewerOpen()) return;
    if(e.key === 'ArrowLeft'){ e.preventDefault(); stepViewer(-1); }
    else if(e.key === 'ArrowRight'){ e.preventDefault(); stepViewer(1); }
    else if((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')){
      e.preventDefault();
      setViewerFlipped(!viewerFlipped);
    }
  });
}

export function openCollection(){
  renderCollectionGrid();
  const grid = $('#colGrid');
  if(grid) grid.scrollTop = 0;
  const s = $('#scr5');
  s.classList.remove('gone'); s.classList.add('live');
  whoosh(.08); tap();
  playMusicScene('collection');
}
export function closeCollection(){
  const s = $('#scr5');
  s.classList.add('gone'); s.classList.remove('live');
  tap();
  playMusicScene('menu');
}
export function isCollectionOpen(){ return !$('#scr5').classList.contains('gone'); }

/* ---------- visionneuse plein écran ---------- */
function openViewer(id, sealed = false){
  const idx = visibleCards.findIndex(item => item.id === id);
  const c = idx >= 0 ? visibleCards[idx] : getCardById(id);
  if(!c) return;
  viewerIdx = idx >= 0 ? idx : 0;
  viewerFlipped = false;
  renderViewerCard(c, sealed);
  const cv = $('#cardView');
  cv.classList.add('open');
  cv.setAttribute('aria-hidden', 'false');
  tap();
}
export function closeViewer(){
  const cv = $('#cardView');
  cv.classList.remove('open');
  cv.setAttribute('aria-hidden', 'true');
  tap();
}
export function isViewerOpen(){ return $('#cardView').classList.contains('open'); }
