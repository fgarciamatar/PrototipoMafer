# Mafer Ferretería — Ecommerce

Tienda online de Mafer Ferretería Industrial. Se construye de forma incremental: cada iteración pasa por análisis, diseño, desarrollo, testing, prueba con Mafer y despliegue a producción (ver `docs/iteraciones/`).

Todo se aloja en un VPS de Contabo con Docker: tienda, API y base de datos, en dos ambientes (staging y producción).

| Carpeta | Qué es |
| --- | --- |
| `frontend/` | React + Vite. Hoy es el prototipo completo, con datos en el navegador. En el VPS lo sirve nginx. |
| `backend/` | API en Node + Express + Prisma. |
| `deploy/` | `docker-compose.yml`, Caddyfile, script de deploy con vuelta atrás automática y backups. |
| `docs/` | Guía del VPS (`docs/vps.md`) y notas de cada iteración. |

## Correr en local

Requisitos: Node 22 y PostgreSQL 16 (o Docker, con el comando de más abajo).

```bash
# Backend
cd backend
cp .env.example .env        # completar DATABASE_URL
npm install
npm run db:deploy           # aplica las migraciones
npm run dev                 # http://localhost:3000/api/health

# Frontend (en otra terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173 (pasa /api al backend)
```

Para probar el ambiente completo como en el VPS (necesita Docker):

```bash
cp deploy/env.example deploy/.env    # completar POSTGRES_PASSWORD
docker compose -p mafer-local -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
# http://localhost:8081
```

Comandos útiles en cada carpeta: `npm run lint`, `npm test`. En `backend/`, `npm run db:migrate` crea una migración nueva después de cambiar `prisma/schema.prisma`.

### Cuentas de prueba del prototipo

| Rol | Email | Contraseña |
| --- | --- | --- |
| Admin | admin@mafer.com | admin123 |
| Cliente | cliente@demo.com | demo123 |

## Cómo se trabaja

1. Cada RF es un issue con criterios de aceptación (plantilla "Requisito funcional"), dentro del milestone de su iteración.
2. Rama desde `develop` con el número del issue: `feat/12-filtros-catalogo`.
3. Pull request a `develop`. GitHub Actions corre lint, tests, build, migraciones y construye las imágenes Docker.
4. Revisión propia al día siguiente y merge. `develop` se despliega solo a **staging** en el VPS.
5. Con el OK de Mafer en staging: merge de `develop` a `main`, etiqueta de versión (`v0.2.0`…) y deploy automático a **producción**.
6. Errores urgentes: rama `hotfix/` desde `main`, con test, y después se lleva también a `develop`.

Los cambios de base de datos siempre con migración de Prisma, y compatibles con la versión anterior del código, para poder volver atrás. Cada deploy guarda antes una copia de la base y, si la versión nueva no responde, vuelve sola a la anterior.

## Pasos manuales (una sola vez)

Preparar el VPS siguiendo [`docs/vps.md`](docs/vps.md): seguridad, Docker, Caddy (HTTPS), dominio, secretos de GitHub y backups. Después, en GitHub → Settings → Branches, proteger `main` y `develop`: exigir pull request y que pasen los checks de CI.
