/* ============================================================
   main.js — point d'entrée du jeu (orchestration)
   ============================================================ */
import { initAudio } from './audio.js';
import { initParticles } from './particles.js';
import { initScreens } from './screens.js';
import { initCollection } from './cards.js';
import { initDuel } from './duel.js';
import { initStory } from './story.js';
import { initPWA } from './pwa.js';

// déblocage de l'audio au premier geste + blocage du scroll mobile
document.addEventListener('pointerdown', initAudio, { once:true });
document.addEventListener('touchmove', e => {
  if(!e.target.closest || !e.target.closest('.col-grid, .c-v-text, .gy-grid, .inspector-toast')) e.preventDefault();
}, { passive:false });

initParticles();
initCollection();
initDuel();
initStory();
initScreens();
initPWA();
