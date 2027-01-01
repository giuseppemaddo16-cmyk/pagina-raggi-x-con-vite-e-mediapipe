import { FaceLandmarker, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MEDIAPIPE_VERSION__}/wasm`;
const MODELLI = 'https://storage.googleapis.com/mediapipe-models';

// Prova con la scheda grafica, altrimenti ripiega sul processore.
async function crea(Tipo, motore, modello, opzioni) {
  const con = (delegate) => Tipo.createFromOptions(motore, {
    baseOptions: { modelAssetPath: modello, delegate },
    runningMode: 'VIDEO',
    ...opzioni,
  });
  try {
    return await con('GPU');
  } catch (e) {
    console.warn('GPU non disponibile, uso la CPU', e);
    return con('CPU');
  }
}

export async function caricaRilevatori() {
  const motore = await FilesetResolver.forVisionTasks(WASM);
  const viso = await crea(FaceLandmarker, motore,
    `${MODELLI}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`, { numFaces: 1 });
  const mani = await crea(HandLandmarker, motore,
    `${MODELLI}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`, { numHands: 2 });

  return (video, tempo) => ({
    viso: viso.detectForVideo(video, tempo).faceLandmarks[0] ?? null,
    mani: mani.detectForVideo(video, tempo).landmarks,
  });
}
