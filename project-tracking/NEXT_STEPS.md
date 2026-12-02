# Siguientes Pasos (NEXT STEPS)

## 1. Desplegar el MVP en tu VPS de Hostinger
Sigue la guía [DEPLOYMENT_VPS.md](../docs/06-devops/DEPLOYMENT_VPS.md):
- Instalar Docker en el VPS (`curl -fsSL https://get.docker.com | sh`).
- Subir/clonar el proyecto y crear `.env` a partir de `.env.example`.
- Ejecutar `docker compose -f docker-compose.prod.yml up -d --build`.
- Ejecutar migraciones: `docker compose -f docker-compose.prod.yml exec server npm run db:migrate --workspace=@sequence/db`.

## 2. Siguiente Fase (cuando ya estén jugando diario en el MVP): Fase 2
- Modos de **3 jugadores** y **2v2 por equipos** (el motor `packages/game-engine` ya soporta `3p` y `2v2`, faltaría habilitar la UI de sala y equipo).
- Salas privadas con enlace directo para invitar sin buscar usuario.

## Referencia Rápida de Despliegue Actual (VPS Compartido)
- Guía de actualización manual en el VPS (`/var/www/sequix`, puerto `8080`): `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`
