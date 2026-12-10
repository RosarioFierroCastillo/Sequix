# Siguientes Pasos (NEXT STEPS)

## Probar `feat/blue-redesign-active-matches` en el VPS (incluye migración SQL!)
1. En el VPS (`ssh root@179.236.90.190`):
   ```bash
   cd /var/www/sequix
   git fetch origin
   git checkout feat/blue-redesign-active-matches
   git pull origin feat/blue-redesign-active-matches
   docker compose -f docker-compose.ip.yml up -d --build
   docker compose -f docker-compose.ip.yml exec server npm run db:migrate --workspace=@sequence/db
   ```
2. Abre `http://179.236.90.190:8080` y prueba:
   - El nuevo diseño Minimalist Blue en Acceso, Inicio, Historial y Mesa.
   - Empezar partidas sin terminarlas, ver **Partidas en curso (X/5)** y retomarlas.
   - Al terminar una partida, cerrar el modal para ver el tablero final en solo lectura.
3. Si todo te gusta, fusionamos `feat/blue-redesign-active-matches` a `main`.

## Referencia Rápida de Despliegue Actual (VPS Compartido)
- Guía de actualización manual en el VPS (`/var/www/sequix`, puerto `8080`): `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`
