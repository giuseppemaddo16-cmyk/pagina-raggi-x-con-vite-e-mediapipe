// Riconosce il pizzico pollice-indice e segue ogni mano da un fotogramma all'altro.
const CHIUDE = 0.28; // distanza fra le punte, in rapporto alla grandezza della mano
const APRE = 0.42; // più alta di CHIUDE: fra le due il pizzico resta com'è
const CONFERMA_INIZIO = 2; // fotogrammi di fila
const CONFERMA_FINE = 3;
const PAZIENZA = 400; // ms di attesa se la mano sparisce un attimo
const PRONTEZZA = 20; // quanto in fretta il punto smussato insegue le dita

const distanza = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
const distanza2D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const grandezzaMano = (m) => Math.max(distanza2D(m[0], m[9]), distanza2D(m[5], m[17]), 1);

// Nel pugno l'indice rientra verso il polso: non è un pizzico.
const indiceDisteso = (mondo) => distanza(mondo[8], mondo[0]) > distanza(mondo[5], mondo[0]);

export function creaPizzico({ inizio, trascina, fine }) {
  let tracce = [];
  let prossimoId = 1;
  let ultimoTempo = null;

  // Abbina le mani viste ora a quelle di prima, partendo dalle più vicine.
  function abbina(mani) {
    const coppie = mani
      .flatMap((mano) => tracce.map((traccia) => ({ mano, traccia, d: distanza2D(mano.centro, traccia.centro) })))
      .filter(({ mano, d }) => d < mano.grandezza * 3)
      .sort((a, b) => a.d - b.d);
    const esito = new Map();
    const prese = new Set();
    for (const { mano, traccia } of coppie) {
      if (esito.has(mano) || prese.has(traccia)) continue;
      esito.set(mano, traccia);
      prese.add(traccia);
    }
    return esito;
  }

  function aggiornaTraccia(t, mano, mondo, dt) {
    const apertura = distanza2D(mano[4], mano[8]) / grandezzaMano(mano);
    const punto = { x: (mano[4].x + mano[8].x) / 2, y: (mano[4].y + mano[8].y) / 2 };

    if (!t.attivo) {
      if (apertura > APRE) t.armato = true; // serve prima una mano aperta
      if (t.armato && apertura < CHIUDE && indiceDisteso(mondo)) {
        if (t.conta++ === 0) t.punto = punto;
        if (t.conta >= CONFERMA_INIZIO) {
          t.attivo = true;
          t.conta = 0;
          inizio(t.id, t.punto);
        }
      } else {
        t.conta = 0;
      }
    } else if (apertura > APRE) {
      // Dita che si aprono: l'angolo resta dov'era.
      if (++t.conta >= CONFERMA_FINE) chiudi(t);
      return;
    } else {
      t.conta = 0;
    }

    if (t.attivo) {
      const k = 1 - Math.exp(-dt * PRONTEZZA);
      t.punto = { x: t.punto.x + (punto.x - t.punto.x) * k, y: t.punto.y + (punto.y - t.punto.y) * k };
      trascina(t.id, t.punto);
    }
  }

  function chiudi(t) {
    if (t.attivo) fine(t.id);
    t.attivo = false;
    t.conta = 0;
  }

  // mani: punti in pixel; mondo: gli stessi punti in metri; tempo in ms.
  return (mani, mondo, tempo) => {
    const dt = ultimoTempo === null ? 0 : Math.min(0.1, Math.max(0, tempo - ultimoTempo) / 1000);
    ultimoTempo = tempo;

    const viste = mani.map((punti, i) => ({ punti, mondo: mondo[i], centro: punti[9], grandezza: grandezzaMano(punti) }));
    const abbinate = abbina(viste);
    for (const mano of viste) {
      let t = abbinate.get(mano);
      if (!t) {
        t = { id: prossimoId++, attivo: false, armato: false, conta: 0, punto: null };
        tracce.push(t);
      }
      t.centro = mano.centro;
      t.vista = tempo;
      aggiornaTraccia(t, mano.punti, mano.mondo, dt);
    }

    tracce = tracce.filter((t) => {
      if (tempo - t.vista <= PAZIENZA) return true;
      chiudi(t);
      return false;
    });
  };
}
