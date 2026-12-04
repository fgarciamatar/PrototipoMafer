# Iteración 0 — Fundaciones

**Fechas:** 2 nov – 6 nov 2026 · **Requisitos:** base técnica (sin RF) · **Versión:** `v0.1.0`

## 1. Análisis

Objetivo: que cualquier cambio futuro llegue a producción, en el VPS de Contabo, de forma segura y automática.

Criterios de aceptación:

- **Dado** un pull request a `develop`, **cuando** se abre, **entonces** GitHub Actions corre lint, tests y build del frontend y del backend, construye las imágenes Docker y bloquea el merge si algo falla.
- **Dado** un cambio en el esquema sin migración, **cuando** corre la CI, **entonces** falla.
- **Dado** un merge a `develop`, **cuando** pasa la CI, **entonces** staging se actualiza solo en el VPS.
- **Dado** un merge a `main`, **cuando** pasa la CI, **entonces** producción se actualiza sola en el VPS.
- **Dado** un deploy, **cuando** la versión nueva no responde, **entonces** se restaura la anterior y el job de GitHub queda en rojo.
- **Dado** un deploy, **cuando** empieza, **entonces** se guarda una copia de la base antes de migrar.
- **Dado** el sistema publicado, **cuando** se pide `GET /api/health`, **entonces** responde `200` con `db: "ok"` si la base responde, o `503` si no.
- **Dado** staging, **cuando** alguien entra sin usuario y contraseña, **entonces** recibe `401`.

## 2. Diseño

```
PrototipoMafer/
  frontend/   React + Vite (el prototipo) + Dockerfile con nginx
  backend/    Node + Express + Prisma + Dockerfile
  deploy/     docker-compose.yml, Caddyfile, deploy.sh, backup.sh
  docs/       Guía del VPS y notas por iteración
  .github/    CI/CD y plantillas de issues y pull requests
```

```
Internet ──HTTPS──▶ Caddy (VPS)
                     ├─ maferferreteria.com          ─▶ :8080 ─▶ mafer-production: web (nginx) ─▶ api ─▶ db
                     └─ staging.maferferreteria.com  ─▶ :8081 ─▶ mafer-staging:    web (nginx) ─▶ api ─▶ db
```

| Ambiente | Rama | Dónde | Base de datos |
| --- | --- | --- | --- |
| Local | rama de la funcionalidad | tu computadora (`npm run dev` o Docker) | PostgreSQL local |
| Staging | `develop` | VPS, `staging.maferferreteria.com`, con usuario y contraseña | contenedor `db` de `mafer-staging` |
| Producción | `main` | VPS, `maferferreteria.com` | contenedor `db` de `mafer-production` |

- La tienda y la API comparten dominio: nginx pasa `/api` al contenedor de la API, así no hace falta CORS ni un subdominio aparte.
- La base no expone puertos; solo la ve su API.
- Endpoint de esta iteración: `GET /api/health` → `{ status, env, version, db }`.
- Modelo de datos: solo la conexión. Las primeras tablas (categorías y productos) se diseñan en la iteración 1.

## 3. Desarrollo

- [x] Repo reorganizado en `frontend/` y `backend/`
- [x] Backend con Express, Helmet, CORS por lista de orígenes, Prisma y `/api/health`
- [x] Configuración validada al arrancar (falla si falta `DATABASE_URL`)
- [x] Cliente de API en el frontend (`src/api.js`), mismo dominio por defecto
- [x] Dockerfiles: API (Node 22, usuario sin privilegios) y tienda (build de Vite servido por nginx)
- [x] `deploy/docker-compose.yml` por ambiente, Caddyfile con HTTPS y staging protegido
- [x] `deploy.sh`: copia previa, migraciones, chequeo de salud y vuelta atrás automática
- [x] `backup.sh`: copia diaria verificada, 14 días, copia externa opcional con rclone
- [x] CI/CD en GitHub Actions: lint, tests, migraciones, imágenes Docker y deploy por SSH
- [x] Guía paso a paso del VPS en `docs/vps.md`
- [x] Plantillas de issue (requisito, error) y de pull request

## 4. Testing

- Backend: 11 tests (configuración, health, 404, JSON inválido, CORS, cabeceras) + 1 de integración contra PostgreSQL.
- Frontend: 8 tests de precio final, formato de pesos, cotización simulada y estados de pedido.
- CI: verifica que el esquema de Prisma no tenga cambios sin migración.
- Deploy probado en un VPS simulado con Docker: deploy limpio, segundo deploy con copia previa, vuelta atrás ante una versión que no responde, backup diario, Caddy con clave en staging y headers de seguridad de nginx.

## 5. Prueba

Pendiente de preparar el VPS (`docs/vps.md`). Checklist:

- [ ] `https://staging.maferferreteria.com` pide clave y muestra la tienda
- [ ] `https://staging.maferferreteria.com/api/health` responde `db: "ok"`
- [ ] Un merge a `develop` despliega solo y la versión de `/api/health` cambia
- [ ] Existe una copia en `/opt/mafer/production/backups` al día siguiente

## 6. Despliegue

- [ ] Merge de `develop` a `main`
- [ ] Etiqueta `v0.1.0`
- [ ] Producción: `https://maferferreteria.com` abre y `/api/health` responde `ok`
