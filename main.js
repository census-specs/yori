/* ============================================================
   main.js — point d'entrée du jeu (orchestration)
   ============================================================ */
import { initAudio } from './audio.js';
import { initParticles } from './particles.js';
import { initScreens } from './screens.js';
import { initCollection } from './cards.js';

// déblocage de l'audio au premier geste + blocage du scroll mobile
document.addEventListener('pointerdown', initAudio, { once:true });
document.addEventListener('touchmove', e => e.preventDefault(), { passive:false });

initParticles();
initCollection();
initScreens();
