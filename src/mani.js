import * as THREE from 'three';

const v = () => new THREE.Vector3();
const GIOCO = 0.02; // spazio nelle articolazioni, in frazione dell'osso

// Ogni osso di mano.glb va dal suo punto di partenza a quello di arrivo.
export function creaMani(modello, materiale) {
  const scena = new THREE.Scene();

  const mani = [0, 1].map(() => {
    const gruppo = modello.clone();
    gruppo.visible = false;
    scena.add(gruppo);
    const ossa = [];
    const carpo = [];
    gruppo.traverse((o) => {
      if (!o.isMesh) return;
      o.material = materiale;
      o.frustumCulled = false;
      o.matrixAutoUpdate = false;
      const [tipo, a, b] = o.name.split('_');
      if (tipo === 'osso') ossa.push({ o, a: Number(a), b: Number(b) });
      else carpo.push(o);
    });
    return { gruppo, ossa, carpo };
  });

  const P = Array.from({ length: 21 }, v);
  const [lato, su, dorso, x, y, z, inizio, d, t] = Array.from({ length: 9 }, v);

  function posa({ ossa, carpo }, punti, destra) {
    punti.forEach((p, i) => P[i].set(p.x, p.y, -p.z)); // in MediaPipe z cresce allontanandosi
    const grandezza = Math.max(1, (P[0].distanceTo(P[5]) + P[0].distanceTo(P[9]) + P[0].distanceTo(P[17]) * 1.1) / 3);

    // Assi del palmo: su verso le dita, lato verso il mignolo, dorso verso il dorso
    su.subVectors(P[9], P[0]).normalize();
    lato.subVectors(P[17], P[5]).addScaledVector(su, -t.subVectors(P[17], P[5]).dot(su));
    if (lato.lengthSq() < 1e-6) lato.set(1, 0, 0);
    lato.normalize();
    const verso = destra ? 1 : -1;
    dorso.crossVectors(lato, su).multiplyScalar(verso);

    for (const o of carpo) {
      o.matrix.makeBasis(t.copy(lato).multiplyScalar(grandezza), x.copy(su).multiplyScalar(grandezza),
        y.copy(dorso).multiplyScalar(grandezza)).setPosition(P[0]);
      if (o.name === 'carpo_trapezio') { // regge il pollice: segue la sua base
        d.subVectors(P[1], P[2]).normalize();
        o.matrix.setPosition(inizio.copy(P[1]).addScaledVector(d, grandezza * 0.05));
      }
    }

    for (const { o, a, b } of ossa) {
      inizio.copy(P[a]);
      if (a === 0) { // i metacarpi partono dal carpo, non dal polso
        d.subVectors(P[b], P[0]);
        inizio.addScaledVector(su, d.dot(su) * 0.31)
          .addScaledVector(lato, d.dot(lato) * 0.52)
          .addScaledVector(dorso, d.dot(dorso) * 0.31);
      }
      y.subVectors(P[b], inizio);
      const lunghezza = Math.max(1e-3, y.length());
      y.divideScalar(lunghezza);
      // Le dita si piegano attorno al lato del palmo, il pollice attorno al dorso
      const cerniera = b <= 4 ? dorso : lato;
      x.copy(cerniera).addScaledVector(y, -cerniera.dot(y));
      if (x.lengthSq() < 1e-4) x.copy(su).addScaledVector(y, -su.dot(y));
      x.normalize();
      z.crossVectors(x, y).multiplyScalar(verso);
      inizio.addScaledVector(y, lunghezza * GIOCO);
      o.matrix.makeBasis(x.multiplyScalar(grandezza), y.multiplyScalar(lunghezza * (1 - 2 * GIOCO)),
        z.multiplyScalar(grandezza)).setPosition(inizio);
    }
  }

  return {
    scena,
    aggiorna(datiMani, destre) {
      mani.forEach((mano, i) => {
        mano.gruppo.visible = i < datiMani.length;
        if (mano.gruppo.visible) posa(mano, datiMani[i], destre[i]);
      });
    },
  };
}
