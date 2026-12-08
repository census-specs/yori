/* ============================================================
   story.js — Mode Histoire YORI : Carte des Chapitres + Chapitres 1 & 2
   Diaporama manga noir/blanc/or animé style PowerPoint + texte progressif
   ============================================================ */
import { tap, tick, whoosh, bell, playMusicScene } from './audio.js';
import { getCardById, buildCarte } from './cards.js';
import { openStoryTutorialDuel, openStoryFreeDuel } from './duel.js';
import { getStoryProgress, markChapter1Done, markChapter2Done, markChapter3Done, onProgressChange } from './progression.js';

const $ = s => document.querySelector(s);

const IMG = {
  gods:      '/src/assets/images/story_ch1_gods_1796719903870.jpg',
  discovery: '/src/assets/images/story_ch1_discovery_1796719904360.jpg',
  chaos:     '/src/assets/images/story_ch1_chaos_1796719904276.jpg',
  naru:      '/src/assets/images/story_ch1_naru_1796719904472.jpg',
  pact:      '/src/assets/images/story_ch1_pact_1796719904441.jpg',
  ch2Temple: '/src/assets/images/story_ch2_temple_1796722820204.jpg',
  ch2Duel:   '/src/assets/images/story_ch2_duel_1796722820485.jpg',
  ch2Imbu:   '/src/assets/images/story_ch2_imbu_1796722821036.jpg'
};

const PORTRAITS = {
  naru:    '/src/assets/images/naru_fairy_portrait_1796719905090.jpg',
  yori:    '/src/assets/images/portrait_yori_1796637812433.jpg',
  renji:   '/src/assets/images/portrait_renji_human_1796640307788.jpg',
  hypatie: '/src/assets/images/portrait_hypatie_1796637813796.jpg'
};

