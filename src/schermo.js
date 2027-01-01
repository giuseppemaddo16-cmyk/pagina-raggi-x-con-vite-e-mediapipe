// Dalle coordinate MediaPipe (0..1 sul video) ai pixel dello schermo (z compresa),
// tenendo conto del ritaglio "cover" e dello specchio.
export function creaProiezione(video, larghezza, altezza) {
  const scala = Math.max(larghezza / video.videoWidth, altezza / video.videoHeight);
  const w = video.videoWidth * scala;
  const h = video.videoHeight * scala;
  const x0 = (larghezza - w) / 2;
  const y0 = (altezza - h) / 2;
  return (p) => ({ x: larghezza - (x0 + p.x * w), y: y0 + p.y * h, z: p.z * w });
}
