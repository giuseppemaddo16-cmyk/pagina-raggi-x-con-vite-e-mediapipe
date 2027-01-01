import * as THREE from 'three';

const FOV_MEDIAPIPE = 63; // verticale, fisso nella loro camera virtuale
const FOV_WEBCAM = 68; // sul lato lungo, tipico di webcam e telefoni
const ANCORA = new THREE.Vector3(0, 0.5, 4); // centro del viso, dove la posa deve combaciare
// Nel viso canonico la linea naso-fronte (punti 2 e 10) pende all'indietro: si toglie.
const INCLINAZIONE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(6.06 - 4.48, 8.26 + 2.09));
const APERTURA_MASSIMA = 0.5; // radianti
const RIPOSO = 0.06; // a bocca chiusa il valore non è proprio zero
const PRONTEZZA = 30;
const MEMORIA = 300; // ms: dopo un'assenza più lunga il cranio riparte senza inseguire

// cranio.glb è già nello spazio del viso canonico di MediaPipe (cm):
// gli si applica la matrice del viso, riportata dalla camera virtuale di MediaPipe
// a una con l'apertura di una webcam vera (altrimenti la nuca finisce fuori posto).
export function creaCranio(modello, materiale) {
  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV_MEDIAPIPE, 1, 1, 10000);
  const perno = new THREE.Group();
  perno.add(modello);
  perno.visible = false;
  scena.add(perno);
  modello.traverse((o) => { if (o.isMesh) { o.material = materiale; o.frustumCulled = false; } });
  const mandibola = modello.getObjectByName('mandibola');

  const matrice = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const scala = new THREE.Vector3();
  const angoli = new THREE.Euler();
  const ancora = new THREE.Vector3();
  const assi = new THREE.Matrix4();
  const [ax, ay, az, raggio] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const avanti = new THREE.Vector3(0, 0, -1);
  const sguardo = new THREE.Quaternion();
  const tan = (gradi) => Math.tan(THREE.MathUtils.degToRad(gradi / 2));
  let allunga = 1; // rapporto fra le due lunghezze focali

  // Orientamento del viso così come appare, dai punti che la bocca non muove.
  function orientamento(viso) {
    const somma = (v, coppie) => coppie.reduce((t, [da, a]) => {
      t.x -= viso[a].x - viso[da].x; // lo schermo è a specchio
      t.y -= viso[a].y - viso[da].y;
      t.z -= viso[a].z - viso[da].z;
      return t;
    }, v.set(0, 0, 0));
    somma(ax, [[33, 263], [127, 356], [234, 454]]).normalize();
    somma(ay, [[2, 10]]);
    az.crossVectors(ax, ay).normalize();
    ay.crossVectors(az, ax);
    return rot.setFromRotationMatrix(assi.makeBasis(ax, ay, az)).multiply(INCLINAZIONE);
  }

  // Il viso resta nello stesso punto e della stessa misura sullo schermo.
  // La rotazione vale lungo il raggio che va dalla camera al viso.
  function cambiaLente(viso) {
    ancora.copy(ANCORA).applyMatrix4(matrice);
    ancora.z *= allunga;
    orientamento(viso);
    angoli.setFromQuaternion(rot, 'YXZ');
    rot.premultiply(sguardo.setFromUnitVectors(avanti, raggio.copy(ancora).normalize()));
    pos.copy(ANCORA).multiply(scala).applyQuaternion(rot).negate().add(ancora);
  }
  let ultimo = -Infinity;
  let apertura = 0;

  return {
    scena,
    camera,
    // Stessa inquadratura del video: ritaglio "cover" e specchio.
    inquadra({ x0, y0, w, h }, larghezza, altezza) {
      const verticale = tan(FOV_WEBCAM) * Math.min(1, h / w);
      allunga = tan(FOV_MEDIAPIPE) / verticale;
      camera.fov = THREE.MathUtils.radToDeg(Math.atan(verticale) * 2);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -x0, -y0, larghezza, altezza);
      camera.projectionMatrix.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1));
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    },
    aggiorna(dati, viso, bocca, tempo) {
      perno.visible = Boolean(dati);
      if (!dati) return null;
      const dt = Math.max(0, tempo - ultimo);
      const k = dt > MEMORIA ? 1 : 1 - Math.exp((-dt / 1000) * PRONTEZZA);
      ultimo = tempo;
      matrice.fromArray(dati).decompose(pos, rot, scala);
      cambiaLente(viso);
      perno.position.lerp(pos, k);
      perno.quaternion.slerp(rot, k);
      perno.scale.lerp(scala, k);
      apertura += (Math.max(0, bocca - RIPOSO) / (1 - RIPOSO) - apertura) * k;
      mandibola.rotation.x = apertura * APERTURA_MASSIMA;
      return {
        distanza: Math.round(-perno.position.z),
        giro: Math.round(THREE.MathUtils.radToDeg(angoli.y)),
        bocca: Math.round(apertura * 100),
      };
    },
  };
}
