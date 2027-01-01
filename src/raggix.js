import * as THREE from 'three';

// Ordine di disegno: fondo scuro nei riquadri (segna lo stencil), ossa e alone
// solo dove lo stencil è segnato, punti di tracking solo dove non lo è.
export function soloDentro(materiale, dentro) {
  materiale.stencilWrite = true; // attiva il controllo; con le operazioni KEEP non scrive nulla
  materiale.stencilRef = 1;
  materiale.stencilFunc = dentro ? THREE.EqualStencilFunc : THREE.NotEqualStencilFunc;
  return materiale;
}

// Bordi bianco-viola luminosi, interno quasi trasparente.
export function creaMaterialeOsso() {
  return soloDentro(new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { forza: { value: 1 } },
    vertexShader: `
      varying vec3 vNormale;
      varying vec3 vVista;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormale = normalMatrix * normal;
        vVista = isOrthographic ? vec3(0.0, 0.0, 1.0) : -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float forza;
      varying vec3 vNormale;
      varying vec3 vVista;
      void main() {
        float d = dot(normalize(vNormale), normalize(vVista));
        float bordo = pow(1.0 - min(abs(d), 1.0), 3.0);
        float lato = d > 0.0 ? 1.0 : 0.3; // la parete dietro si intravede appena
        vec3 colore = mix(vec3(0.50, 0.38, 1.0), vec3(1.0, 0.97, 1.0), smoothstep(0.1, 0.8, bordo));
        gl_FragColor = vec4(colore * (0.05 + bordo * 0.95) * lato * forza, 1.0);
      }`,
  }), true);
}

const SCHERMO_INTERO = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Alone: le ossa a un quarto della risoluzione, sfocate in due passate.
function creaAlone(renderer) {
  const bersagli = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }));
  const camera = new THREE.Camera();
  const scena = new THREE.Scene();
  const sfoca = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { immagine: { value: null }, passo: { value: new THREE.Vector2() } },
    vertexShader: SCHERMO_INTERO,
    fragmentShader: `
      uniform sampler2D immagine;
      uniform vec2 passo;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(immagine, vUv).rgb * 0.227;
        c += (texture2D(immagine, vUv + passo * 1.385).rgb + texture2D(immagine, vUv - passo * 1.385).rgb) * 0.316;
        c += (texture2D(immagine, vUv + passo * 3.231).rgb + texture2D(immagine, vUv - passo * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const somma = soloDentro(new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { immagine: { value: bersagli[0].texture } },
    vertexShader: SCHERMO_INTERO,
    fragmentShader: `
      uniform sampler2D immagine;
      varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(immagine, vUv).rgb * vec3(0.50, 0.38, 0.85), 1.0); }`,
  }), true);
  const telo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sfoca);
  telo.frustumCulled = false;
  scena.add(telo);

  return {
    ridimensiona(l, a) {
      for (const b of bersagli) b.setSize(Math.max(1, l >> 2), Math.max(1, a >> 2));
    },
    prepara(disegnaOssa) {
      renderer.setRenderTarget(bersagli[0]);
      renderer.clear();
      disegnaOssa();
      telo.material = sfoca;
      const { width, height } = bersagli[0];
      for (const larghezza of [1, 2]) {
        for (const asse of [0, 1]) {
          sfoca.uniforms.immagine.value = bersagli[asse].texture;
          sfoca.uniforms.passo.value.set(asse ? 0 : larghezza / width, asse ? larghezza / height : 0);
          renderer.setRenderTarget(bersagli[1 - asse]);
          renderer.render(scena, camera);
        }
      }
      renderer.setRenderTarget(null);
    },
    disegna() {
      telo.material = somma;
      renderer.render(scena, camera);
    },
  };
}

// Il video dentro i riquadri: grigio-viola e scuro, di più dove c'è pelle.
function creaFondo(video) {
  const scena = new THREE.Scene();
  const materiale = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: 1,
    stencilZPass: THREE.ReplaceStencilOp,
    uniforms: { immagine: { value: new THREE.VideoTexture(video) }, area: { value: new THREE.Vector4() }, larghezza: { value: 1 } },
    vertexShader: `
      uniform vec4 area;
      uniform float larghezza;
      varying vec2 vUv;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vUv = vec2((larghezza - p.x - area.x) / area.z, 1.0 - (p.y - area.y) / area.w);
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D immagine;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(immagine, vUv).rgb;
        float luce = dot(c, vec3(0.299, 0.587, 0.114));
        float cb = (c.b - luce) * 0.564;
        float cr = (c.r - luce) * 0.713;
        float pelle = smoothstep(0.01, 0.06, cr) * (1.0 - smoothstep(0.20, 0.28, cr)) * smoothstep(0.02, -0.03, cb);
        float scuro = mix(0.34, 0.20, pelle);
        gl_FragColor = vec4(luce * (1.0 - 0.4 * luce) * scuro * vec3(0.84, 0.74, 1.15) + vec3(0.012, 0.006, 0.03), 1.0);
      }`,
  });
  const geometria = new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0);
  const teli = [];

  return {
    scena,
    aggiorna(riquadri, proiezione, larghezza) {
      const { x0, y0, w, h } = proiezione;
      materiale.uniforms.area.value.set(x0, y0, w, h);
      materiale.uniforms.larghezza.value = larghezza;
      while (teli.length < riquadri.length) {
        const t = new THREE.Mesh(geometria, materiale);
        t.frustumCulled = false;
        teli.push(t);
        scena.add(t);
      }
      teli.forEach((t, i) => {
        const r = riquadri[i];
        t.visible = Boolean(r && r.w > 0 && r.h > 0);
        if (!t.visible) return;
        t.position.set(r.x, r.y, 0);
        t.scale.set(r.w, r.h, 1);
      });
    },
  };
}

export function creaRaggiX(renderer, video) {
  const alone = creaAlone(renderer);
  const fondo = creaFondo(video);
  return {
    ridimensiona(l, a) { alone.ridimensiona(l, a); },
    // disegnaOssa viene chiamata due volte: per l'alone e per l'immagine nitida.
    disegna({ riquadri, proiezione, larghezza, camera, disegnaOssa }) {
      if (!riquadri.length) return;
      fondo.aggiorna(riquadri, proiezione, larghezza);
      alone.prepara(disegnaOssa);
      renderer.render(fondo.scena, camera);
      disegnaOssa();
      alone.disegna();
    },
  };
}
