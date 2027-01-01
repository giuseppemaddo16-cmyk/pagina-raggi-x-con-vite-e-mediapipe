const LATO_MINIMO = 40; // pixel: sotto è un pizzico per sbaglio

const limita = (v) => Math.min(1, Math.max(0, v));

// I riquadri sono in frazioni dello schermo (0..1), così reggono rotazione e ridimensionamento.
export function creaRiquadri(contenitore, alCambio) {
  let fissi = [];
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
    inizia(id, punto) {
      const a = frazione(punto);
      const el = document.createElement('div');
      el.className = 'riquadro in-corso';
      contenitore.append(el);
      const r = { el, a, b: a };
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
      alCambio(0);
    },
  };
}
