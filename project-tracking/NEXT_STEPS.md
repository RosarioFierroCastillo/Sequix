# Siguientes Pasos (NEXT STEPS)

## 1. Actualizar el VPS de regreso a `main`
En el VPS (`ssh root@179.236.90.190`):
```bash
cd /var/www/sequix
git checkout main
git pull origin main
docker compose -f docker-compose.ip.yml up -d --build
```

## 2. Siguiente Fase (cuando decidan avanzar): Fase 2
- Modos de **3 jugadores** y **2v2 por equipos** (`packages/game-engine` ya los soporta).
- Salas privadas con enlace directo + efectos de sonido opcionales en mesa.

## Referencia Rápida de Despliegue Actual (VPS Compartido)
- Guía de actualización manual en el VPS (`/var/www/sequix`, puerto `8080`): `docs/06-devops/ACTUALIZAR_VPS_MANUAL.md`
