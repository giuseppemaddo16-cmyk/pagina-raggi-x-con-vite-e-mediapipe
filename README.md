# Raggi X

Pagina web con Vite, Three.js e MediaPipe: pizzica pollice e indice, trascina un riquadro
e dentro vedi il cranio e le ossa delle mani.

    npm install
    npm run dev

`public/cranio.glb` e `public/mano.glb` sono generati da `modelli/` (Python con numpy, scipy,
scikit-image, trimesh, fast-simplification):

    python modelli/cranio.py public/cranio.glb
    python modelli/mano.py public/mano.glb
