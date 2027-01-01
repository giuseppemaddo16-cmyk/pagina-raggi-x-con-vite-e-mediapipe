import * as THREE from 'three';
import { creaPunti } from './punti.js';
import { caricaRilevatori } from './rilevatori.js';
import { creaProiezione } from './schermo.js';
import { avviaWebcam } from './webcam.js';

const $ = (id) => document.getElementById(id);
const video = $('webcam');

const renderer = new THREE.WebGLRenderer({ canvas: $('scena'), alpha: true, antialias: true });
const scena = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); // 1 unità = 1 pixel, y verso il basso
const aggiornaPunti = creaPunti(scena);

function ridimensiona() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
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
let ultimoFotogramma = -1;
let fotogrammi = 0;
let inizioConteggio = performance.now();

function ciclo() {
  if (video.readyState < 2 || video.currentTime === ultimoFotogramma) return;
  ultimoFotogramma = video.currentTime;

  const { viso, mani } = rileva(video, performance.now());
  const proietta = creaProiezione(video, innerWidth, innerHeight);
  aggiornaPunti(viso?.map(proietta), mani.map((m) => m.map(proietta)));
  renderer.render(scena, camera);

  fotogrammi++;
  const passati = performance.now() - inizioConteggio;
  if (passati > 500) {
    $('stato').textContent = `Viso: ${viso ? 'sì' : 'no'} · Mani: ${mani.length} · ${Math.round(fotogrammi * 1000 / passati)} fps`;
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
      avvisa('Carico il riconoscimento di viso e mani…');
      rileva = await caricaRilevatori().catch((e) => {
        throw new Error('Non riesco a caricare il riconoscimento. Controlla la connessione e riprova.', { cause: e });
      });
    }
    avvisa('');
    renderer.setAnimationLoop(ciclo);
  } catch (e) {
    console.error(e);
    ferma(e.message);
  }
}

$('riprova').addEventListener('click', avvia);
avvia();
