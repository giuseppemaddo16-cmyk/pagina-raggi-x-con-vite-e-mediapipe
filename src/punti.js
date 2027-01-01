import * as THREE from 'three';
import { HandLandmarker } from '@mediapipe/tasks-vision';

const PUNTI_VISO = 478;
const PUNTI_MANI = 42;
const OSSA = HandLandmarker.HAND_CONNECTIONS;

function geometria(massimo) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(massimo * 3), 3)
    .setUsage(THREE.DynamicDrawUsage));
  g.setDrawRange(0, 0);
  return g;
}

function scrivi(geo, punti) {
  const pos = geo.attributes.position;
  punti.forEach((p, i) => pos.setXYZ(i, p.x, p.y, 0));
  pos.needsUpdate = true;
  geo.setDrawRange(0, punti.length);
}

// Punti di controllo del viso e delle mani, in pixel dello schermo.
export function creaPunti(scena) {
  const viso = geometria(PUNTI_VISO);
  const mani = geometria(PUNTI_MANI);
  const linee = geometria(OSSA.length * 2 * 2);

  const pixel = Math.min(window.devicePixelRatio, 2);
  const oggetti = [
    new THREE.Points(viso, new THREE.PointsMaterial({ color: 0xc9b6ff, size: 2 * pixel, sizeAttenuation: false })),
    new THREE.LineSegments(linee, new THREE.LineBasicMaterial({ color: 0xc9b6ff })),
    new THREE.Points(mani, new THREE.PointsMaterial({ color: 0xffffff, size: 7 * pixel, sizeAttenuation: false })),
  ];
  for (const o of oggetti) {
    o.frustumCulled = false; // i punti cambiano a ogni fotogramma
    scena.add(o);
  }

  return (datiViso, datiMani) => {
    scrivi(viso, datiViso ?? []);
    scrivi(mani, datiMani.flat());
    scrivi(linee, datiMani.flatMap((m) => OSSA.flatMap(({ start, end }) => [m[start], m[end]])));
  };
}
