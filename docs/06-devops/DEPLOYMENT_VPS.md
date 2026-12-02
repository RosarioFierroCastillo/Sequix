# Guía de Despliegue en VPS (Hostinger / Ubuntu + Docker)

**Owner:** DevOps (`role-devops`)  
**Última actualización:** 2026-12-01

---

## 1. Requisitos en tu VPS
- Ubuntu 22.04 / 24.04 (1–2 vCPU, 2–4 GB RAM son suficientes).
- Un dominio o subdominio apuntando a la IP pública de tu VPS (`Registro A -> IP_VPS`) para HTTPS automático con Caddy (o usar `:80` / IP directa si es solo prueba interna).
- Puertos `80` y `443` abiertos en el firewall de Hostinger / `ufw`.

---

## 2. Instalar Docker en el VPS (1 comando)
```bash
curl -fsSL https://get.docker.com | sh
```

---

## 3. Clonar y Configurar `.env`
```bash
git clone <TU_REPO_URL> sequence
cd sequence
cp .env.example .env
```

Edita `.env` con tus valores reales de producción:
```env
DOMAIN=sequence.tudominio.com
WEB_ORIGIN=https://sequence.tudominio.com
NEXT_PUBLIC_API_URL=https://sequence.tudominio.com
NEXT_PUBLIC_WS_URL=https://sequence.tudominio.com

POSTGRES_USER=sequence
POSTGRES_PASSWORD=pon_una_password_fuerte_aqui
POSTGRES_DB=sequence
JWT_SECRET=pon_un_secreto_aleatorio_de_al_menos_32_caracteres
```

---

## 4. Levantar Producción y Aplicar Migraciones
```bash
# Construir e iniciar todos los contenedores (Postgres, Valkey, Server, Web, Caddy)
docker compose -f docker-compose.prod.yml up -d --build

# Aplicar las migraciones SQL de Drizzle en PostgreSQL
docker compose -f docker-compose.prod.yml exec server npm run db:migrate --workspace=@sequence/db
```

---

## 5. Verificar Salud
- Abre `https://sequence.tudominio.com/health` → debe responder `{"ok":true,"service":"sequence-server"}`.
- Abre `https://sequence.tudominio.com` → verás la pantalla de login de Sequence Web con SSL automático.

---

## 6. Auto-Deploy con GitHub Actions (`.github/workflows/deploy.yml`)
El repositorio ya incluye CI (`ci.yml`) y auto-deploy (`deploy.yml`). Para activarlo:

1. **En tu VPS (solo la primera vez):**
   ```bash
   mkdir -p /opt/sequence
   git clone <TU_REPO_URL> /opt/sequence
   cd /opt/sequence
   cp .env.example .env
   # Edita .env con tus valores de producción
   ```
2. **En GitHub (`Settings -> Secrets and variables -> Actions`):**
   Agrega estos Secrets:
   - `VPS_HOST`: IP pública de tu VPS de Hostinger
   - `VPS_USER`: usuario SSH (ej. `root` o tu usuario sudo)
   - `VPS_SSH_KEY`: tu llave privada SSH (`id_ed25519`)
   - `VPS_PORT`: `22` (opcional)

A partir de ese momento, cada `git push` a `main` desplegará automáticamente los cambios y aplicará migraciones.
