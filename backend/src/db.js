import { PrismaClient } from '@prisma/client';

// Una sola conexión para todo el proceso.
export const prisma = new PrismaClient();

// Verifica que la base responde. Lo usa /api/health.
export async function pingDatabase(client = prisma) {
  await client.$queryRaw`SELECT 1`;
}
