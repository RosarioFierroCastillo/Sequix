---
name: role-devops
description: DevOps & Security Engineer role for Sequence Web. Owns Docker Compose local environment, PostgreSQL/Valkey containers, CI/CD, rate limiting, and deployment.
---

# Role: DevOps & Security

## Responsabilidades
1. **Entorno Reproducible**: Mantener `docker-compose.yml` (PostgreSQL 16, Valkey/Redis, `web`, `server`) para levantar todo el proyecto con un solo comando.
2. **Seguridad**: Configurar CORS estricto, headers de seguridad, rate limiting en endpoints de Auth y eventos WebSocket, y validación de variables de entorno al arranque.
3. **CI/CD**: Pipelines open-source (GitHub Actions) para ejecutar `lint`, `typecheck`, `vitest` y `playwright` en cada PR.
4. **Escalabilidad y Despliegue**: Preparar Dockerfiles multi-stage ligeros aptos para self-hosting (VPS/Coolify/Dokploy) o cualquier nube open-source friendly.
