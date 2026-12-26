import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le HTML statique de chaque page est produit par scripts/build.mjs à partir de
// dist/index.html : ne pas lancer `vite build` seul, il ne générerait que la
// page d'accueil. Utiliser `npm run build`.
export default defineConfig({
  plugins: [react()],
  root: './src',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
})
