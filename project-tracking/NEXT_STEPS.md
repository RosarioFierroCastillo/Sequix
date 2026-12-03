# Siguientes Pasos (NEXT STEPS)

## Probar la rama `feat/board-ux-improvements` en tu VPS (sin tocar `main`)
1. En el VPS (`ssh root@179.236.90.190`):
   ```bash
   cd /var/www/sequix
   git fetch origin
   git checkout feat/board-ux-improvements
   git pull origin feat/board-ux-improvements
   docker compose -f docker-compose.ip.yml up -d --build
   ```
2. Si quieres volver a la versión anterior (`main`):
   ```bash
   cd /var/www/sequix
   git checkout main
   docker compose -f docker-compose.ip.yml up -d --build
   ```
3. Si todo te gusta en vivo, fusionamos `feat/board-ux-improvements` a `main` en GitHub.

## Referencia Rápida de Despliegue Actual (VPS Compartido)
- Guía de actualización manual en el VPS (`/var/www/sequix`, puerto `8080`): `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`
