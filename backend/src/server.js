import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { prisma, pingDatabase } from './db.js';

const config = loadConfig();
const app = createApp({ config, ping: () => pingDatabase(prisma) });

const server = app.listen(config.port, () => {
  console.log(`API Mafer (${config.env}) escuchando en el puerto ${config.port}`);
});

// Docker manda SIGTERM al reemplazar el contenedor en cada deploy: cerramos prolijo.
async function shutdown(signal) {
  console.log(`${signal} recibido, cerrando…`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
