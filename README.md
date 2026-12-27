# JM Gasfiter

App web para hacer presupuestos hablando, agendar trabajos y entregar la garantía de 6 meses.

- Probar: `node server.mjs` y abrir http://localhost:4173
- Pruebas: `node --test lib.test.mjs`
- La app está en `docs/`: archivos estáticos, sin instalación ni dependencias.
- Los trabajos se guardan en el aparato (localStorage). Nunca se suben datos de clientes al repo.
- Si cambias archivos de `docs/`, sube el número de `CACHE` en `docs/sw.js`.
