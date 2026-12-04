# VPS de Contabo: preparación y operación

Todo corre en un solo VPS: la tienda, la API y la base de datos, en dos ambientes separados (staging y producción).

```
Internet ──HTTPS──▶ Caddy (en el VPS, certificados automáticos)
                     ├─ maferferreteria.com          ─▶ 127.0.0.1:8080 ─▶ mafer-production: web (nginx) ─▶ api ─▶ db
                     └─ staging.maferferreteria.com  ─▶ 127.0.0.1:8081 ─▶ mafer-staging:    web (nginx) ─▶ api ─▶ db
```

- Cada ambiente es un `docker compose` con tres contenedores: `web` (la tienda + proxy de `/api`), `api` y `db` (PostgreSQL 16).
- La base de datos no tiene puertos abiertos: solo la ve su API.
- Staging pide usuario y contraseña, y no aparece en Google.
- GitHub Actions despliega solo: `develop` → staging, `main` → producción (`deploy/deploy.sh`).

Un VPS de Contabo de 4 vCPU y 8 GB alcanza de sobra para los dos ambientes.

## 1. Primer ingreso y seguridad (como root)

Ubuntu 24.04. Reemplazar `TU_CLAVE_PUBLICA` por el contenido de tu `~/.ssh/id_ed25519.pub`.

```bash
apt update && apt -y upgrade
apt -y install ufw fail2ban unattended-upgrades git curl
adduser --disabled-password --gecos "" deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
echo "TU_CLAVE_PUBLICA" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
usermod -aG sudo deploy && passwd deploy
```

Probá entrar como `deploy` desde otra terminal **antes** de seguir. Después cerrá el acceso por contraseña y el de root:

```bash
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/; s/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
systemctl restart ssh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
dpkg-reconfigure -f noninteractive unattended-upgrades
```

## 2. Docker y Caddy

```bash
curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy

apt -y install debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update && apt -y install caddy
```

Docker publica los puertos `8080` y `8081` solo en `127.0.0.1`, así que el firewall no necesita abrirlos.

## 3. Dominio

En el proveedor del dominio, registros **A** apuntando a la IP del VPS: `maferferreteria.com`, `www.maferferreteria.com` y `staging.maferferreteria.com`.

Mientras el dominio no esté listo se puede usar `sslip.io`, que no requiere configurar nada: con la IP `203.0.113.10`, usar `tienda.203.0.113.10.sslip.io` y `staging.203.0.113.10.sslip.io`.

## 4. Código y configuración (como deploy)

```bash
sudo install -d -o deploy -g deploy /opt/mafer/staging /opt/mafer/production
git clone https://github.com/fgarciamatar/PrototipoMafer.git /opt/mafer/staging/repo
git clone https://github.com/fgarciamatar/PrototipoMafer.git /opt/mafer/production/repo
cp /opt/mafer/staging/repo/deploy/env.example /opt/mafer/staging/.env
cp /opt/mafer/staging/repo/deploy/env.example /opt/mafer/production/.env
chmod 600 /opt/mafer/*/.env
openssl rand -hex 24   # una contraseña distinta para cada .env
```

Si el repo es privado, crear una deploy key de solo lectura (`ssh-keygen -t ed25519 -f ~/.ssh/repo_key`, cargar la pública en GitHub → Settings → Deploy keys) y clonar con la URL `git@github.com:…`.

Editar cada `.env`:

| Variable | staging | production |
| --- | --- | --- |
| `APP_ENV` | `staging` | `production` |
| `WEB_PORT` | `8081` | `8080` |
| `POSTGRES_PASSWORD` | una contraseña | otra contraseña |
| `CORS_ORIGINS` | `https://staging.maferferreteria.com` | `https://maferferreteria.com` |

## 5. HTTPS con Caddy

```bash
sudo cp /opt/mafer/production/repo/deploy/Caddyfile /etc/caddy/Caddyfile
caddy hash-password    # escribir la contraseña de staging; copia el resultado
sudo tee /etc/caddy/caddy.env > /dev/null <<'ENV'
SHOP_DOMAIN=maferferreteria.com, www.maferferreteria.com
STAGING_DOMAIN=staging.maferferreteria.com
STAGING_PASSWORD_HASH=pegar-el-hash-acá
ENV
sudo systemctl edit caddy    # agregar estas dos líneas y guardar:
#   [Service]
#   EnvironmentFile=/etc/caddy/caddy.env
sudo systemctl restart caddy
```

## 6. Deploy automático desde GitHub

En el VPS, una clave solo para GitHub Actions:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_actions -N "" -C github-actions
cat ~/.ssh/github_actions.pub >> ~/.ssh/authorized_keys
cat ~/.ssh/github_actions        # va en el secreto VPS_SSH_KEY
```

Desde tu computadora: `ssh-keyscan -H IP_DEL_VPS` (va en `VPS_KNOWN_HOSTS`).

En GitHub → Settings → Environments, crear `staging` y `production` con estos secretos en cada uno:

| Secreto | Valor |
| --- | --- |
| `VPS_HOST` | IP del VPS |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | la clave privada `github_actions` |
| `VPS_KNOWN_HOSTS` | la salida de `ssh-keyscan` |

En el environment `production`, en "Deployment branches", permitir solo `main`.

Primer deploy a mano (después lo hace GitHub Actions en cada merge):

```bash
cd /opt/mafer/staging/repo && git fetch && bash deploy/deploy.sh staging "$(git rev-parse origin/develop)"
cd /opt/mafer/production/repo && git fetch && bash deploy/deploy.sh production "$(git rev-parse origin/main)"
```

## 7. Copias de seguridad

Con la base en el propio VPS, las copias son responsabilidad nuestra. Hay tres capas:

1. **Antes de cada deploy**, `deploy.sh` guarda una copia en `/opt/mafer/<ambiente>/backups/pre-deploy-*.sql.gz`.
2. **Todos los días**, `backup.sh` guarda una copia de producción y conserva 14 días. Programarla con `crontab -e` (como deploy):
   ```
   15 3 * * * /opt/mafer/production/repo/deploy/backup.sh >> /opt/mafer/production/backups/backup.log 2>&1
   ```
3. **Fuera del VPS**: si el VPS se pierde, se pierden también las copias que están en él. Instalar `rclone`, configurar un destino (Object Storage de Contabo o Google Drive) y agregar `RCLONE_REMOTE=destino:mafer-backups` al `.env` de producción.

Restaurar una copia en una base vacía:

```bash
cd /opt/mafer/production
gunzip -c backups/mafer-AAAAMMDD-HHMMSS.sql.gz | docker compose -p mafer-production -f repo/deploy/docker-compose.yml --env-file .env exec -T db psql -U mafer -d mafer
```

Una vez por mes conviene restaurar la copia de producción en staging, para confirmar que las copias sirven.

## 8. Operación diaria

| Para | Comando (en `/opt/mafer/<ambiente>`) |
| --- | --- |
| Ver estado | `docker compose -p mafer-<ambiente> -f repo/deploy/docker-compose.yml --env-file .env ps` |
| Ver logs de la API | `… logs -f api` |
| Volver a una versión anterior | `bash repo/deploy/deploy.sh <ambiente> <commit o tag>` |
| Ver la versión publicada | `curl -s http://127.0.0.1:<WEB_PORT>/api/health` |

Si una versión nueva no responde, `deploy.sh` vuelve sola a la anterior y el job de GitHub queda en rojo.

Monitoreo gratuito: UptimeRobot consultando `https://maferferreteria.com/api/health` cada 5 minutos y avisando por email.
