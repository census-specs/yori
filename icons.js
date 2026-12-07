/* ============================================================
   icons.js — Icônes SVG unifiées & 4 portraits SVG d'adversaires
   Pierre Valdeze × Qwen Studio
   ============================================================ */

const SVG_ICONS = {
  force: `<svg class="svg-ic ic-force" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19L19 5M14 5h5v5M19 19L5 5M10 5H5v5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M4 16l4 4M20 16l-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  vitesse: `<svg class="svg-ic ic-vitesse" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L4.5 13.5h6.5L9.5 22l10-12h-6.5L13.5 2z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
  strategie: `<svg class="svg-ic ic-strategie" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`,
  atk: `<svg class="svg-ic ic-atk" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 3.5l2 2-9.5 9.5-2-2 9.5-9.5z" fill="currentColor"/><path d="M7 13l4 4M5.5 18.5l2.5-2.5M4 20l1.5-1.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  def: `<svg class="svg-ic ic-def" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.8-7.5 10.2C7.7 20.3 4.5 16.3 4.5 11.5V6L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6.5v11.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".65"/></svg>`,
  power: `<svg class="svg-ic ic-power" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.1 6.4 6.4 2.1-6.4 2.1-2.1 6.4-2.1-6.4-6.4-2.1 6.4-2.1L12 2.5z" fill="currentColor"/></svg>`,
  star: `<svg class="svg-ic ic-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.8 5.8 6.4.9-4.6 4.5 1.1 6.4L12 17.1l-5.7 3.1 1.1-6.4-4.6-4.5 6.4-.9L12 2.6z" fill="currentColor"/></svg>`,
  event: `<svg class="svg-ic ic-event" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  deck: `<svg class="svg-ic ic-deck" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="12" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M4 7v11a2 2 0 0 0 2 2h9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  graveyard: `<svg class="svg-ic ic-gy" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 20v-9a5.5 5.5 0 0 1 11 0v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 20h16M12 8.5v5M9.8 10.7h4.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  search: `<svg class="svg-ic ic-search" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M15.2 15.2L20 20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  swap: `<svg class="svg-ic ic-swap" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trap: `<svg class="svg-ic ic-trap" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  play: `<svg class="svg-ic ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.2v13.6L18.5 12 7 5.2z" fill="currentColor"/></svg>`,
  back: `<svg class="svg-ic ic-back" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pause: `<svg class="svg-ic ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor"/><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor"/></svg>`,
  restart: `<svg class="svg-ic ic-restart" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 4.5V9H9" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg class="svg-ic ic-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>`,
  arrow_right: `<svg class="svg-ic ic-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  flame: `<svg class="svg-ic ic-flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5C15.5 7 18.5 9.8 18.5 14a6.5 6.5 0 1 1-13 0c0-3.3 2.1-5.8 3.6-7.6.2 2 1.5 3.1 2.4 3.5-.5-2.3-.2-5 .9-7.4z" fill="currentColor"/></svg>`,
  terrain: `<svg class="svg-ic ic-terrain" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 6-8 12L4 9l8-6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 10.5L12 7l3.5 3.5L12 16l-3.5-5.5z" fill="currentColor" opacity=".7"/></svg>`,
  ascension: `<svg class="svg-ic ic-ascension" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l6.5 7h-4v7h-5v-7h-4L12 3z" fill="currentColor"/><path d="M6 20h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  brulure: `<svg class="svg-ic ic-brulure" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5C15.5 7 18.5 9.8 18.5 14a6.5 6.5 0 1 1-13 0c0-3.3 2.1-5.8 3.6-7.6.2 2 1.5 3.1 2.4 3.5-.5-2.3-.2-5 .9-7.4z" fill="currentColor"/></svg>`,
  entrave: `<svg class="svg-ic ic-entrave" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a3.5 3.5 0 0 1-5 0 3.5 3.5 0 0 1 0-5l3-3a3.5 3.5 0 0 1 5 5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M14 10a3.5 3.5 0 0 1 5 0 3.5 3.5 0 0 1 0 5l-3 3a3.5 3.5 0 0 1-5-5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  sceau: `<svg class="svg-ic ic-sceau" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.5 6.5l11 11" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  regen: `<svg class="svg-ic ic-regen" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  shifumi_pierre: `<svg class="svg-ic ic-shi" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M18 30v-6a4 4 0 0 1 8 0v4m0-6a4 4 0 0 1 8 0v6m0-5a4 4 0 0 1 8 0v6m0-3a4 4 0 0 1 7 2v12c0 9-6.5 15-16 15H29c-8.5 0-14-5.5-14-14v-8a4 4 0 0 1 3-3.8" fill="rgba(229,185,92,.14)" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 36c4-3 12-3 16 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  shifumi_feuille: `<svg class="svg-ic ic-shi" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M16 34V18a3.2 3.2 0 0 1 6.4 0v12m0-15a3.2 3.2 0 0 1 6.4 0v14m0-17a3.2 3.2 0 0 1 6.4 0v16m0-12a3.2 3.2 0 0 1 6.4 0v17l3.5-4.5a3.2 3.2 0 0 1 5.2 3.8l-6 11.5C41.8 51.2 37 55 31 55h-2c-8 0-13-5.8-13-14V34z" fill="rgba(229,185,92,.14)" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  shifumi_ciseaux: `<svg class="svg-ic ic-shi" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M22 34L17 12a3.4 3.4 0 0 1 6.6-1.5L29 31m1-1l5-19a3.4 3.4 0 0 1 6.6 1.7L36 33" fill="rgba(229,185,92,.14)" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M17 34v8c0 8 5.5 13 13 13h4c7.5 0 13-5 13-13v-7a3.5 3.5 0 0 0-7 0v2m-7-4a3.5 3.5 0 0 1 7 0" fill="rgba(229,185,92,.14)" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 38c3.5-2.5 8.5-2.5 11.5.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  </svg>`
};

export function svgIcon(name, cls = ''){
  const raw = SVG_ICONS[name] || SVG_ICONS.power;
  return cls ? raw.replace('class="svg-ic', `class="svg-ic ${cls}`) : raw;
}

