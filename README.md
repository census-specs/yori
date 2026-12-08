# YORI — 遺産 (L'Héritage)

**YORI** est un jeu de cartes tactique mobile à l'esthétique **« Encre & Or »**, jouable hors-ligne en PWA. Le joueur incarne un jeune scribe maniant un pinceau divin qui donne vie aux symboles — Chiffres, Lettres, Chiffres Romains, Kanjis et Lettres Grecques — à travers un Mode Histoire narratif façon manga, des duels libres contre 10 adversaires, un Défi du Scribe enchaînant 3 combats avec 8 000 PV uniques, et une Collection interactive de 63 cartes.

## Pile technique

- **Front-end** : HTML5, CSS3 modulaire et JavaScript natif en modules ES (`<script type="module">`), sans framework ni bundler.
- **PWA & Hors-ligne** : `manifest.webmanifest`, icônes multi-résolutions et Service Worker (`sw.js`) pré-cachant l'ensemble des modules et illustrations.
- **Persistance locale** : sauvegarde de la progression du Mode Histoire et des cartes débloquées dans `localStorage`.
- **Serveur local & Audio** : serveur de développement Node (`server.js` avec `express`), générant dynamiquement `/src/assets/audio/tracks.json` à partir des pistes déposées dans `src/assets/audio/`.

## Lancement en local

Le front-end ne nécessite aucune compilation. Deux options pour démarrer en local :

1. **Avec le serveur Node inclus** (recommandé pour le développement et la détection dynamique des pistes audio) :
   ```bash
   npm install   # uniquement si node_modules n'est pas encore présent (express pour server.js)
   npm run dev
   ```
   L'application est alors accessible sur `http://localhost:3000`.

2. **Avec n'importe quel serveur statique** (sans installation) :
   ```bash
   npx serve .
   ```
   *(ou `python3 -m http.server 3000`)*

## Build de production & Auto-vérification

```bash
npm run build
```

Cette commande :
1. Vérifie `server.js` avec `node --check`.
2. Régénère proprement le dossier statique `dist/` avec l'ensemble des fichiers HTML, CSS, modules ES, icônes PWA, illustrations (`src/assets/images/`) et pistes/manifest audio (`src/assets/audio/tracks.json`).
3. Exécute `scripts/check-dist.js` pour contrôler automatiquement que :
   - toutes les références locales (`href` / `src`) de `dist/index.html` existent dans `dist/`,
   - toutes les entrées `PRECACHE_URLS` de `dist/sw.js` existent dans `dist/`,
   - tous les imports ES relatifs (`./*.js`) des modules JS de `dist/` pointent vers des fichiers existants dans `dist/`.

En cas de fichier manquant, le build échoue immédiatement avec un code de sortie non nul et liste les fichiers absents.

Pour vérifier la syntaxe de tous les scripts JavaScript du projet :
```bash
npm run lint
```

## Déploiement (Vercel)

Le déploiement sur Vercel est configuré via `vercel.json` :
- **Commande de build** : `npm run build`
- **Dossier de sortie** : `dist`
- **En-têtes & réécritures** : désactivation du cache navigateur sur `/sw.js`, type MIME `application/manifest+json` sur `/manifest.webmanifest` et fallback SPA vers `/index.html`.

Il suffit de connecter le dépôt à Vercel et de pousser sur `main` pour déclencher un déploiement statique automatique.

## Structure des fichiers

```text
.
├── index.html                  # Écran unique et structure DOM de l'application
├── style.css                   # Thème global Encre & Or, scène, intro et menu principal
├── cards.css / duel.css / story.css
├── main.js                     # Point d'entrée ES modules
├── screens.js                  # Flux d'écrans et paramètres audio
├── cards.js                    # Catalogue des 63 cartes, rendu recto/verso et visionneuse
├── duel.js                     # Moteur de duel tactique, IA, Shifumi et Défi du Scribe
├── story.js                    # Mode Histoire (carte des chapitres, diaporama manga, tutoriel)
├── progression.js              # Sauvegarde localStorage (chapitres, carte sacrée Imbu)
├── opponents.js                # 10 adversaires et decks thématiques
├── icons.js / audio.js / particles.js / pwa.js
├── sw.js / manifest.webmanifest / icon.svg / *.png
├── server.js                   # Serveur local Node/Express
├── scripts/check-dist.js       # Vérification automatique post-build de dist/
├── src/assets/images/          # 21 illustrations manga et portraits
├── src/assets/audio/           # Pistes audio locales optionnelles + tracks.json
├── package.json
└── vercel.json
```
