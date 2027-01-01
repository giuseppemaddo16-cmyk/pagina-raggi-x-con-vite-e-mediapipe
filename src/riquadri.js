const LATO_MINIMO = 40; // pixel: sotto è un pizzico per sbaglio
const SPAZIO_DATI = 112;

const limita = (v) => Math.min(1, Math.max(0, v));

// I riquadri sono in frazioni dello schermo (0..1), così reggono rotazione e ridimensionamento.
export function creaRiquadri(contenitore, alCambio) {
  let fissi = [];
  let numero = 0;
  const inCorso = new Map(); // id della mano -> riquadro che sta disegnando

  const frazione = (p) => ({ x: limita(p.x / innerWidth), y: limita(p.y / innerHeight) });

  function disegna(r) {
    r.x = Math.min(r.a.x, r.b.x);
    r.y = Math.min(r.a.y, r.b.y);
    r.w = Math.abs(r.a.x - r.b.x);
    r.h = Math.abs(r.a.y - r.b.y);
    Object.assign(r.el.style, {
      left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%`,
    });
  }

  return {
    // Tutti i riquadri, anche quelli in corso, in pixel.
    elenco: () => [...fissi, ...inCorso.values()].map((r) => ({
      r, x: r.x * innerWidth, y: r.y * innerHeight, w: r.w * innerWidth, h: r.h * innerHeight,
    })),
    // Scrive i dati a lato: a destra se c'è posto, poi a sinistra, altrimenti dentro.
    scriviDati({ r, x, w, h }, righe) {
      const testo = [`${r.nome}  ${Math.round(w)}×${Math.round(h)}`, ...righe].join('\n');
      if (r.dati.textContent !== testo) r.dati.textContent = testo;
      r.dati.dataset.lato = x + w + SPAZIO_DATI < innerWidth ? 'destra' : x > SPAZIO_DATI ? 'sinistra' : 'dentro';
    },
    inizia(id, punto) {
      const a = frazione(punto);
      const el = document.createElement('div');
      el.className = 'riquadro in-corso';
      const dati = document.createElement('p');
      dati.className = 'dati';
      el.append(document.createElement('i'), dati);
      contenitore.append(el);
      const r = { el, dati, nome: String(++numero).padStart(2, '0'), a, b: a };
      inCorso.set(id, r);
      disegna(r);
    },
    trascina(id, punto) {
      const r = inCorso.get(id);
      if (!r) return;
      r.b = frazione(punto);
      disegna(r);
    },
    fissa(id) {
      const r = inCorso.get(id);
      if (!r) return;
      inCorso.delete(id);
      if (r.w * innerWidth < LATO_MINIMO || r.h * innerHeight < LATO_MINIMO) {
        r.el.remove();
        numero--;
        return;
      }
      r.el.classList.remove('in-corso');
      fissi.push(r);
      alCambio(fissi.length);
    },
    cancella() {
      for (const r of [...fissi, ...inCorso.values()]) r.el.remove();
      fissi = [];
      inCorso.clear();
      numero = 0;
      alCambio(0);
    },
  };
}
