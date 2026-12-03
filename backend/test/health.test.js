import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://test',
  APP_ENV: 'test',
  APP_VERSION: 'abc1234',
  CORS_ORIGINS: 'https://tienda.mafer.test',
});

describe('GET /api/health', () => {
  it('responde ok cuando la base responde', async () => {
    const app = createApp({ config, ping: async () => {} });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', env: 'test', version: 'abc1234', db: 'ok' });
  });

  it('responde 503 cuando la base no responde', async () => {
    const app = createApp({
      config,
      ping: async () => {
        throw new Error('sin conexión');
      },
    });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', db: 'error' });
  });
});

describe('API', () => {
  const app = createApp({ config, ping: async () => {} });

  it('devuelve 404 en JSON para rutas desconocidas', async () => {
    const res = await request(app).get('/api/no-existe');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found' });
  });

  it('devuelve 400 si el JSON está mal formado', async () => {
    const res = await request(app)
      .post('/api/no-existe')
      .set('Content-Type', 'application/json')
      .send('{"roto":');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_json' });
  });

  it('permite CORS solo a los orígenes configurados', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'https://tienda.mafer.test');
    expect(ok.headers['access-control-allow-origin']).toBe('https://tienda.mafer.test');

    const blocked = await request(app).get('/api/health').set('Origin', 'https://otro-sitio.test');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('no expone la tecnología del servidor', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
