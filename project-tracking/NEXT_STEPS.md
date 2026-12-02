# Siguientes Pasos (NEXT STEPS)

## 1. Subir los cambios de la Sesión #2 a GitHub y actualizar tu VPS
1. En tu PC (`c:\sequence`):
   ```powershell
   git add .
   git commit -m "feat: fix MVP friends/auth bugs and redesign Sequix tabletop UI/UX"
   git push origin main
   ```
2. En el VPS (`ssh root@179.236.90.190`), sigue `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`:
   ```bash
   cd /var/www/sequix
   git pull origin main
   docker compose -f docker-compose.ip.yml up -d --build
   docker compose -f docker-compose.ip.yml exec server npm run db:migrate --workspace=@sequence/db
   ```
3. Abre `http://179.236.90.190:8080` y verifica:
   - Iniciar sesión con los 2 usuarios existentes (ya no se cerrará la sesión).
   - Ver la solicitud pendiente enviada/recibida, aceptarla y jugar una partida 1v1 completa en la nueva mesa Sequix.

## 2. Siguiente Fase (cuando validen el MVP en vivo): Fase 2
- Modos de **3 jugadores** y **2v2 por equipos** (`packages/game-engine` ya los soporta).
- Salas privadas con enlace directo + efectos de sonido opcionales en mesa.

## Referencia Rápida de Despliegue Actual (VPS Compartido)
- Guía de actualización manual en el VPS (`/var/www/sequix`, puerto `8080`): `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`
