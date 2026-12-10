import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

const TRACK_KEYS = ['intro', 'title', 'menu', 'collection', 'story', 'lobby', 'duel', 'boss', 'victory', 'defeat'];
const AUDIO_EXTS = ['.mp3', '.wav', '.ogg', '.m4a', '.webm'];

function scanLocalTracks(){
  const dir = path.join(__dirname, 'src', 'assets', 'audio');
  const tracks = {};
  const sfx = {};
  if(fs.existsSync(dir)){
    const files = fs.readdirSync(dir);
    for(const key of TRACK_KEYS){
      const match = files.find(f => {
        const lower = f.toLowerCase();
        return AUDIO_EXTS.some(ext => lower === `${key}${ext}`);
      });
      if(match) tracks[key] = `/src/assets/audio/${match}`;
    }
    const sfxDir = path.join(dir, 'sfx');
    if(fs.existsSync(sfxDir)){
      for(const f of fs.readdirSync(sfxDir)){
        const ext = AUDIO_EXTS.find(e => f.toLowerCase().endsWith(e));
        if(ext){
          const key = f.slice(0, f.length - ext.length);
          sfx[key] = `/src/assets/audio/sfx/${f}`;
        }
      }
    }
  }
  return { tracks, sfx };
}

app.get('/src/assets/audio/tracks.json', (_req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json(scanLocalTracks());
});

app.get('/sw.js', (_req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

app.get('/manifest.webmanifest', (_req, res) => {
  res.type('application/manifest+json');
  res.sendFile(path.join(__dirname, 'manifest.webmanifest'));
});

app.use(express.static(__dirname));

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`YORI server listening on http://0.0.0.0:${PORT}`);
});
