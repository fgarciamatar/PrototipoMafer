# Iteración 0 — Fundaciones

**Fechas:** 2 nov – 6 nov 2026 · **Requisitos:** base técnica (sin RF) · **Versión:** `v0.1.0`

## 1. Análisis

Objetivo: que cualquier cambio futuro llegue a producción de forma segura y automática.

Criterios de aceptación:

- **Dado** un pull request a `develop`, **cuando** se abre, **entonces** GitHub Actions corre lint, tests y build del frontend y del backend, y bloquea el merge si algo falla.
- **Dado** un cambio en el esquema sin migración, **cuando** corre la CI, **entonces** falla.
- **Dado** un merge a `develop`, **cuando** termina, **entonces** staging (Vercel + Render) se actualiza solo.
- **Dado** un merge a `main`, **cuando** termina, **entonces** producción se actualiza sola.
- **Dado** el backend desplegado, **cuando** se pide `GET /api/health`, **entonces** responde `200` con `db: "ok"` si la base responde, o `503` si no.
- **Dado** el frontend desplegado, **cuando** se abre la URL, **entonces** se ve el prototipo actual.

## 2. Diseño

```
PrototipoMafer/
  frontend/   React + Vite (el prototipo)      → Vercel
  backend/    Node + Express + Prisma          → Render
  docs/       Plan, decisiones y notas por iteración
  .github/    CI y plantillas de issues y pull requests
  render.yaml Servicios de Render (staging y producción)
```

| Ambiente | Rama | Frontend | Backend | Base de datos |
| --- | --- | --- | --- | --- |
| Local | rama de la funcionalidad | `localhost:5173` | `localhost:3000` | PostgreSQL local |
| Vista previa | pull request | URL de vista previa de Vercel | API de staging | Neon, rama `staging` |
| Staging | `develop` | Vercel (preview de `develop`) | `mafer-api-staging` | Neon, rama `staging` |
| Producción | `main` | Vercel (production) | `mafer-api` | Neon, rama `main` |

Endpoint de esta iteración: `GET /api/health` → `{ status, env, version, db }`.

Modelo de datos: solo la conexión. Las primeras tablas (categorías y productos) se diseñan en la iteración 1.

## 3. Desarrollo

- [x] Repo reorganizado en `frontend/` y `backend/`
- [x] Backend con Express, Helmet, CORS por lista de orígenes, Prisma y `/api/health`
- [x] Configuración validada al arrancar (falla si falta `DATABASE_URL`)
- [x] Cliente de API en el frontend (`src/api.js`) con `VITE_API_URL`
- [x] ESLint en los dos proyectos
- [x] CI en GitHub Actions con PostgreSQL de servicio
- [x] `render.yaml` con los dos servicios
- [x] Plantillas de issue (requisito, error) y de pull request

## 4. Testing

- Backend: 11 tests (configuración, health, 404, JSON inválido, CORS, cabeceras) + 1 de integración contra PostgreSQL.
- Frontend: 8 tests de precio final, formato de pesos, cotización simulada y estados de pedido.
- CI: verifica que el esquema de Prisma no tenga cambios sin migración.

## 5. Prueba

Pendiente de las cuentas de Vercel, Render y Neon (ver "Pasos manuales" en el README). Checklist:

- [ ] La URL de staging muestra el prototipo
- [ ] `https://<api-staging>/api/health` responde `db: "ok"`
- [ ] Un pull request de prueba muestra la CI en verde y la vista previa de Vercel

## 6. Despliegue

- [ ] Merge de `develop` a `main`
- [ ] Etiqueta `v0.1.0`
- [ ] Producción: la tienda abre y `/api/health` responde `ok`
