import { describe, it, expect, afterAll } from 'vitest';

// Corre solo si hay una base real (en GitHub Actions hay un PostgreSQL de servicio).
const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('base de datos (integración)', async () => {
  const { prisma, pingDatabase } = await import('../src/db.js');

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('se conecta a PostgreSQL', async () => {
    await expect(pingDatabase(prisma)).resolves.toBeUndefined();
  });
});
