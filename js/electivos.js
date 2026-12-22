(function () {
    const AREA_COLORS = {
        "Aprendizaje Automático y DL": "#005696",
        "Modelamiento Estadístico": "#4A235A",
        "Espacial y Series de Tiempo": "#9A3412",
        "Teoría y Probabilidad": "#0F766E"
    };

    const normalizeText = (str) => String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const escapeHtml = (str) => String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const formatCredits = (item) => {
        if (item.creditosUdec && item.creditosSCT) {
            return `${item.creditosUdec} cr. UdeC · ${item.creditosSCT} SCT`;
        }
        if (item.creditosUdec) return `${item.creditosUdec} cr. UdeC`;
        if (item.creditosSCT) return `${item.creditosSCT} SCT`;
        return "Créditos por definir";
    };

    const formatHours = (horas) => {
        if (!horas) return "";
        const parts = [];
        if (horas.teoricas) parts.push(`${horas.teoricas}T`);
        if (horas.practicas) parts.push(`${horas.practicas}P`);
        if (horas.laboratorio) parts.push(`${horas.laboratorio}L`);
        if (horas.autonomo) parts.push(`${horas.autonomo}A`);
        const detail = parts.length ? parts.join(" + ") : "";
        if (horas.total && detail) return `${detail} (${horas.total} h trabajo académico)`;
        if (horas.total) return `${horas.total} h trabajo académico`;
        return detail;
    };

    let allElectivos = [];
    let activeArea = "ALL";

    const gridEl = document.getElementById("electivosGrid");
    const countEl = document.getElementById("electivosCount");
    const filterBarEl = document.getElementById("electivoAreaFilter");
    const searchEl = document.getElementById("electivoSearch");

    function openDetailModal(item) {
        const titleEl = document.getElementById("electivoDetailTitle");
        const bodyEl = document.getElementById("electivoDetailBody");
        if (!titleEl || !bodyEl) return;

        const areaColor = AREA_COLORS[item.area] || "#64748B";
        titleEl.textContent = item.nombre;

        const hoursText = formatHours(item.horas);
        const toolsHtml = Array.isArray(item.herramientas) && item.herramientas.length
            ? `<div class="electivo-tools mt-2 mb-3">${item.herramientas.map(t => `<span class="electivo-chip">${escapeHtml(t)}</span>`).join("")}</div>`
            : "";

        const contentsHtml = Array.isArray(item.contenidos) && item.contenidos.length
            ? `<p class="mb-1"><strong>Contenidos principales:</strong></p><ul class="pl-4 mb-3">${item.contenidos.map(c => `<li>${escapeHtml(c)}</li>`).join("")}</ul>`
            : "";

        const biblioHtml = Array.isArray(item.bibliografia) && item.bibliografia.length
            ? `<p class="mb-1"><strong>Bibliografía básica (referencial):</strong></p><ul class="pl-4 mb-3">${item.bibliografia.map(b => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
            : "";

        bodyEl.innerHTML = `
            <div class="modal-meta mb-2">
                <span class="meta-dot" style="background:${escapeHtml(areaColor)}"></span>
                <span>${escapeHtml(item.area)}</span>
                <span>·</span>
                <span class="tabular-nums">${escapeHtml(formatCredits(item))}</span>
            </div>
            ${toolsHtml}
            <p class="mb-2"><strong>De qué trata:</strong> ${escapeHtml(item.descripcion)}</p>
            <p class="mb-2"><strong>Nivel sugerido:</strong> ${escapeHtml(item.nivelSugerido || "Por definir")}</p>
            <p class="mb-3"><strong>Prerrequisitos referenciales:</strong> ${escapeHtml(item.prerrequisitos || "Por definir")}</p>
            ${hoursText ? `<p class="mb-3"><strong>Carga horaria semanal:</strong> ${escapeHtml(hoursText)}</p>` : ""}
            ${contentsHtml}
            ${item.evaluacion ? `<p class="mb-3"><strong>Evaluación referencial:</strong> ${escapeHtml(item.evaluacion)}</p>` : ""}
            ${biblioHtml}
            ${item.nota ? `<p class="mb-0 text-muted small"><strong>Nota:</strong> ${escapeHtml(item.nota)}</p>` : ""}
        `;

        if (window.jQuery && $("#electivoDetailModal").modal) {
            $("#electivoDetailModal").modal("show");
        }
    }

    function renderCards() {
        if (!gridEl) return;
        const query = searchEl ? normalizeText(searchEl.value.trim()) : "";

        const filtered = allElectivos.filter(item => {
            const areaMatch = activeArea === "ALL" || item.area === activeArea;
            if (!areaMatch) return false;
            if (!query) return true;
            const haystack = normalizeText([
                item.nombre,
                item.area,
                item.descripcion,
                item.prerrequisitos,
                item.nivelSugerido,
                ...(item.herramientas || []),
                ...(item.contenidos || [])
            ].join(" "));
            return haystack.includes(query);
        });

        if (countEl) {
            countEl.textContent = filtered.length === 1
                ? "1 opción"
                : `${filtered.length} opciones`;
        }

        gridEl.innerHTML = "";
        if (!filtered.length) {
            const empty = document.createElement("p");
            empty.className = "electivos-empty text-muted mb-0";
            empty.textContent = "No se encontraron electivos con ese filtro.";
            gridEl.appendChild(empty);
            return;
        }

        filtered.forEach(item => {
            const card = document.createElement("article");
            card.className = "electivo-card";
            const areaColor = AREA_COLORS[item.area] || "#64748B";
            const tools = Array.isArray(item.herramientas) ? item.herramientas.slice(0, 4) : [];

            card.innerHTML = `
                <div class="electivo-card-top">
                    <span class="electivo-area-badge">
                        <span class="meta-dot" style="background:${escapeHtml(areaColor)}"></span>
                        ${escapeHtml(item.area)}
                    </span>
                    <span class="electivo-credits tabular-nums">${escapeHtml(formatCredits(item))}</span>
                </div>
                <h2 class="electivo-card-title">${escapeHtml(item.nombre)}</h2>
                <p class="electivo-card-desc">${escapeHtml(item.descripcion)}</p>
                <div class="electivo-card-meta">
                    <span><strong>Nivel:</strong> ${escapeHtml(item.nivelSugerido || "Por definir")}</span>
                </div>
                ${tools.length ? `<div class="electivo-tools">${tools.map(t => `<span class="electivo-chip">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
                <div class="electivo-card-actions">
                    <button type="button" class="btn-ghost electivo-detail-btn">Ver programa</button>
                </div>
            `;

            const btn = card.querySelector(".electivo-detail-btn");
            if (btn) {
                btn.addEventListener("click", () => openDetailModal(item));
            }
            gridEl.appendChild(card);
        });
    }

    function buildAreaFilters(electivos) {
        if (!filterBarEl) return;
        const areas = Array.from(new Set(electivos.map(e => e.area).filter(Boolean)));
        areas.forEach(area => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "seg-btn";
            btn.setAttribute("data-area", area);
            btn.setAttribute("aria-pressed", "false");
            btn.textContent = area;
            filterBarEl.appendChild(btn);
        });

        const buttons = filterBarEl.querySelectorAll("[data-area]");
        buttons.forEach(btn => {
            btn.addEventListener("click", () => {
                activeArea = btn.getAttribute("data-area");
                buttons.forEach(b => {
                    const isActive = b === btn;
                    b.classList.toggle("active", isActive);
                    b.setAttribute("aria-pressed", isActive ? "true" : "false");
                });
                renderCards();
            });
        });
    }

    const version = window.ASSET_VERSION || "20261222-1";
    fetch(`../data/electivos_EST.json?v=${version}`, { cache: "no-cache" })
        .then(res => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        })
        .then(data => {
            allElectivos = Array.isArray(data.electivos) ? data.electivos : [];
            buildAreaFilters(allElectivos);
            renderCards();
        })
        .catch(err => {
            console.error("Error al cargar electivos:", err);
            if (gridEl) {
                gridEl.innerHTML = '<p class="fatal-error-box mb-0" role="alert">No se pudieron cargar los electivos referenciales. Recarga la página.</p>';
            }
        });

    if (searchEl) {
        searchEl.addEventListener("input", renderCards);
    }
})();
