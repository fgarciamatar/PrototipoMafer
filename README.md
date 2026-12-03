# Mafer Ferretería — Ecommerce

Tienda online de Mafer Ferretería Industrial. Se construye de forma incremental: cada iteración pasa por análisis, diseño, desarrollo, testing, prueba con Mafer y despliegue a producción (ver `docs/iteraciones/`).

| Carpeta | Qué es | Dónde se despliega |
| --- | --- | --- |
| `frontend/` | React + Vite. Hoy es el prototipo completo, con datos en el navegador. | Vercel |
| `backend/` | API en Node + Express + Prisma (PostgreSQL). | Render |
| `docs/` | Notas de cada iteración. | — |

## Correr en local

Requisitos: Node 22 y PostgreSQL 16 (o una base gratuita de Neon).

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
npm run dev                 # http://localhost:5173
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
3. Pull request a `develop`. GitHub Actions corre lint, tests, build y migraciones; Vercel publica una vista previa.
4. Revisión propia al día siguiente y merge. `develop` se despliega solo a **staging**.
5. Con el OK de Mafer en staging: merge de `develop` a `main`, etiqueta de versión (`v0.2.0`…) y deploy automático a **producción**.
6. Errores urgentes: rama `hotfix/` desde `main`, con test, y después se lleva también a `develop`.

Los cambios de base de datos siempre con migración de Prisma, y compatibles con la versión anterior del código, para poder volver atrás con un clic.

## Pasos manuales (una sola vez)

Lo que no se puede automatizar desde el repo:

1. **Neon:** crear el proyecto `mafer` con dos ramas de base, `main` (producción) y `staging`. Copiar las dos connection strings.
2. **Render:** New → Blueprint → este repositorio. Crea `mafer-api-staging` (rama `develop`) y `mafer-api` (rama `main`). Cargar en cada uno `DATABASE_URL` y `CORS_ORIGINS` (la URL de Vercel de ese ambiente).
3. **Vercel:** en el proyecto existente, Settings → General → **Root Directory = `frontend`**. En Environment Variables, `VITE_API_URL` con la URL de `mafer-api` para Production y la de `mafer-api-staging` para Preview.
4. **GitHub:** Settings → Branches → proteger `main` y `develop`: exigir pull request y que pasen los checks de CI.
