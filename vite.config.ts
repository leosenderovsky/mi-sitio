import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import cssInjectedByJs from 'vite-plugin-css-injected-by-js'
import compression from 'vite-plugin-compression'
import prerender from '@prerenderer/rollup-plugin'

const prerenderRoutes = [
  '/audiovisual/edicion',
  '/audiovisual/edicion/experiencia',
  '/audiovisual/guion',
  '/audiovisual/guion/experiencia',
  '/audiovisual/docencia',
  '/audiovisual/docencia/experiencia',
  '/audiovisual/critica',
  '/audiovisual/critica/experiencia',
  '/web',
  '/web/experiencia',
  '/ia',
  // OPCIONAL (misma causa, mismo efecto): resto de subrutas de sección que
  // hoy caen al fallback SPA con canonical a la home. Descomentar si se quiere:
  // '/audiovisual/edicion/portfolio/videos',
  // '/audiovisual/edicion/portfolio/reels',
  // '/audiovisual/guion/portfolio',
  // '/audiovisual/guion/consultoria',
  // '/audiovisual/docencia/entrevistas',
  // '/ia/portfolio',
]

// Prerender es best-effort: si Puppeteer no puede lanzar Chromium
// (falta el binario, sandboxing, CI sin navegador), no debe romper
// el build completo; el index.html estático ya cubre el SEO crítico.
const prerenderPlugin = (() => {
  try {
    return prerender({
      routes: prerenderRoutes,
      renderer: '@prerenderer/renderer-puppeteer',
      rendererOptions: {
        renderAfterTime: 2500,
        timeout: 30000,
        headless: true,
        skipThirdPartyRequests: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      },
      postProcess(renderedRoute) {
        renderedRoute.html = renderedRoute.html
          .replace(/http:\/\/localhost:\d+/g, 'https://leosenderovsky.com.ar')
          .replace(/http:\/\/127\.0\.0\.1:\d+/g, 'https://leosenderovsky.com.ar')
      },
    })
  } catch (err) {
    console.warn('[prerender] deshabilitado por error de configuración:', err)
    return null
  }
})()

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cssInjectedByJs({
      // Inyectar el CSS del pdf-viewer via JS (solo cuando el chunk se carga)
      // en lugar de como <link> global en index.html
      relativeCSSInjection: true,
    }),
    compression({
      algorithm: 'brotliCompress',
      ext: '.br',
      threshold: 1024,
    }),
    ...(prerenderPlugin ? [prerenderPlugin] : []),
    compression({
      algorithm: 'gzip',
      ext: '.gz',
      threshold: 1024,
    }),
  ],
  assetsInclude: ['**/*.pdf'],
  build: {
    cssCodeSplit: true,
    modulePreload: {
      resolveDependencies: (_filename, deps) => {
        return deps.filter((dep) => !dep.includes('pdf-viewer'));
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('react-pdf') || id.includes('pdfjs-dist')) {
            return 'pdf-viewer';
          }
          if (id.includes('framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/react-router-dom') || id.includes('node_modules/react-router/')) {
            return 'vendor-router';
          }
          if (id.includes('node_modules/react-helmet-async')) {
            return 'vendor-helmet';
          }
        },
      },
    },
  },
})
