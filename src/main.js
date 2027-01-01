import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { creaCranio } from './cranio.js';
import { creaMani } from './mani.js';
import { creaPizzico } from './pizzico.js';
import { creaPunti } from './punti.js';
import { creaMaterialeOsso, creaRaggiX } from './raggix.js';
import { caricaRilevatori } from './rilevatori.js';
import { creaRiquadri } from './riquadri.js';
import { creaProiezione } from './schermo.js';
import { avviaWebcam } from './webcam.js';

const $ = (id) => document.getElementById(id);
const video = $('webcam');

const renderer = new THREE.WebGLRenderer({ canvas: $('scena'), alpha: true, antialias: true, stencil: true });
renderer.autoClear = false;
const scenaPunti = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -5000, 5000); // 1 unità = 1 pixel, y verso il basso
const aggiornaPunti = creaPunti(scenaPunti);
const raggiX = creaRaggiX(renderer, video);

const riquadri = creaRiquadri($('riquadri'), (quanti) => {
  $('cancella').hidden = quanti === 0;
  $('aiuto').hidden = quanti > 0;
});
const aggiornaPizzico = creaPizzico({
  inizio: riquadri.inizia,
  trascina: riquadri.trascina,
  fine: riquadri.fissa,
});
$('cancella').addEventListener('click', riquadri.cancella);

// Sui telefoni con poca memoria la grafica può essere tolta: si riparte da capo.
renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());

function ridimensiona() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  raggiX.ridimensiona(innerWidth, innerHeight);
  camera.right = innerWidth;
  camera.bottom = innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', ridimensiona);
ridimensiona();

function avvisa(testo, riprova = false) {
  $('avviso').hidden = !testo;
  $('messaggio').textContent = testo;
  $('riprova').hidden = !riprova;
}

let rileva = null;
let cranio = null;
let mani = null;
let ultimoFotogramma = -1;
let fotogrammi = 0;
let inizioConteggio = performance.now();
let ultimiDati = 0;

async function caricaOssa() {
  const loader = new GLTFLoader();
  const [testa, mano] = await Promise.all(['cranio', 'mano'].map((n) => loader.loadAsync(`${import.meta.env.BASE_URL}${n}.glb`)));
  const materiale = creaMaterialeOsso();
  cranio = creaCranio(testa.scene, materiale);
  mani = creaMani(mano.scene, materiale);
}

const dentro = (p, r) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;

function righeDati(r, viso, datiCranio, maniSchermo, destre) {
  const righe = [];
  if (viso && datiCranio && dentro(viso[168], r)) {
    righe.push('CRANIO', `dist  ${datiCranio.distanza} cm`, `giro  ${datiCranio.giro}°`, `bocca ${datiCranio.bocca}%`);
  }
  maniSchermo.forEach((m, i) => {
    if (dentro(m[9], r)) righe.push(`MANO ${destre[i] ? 'DX' : 'SX'}`, '27 ossa');
  });
  return righe;
}

function ciclo() {
  if (video.readyState < 2 || video.currentTime === ultimoFotogramma) return;
  ultimoFotogramma = video.currentTime;

  const tempo = performance.now();
  const dati = rileva(video, tempo);
  const proiezione = creaProiezione(video, innerWidth, innerHeight);
  const viso = dati.viso?.map(proiezione.punto) ?? null;
  const maniSchermo = dati.mani.map((m) => m.map(proiezione.punto));

  aggiornaPizzico(maniSchermo, dati.maniMondo, tempo);
  aggiornaPunti(viso, maniSchermo, renderer.getPixelRatio());
  cranio.inquadra(proiezione, innerWidth, innerHeight);
  const datiCranio = cranio.aggiorna(dati.matrice, viso, dati.bocca, tempo);
  mani.aggiorna(maniSchermo, dati.destre);

  const elenco = riquadri.elenco();
  renderer.clear();
  raggiX.disegna({
    riquadri: elenco,
    proiezione,
    larghezza: innerWidth,
    camera,
    disegnaOssa() {
      renderer.render(cranio.scena, cranio.camera);
      renderer.render(mani.scena, camera);
    },
  });
  renderer.render(scenaPunti, camera);

  if (tempo - ultimiDati > 120) {
    ultimiDati = tempo;
    for (const r of elenco) riquadri.scriviDati(r, righeDati(r, viso, datiCranio, maniSchermo, dati.destre));
  }

  fotogrammi++;
  const passati = performance.now() - inizioConteggio;
  if (passati > 500) {
    $('stato').textContent = `Viso: ${viso ? 'sì' : 'no'} · Mani: ${maniSchermo.length} · ${Math.round(fotogrammi * 1000 / passati)} fps`;
    $('stato').hidden = false;
    fotogrammi = 0;
    inizioConteggio = performance.now();
  }
}

function ferma(messaggio) {
  renderer.setAnimationLoop(null);
  avvisa(messaggio, true);
}

async function avvia() {
  try {
    avvisa('Consenti l’uso della webcam…');
    const traccia = await avviaWebcam(video);
    traccia.onended = () => ferma('La webcam si è scollegata.');
    if (!rileva) {
      avvisa('Carico le ossa e il riconoscimento…');
      await Promise.all([caricaOssa(), caricaRilevatori().then((r) => { rileva = r; })]).catch((e) => {
        rileva = null;
        throw new Error('Non riesco a caricare tutto. Controlla la connessione e riprova.', { cause: e });
      });
    }
    avvisa('');
    $('aiuto').hidden = !$('cancella').hidden;
    renderer.setAnimationLoop(ciclo);
  } catch (e) {
    console.error(e);
    ferma(e.message);
  }
}

$('riprova').addEventListener('click', avvia);
avvia();