const CHAPTERS = {
  1: {
    id: 1,
    kanji: '第一章',
    headerTitle: 'Chapitre 1 · L’Éveil du Pinceau',
    tag: 'Chapitre 1 · Tutoriel contre Naru',
    title: 'L’Éveil du Pinceau',
    thumb: IMG.pact,
    reward: 'Maîtrise de l’Encre',
    desc: 'Les Dieux font tomber un pinceau céleste sur Terre. Guide Yori aux côtés de la fée Naru et remporte un duel d’entraînement calculé étape par étape.',
    endTitle: 'Chapitre 1 Accompli',
    endSub: 'Tu as maîtrisé les bases de l’Encre et scellé ton pacte avec Naru. Le Pavillon du Boulier t’attend déjà.',
    intro: [
      {
        img: IMG.gods, crop: 'crop-gods', anim: 'anim-pan-down', flash: false,
        tag: 'Prologue · Au-dessus des nuées', speaker: 'narrateur', name: 'Narrateur', role: 'Légende des Cieux',
        text: "Un matin, par pur désœuvrement au sommet des cieux, les Dieux laissèrent tomber un pinceau divin sur la Terre pour voir ce qu'un mortel oserait en faire."
      },
      {
        img: IMG.discovery, crop: 'crop-discovery', anim: 'anim-ink-wipe', flash: true,
        tag: 'Sanctuaire d’Ombres', speaker: 'narrateur', name: 'Narrateur', role: 'L’Éveil',
        text: "Au pied d'un vieux torii, un jeune garçon nommé Yori ramassa l'objet lumineux. Dès qu'il traça un premier symbole dans la poussière, l'encre prit vie dans un éclat d'or."
      },
      {
        img: IMG.discovery, crop: 'crop-discovery', anim: 'anim-pan-right', flash: false,
        tag: 'Le Pouvoir du Trait', speaker: 'yori', name: 'Yori', role: 'Jeune Scribe',
        text: "Incroyable… Chaque chiffre, chaque lettre et chaque kanji que j'écris devient réel ! Si je crée mes propres cartes et que je dicte leurs ordres, je peux tout inventer !"
      },
      {
        img: IMG.chaos, crop: 'crop-chaos', anim: 'anim-chaos-shake', flash: true,
        tag: 'Fracture du Ciel', speaker: 'narrateur', name: 'Narrateur', role: 'Le Chaos',
        text: "Mais sans règles ni mesure, ses créatures échappèrent à son trait. Le ciel se fendit d'éclairs dorés, et des ombres déchaînées menacèrent d'engloutir le monde."
      },
      {
        img: IMG.naru, crop: 'crop-naru', anim: 'anim-ink-wipe', flash: true,
        tag: 'Clairière Nocturne', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: "Arrête de tracer à l'aveugle, Yori ! Un pouvoir sans loi ne sème que le chaos. Je suis Naru, née des étincelles de ce pinceau."
      },
      {
        img: IMG.naru, crop: 'crop-naru', anim: 'anim-ken-zoom', flash: false,
        tag: 'Le Pacte des Cartes', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: "Transforme ta magie en un véritable jeu de cartes tactique ! Si tu deviens assez fort pour défier et vaincre les Dieux, ils remonteront le temps et ramèneront la paix."
      },
      {
        img: IMG.pact, crop: 'crop-pact', anim: 'anim-ink-wipe', flash: false,
        tag: 'Autour du Feu', speaker: 'yori', name: 'Yori', role: 'Jeune Scribe',
        text: "Remonter le temps… pour effacer mon erreur ? Très bien, Naru ! Apprends-moi les lois du duel : je relèverai le défi des Dieux !"
      },
      {
        img: IMG.pact, crop: 'crop-pact', anim: 'anim-ken-zoom', flash: true,
        tag: 'Épreuve d’Entraînement', speaker: 'naru', name: 'Naru', role: 'Mentor',
        text: "Alors montre-moi ton encre ! Ce premier duel est entièrement calculé pour forger tes bases : Encre, Triangle des Affinités, Sceaux et Ascension. En garde !"
      }
    ],
    epilogue: [
      {
        img: IMG.pact, crop: 'crop-pact', anim: 'anim-ken-zoom', flash: true,
        tag: 'Fin de l’Entraînement', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: "Bravo, Yori ! Tu as su lire le Triangle des Affinités, manier les Sceaux d'Arène et accomplir ta première Ascension. Le pinceau répond enfin à ta volonté !"
      },
      {
        img: IMG.discovery, crop: 'crop-discovery', anim: 'anim-pan-right', flash: false,
        tag: 'Vers le Pavillon du Boulier', speaker: 'yori', name: 'Yori', role: 'Duelliste',
        text: "Ce n'est que le début. Partons vers le Pavillon du Boulier : j’ai entendu parler d’un gardien capable d’éveiller une carte qui parle aux Dieux !"
      }
    ]
  },

  2: {
    id: 2,
    kanji: '第二章',
    headerTitle: 'Chapitre 2 · Le Gardien des Chiffres',
    tag: 'Chapitre 2 · Duel Libre contre Renji',
    title: 'Le Gardien des Chiffres',
    thumb: IMG.ch2Temple,
    reward: 'Récompense : Carte Sacrée Imbu',
    desc: 'Au Pavillon du Boulier, Renji commande les Chiffres échappés de ton pinceau. Bats-le dans un vrai duel tactique libre pour obtenir Imbu, la carte permettant de parler aux Dieux.',
    endTitle: 'Chapitre 2 Accompli',
    endSub: 'Renji s’incline devant la maîtrise de ton pinceau. Le Sceau Sacré Imbu répond désormais à ton appel dans tous tes duels !',
    intro: [
      {
        img: IMG.pact, crop: 'crop-pact', anim: 'anim-pan-right', flash: false,
        tag: 'Route du Boulier', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: "Nos premiers éclats d’encre se sont rassemblés au Pavillon du Boulier. Un jeune maître nommé Renji garde un sceau légendaire capable d’adresser la parole aux Dieux."
      },
      {
        img: IMG.ch2Temple, crop: 'crop-ch2-temple', anim: 'anim-ink-wipe', flash: true,
        tag: 'Pavillon du Boulier', speaker: 'narrateur', name: 'Narrateur', role: 'Rencontre',
        text: "Sous des lanternes d’or, Renji fait claquer les billes d’un boulier millénaire. Autour de son deck brillent les chiffres arrachés à l’encre de Yori."
      },
      {
        img: IMG.ch2Temple, crop: 'crop-ch2-temple', anim: 'anim-ken-zoom', flash: false,
        tag: 'Le Gardien des Chiffres', speaker: 'renji', name: 'Renji', role: 'Gardien des Chiffres',
        text: "Ainsi c’est toi, Yori… Ton pinceau a semé le chaos jusque dans cette vallée, et tu voudrais que je te remette le talisman qui parle aux Dieux ?"
      },
      {
        img: IMG.ch2Duel, crop: 'crop-ch2-duel', anim: 'anim-chaos-shake', flash: true,
        tag: 'L’Épreuve Libre', speaker: 'yori', name: 'Yori', role: 'Jeune Scribe',
        text: "Je ne fuirai pas mon erreur ! J’affronterai les Dieux pour ramener la paix. Dis-moi ce qu’il faut faire pour mériter ce sceau !"
      },
      {
        img: IMG.ch2Duel, crop: 'crop-ch2-duel', anim: 'anim-pan-right', flash: false,
        tag: 'Duel sans Filet', speaker: 'renji', name: 'Renji', role: 'Gardien des Chiffres',
        text: "Pas d’entraînement guidé cette fois ! Prouve-moi ta valeur face à mon deck des Chiffres dans un véritable duel libre. Si tu gagnes, le Sceau Imbu sera tien !"
      }
    ],
    epilogue: [
      {
        img: IMG.ch2Duel, crop: 'crop-ch2-duel', anim: 'anim-ken-zoom', flash: false,
        tag: 'Victoire du Scribe', speaker: 'renji', name: 'Renji', role: 'Gardien des Chiffres',
        text: "Extraordinaire… Tu as lu chacune de mes combinaisons et brisé mes Chiffres à la loyale. Ton pinceau obéit désormais à ton cœur."
      },
      {
        img: IMG.ch2Imbu, crop: 'crop-ch2-imbu', anim: 'anim-ink-wipe', flash: true,
        tag: 'Le Sceau Sacré Imbu', speaker: 'renji', name: 'Renji', role: 'Gardien des Chiffres',
        text: "Comme promis, reçois cette carte sacrée : « Imbu, Sceau Divin ». Quand tu l’invoques, ta voix traverse les cieux pour parler aux Dieux et ranimer tous tes alliés !"
      },
      {
        img: IMG.ch2Imbu, crop: 'crop-ch2-imbu', anim: 'anim-ken-zoom', flash: false,
        tag: 'Nouveau Pouvoir Éveillé', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: "Imbu vient de rejoindre ton deck en Duel et en Défi du Scribe, et son vrai visage est révélé dans ta Collection ! Bientôt, nous ouvrirons la porte des Dieux !"
      }
    ]
  },

  3: {
    id: 3,
    kanji: '第三章',
    headerTitle: 'Chapitre 3 — Voix vers les Dieux',
    tag: 'Chapitre 3 · Duel Libre contre Hypatie',
    title: 'Voix vers les Dieux',
    thumb: IMG.ch2Imbu,
    reward: 'Récompense : Ω — La Fin de Tout',
    desc: 'Le Sceau Imbu réveille un sanctuaire ancien. Bats Hypatie, l’Oracle des Nombres, pour porter ta voix jusqu’aux Dieux et obtenir la carte Oméga.',
    endTitle: 'Chapitre 3 Accompli',
    endSub: 'Ta voix résonne désormais jusqu’aux cieux ! Hypatie s’incline devant ton pinceau, et la carte Ω « La Fin de Tout » s’ajoute à ta gloire.',
    intro: [
      {
        img: IMG.gods, crop: 'crop-gods', anim: 'anim-pan-down', flash: false,
        tag: 'L’Éveil du Sceau', speaker: 'narrateur', name: 'Narrateur', role: 'Légende des Cieux',
        text: 'Porté par la lumière d’Imbu, le pinceau de Yori trace dans les nuées les premières runes d’une prière ancienne. Au-dessus des nuages, les Dieux s’éveillent à ce murmure.'
      },
      {
        img: IMG.ch2Imbu, crop: 'crop-ch2-imbu', anim: 'anim-ink-wipe', flash: true,
        tag: 'Résonance Sacrée', speaker: 'yori', name: 'Yori', role: 'Jeune Scribe',
        text: 'Le Sceau Imbu vibre entre mes doigts… Chaque mot que j’y grave s’envole comme une flèche d’or vers le sommet des cieux !'
      },
      {
        img: IMG.ch2Temple, crop: 'crop-ch2-temple', anim: 'anim-pan-right', flash: false,
        tag: 'Le Sanctuaire Éveillé', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: 'Prends garde, Yori ! Une gardienne céleste garde l’accès aux Dieux. Hypatie, l’Oracle des Nombres, mesure chaque âme avant de laisser passer une voix.'
      },
      {
        img: IMG.ch2Duel, crop: 'crop-ch2-duel', anim: 'anim-chaos-shake', flash: true,
        tag: 'L’Oracle aux Aguets', speaker: 'hypatie', name: 'Hypatie', role: 'Oracle des Nombres',
        text: 'Un mortel ose s’adresser aux Dieux ? Prouve-moi que ton esprit peut embrasser l’Infini et mes chiffres sacrés. En garde !'
      },
      {
        img: IMG.gods, crop: 'crop-gods', anim: 'anim-ken-zoom', flash: false,
        tag: 'La Voix S’Élève', speaker: 'yori', name: 'Yori', role: 'Duelliste',
        text: 'Pour réparer mon erreur et restaurer la paix, aucune équation ne m’arrêtera ! Que ce duel porte ma voix jusqu’aux Dieux !'
      }
    ],
    epilogue: [
      {
        img: IMG.ch2Duel, crop: 'crop-ch2-duel', anim: 'anim-ink-wipe', flash: true,
        tag: 'La Voix entendue', speaker: 'hypatie', name: 'Hypatie', role: 'Oracle des Nombres',
        text: 'Remarquable… Tu as su résoudre l’énigme de l’Infini. Les cieux s’ouvrent devant ton pinceau : porte cette carte divine, « La Fin de Tout ».'
      },
      {
        img: IMG.naru, crop: 'crop-naru', anim: 'anim-ken-zoom', flash: false,
        tag: 'Au Seuil des Cieux', speaker: 'naru', name: 'Naru', role: 'Fée du Pinceau',
        text: 'Ta voix résonne maintenant parmi les Dieux, Yori ! Prépare ton deck pour l’ultime épreuve qui nous attend au sommet.'
      }
    ]
  }
};

