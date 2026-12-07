/* ============================================================
   main.js — point d'entrée du jeu (orchestration)
   ============================================================ */
import { initAudio } from './audio.js';
import { initParticles } from './particles.js';
import { initScreens } from './screens.js';
import { initCollection } from './cards.js';
import { initDuel } from './duel.js';

// déblocage de l'audio au premier geste + blocage du scroll mobile
document.addEventListener('pointerdown', initAudio, { once:true });
document.addEventListener('touchmove', e => {
  if(!e.target.closest || !e.target.closest('.col-grid, .c-v-text')) e.preventDefault();
}, { passive:false });

initParticles();
initCollection();
initDuel();
initScreens();
