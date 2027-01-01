import * as THREE from 'three';
import { FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { grandezzaMano } from './pizzico.js';
import { soloDentro } from './raggix.js';

const VIOLA = 0xc9b6ff;
const PUNTE = new Set([4, 8, 12, 16, 20]);
const OSSA = HandLandmarker.HAND_CONNECTIONS;
const RETE = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
const CONTORNI = [
  ...FaceLandmarker.FACE_LANDMARKS_CONTOURS,
  ...FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
  ...FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
];

const limita = (v, min, max) => Math.min(max, Math.max(min, v));

// Segmenti con spessore vero (le linee WebGL normali sono sempre di 1 pixel).
function creaSegmenti(scena, massimo, spessore, opacita) {
  const geo = new LineSegmentsGeometry().setPositions(new Float32Array(massimo * 6));
  const linee = new LineSegments2(geo, soloDentro(new LineMaterial({
    color: VIOLA, linewidth: spessore, transparent: true, opacity: opacita, depthTest: false,
  }), false));
  linee.frustumCulled = false;
  scena.add(linee);
  const dati = geo.attributes.instanceStart.data;
  let n = 0;
  return {
    azzera() { n = 0; },
    aggiungi(a, b) { dati.array.set([a.x, a.y, 0, b.x, b.y, 0], n++ * 6); },
    invia() { geo.instanceCount = n; linee.visible = n > 0; dati.needsUpdate = true; },
  };
}

// Dischi morbidi e anelli, disegnati nello shader: sempre tondi e nitidi.
function creaDischi(scena, massimo) {
  const geo = new THREE.BufferGeometry();
  const attributo = (nome, n) => {
    const a = new THREE.BufferAttribute(new Float32Array(massimo * n), n).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(nome, a);
    return a;
  };
  const pos = attributo('position', 3);
  const aspetto = attributo('aspetto', 3); // raggio in pixel, opacità, anello 0/1
  const materiale = soloDentro(new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    uniforms: { pixel: { value: 1 } },
    vertexShader: `
      attribute vec3 aspetto;
      uniform float pixel;
      varying vec3 vAspetto;
      void main() {
        vAspetto = aspetto;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (aspetto.x * 2.0 + 8.0) * pixel;
      }`,
    fragmentShader: `
      uniform float pixel;
      varying vec3 vAspetto;
      void main() {
        float r = vAspetto.x;
        float d = length(gl_PointCoord - 0.5) * (r * 2.0 + 8.0);
        float bordo = 0.75 / pixel;
        float disco = 1.0 - smoothstep(r - bordo, r + bordo, d);
        float anello = 1.0 - smoothstep(0.6, 0.6 + 2.0 * bordo, abs(d - r));
        float nucleo = 1.0 - smoothstep(r * 0.35 - bordo, r * 0.35 + bordo, d);
        float forma = mix(disco, max(anello, nucleo), vAspetto.z);
        float alone = 0.35 * (1.0 - smoothstep(r, r + 4.0, d)) * (1.0 - vAspetto.z * step(d, r));
        float a = max(forma, alone);
        gl_FragColor = vec4(mix(vec3(0.66, 0.53, 1.0), vec3(1.0), forma), a * vAspetto.y);
      }`,
  }), false);
  const dischi = new THREE.Points(geo, materiale);
  dischi.frustumCulled = false;
  scena.add(dischi);
  let n = 0;
  return {
    azzera() { n = 0; },
    aggiungi(p, raggio, opacita, anello = 0) {
      pos.setXYZ(n, p.x, p.y, 0);
      aspetto.setXYZ(n++, raggio, opacita, anello);
    },
    invia(pixel) {
      materiale.uniforms.pixel.value = pixel;
      geo.setDrawRange(0, n);
      pos.needsUpdate = aspetto.needsUpdate = true;
    },
  };
}

// Viso e mani in pixel dello schermo. Dentro i riquadri spariscono: lì ci sono le ossa.
export function creaPunti(scena) {
  const rete = creaSegmenti(scena, RETE.length, 0.6, 0.2);
  const contorni = creaSegmenti(scena, CONTORNI.length, 1.2, 0.75);
  const ossa = creaSegmenti(scena, OSSA.length * 2, 1.8, 0.85);
  const dischi = creaDischi(scena, 478 + 42);
  const strati = [rete, contorni, ossa, dischi];

  function disegnaViso(viso) {
    for (const { start, end } of RETE) rete.aggiungi(viso[start], viso[end]);
    for (const { start, end } of CONTORNI) contorni.aggiungi(viso[start], viso[end]);
    // Più un punto è vicino alla webcam, più è grande e luminoso: dà volume.
    const z = viso.map((p) => p.z);
    const vicino = Math.min(...z);
    const spessore = Math.max(...z) - vicino || 1;
    const larghezza = Math.hypot(viso[454].x - viso[234].x, viso[454].y - viso[234].y);
    const base = limita(larghezza * 0.004, 0.5, 1.4);
    for (const p of viso) {
      const v = 1 - (p.z - vicino) / spessore;
      dischi.aggiungi(p, base * (0.6 + 0.6 * v), 0.15 + 0.7 * v * v);
    }
  }

  function disegnaMano(mano) {
    for (const { start, end } of OSSA) ossa.aggiungi(mano[start], mano[end]);
    const base = limita(grandezzaMano(mano) * 0.025, 1.8, 4.5);
    mano.forEach((p, i) => {
      if (PUNTE.has(i)) dischi.aggiungi(p, base * 2, 1, 1);
      else dischi.aggiungi(p, base, 1);
    });
  }

  return (viso, mani, pixel) => {
    for (const s of strati) s.azzera();
    if (viso) disegnaViso(viso);
    mani.forEach(disegnaMano);
    for (const s of strati) s.invia(pixel);
  };
}
