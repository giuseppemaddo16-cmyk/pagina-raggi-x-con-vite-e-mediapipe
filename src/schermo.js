// Dove finisce il video sullo schermo (ritaglio "cover") e conversione dei punti
// MediaPipe (0..1 sul video) in pixel, specchiati. Anche z diventa pixel.
export function creaProiezione(video, larghezza, altezza) {
  const scala = Math.max(larghezza / video.videoWidth, altezza / video.videoHeight);
  const w = video.videoWidth * scala;
  const h = video.videoHeight * scala;
  const x0 = (larghezza - w) / 2;
  const y0 = (altezza - h) / 2;
  return { x0, y0, w, h, punto: (p) => ({ x: larghezza - (x0 + p.x * w), y: y0 + p.y * h, z: p.z * w }) };
}
