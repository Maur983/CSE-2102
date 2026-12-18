//import react from '@vitejs/plugin-react'
//import { defineConfig } from 'vite'

// https://vite.dev/config/
//export default defineConfig({
//  plugins: [react()],
//})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
    server: {
      watch: {
    usePolling: true,
    },
        host: true,

        port: 5173,
        strictPort: true,

      },
    });