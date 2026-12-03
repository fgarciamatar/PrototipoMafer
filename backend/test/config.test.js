import { describe, it, expect } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('falla si falta DATABASE_URL', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it('falla si PORT no es un número válido', () => {
    expect(() => loadConfig({ DATABASE_URL: 'x', PORT: 'abc' })).toThrow(/PORT/);
  });

  it('usa valores por defecto razonables', () => {
    const config = loadConfig({ DATABASE_URL: 'x' });
    expect(config).toMatchObject({ port: 3000, env: 'local', version: 'dev' });
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });

  it('toma la versión del commit que despliega Render', () => {
    const config = loadConfig({ DATABASE_URL: 'x', RENDER_GIT_COMMIT: '0123456789abcdef' });
    expect(config.version).toBe('0123456');
  });

  it('acepta varios orígenes de CORS separados por coma', () => {
    const config = loadConfig({ DATABASE_URL: 'x', CORS_ORIGINS: 'https://a.test, https://b.test' });
    expect(config.corsOrigins).toEqual(['https://a.test', 'https://b.test']);
  });
});