/* ---------- 4 Portraits SVG (style sumi-e & anime japonais) ---------- */
export const SVG_PORTRAITS = {
  renji: `<svg class="opp-svg-portrait" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Renji">
    <defs>
      <radialGradient id="prRenjiBg" cx="50%" cy="38%" r="65%">
        <stop offset="0%" stop-color="#3b2610"/><stop offset="60%" stop-color="#17121b"/><stop offset="100%" stop-color="#090a0f"/>
      </radialGradient>
      <linearGradient id="prRenjiRobe" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#92400e"/><stop offset="100%" stop-color="#1e1b2e"/>
      </linearGradient>
    </defs>
    <rect width="300" height="400" fill="url(#prRenjiBg)"/>
    <circle cx="150" cy="145" r="92" fill="none" stroke="#f59e0b" stroke-opacity=".28" stroke-width="2" stroke-dasharray="10 6"/>
    <text x="150" y="128" text-anchor="middle" font-size="130" fill="#fbbf24" fill-opacity=".09" font-family="serif">数</text>
    <!-- épaules / kimono -->
    <path d="M30 400 L72 268 Q150 240 228 268 L270 400 Z" fill="url(#prRenjiRobe)" stroke="#fbbf24" stroke-opacity=".45" stroke-width="2"/>
    <path d="M108 262 L150 345 L192 262" fill="none" stroke="#fde68a" stroke-width="4" stroke-opacity=".8"/>
    <path d="M126 254 L150 290 L174 254" fill="#0f172a"/>
    <!-- boulier & perles -->
    <g stroke="#fde68a" stroke-width="2" fill="#d97706">
      <line x1="56" y1="322" x2="112" y2="310"/>
      <circle cx="70" cy="319" r="5.5"/><circle cx="85" cy="316" r="5.5"/><circle cx="100" cy="313" r="5.5"/>
    </g>
    <!-- cou & tête -->
    <path d="M132 214 h36 v46 h-36 z" fill="#f3cfa4"/>
    <path d="M104 138 c0-40 92-40 92 0 v46 c0 30-21 52-46 52 s-46-22-46-52 z" fill="#f7d7b0" stroke="#1e1b2e" stroke-width="2.5"/>
    <!-- cheveux ébouriffés -->
    <path d="M92 142 c-4-44 26-78 58-78 s64 32 58 76 c-8-22-20-34-34-36 l-10 18 -14-18 -16 20 -12-18 c-12 8-22 20-30 36z" fill="#181826"/>
    <!-- bandeau -->
    <path d="M101 116 Q150 105 199 116 L197 132 Q150 122 103 132 Z" fill="#b45309" stroke="#fde047" stroke-width="1.5"/>
    <circle cx="150" cy="121" r="7" fill="#fde047"/>
    <!-- yeux vifs -->
    <path d="M118 156 q12-7 22 0" fill="none" stroke="#181826" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M160 156 q10-7 22 0" fill="none" stroke="#181826" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="130" cy="160" r="4" fill="#451a03"/>
    <circle cx="170" cy="160" r="4" fill="#451a03"/>
    <path d="M138 192 q12 9 24 0" fill="none" stroke="#92400e" stroke-width="2.6" stroke-linecap="round"/>
    <!-- pinceau d'encre -->
    <path d="M214 235 L252 175" stroke="#fde68a" stroke-width="5" stroke-linecap="round"/>
    <path d="M252 175 Q262 158 258 148 Q245 156 244 171 Z" fill="#111827" stroke="#fbbf24" stroke-width="1.5"/>
  </svg>`,

  sora: `<svg class="opp-svg-portrait" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sora">
    <defs>
      <radialGradient id="prSoraBg" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#0c3659"/><stop offset="62%" stop-color="#0b1528"/><stop offset="100%" stop-color="#070a12"/>
      </radialGradient>
    </defs>
    <rect width="300" height="400" fill="url(#prSoraBg)"/>
    <!-- bourrasques de vent -->
    <path d="M10 120 Q95 75 180 112 T295 90" fill="none" stroke="#38bdf8" stroke-opacity=".35" stroke-width="3"/>
    <path d="M5 210 Q110 175 200 215 T295 190" fill="none" stroke="#7dd3fc" stroke-opacity=".25" stroke-width="2"/>
    <text x="150" y="135" text-anchor="middle" font-size="130" fill="#7dd3fc" fill-opacity=".1" font-family="serif">疾</text>
    <!-- écharpe dynamique -->
    <path d="M72 260 Q28 240 16 196 Q58 214 108 240 L205 245 Q255 215 288 188 Q272 246 218 272 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/>
    <!-- tenue d'éclaireuse -->
    <path d="M40 400 L82 268 Q150 245 218 268 L260 400 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
    <path d="M114 268 L150 350 L186 268" fill="none" stroke="#38bdf8" stroke-width="3"/>
    <!-- cheveux longs flottants -->
    <path d="M88 145 Q70 210 56 262 Q94 238 106 188 Z" fill="#1e293b"/>
    <path d="M212 145 Q234 210 250 262 Q210 238 196 188 Z" fill="#1e293b"/>
    <!-- visage -->
    <path d="M135 212 h30 v44 h-30 z" fill="#f8dcc0"/>
    <path d="M108 138 c0-38 84-38 84 0 v42 c0 28-18 48-42 48 s-42-20-42-48 z" fill="#fae1c7" stroke="#0f172a" stroke-width="2"/>
    <!-- frange et épingles croissant -->
    <path d="M98 142 c2-46 32-72 52-72 s52 26 54 72 c-16-24-32-32-54-30 c-20-2-36 8-52 30z" fill="#0f172a"/>
    <path d="M104 118 A12 12 0 1 0 116 106 A9 9 0 1 1 104 118 Z" fill="#fde047"/>
    <!-- yeux perçants -->
    <path d="M120 156 L139 152" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    <path d="M161 152 L180 156" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="131" cy="160" r="4.2" fill="#0284c7"/>
    <circle cx="169" cy="160" r="4.2" fill="#0284c7"/>
    <path d="M141 190 q9 6 18 0" fill="none" stroke="#9a3412" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  sextus: `<svg class="opp-svg-portrait" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sextus">
    <defs>
      <radialGradient id="prSexBg" cx="50%" cy="38%" r="68%">
        <stop offset="0%" stop-color="#4c1111"/><stop offset="58%" stop-color="#1c1118"/><stop offset="100%" stop-color="#09080c"/>
      </radialGradient>
      <linearGradient id="prBronze" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fbbf24"/><stop offset="50%" stop-color="#b45309"/><stop offset="100%" stop-color="#451a03"/>
      </linearGradient>
    </defs>
    <rect width="300" height="400" fill="url(#prSexBg)"/>
    <text x="150" y="138" text-anchor="middle" font-size="125" fill="#f87171" fill-opacity=".1" font-family="serif">羅</text>
    <!-- cape pourpre -->
    <path d="M24 400 L64 252 Q150 226 236 252 L276 400 Z" fill="#7f1d1d" stroke="#ef4444" stroke-opacity=".5" stroke-width="2"/>
    <!-- cuirasse romaine -->
    <path d="M68 400 L88 265 Q150 245 212 265 L232 400 Z" fill="#27272a" stroke="url(#prBronze)" stroke-width="3"/>
    <path d="M112 268 L150 326 L188 268" fill="none" stroke="#fde047" stroke-width="3"/>
    <text x="150" y="366" text-anchor="middle" font-size="28" fill="#fde047" font-family="serif" font-weight="bold">VII</text>
    <!-- cimier rouge du casque -->
    <path d="M110 72 Q150 18 190 72 L182 96 Q150 84 118 96 Z" fill="#dc2626" stroke="#fca5a5" stroke-width="1.5"/>
    <!-- casque galea bronze -->
    <path d="M98 142 c0-42 104-42 104 0 v10 H98z" fill="url(#prBronze)" stroke="#fef08a" stroke-width="1.5"/>
    <path d="M100 144 h18 v52 l-14 10z" fill="url(#prBronze)"/>
    <path d="M182 144 h18 v62 l-14-10z" fill="url(#prBronze)"/>
    <!-- visage grave -->
    <path d="M116 148 h68 v44 c0 22-16 38-34 38 s-34-16-34-38z" fill="#e7bc91"/>
    <path d="M122 158 l20 4 M178 158 l-20 4" stroke="#1f2937" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="132" cy="166" r="3.6" fill="#1e293b"/>
    <circle cx="168" cy="166" r="3.6" fill="#1e293b"/>
    <path d="M138 198 h24" stroke="#7c2d12" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  aoi: `<svg class="opp-svg-portrait" viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Aoi">
    <defs>
      <radialGradient id="prAoiBg" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#311c52"/><stop offset="62%" stop-color="#141126"/><stop offset="100%" stop-color="#080710"/>
      </radialGradient>
    </defs>
    <rect width="300" height="400" fill="url(#prAoiBg)"/>
    <!-- parchemin flottant -->
    <rect x="44" y="90" width="44" height="62" rx="4" transform="rotate(-12 66 121)" fill="#f3e6cf" fill-opacity=".14" stroke="#c4b5fd" stroke-opacity=".4"/>
    <rect x="216" y="102" width="42" height="58" rx="4" transform="rotate(14 237 131)" fill="#f3e6cf" fill-opacity=".14" stroke="#fde68a" stroke-opacity=".4"/>
    <text x="150" y="136" text-anchor="middle" font-size="130" fill="#c4b5fd" fill-opacity=".1" font-family="serif">文</text>
    <!-- kimono violet & or -->
    <path d="M40 400 L80 268 Q150 245 220 268 L260 400 Z" fill="#2e1065" stroke="#a78bfa" stroke-width="2"/>
    <path d="M114 264 L150 355 L186 264" fill="none" stroke="#fde68a" stroke-width="4"/>
    <rect x="112" y="330" width="76" height="70" fill="#4c1d95" stroke="#fde68a" stroke-width="1.5"/>
    <!-- chignon & épingle kanzashi -->
    <circle cx="150" cy="78" r="24" fill="#0f0c1d"/>
    <line x1="112" y1="62" x2="192" y2="96" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="112" cy="62" r="6" fill="#a78bfa" stroke="#fde047" stroke-width="1.5"/>
    <!-- cou & visage -->
    <path d="M135 212 h30 v44 h-30 z" fill="#fae3cc"/>
    <path d="M108 136 c0-38 84-38 84 0 v44 c0 28-18 48-42 48 s-42-20-42-48 z" fill="#fce7d2" stroke="#1e1b4b" stroke-width="2"/>
    <path d="M102 138 c6-44 36-62 48-62 s42 18 48 62 c-16-22-30-28-48-28 s-32 6-48 28z" fill="#0f0c1d"/>
    <path d="M119 156 q10-6 20-1" fill="none" stroke="#1e1b4b" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M161 155 q10-5 20 1" fill="none" stroke="#1e1b4b" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="130" cy="161" r="4" fill="#6d28d9"/>
    <circle cx="170" cy="161" r="4" fill="#6d28d9"/>
    <path d="M142 191 q8 5 16 0" fill="none" stroke="#be123c" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`
};
