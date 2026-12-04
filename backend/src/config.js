// Lee y valida la configuración desde variables de entorno.
// Falla al arrancar si falta algo obligatorio, en lugar de fallar con el primer pedido.

export function loadConfig(env = process.env) {
  const missing = ['DATABASE_URL'].filter((key) => !env[key]);
  if (missing.length) {
    throw new Error(`Faltan variables de entorno: ${missing.join(', ')}. Ver backend/.env.example`);
  }

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`PORT inválido: ${env.PORT}`);
  }

  return {
    port,
    env: env.APP_ENV ?? 'local',
    version: env.APP_VERSION ?? 'dev', // deploy.sh pasa el commit desplegado
    corsOrigins: (env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
