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
- Modo claro, modo oscuro automático según el sistema, modo de alto contraste y tipografía para dislexia (OpenDyslexic), activables desde la barra superior.

## Datos de la carrera
- [`data/data_EST.json`](data/data_EST.json): asignaturas, créditos UdeC, prerrequisitos, paridad de dictación y PLEV.
- [`data/colors_EST.json`](data/colors_EST.json): categorías y colores.
- [`data/info_EST.json`](data/info_EST.json): descripciones, equivalencias y horarios referenciales.
- [`data/carreras.json`](data/carreras.json): configuración de la carrera (`EST`).

## Ejecutar en local
No requiere build ni dependencias npm. Solo levanta un servidor estático:

```bash
python3 -m http.server 8000
```

y abre `http://localhost:8000/`. También puedes usar `npm start`.

## Estructura
- `index.html`: malla curricular interactiva.
- `prioridad/`: calculadora de promedio ponderado.
- `contact/`: créditos y contacto.
- `js/`: lógica de la aplicación (se carga directamente, sin bundle).
- `css/`: estilos, modo oscuro y tipografía para dislexia.
- `fonts/opendyslexic/`: fuente OpenDyslexic autoalojada (WOFF2/WOFF) y su licencia OFL.
- `views/`: header y footer compartidos.

## Créditos y licencia
Este proyecto es una adaptación independiente para la carrera de Ingeniería Estadística de la UdeC y no está afiliado ni patrocinado por los autores del proyecto original.

- **Código base original:** [César Paulangelo](https://github.com/booterman98) — [`booterman98/malla-interactiva`](https://github.com/booterman98/malla-interactiva)
- **Proyecto predecesor:** [Sebastián Aedo](https://github.com/etra0) — [`etra0/ramos`](https://github.com/etra0/ramos)
- **Adaptación y desarrollo UdeC:** [Catalina Calzadilla](https://github.com/CCalzadilla) — [`CCalzadilla/malla-udec-estadistica`](https://github.com/CCalzadilla/malla-udec-estadistica)
- **Datos curriculares:** información pública de la carrera de Ingeniería Estadística, Universidad de Concepción.
- **Tipografía OpenDyslexic:** [Abbie Gonzalez](https://abbiecod.es/) — distribuida bajo [SIL Open Font License 1.1](fonts/opendyslexic/OFL.txt).

El proyecto original y su predecesor están bajo licencia **MIT**. Se conserva el aviso de copyright y permisos originales en [`LICENSE`](LICENSE).
