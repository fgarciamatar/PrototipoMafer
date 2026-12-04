import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

// Arma la aplicación sin escuchar un puerto, para poder testearla con Supertest.
// `ping` se inyecta para que los tests no dependan de una base real.
export function createApp({ config, ping }) {
  const app = express();

  app.disable('x-powered-by');
  // En el VPS las peticiones llegan por Caddy y nginx: confiar solo en proxies de la red interna.
  app.set('trust proxy', 'loopback, uniquelocal');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Sin origin = curl, el chequeo de salud del deploy o pedidos del mismo dominio.
        if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (_req, res) => {
    const body = { status: 'ok', env: config.env, version: config.version, db: 'ok' };
    try {
      await ping();
      res.json(body);
    } catch {
      res.status(503).json({ ...body, status: 'degraded', db: 'error' });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_json' });
    }
    console.error(err);
    return res.status(500).json({ error: 'internal_error' });
  });

  return app;
}
