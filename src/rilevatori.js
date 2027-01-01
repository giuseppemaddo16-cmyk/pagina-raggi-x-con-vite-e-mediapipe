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
    `${MODELLI}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`, {
      numFaces: 1, outputFacialTransformationMatrixes: true, outputFaceBlendshapes: true,
    });
  const mani = await crea(HandLandmarker, motore,
    `${MODELLI}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`, { numHands: 2 });

  return (video, tempo) => {
    const f = viso.detectForVideo(video, tempo);
    const m = mani.detectForVideo(video, tempo);
    return {
      viso: f.faceLandmarks[0] ?? null,
      matrice: f.facialTransformationMatrixes[0]?.data ?? null,
      bocca: f.faceBlendshapes[0]?.categories.find((c) => c.categoryName === 'jawOpen')?.score ?? 0,
      mani: m.landmarks,
      maniMondo: m.worldLandmarks,
      destre: m.handedness.map((h) => h[0].categoryName === 'Right'),
    };
  };
}
