import * as THREE from 'three';
import { creaPizzico } from './pizzico.js';
import { creaPunti } from './punti.js';
import { caricaRilevatori } from './rilevatori.js';
import { creaRiquadri } from './riquadri.js';
import { creaProiezione } from './schermo.js';
import { avviaWebcam } from './webcam.js';

const $ = (id) => document.getElementById(id);
const video = $('webcam');

const renderer = new THREE.WebGLRenderer({ canvas: $('scena'), alpha: true, antialias: true });
const scena = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); // 1 unità = 1 pixel, y verso il basso
const aggiornaPunti = creaPunti(scena);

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

  const tempo = performance.now();
  const { viso, mani, maniMondo } = rileva(video, tempo);
  const proietta = creaProiezione(video, innerWidth, innerHeight);
  const maniSchermo = mani.map((m) => m.map(proietta));
  aggiornaPizzico(maniSchermo, maniMondo, tempo);
  aggiornaPunti(viso?.map(proietta), maniSchermo, renderer.getPixelRatio());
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
    $('aiuto').hidden = !$('cancella').hidden;
    renderer.setAnimationLoop(ciclo);
  } catch (e) {
    console.error(e);
    ferma(e.message);
  }
}

$('riprova').addEventListener('click', avvia);
avvia();
