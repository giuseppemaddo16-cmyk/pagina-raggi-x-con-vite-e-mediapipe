const ERRORI = {
  NotAllowedError: 'La webcam è bloccata. Consenti l’accesso nelle impostazioni del browser, poi riprova.',
  NotFoundError: 'Non trovo nessuna webcam.',
  NotReadableError: 'La webcam è già usata da un’altra app. Chiudila e riprova.',
};

export async function avviaWebcam(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Qui la webcam non è disponibile: apri la pagina in https o su localhost, in un browser normale.');
  }
  video.srcObject?.getTracks().forEach((t) => t.stop());
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (e) {
    throw new Error(ERRORI[e.name] ?? `La webcam non parte (${e.name}).`, { cause: e });
  }
  await video.play();
  return video.srcObject.getVideoTracks()[0];
}
