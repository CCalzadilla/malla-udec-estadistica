# Malla Interactiva — Ingeniería Estadística (UdeC)

[![Ver Malla Interactiva](https://img.shields.io/badge/Malla%20Interactiva-GitHub%20Pages-005696?style=flat&logo=github)](https://ccalzadilla.github.io/malla-udec-estadistica/)
![D3.js](https://img.shields.io/badge/D3.js-v5%20SVG-F9A03C?style=flat&logo=d3dotjs&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-4.4.1-7952B3?style=flat&logo=bootstrap&logoColor=white)
![jQuery](https://img.shields.io/badge/jQuery-3.4.1-0769AD?style=flat&logo=jquery&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-nginx-2496ED?style=flat&logo=docker&logoColor=white)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-brightgreen?style=flat)

Plataforma web interactiva para visualizar y planificar la malla curricular de **Ingeniería Estadística** de la **Universidad de Concepción (UdeC)**. Es una adaptación independiente desarrollada por [Catalina Calzadilla](https://github.com/CCalzadilla) y basada en el proyecto open-source [booterman98/malla-interactiva](https://github.com/booterman98/malla-interactiva).

**Acceder a la malla interactiva:** https://ccalzadilla.github.io/malla-udec-estadistica/

## Características
- Visualización de los **10 semestres**, **47 asignaturas** y **208 créditos UdeC**.
- Marcado de ramos aprobados con desbloqueo automático de prerrequisitos (guardado en el navegador).
- Indicador de semestre de dictación (**`I`** impar, **`P`** par, **`A`** ambos, **`PLEV`**) según horarios del Departamento de Estadística UdeC.
- Calculadora de promedio ponderado semestral y acumulado (escala 1.0 a 7.0).
- Filtro por paridad/PLEV, búsqueda de ramos y exportación/importación del avance.
- **Electivos referenciales** (`electivos/`): catálogo referencial con filtros, búsqueda, resúmenes breves y descargo de responsabilidad (sin garantía de dictación; se dictan 3 por semestre y se eligen por mayoría).
- **Generador automático de horario** (`horario/`):
  - Basado en los horarios oficiales de `cfm.cl` (EST, MAT y DIM) para `2027-1` y `2026-2`.
  - Carga rápida por semestre (I–X), filtro automático por paridad (oculta ramos no dictados en el período) y selección de secciones reales (por ejemplo, Cálculo III).
  - Grupo **Electivos / Otros CFM** con ramos adicionales publicados en los PDFs oficiales de la CFM.
  - **Bloques propios / otra facultad** (inglés, complementarias, deportes, trabajo, etc.) persistidos en el navegador y respetados por el generador para evitar topes.
  - **Arrastrar y soltar (drag & drop)** para cualquier ramo (propio o CFM), con persistencia local, etiqueta `movido` y botón para restaurar los horarios originales de la CFM.
  - Exportación a **XLSX** (plantilla de 2 filas por bloque con 8 colores distintos y hoja de resumen) y a **PDF horizontal** (A4).
- **Evaluaciones y certámenes** (dentro de `horario/`):
  - Muestra las fechas de los ramos seleccionados en tu horario (según `cfm.cl`).
  - Detección de **topes** únicamente cuando dos evaluaciones coinciden el **mismo día y mismo horario**.
  - Exportación a **`.ics`** (`America/Santiago`) compatible con Google Calendar y Apple Calendar.
- Modo claro, modo oscuro automático según el sistema y modo de alto contraste, activables desde la barra superior.

## Datos de la carrera
- [`data/data_EST.json`](data/data_EST.json): asignaturas, créditos UdeC, prerrequisitos, paridad de dictación y PLEV.
- [`data/colors_EST.json`](data/colors_EST.json): categorías y colores.
- [`data/info_EST.json`](data/info_EST.json): descripciones, equivalencias y horarios referenciales.
- [`data/carreras.json`](data/carreras.json): configuración de la carrera (`EST`).
- [`data/electivos_EST.json`](data/electivos_EST.json): opciones referenciales de electivos (resúmenes breves, sin garantía de dictación).
- [`data/horarios_CFM.json`](data/horarios_CFM.json): horarios oficiales publicados por la CFM (`2027-1` y `2026-2`) para EST, MAT y DIM.
- [`data/evaluaciones_CFM.json`](data/evaluaciones_CFM.json): calendario oficial de evaluaciones/certámenes publicado por la CFM.

## Actualización automática (2027-1)
El workflow [`.github/workflows/update-horarios.yml`](.github/workflows/update-horarios.yml) se ejecuta automáticamente los **lunes y jueves entre enero y marzo a las 13:00 UTC** (~10:00 AM en Chile), y también puede ejecutarse manualmente (`workflow_dispatch`). Revisa los PDFs oficiales de horarios y evaluaciones en `cfm.cl` (`EST`, `MAT` y `DIM`):
- [`scripts/update_horarios_cfm.py`](scripts/update_horarios_cfm.py): actualiza `data/horarios_CFM.json`.
- [`scripts/update_evaluaciones_cfm.py`](scripts/update_evaluaciones_cfm.py): actualiza `data/evaluaciones_CFM.json`.

Si detecta cambios reales, hace commit, sube los datos y dispara el despliegue en GitHub Pages.

## Ejecutar en local
No requiere build ni dependencias npm. Solo levanta un servidor estático:

```bash
python3 -m http.server 8000
```

y abre `http://localhost:8000/`. También puedes usar `npm start`.

## Estructura
- `index.html`: malla curricular interactiva.
- `prioridad/`: calculadora de promedio ponderado.
- `electivos/`: opciones referenciales de electivos con filtros, búsqueda y descargo de responsabilidad.
- `horario/`: generador automático de horario desde `cfm.cl` (bloques propios, drag & drop, exportación XLSX/PDF horizontal) y calendario de evaluaciones (`.ics`).
- `contact/`: créditos y contacto.
- `scripts/`: scripts de actualización automática de horarios y evaluaciones desde `cfm.cl`.
- `.github/workflows/`: despliegue en GitHub Pages y actualización automática de datos CFM.
- `js/`: lógica de la aplicación (se carga directamente, sin bundle).
- `css/`: estilos y modo oscuro.
- `views/`: header y footer compartidos.

## Créditos y licencia
Este proyecto es una adaptación independiente para la carrera de Ingeniería Estadística de la UdeC y no está afiliado ni patrocinado por los autores del proyecto original.

- **Código base original:** [César Paulangelo](https://github.com/booterman98) — [`booterman98/malla-interactiva`](https://github.com/booterman98/malla-interactiva)
- **Proyecto predecesor:** [Sebastián Aedo](https://github.com/etra0) — [`etra0/ramos`](https://github.com/etra0/ramos)
- **Adaptación y desarrollo UdeC:** [Catalina Calzadilla](https://github.com/CCalzadilla) — [`CCalzadilla/malla-udec-estadistica`](https://github.com/CCalzadilla/malla-udec-estadistica)
- **Datos curriculares:** información pública de la carrera de Ingeniería Estadística, Universidad de Concepción.

El proyecto original y su predecesor están bajo licencia **MIT**. Se conserva el aviso de copyright y permisos originales en [`LICENSE`](LICENSE).
