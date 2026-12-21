# Malla Interactiva — Ingeniería Estadística (UdeC)

![HTML5 + CSS3 + JS](https://img.shields.io/badge/Frontend-HTML5%20%2B%20CSS3%20%2B%20JS-E34F26?style=flat&logo=html5&logoColor=white)
![D3.js](https://img.shields.io/badge/D3.js-v5%20SVG-F9A03C?style=flat&logo=d3dotjs&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-4.4.1-7952B3?style=flat&logo=bootstrap&logoColor=white)
![jQuery](https://img.shields.io/badge/jQuery-3.4.1-0769AD?style=flat&logo=jquery&logoColor=white)
![Font Awesome](https://img.shields.io/badge/Font%20Awesome-5.15.4-528DD7?style=flat&logo=fontawesome&logoColor=white)
![Google Fonts](https://img.shields.io/badge/Google%20Fonts-Plus%20Jakarta%20Sans-4285F4?style=flat&logo=googlefonts&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Actions-222222?style=flat&logo=githubpages&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-nginx-2496ED?style=flat&logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/Python-http.server-3776AB?style=flat&logo=python&logoColor=white)
![Sin backend](https://img.shields.io/badge/LocalStorage-Sin%20backend-2E7D32?style=flat&logo=javascript&logoColor=white)
![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-brightgreen?style=flat)

Plataforma web interactiva para visualizar y planificar la malla curricular de **Ingeniería Estadística** de la **Universidad de Concepción (UdeC)**. Es una adaptación independiente desarrollada por [Catalina Calzadilla](https://github.com/CCalzadilla) y basada en el proyecto open-source [booterman98/malla-interactiva](https://github.com/booterman98/malla-interactiva).

## Características
- Visualización de los **10 semestres**, **47 asignaturas** y **208 créditos UdeC**.
- Marcado de ramos aprobados con desbloqueo automático de prerrequisitos (guardado en el navegador).
- Indicador de semestre de dictación (**`I`** impar, **`P`** par, **`A`** ambos, **`PLEV`**) según horarios del Departamento de Estadística UdeC.
- Calculadora de promedio y generadora de malla personalizada.
- Filtro por paridad/PLEV, búsqueda de ramos y exportación/importación del avance.
- Modo claro y modo oscuro automático según el sistema.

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
- `personalizar/`: generador de mallas y vista de malla personalizada.
- `contact/`: créditos y contacto.
- `js/`: lógica de la aplicación (se carga directamente, sin bundle).
- `css/`: estilos y modo oscuro.
- `views/`: header y footer compartidos.

## Tecnologías
- **HTML5, CSS3 y JavaScript vanilla (ES6+)** — sin frameworks ni bundler.
- **D3.js v5** — renderizado de la malla curricular en SVG.
- **Bootstrap 4.4.1 y jQuery 3.4.1** — estilos base y componentes.
- **Font Awesome 5.15.4** — iconos en las vistas de personalización.
- **Clipboard.js y Google Code Prettify** — copiar y resaltar el código de la malla personalizada.
- **localStorage** — persistencia del avance, notas y tema claro/oscuro.
- **Google Fonts** — tipografías Plus Jakarta Sans y Open Sans.
- **GitHub Pages + GitHub Actions** — despliegue del sitio estático.
- **Python `http.server` / npm** — servidor local de desarrollo.
- **Docker + nginx** — opción de despliegue en contenedor.

## Créditos y licencia
Este proyecto es una adaptación independiente para la carrera de Ingeniería Estadística de la UdeC y no está afiliado ni patrocinado por los autores del proyecto original.

- **Código base original:** [César Paulangelo](https://github.com/booterman98) — [`booterman98/malla-interactiva`](https://github.com/booterman98/malla-interactiva)
- **Proyecto predecesor:** [Sebastián Aedo](https://github.com/etra0) — [`etra0/ramos`](https://github.com/etra0/ramos)
- **Adaptación y desarrollo UdeC:** [Catalina Calzadilla](https://github.com/CCalzadilla) — [`CCalzadilla/malla-udec-estadistica`](https://github.com/CCalzadilla/malla-udec-estadistica)
- **Datos curriculares:** información pública de la carrera de Ingeniería Estadística, Universidad de Concepción.

Ambos proyectos originales están bajo licencia **MIT**. Se conserva el aviso de copyright y permisos originales en [`LICENSE`](LICENSE).
