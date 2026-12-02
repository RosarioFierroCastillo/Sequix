# Sequence Web (Open Source)

Recreación web en tiempo real del juego de mesa **Sequence**, diseñada con arquitectura escalable, motor de juego autoritativo y tecnologías 100% open-source.

## Estructura del Proyecto

```text
c:\sequence\
├── AGENTS.md                     # Protocolo del Orquestador y equipo de agentes
├── .agents/skills/               # Definición de roles especializados (PO, Architect, DBA, UX/UI, Dev, QA, DevOps)
├── project-tracking/             # Control de sesiones, estado actual, roadmap, backlog y decisiones (ADRs)
│   ├── STATUS.md                 # Punto de partida para retomar cualquier sesión
│   ├── NEXT_STEPS.md             # Siguientes pasos accionables
│   ├── ROADMAP.md                # Fases: MVP -> Multi-jugador -> Lanzamiento Público
│   ├── BACKLOG.md                # Épicas e historias de usuario con criterios de aceptación
│   ├── DECISION_LOG.md           # Registro de decisiones técnicas (ADRs)
│   └── SESSION_LOG.md            # Historial cronológico de sesiones
└── docs/                         # Documentación maestra del proyecto
    ├── 01-product/               # Requerimientos (FR/NFR) y Reglas Oficiales de Sequence
    ├── 02-architecture/          # Arquitectura técnica y estructura del futuro código
    ├── 03-database/              # Diseño de base de datos PostgreSQL
    ├── 04-ux-ui/                 # Especificación de UX/UI y tablero 10x10
    └── 05-qa/                    # Plan de pruebas y matriz de casos borde
```

## Cómo continuar en una nueva sesión
Solo abre una conversación en este workspace y pide:
> *"Hola Orquestador, ¿en qué nos quedamos y qué sigue?"*

El Orquestador leerá `project-tracking/STATUS.md` y `project-tracking/NEXT_STEPS.md` automáticamente.
