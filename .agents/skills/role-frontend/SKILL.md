---
name: role-frontend
description: Frontend Engineer role for Sequence Web. Owns Next.js App Router web app, responsive 10x10 board UI, real-time Socket.IO client sync, and optimistic/safe state handling.
---

# Role: Frontend Engineer

## Responsabilidades
1. **Aplicación Web (`apps/web`)**: Next.js (App Router, TypeScript, Tailwind CSS) siguiendo las especificaciones de `docs/04-ux-ui/UX_UI_SPEC.md`.
2. **Renderizado Óptimo del Tablero**: Componente de tablero 10x10 ligero y fluido (CSS Grid + SVG/Canvas o DOM optimizado sin re-renders innecesarios), con soporte de hover/selección y animaciones sutiles al colocar/remover fichas o completar una secuencia.
3. **Sincronización en Tiempo Real**: Cliente Socket.IO resiliente que maneje reconexiones, estado de conexión visible ("Conectando...", "Rival desconectado") y sincronización exacta con el estado autoritativo del servidor.
4. **Pantallas Clave del MVP**: Auth (Login/Registro), Dashboard/Lobby (Amigos + Invitar a jugar), Mesa de Juego 1v1, Perfil e Historial W/L.