const state = {
  open: false,
  view: 'map',      // 'map' | 'slides'
  selectedMapCh: 2, // chapitre sélectionné sur la carte
  chapterId: 1,
  mode: 'intro',    // 'intro' | 'epilogue'
  slides: CHAPTERS[1].intro,
  idx: 0,
  typing: false,
  typedFull: '',
  charPos: 0,
  auto: false,
  typeTimer: null,
  autoTimer: null,
  autoTickTimer: null
};

function clearTimers(){
  if(state.typeTimer){ clearInterval(state.typeTimer); state.typeTimer = null; }
  if(state.autoTimer){ clearTimeout(state.autoTimer); state.autoTimer = null; }
  if(state.autoTickTimer){ clearInterval(state.autoTickTimer); state.autoTickTimer = null; }
  const bar = $('#storyAutoBar');
  if(bar) bar.style.width = '0%';
}

function renderSpeakerPic(speaker){
  const box = $('#storySpeakerPic');
  if(!box) return;
  if(speaker === 'naru'){
    box.innerHTML = `<img src="${PORTRAITS.naru}" alt="Naru">`;
  } else if(speaker === 'yori'){
    box.innerHTML = `<img src="${PORTRAITS.yori}" alt="Yori">`;
  } else if(speaker === 'renji'){
    box.innerHTML = `<img src="${PORTRAITS.renji}" alt="Renji">`;
  } else if(speaker === 'hypatie'){
    box.innerHTML = `<img src="${PORTRAITS.hypatie}" alt="Hypatie">`;
  } else {
    box.innerHTML = `<span class="story-narrator-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 3.5l2 2-9.5 9.5-2-2 9.5-9.5z" fill="currentColor"/><path d="M9 13l-3.5 3.5c-.9.9-1.1 2.4-.5 3.5 1.1.6 2.6.4 3.5-.5L12 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  }
}

/* ---------- Carte des Chapitres ---------- */
function syncMapUi(){
  const prog = getStoryProgress();
  const ch3Unlocked = Boolean(prog.ch2Done);
  if(!ch3Unlocked && state.selectedMapCh === 3){
    state.selectedMapCh = prog.ch1Done ? 2 : 1;
  }

  const statusEl = $('#storyMapImbuStatus');
  if(statusEl){
    statusEl.textContent = prog.imbuUnlocked ? 'Imbu : Actif dans le Deck' : 'Imbu : Scellé';
  }

  const ch1Node = document.querySelector('.map-node[data-ch="1"]');
  const ch2Node = document.querySelector('.map-node[data-ch="2"]');
  const ch3Node = document.querySelector('.map-node[data-ch="3"]');
  const path23 = $('#mapPath23');

  if(ch1Node){
    ch1Node.classList.toggle('is-done', prog.ch1Done);
    ch1Node.classList.toggle('is-selected', state.selectedMapCh === 1);
    const st1 = $('#mapStateCh1');
    if(st1) st1.textContent = prog.ch1Done ? 'Accompli' : 'Disponible';
  }
  if(ch2Node){
    ch2Node.classList.toggle('is-done', prog.ch2Done);
    ch2Node.classList.toggle('is-selected', state.selectedMapCh === 2);
    const st2 = $('#mapStateCh2');
    if(st2) st2.textContent = prog.ch2Done ? 'Accompli' : (prog.ch1Done ? 'Suivant' : 'Nouveau');
  }
  if(ch3Node){
    ch3Node.classList.toggle('is-locked', !ch3Unlocked);
    ch3Node.setAttribute('aria-disabled', ch3Unlocked ? 'false' : 'true');
    ch3Node.classList.toggle('is-done', prog.ch3Done);
    ch3Node.classList.toggle('is-selected', ch3Unlocked && state.selectedMapCh === 3);
    const st3 = $('#mapStateCh3');
    if(st3) st3.textContent = prog.ch3Done ? 'Accompli' : (ch3Unlocked ? 'Suivant' : 'Scellé');
  }
  if(path23){
    path23.classList.toggle('map-link-locked', !ch3Unlocked);
    path23.classList.toggle('map-link-glow', ch3Unlocked);
  }

  const ch = CHAPTERS[state.selectedMapCh] || CHAPTERS[1];
  const imgEl = $('#mapDetailImg');
  if(imgEl){ imgEl.src = ch.thumb; imgEl.alt = ch.title; }
  $('#mapDetailTag').textContent = ch.tag;
  $('#mapDetailReward').textContent = ch.reward || '';
  $('#mapDetailTitle').textContent = ch.title;
  $('#mapDetailDesc').textContent = ch.desc;
  $('#storyMapPlayLbl').textContent = `Lancer le Chapitre ${ch.id}`;
}

function showMapView(){
  clearTimers();
  closeEndCard();
  state.view = 'map';
  $('#storyMapView')?.classList.remove('hidden');
  $('#storySlidesView')?.classList.add('hidden');
  syncMapUi();
}

function showSlidesView(){
  state.view = 'slides';
  $('#storyMapView')?.classList.add('hidden');
  $('#storySlidesView')?.classList.remove('hidden');
}

/* ---------- Contrôles du Diaporama ---------- */
function updateButtons(){
  const nextLbl = $('#storyNextLabel');
  const isLast = state.idx >= state.slides.length - 1;
  if(nextLbl){
    if(state.typing){
      nextLbl.textContent = 'Compléter';
    } else if(isLast){
      nextLbl.textContent = state.mode === 'intro' ? 'Lancer le Duel' : 'Terminer';
    } else {
      nextLbl.textContent = 'Suivant';
    }
  }
  const autoBtn = $('#storyAutoBtn');
  if(autoBtn) autoBtn.classList.toggle('active', state.auto);
  const skipBtn = $('#storySkipBtn');
  if(skipBtn){
    skipBtn.textContent = state.mode === 'intro' ? 'Passer au Duel' : 'Passer';
  }
}

function scheduleAutoAdvance(){
  if(!state.auto || state.typing || !state.open || state.view !== 'slides') return;
  const delay = 2600;
  const started = performance.now();
  const bar = $('#storyAutoBar');
  if(state.autoTickTimer) clearInterval(state.autoTickTimer);
  state.autoTickTimer = setInterval(() => {
    const pct = Math.min(100, ((performance.now() - started) / delay) * 100);
    if(bar) bar.style.width = pct + '%';
  }, 60);
  state.autoTimer = setTimeout(() => {
    clearTimers();
    advanceSlide();
  }, delay);
}

function finishTypingInstant(){
  if(!state.typing) return;
  clearTimers();
  state.typing = false;
  $('#storyText').textContent = state.typedFull;
  $('#storyCursor')?.classList.add('done');
  updateButtons();
  scheduleAutoAdvance();
}

function showSlide(index){
  clearTimers();
  state.idx = index;
  const s = state.slides[index];
  if(!s) return;

  const prefix = state.mode === 'epilogue' ? 'Épilogue · ' : '';
  $('#storyCounter').textContent = `${prefix}${index + 1} / ${state.slides.length}`;
  $('#storySceneTag').textContent = s.tag;
  $('#storySpeakerName').textContent = s.name;
  $('#storySpeakerRole').textContent = s.role;
  renderSpeakerPic(s.speaker);

  const frame = $('#storyPanelFrame');
  const oldImg = $('#storyPanelImg');
  if(frame && oldImg){
    const fresh = document.createElement('img');
    fresh.id = 'storyPanelImg';
    fresh.className = `story-panel-img ${s.crop} ${s.anim}`;
    fresh.src = s.img;
    fresh.alt = s.tag;
    oldImg.replaceWith(fresh);
  }

  const flashEl = $('#storyGoldFlash');
  if(flashEl){
    flashEl.classList.remove('fire');
    if(s.flash){
      void flashEl.offsetWidth;
      flashEl.classList.add('fire');
    }
  }

  const txtEl = $('#storyText');
  const curEl = $('#storyCursor');
  txtEl.textContent = '';
  curEl?.classList.remove('done');
  state.typing = true;
  state.typedFull = s.text;
  state.charPos = 0;
  updateButtons();

  state.typeTimer = setInterval(() => {
    if(!state.open || state.view !== 'slides'){ clearTimers(); return; }
    state.charPos += 1;
    txtEl.textContent = state.typedFull.slice(0, state.charPos);
    if(state.charPos % 4 === 1) tick();
    if(state.charPos >= state.typedFull.length){
      finishTypingInstant();
    }
  }, 24);
}

function launchChapterDuel(){
  clearTimers();
  const chId = state.chapterId;
  state.open = false;
  const scr = $('#scr7');
  scr.classList.add('gone');
  scr.classList.remove('live');

  if(chId === 1){
    openStoryTutorialDuel(() => {
      openStoryEpilogue(1);
    }, () => {
      openStoryMap(1);
    });
  } else if(chId === 3){
    openStoryFreeDuel('hypatie', {
      pauseSub: 'Chapitre 3 — Duel Libre contre Hypatie',
      winTitle: 'Hypatie Vaincue !',
      winDesc: 'Tu as triomphé de l’Oracle des Nombres dans un duel libre. Ta voix porte désormais jusqu’aux Dieux !',
      winBtnLabel: 'Réveiller la Voix'
    }, () => {
      openStoryEpilogue(3);
    }, () => {
      openStoryMap(3);
    });
  } else {
    openStoryFreeDuel('renji', {
      pauseSub: 'Chapitre 2 — Duel Libre contre Renji',
      winTitle: 'Renji Vaincu !',
      winDesc: 'Tu as remporté ce duel libre face au Gardien des Chiffres. Il est prêt à te remettre le Sceau Sacré Imbu !',
      winBtnLabel: 'Recevoir le Sceau Imbu'
    }, () => {
      openStoryEpilogue(2);
    }, () => {
      openStoryMap(2);
    });
  }
}

function openEndCard(){
  clearTimers();
  const chId = state.chapterId;
  const ch = CHAPTERS[chId] || CHAPTERS[1];

  if(chId === 1) markChapter1Done();
  else if(chId === 2) markChapter2Done();
  else if(chId === 3) markChapter3Done();

  $('#storyEndKanji').textContent = ch.kanji;
  $('#storyEndTitle').textContent = ch.endTitle;
  $('#storyEndSub').textContent = ch.endSub;

  const rewardBox = $('#storyEndRewardBox');
  const rewardPreview = $('#storyEndCardPreview');
  if(rewardBox && rewardPreview){
    const badgeEl = rewardBox.querySelector('.story-reward-badge');
    const titleEl = rewardBox.querySelector('.story-end-reward-info b');
    const smallEl = rewardBox.querySelector('.story-end-reward-info small');

    if(chId === 2){
      rewardPreview.innerHTML = '';
      const imbu = getCardById('s-imbu');
      if(imbu) rewardPreview.appendChild(buildCarte(imbu));
      if(badgeEl) badgeEl.textContent = 'Carte Sacrée Débloquée';
      if(titleEl) titleEl.textContent = 'Imbu, Sceau Divin';
      if(smallEl) smallEl.textContent = 'Ajoutée automatiquement à votre Deck (Duel & Défi) et révélée dans la Collection.';
      rewardBox.classList.remove('hidden');
    } else if(chId === 3){
      rewardPreview.innerHTML = '';
      const omega = getCardById('gOM');
      if(omega) rewardPreview.appendChild(buildCarte(omega));
      if(badgeEl) badgeEl.textContent = 'Carte Divine Révélée';
      if(titleEl) titleEl.textContent = 'Ω — La Fin de Tout';
      if(smallEl) smallEl.textContent = 'Récompense du Chapitre 3 : la carte Oméga « La Fin de Tout » couronne ta victoire face à Hypatie.';
      rewardBox.classList.remove('hidden');
    } else {
      rewardBox.classList.add('hidden');
      rewardPreview.innerHTML = '';
    }
  }

  const nextChBtn = $('#storyNextChBtn');
  if(nextChBtn){
    nextChBtn.classList.toggle('hidden', chId !== 1);
  }

  const ov = $('#storyEndOverlay');
  if(ov){
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    bell();
  }
}

function closeEndCard(){
  const ov = $('#storyEndOverlay');
  if(ov){
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
  }
}

function advanceSlide(){
  if(state.view !== 'slides') return;
  if(state.typing){
    finishTypingInstant();
    return;
  }
  if(state.idx < state.slides.length - 1){
    whoosh(.07);
    showSlide(state.idx + 1);
  } else if(state.mode === 'intro'){
    tap();
    launchChapterDuel();
  } else {
    tap();
    openEndCard();
  }
}

export function openStoryMap(focusChapterId){
  const prog = getStoryProgress();
  const defaultCh = (prog.ch2Done && !prog.ch3Done) ? 3 : (prog.ch1Done && !prog.ch2Done ? 2 : 1);
  const canFocus = focusChapterId && (focusChapterId !== 3 || prog.ch2Done);
  state.selectedMapCh = canFocus ? focusChapterId : defaultCh;
  state.open = true;
  showMapView();
  const scr = $('#scr7');
  scr.classList.remove('gone');
  scr.classList.add('live');
  whoosh(.09);
  tap();
  playMusicScene('story');
}

export function openStoryChapter(chapterId = 1){
  if(chapterId === 3 && !getStoryProgress().ch2Done) return;
  const ch = CHAPTERS[chapterId] || CHAPTERS[1];
  state.open = true;
  state.chapterId = ch.id;
  state.mode = 'intro';
  state.slides = ch.intro;
  state.auto = false;
  $('#storyHeaderKanji').textContent = ch.kanji;
  $('#storyChapterTitle').textContent = ch.headerTitle;
  closeEndCard();
  showSlidesView();
  const scr = $('#scr7');
  scr.classList.remove('gone');
  scr.classList.add('live');
  whoosh(.09);
  tap();
  playMusicScene('story');
  showSlide(0);
}

export function openStoryChapter1(){
  openStoryChapter(1);
}

export function openStoryEpilogue(chapterId = 1){
  const ch = CHAPTERS[chapterId] || CHAPTERS[1];
  state.open = true;
  state.chapterId = ch.id;
  state.mode = 'epilogue';
  state.slides = ch.epilogue;
  state.auto = false;
  $('#storyHeaderKanji').textContent = ch.kanji;
  $('#storyChapterTitle').textContent = ch.headerTitle;
  closeEndCard();
  showSlidesView();
  const scr = $('#scr7');
  scr.classList.remove('gone');
  scr.classList.add('live');
  whoosh(.09);
  playMusicScene('story');
  showSlide(0);
}

export function closeStory(){
  clearTimers();
  closeEndCard();
  state.open = false;
  const scr = $('#scr7');
  scr.classList.add('gone');
  scr.classList.remove('live');
  tap();
  playMusicScene('menu');
}

export function isStoryOpen(){
  return state.open;
}

export function initStory(){
  $('#storyMapBackBtn')?.addEventListener('click', closeStory);
  document.querySelectorAll('.map-node[data-ch]').forEach(btn => {
    btn.addEventListener('click', () => {
      const chId = Number(btn.dataset.ch);
      if(!CHAPTERS[chId]) return;
      if(chId === 3 && !getStoryProgress().ch2Done) return;
      state.selectedMapCh = chId;
      tap();
      syncMapUi();
    });
  });
  $('#storyMapPlayBtn')?.addEventListener('click', () => {
    openStoryChapter(state.selectedMapCh);
  });

  $('#storyBackBtn')?.addEventListener('click', () => {
    tap();
    showMapView();
  });

  $('#storyNextBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    advanceSlide();
  });

  $('#storyAutoBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    state.auto = !state.auto;
    tap();
    updateButtons();
    if(state.auto && !state.typing){
      scheduleAutoAdvance();
    } else if(!state.auto){
      if(state.autoTimer){ clearTimeout(state.autoTimer); state.autoTimer = null; }
      if(state.autoTickTimer){ clearInterval(state.autoTickTimer); state.autoTickTimer = null; }
      const bar = $('#storyAutoBar');
      if(bar) bar.style.width = '0%';
    }
  });

  $('#storySkipBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    tap();
    if(state.mode === 'intro') launchChapterDuel();
    else openEndCard();
  });

  $('#storyDialogueBox')?.addEventListener('click', () => {
    advanceSlide();
  });

  $('#storyReplayBtn')?.addEventListener('click', () => {
    openStoryChapter(state.chapterId);
  });

  $('#storyNextChBtn')?.addEventListener('click', () => {
    openStoryChapter(2);
  });

  $('#storyEndMapBtn')?.addEventListener('click', () => {
    tap();
    openStoryMap(state.chapterId === 1 ? 2 : 3);
  });

  $('#storyEndMenuBtn')?.addEventListener('click', () => {
    closeStory();
  });

  onProgressChange(() => {
    if(state.open && state.view === 'map') syncMapUi();
  });

  addEventListener('keydown', e => {
    if(!state.open || state.view !== 'slides') return;
    if($('#storyEndOverlay')?.classList.contains('open')) return;
    if(e.key === 'Enter' || e.key === ' '){
      e.preventDefault();
      advanceSlide();
    }
  });
}
