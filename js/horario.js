(function () {
    const version = window.ASSET_VERSION || "20261226-1";
    const MAX_SOLUTIONS = 20;

    const escapeHtml = (str) => String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const normalizeText = (str) => String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const ROMAN_SEM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
    const TIPO_LABEL = {
        T: "Teoría",
        P: "Práctica",
        L: "Lab",
        TEST: "Test",
        OTRO: "Otro"
    };

    const state = {
        horariosData: null,
        evalData: null,
        mallaCourses: [],
        categories: {},
        periodId: "2027-1",
        selected: new Set(),
        selectedOption: {}, // code -> optionIndex
        customBlocks: [],
        sessionOverrides: {}, // "code|oi|si" -> { dia, bloques }
        draggingPayload: null,
        sourceFilter: "ALL",
        solutions: [],
        solutionIdx: 0
    };

    const periodSwitchEl = document.getElementById("periodSwitch");
    const coursePickerEl = document.getElementById("coursePicker");
    const searchEl = document.getElementById("horarioSearch");
    const sourceFilterEl = document.getElementById("horarioSourceFilter");
    const statsEl = document.getElementById("horarioStats");
    const feedbackEl = document.getElementById("horarioFeedback");
    const tableBodyEl = document.getElementById("horarioTableBody");
    const externalBoxEl = document.getElementById("externalCoursesBox");
    const externalListEl = document.getElementById("externalCoursesList");
    const comboNavEl = document.getElementById("comboNav");
    const comboCounterEl = document.getElementById("comboCounter");
    const evalBodyEl = document.getElementById("evalBody");
    const evalStatusBadgeEl = document.getElementById("evalStatusBadge");
    const downloadIcsBtn = document.getElementById("downloadIcsBtn");
    const customBlockFormEl = document.getElementById("customBlockForm");
    const customBlocksListEl = document.getElementById("customBlocksList");
    const customBlocksCountEl = document.getElementById("customBlocksCount");
    const customBlocksPanelEl = document.getElementById("customBlocksPanel");
    const resetMovesBtn = document.getElementById("resetMovesBtn");

    function getCurrentPeriod() {
        return state.horariosData && state.horariosData.periodos[state.periodId];
    }

    function getCourseEntry(code) {
        const period = getCurrentPeriod();
        if (!period) return null;
        if (period.ramos && period.ramos[code]) return period.ramos[code];
        if (Array.isArray(period.extras)) {
            return period.extras.find(e => e.code === code) || null;
        }
        return null;
    }

    function getCategoryColor(cat) {
        const info = state.categories[cat];
        return info ? info[0] : "#005696";
    }

    function getCourseByCode(code) {
        const found = state.mallaCourses.find(c => c.code === code);
        if (found) return found;
        const period = getCurrentPeriod();
        if (period && Array.isArray(period.extras)) {
            const extra = period.extras.find(e => e.code === code);
            if (extra) {
                return {
                    sem: 99,
                    name: extra.name,
                    code: extra.code,
                    credits: Number(extra.credits || 4),
                    category: extra.category || "ESP",
                    prer: [],
                    dictatesIn: period.paridad || "",
                    isExtra: true
                };
            }
        }
        return null;
    }

    function sessionToKeys(sessions) {
        const keys = [];
        sessions.forEach(s => {
            (s.bloques || []).forEach(b => {
                keys.push(`${s.dia}-${b}`);
            });
        });
        return keys;
    }

    function formatSessionsInline(sessions) {
        if (!sessions || !sessions.length) return "Sin bloques asignados";
        return sessions.map(s => {
            const bText = s.bloques.length > 1
                ? `${s.bloques[0]}-${s.bloques[s.bloques.length - 1]}`
                : `${s.bloques[0]}`;
            const sala = s.sala ? ` (${s.sala})` : "";
            return `${TIPO_LABEL[s.tipo] || s.tipo} ${s.dia} ${bText}${sala}`;
        }).join(" · ");
    }

    function showFeedback(message, kind) {
        if (!feedbackEl) return;
        feedbackEl.hidden = false;
        feedbackEl.className = `horario-feedback is-${kind || "info"}`;
        feedbackEl.textContent = message;
    }

    function clearFeedback() {
        if (!feedbackEl) return;
        feedbackEl.hidden = true;
        feedbackEl.textContent = "";
    }

    function resetComboNav() {
        state.solutions = [];
        state.solutionIdx = 0;
        if (comboNavEl) comboNavEl.hidden = true;
    }

    function loadApprovedSet() {
        try {
            const raw = localStorage.getItem("approvedRamos_EST");
            if (!raw) return new Set();
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return new Set(parsed.map(String));
            return new Set();
        } catch (err) {
            return new Set();
        }
    }

    function suggestFromMalla() {
        const approved = loadApprovedSet();
        const period = getCurrentPeriod();
        if (!period) return;

        const unlocked = state.mallaCourses.filter(c => {
            if (approved.has(c.code)) return false;
            return c.prer.every(p => approved.has(p));
        });

        // Preferir ramos con horario CFM en este periodo; si no hay aprobados guardados, sugerir 1er semestre del periodo
        let candidates = unlocked.filter(c => {
            const entry = period.ramos[c.code];
            return entry && entry.status === "ok";
        });

        if (!candidates.length) {
            showFeedback("No se encontraron ramos desbloqueados con horario publicado en este semestre.", "warn");
            return;
        }

        // Limitar sugerencia inicial a un máximo razonable (ej. 5 ramos de los semestres más bajos)
        candidates = candidates
            .sort((a, b) => a.sem - b.sem || a.code.localeCompare(b.code))
            .slice(0, 5);

        state.selected = new Set(candidates.map(c => c.code));
        candidates.forEach(c => {
            state.selectedOption[c.code] = 0;
        });
        resetComboNav();
        renderCoursePicker();
        autoGenerateSchedule(true);
    }

    function customStorageKey(pid) {
        return `customBlocks_EST_${pid || state.periodId}`;
    }

    function loadCustomBlocks() {
        try {
            const raw = localStorage.getItem(customStorageKey());
            if (!raw) {
                state.customBlocks = [];
                return;
            }
            const parsed = JSON.parse(raw);
            state.customBlocks = Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            state.customBlocks = [];
        }
    }

    function saveCustomBlocks() {
        try {
            localStorage.setItem(customStorageKey(), JSON.stringify(state.customBlocks));
        } catch (err) {}
    }

    function getCustomOccupiedKeys() {
        const set = new Set();
        state.customBlocks.forEach(cb => {
            (cb.bloques || []).forEach(b => set.add(`${cb.dia}-${b}`));
        });
        return set;
    }

    function renderCustomBlocksList() {
        if (customBlocksCountEl) {
            customBlocksCountEl.textContent = String(state.customBlocks.length);
        }
        if (!customBlocksListEl) return;
        customBlocksListEl.innerHTML = "";
        state.customBlocks.forEach(cb => {
            const li = document.createElement("li");
            li.className = "custom-block-li";
            const bText = cb.bloques.length > 1
                ? `${cb.bloques[0]}-${cb.bloques[cb.bloques.length - 1]}`
                : `${cb.bloques[0]}`;
            const sala = cb.sala ? ` · ${cb.sala}` : "";
            li.innerHTML = `
                <div class="custom-block-li-info">
                    <div class="custom-block-li-name">${escapeHtml(cb.name)}</div>
                    <div class="custom-block-li-meta tabular-nums">${escapeHtml(cb.dia)} ${escapeHtml(bText)} · ${escapeHtml(TIPO_LABEL[cb.tipo] || cb.tipo)}${escapeHtml(sala)}</div>
                </div>
                <button type="button" class="custom-block-del" aria-label="Eliminar ${escapeHtml(cb.name)}" title="Eliminar">&times;</button>
            `;
            li.querySelector(".custom-block-del").addEventListener("click", () => deleteCustomBlock(cb.id));
            customBlocksListEl.appendChild(li);
        });
    }

    function deleteCustomBlock(id) {
        state.customBlocks = state.customBlocks.filter(cb => cb.id !== id);
        saveCustomBlocks();
        resetComboNav();
        renderCustomBlocksList();
        renderTimetable();
    }

    function moveCustomBlock(id, slotIdx, newDia, newBloque) {
        const cb = state.customBlocks.find(item => item.id === id);
        if (!cb) return;
        const bloques = Array.isArray(cb.bloques) && cb.bloques.length ? cb.bloques : [1];
        const idx = Math.max(0, Math.min(Number(slotIdx) || 0, bloques.length - 1));
        const targetBloque = Math.max(1, Math.min(Number(newBloque) || 1, 12));
        if (cb.dia === newDia && bloques[idx] === targetBloque) {
            return;
        }
        if (bloques.length === 1) {
            cb.dia = newDia;
            cb.bloques = [targetBloque];
        } else {
            // Separar solo el bloque arrastrado y dejar los demás en su lugar
            cb.bloques = bloques.filter((_, k) => k !== idx);
            const newId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            state.customBlocks.push({
                id: newId,
                name: cb.name,
                tipo: cb.tipo || "OTRO",
                dia: newDia,
                bloques: [targetBloque],
                sala: cb.sala || ""
            });
        }
        saveCustomBlocks();
        resetComboNav();
        renderCustomBlocksList();
        renderTimetable();
        showFeedback(`"${cb.name}" movido a ${newDia} ${targetBloque}.`, "ok");
    }

    function overridesStorageKey(pid) {
        return `sessionOverrides_EST_${pid || state.periodId}`;
    }

    function loadSessionOverrides() {
        try {
            const raw = localStorage.getItem(overridesStorageKey());
            if (!raw) {
                state.sessionOverrides = {};
                return;
            }
            const parsed = JSON.parse(raw);
            state.sessionOverrides = (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
        } catch (err) {
            state.sessionOverrides = {};
        }
    }

    function saveSessionOverrides() {
        try {
            localStorage.setItem(overridesStorageKey(), JSON.stringify(state.sessionOverrides));
        } catch (err) {}
    }

    function overrideKey(code, optionIdx, sessionIdx) {
        return `${code}|${optionIdx}|${sessionIdx}`;
    }

    function getSessionSlots(origSession, ov) {
        const origBloques = Array.isArray(origSession.bloques) && origSession.bloques.length
            ? origSession.bloques
            : [1];
        if (ov && Array.isArray(ov.slots) && ov.slots.length === origBloques.length) {
            return ov.slots.map(s => ({ dia: s.dia, bloque: Number(s.bloque) }));
        }
        if (ov && ov.dia && Array.isArray(ov.bloques) && ov.bloques.length === origBloques.length) {
            return ov.bloques.map(b => ({ dia: ov.dia, bloque: Number(b) }));
        }
        return origBloques.map(b => ({ dia: origSession.dia, bloque: Number(b) }));
    }

    function moveCfmSession(code, optionIdx, sessionIdx, slotIdx, newDia, newBloque) {
        const entry = getCourseEntry(code);
        const course = getCourseByCode(code);
        if (!entry || !course || !entry.options || !entry.options[optionIdx]) return;
        const origSession = entry.options[optionIdx].sessions[sessionIdx];
        if (!origSession) return;

        const key = overrideKey(code, optionIdx, sessionIdx);
        const slots = getSessionSlots(origSession, state.sessionOverrides[key]);
        const idx = Math.max(0, Math.min(Number(slotIdx) || 0, slots.length - 1));
        const targetBloque = Math.max(1, Math.min(Number(newBloque) || 1, 12));

        if (slots[idx].dia === newDia && slots[idx].bloque === targetBloque) {
            return;
        }

        slots[idx] = { dia: newDia, bloque: targetBloque };

        // Si todos los bloques volvieron exactamente a su posición oficial CFM, eliminar el override
        const origBloques = Array.isArray(origSession.bloques) && origSession.bloques.length
            ? origSession.bloques
            : [1];
        const allOriginal = slots.every((s, k) => s.dia === origSession.dia && s.bloque === Number(origBloques[k]));
        if (allOriginal) {
            delete state.sessionOverrides[key];
        } else {
            state.sessionOverrides[key] = { slots };
        }
        saveSessionOverrides();
        resetComboNav();
        renderTimetable();
        const tipoTxt = TIPO_LABEL[origSession.tipo] || origSession.tipo;
        showFeedback(`"${course.name}" (${tipoTxt}) movido a ${newDia} ${targetBloque}.`, "ok");
    }

    function autoGenerateSchedule(fromSuggest) {
        const selectedCodes = Array.from(state.selected);
        if (!selectedCodes.length && !state.customBlocks.length) {
            showFeedback("Selecciona al menos un ramo para generar el horario.", "warn");
            return;
        }

        const schedulable = [];
        selectedCodes.forEach(code => {
            const entry = getCourseEntry(code);
            if (entry && entry.status === "ok" && entry.options.length > 0) {
                schedulable.push({ code, options: entry.options });
            }
        });

        if (!schedulable.length) {
            if (state.customBlocks.length) {
                showFeedback("Tus bloques propios están visibles en la tabla.", "ok");
            } else {
                showFeedback("Ninguno de los ramos seleccionados tiene bloques horarios en la CFM para este semestre.", "warn");
            }
            renderTimetable();
            return;
        }

        const solutions = [];
        const currentPick = {};

        function backtrack(idx, occupied) {
            if (solutions.length >= MAX_SOLUTIONS) return;
            if (idx === schedulable.length) {
                solutions.push({ ...currentPick });
                return;
            }
            const item = schedulable[idx];
            for (let oi = 0; oi < item.options.length; oi++) {
                const keys = sessionToKeys(item.options[oi].sessions);
                let clash = false;
                for (const k of keys) {
                    if (occupied.has(k)) {
                        clash = true;
                        break;
                    }
                }
                if (clash) continue;
                keys.forEach(k => occupied.add(k));
                currentPick[item.code] = oi;
                backtrack(idx + 1, occupied);
                keys.forEach(k => occupied.delete(k));
            }
        }

        // Sembrar el solver con los bloques propios para evitar topes con ellos también
        backtrack(0, getCustomOccupiedKeys());

        if (solutions.length > 0) {
            state.solutions = solutions;
            state.solutionIdx = 0;
            Object.entries(solutions[0]).forEach(([code, oi]) => {
                state.selectedOption[code] = oi;
            });
            updateComboNav();
            const prefix = fromSuggest ? "Sugerencia cargada desde tu avance: " : "";
            const extra = solutions.length === 1
                ? "se encontró 1 combinación sin topes."
                : `se encontraron ${solutions.length}${solutions.length >= MAX_SOLUTIONS ? "+" : ""} combinaciones sin topes.`;
            showFeedback(`${prefix}${extra}`, "ok");
        } else {
            resetComboNav();
            showFeedback("No existe una combinación completamente libre de topes con los ramos y bloques propios seleccionados. Revisa las celdas marcadas en rojo.", "error");
        }

        renderCoursePicker();
        renderTimetable();
    }

    function updateComboNav() {
        if (!comboNavEl || !comboCounterEl) return;
        if (state.solutions.length > 1) {
            comboNavEl.hidden = false;
            comboCounterEl.textContent = `Opción ${state.solutionIdx + 1} de ${state.solutions.length}`;
        } else {
            comboNavEl.hidden = true;
        }
    }

    function applySolution(idx) {
        if (!state.solutions.length) return;
        const n = state.solutions.length;
        state.solutionIdx = ((idx % n) + n) % n;
        Object.entries(state.solutions[state.solutionIdx]).forEach(([code, oi]) => {
            state.selectedOption[code] = oi;
        });
        updateComboNav();
        renderCoursePicker();
        renderTimetable();
    }

    function isOfferedInPeriod(course, period) {
        if (!period) return true;
        // Ocultar placeholders genéricos Electiva 1–5 (101–105); se listan los ramos reales en "Electivos / Otros CFM"
        if (/^10[1-5]$/.test(course.code)) return false;
        // Si es un ramo extra de este periodo, sí está disponible
        if (course.isExtra) return true;
        // Si tiene entrada explícita en el horario CFM de este periodo, sí se dicta
        if (getCourseEntry(course.code)) return true;
        // Si está marcado como solo Impar o solo Par opuesto -> no se dicta este semestre
        const p = period.paridad;
        if (course.dictatesIn === "I" && p === "P") return false;
        if (course.dictatesIn === "P" && p === "I") return false;
        // Si es un ramo propio de la CFM (523xxx / 527xxx) y no aparece en el PDF CFM de este periodo,
        // no mostrarlo como "Otra facultad"
        if (/^52[37]\d{3}$/.test(course.code)) return false;
        return true;
    }

    function buildPeriodSwitch() {
        if (!periodSwitchEl || !state.horariosData) return;
        periodSwitchEl.innerHTML = "";
        Object.entries(state.horariosData.periodos).forEach(([pid, pdata]) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `seg-btn${pid === state.periodId ? " active" : ""}`;
            btn.setAttribute("data-period", pid);
            btn.setAttribute("aria-pressed", pid === state.periodId ? "true" : "false");
            btn.textContent = pdata.label;
            btn.addEventListener("click", () => {
                if (state.periodId === pid) return;
                state.periodId = pid;
                state.selectedOption = {};
                // Quitar de la selección ramos que no se dicten en el nuevo periodo
                const nextPeriod = getCurrentPeriod();
                Array.from(state.selected).forEach(code => {
                    const c = getCourseByCode(code);
                    if (!c || !isOfferedInPeriod(c, nextPeriod)) {
                        state.selected.delete(code);
                    }
                });
                resetComboNav();
                clearFeedback();
                loadCustomBlocks();
                loadSessionOverrides();
                renderCustomBlocksList();
                periodSwitchEl.querySelectorAll(".seg-btn").forEach(b => {
                    const active = b.getAttribute("data-period") === pid;
                    b.classList.toggle("active", active);
                    b.setAttribute("aria-pressed", active ? "true" : "false");
                });
                renderCoursePicker();
                renderTimetable();
            });
            periodSwitchEl.appendChild(btn);
        });
    }

    function renderCoursePicker() {
        if (!coursePickerEl) return;
        const query = searchEl ? normalizeText(searchEl.value.trim()) : "";
        const period = getCurrentPeriod();
        if (!period) return;

        const groups = {};
        state.mallaCourses.forEach(c => {
            if (!isOfferedInPeriod(c, period)) return;
            const entry = getCourseEntry(c.code);
            const isCfmOk = Boolean(entry && entry.status === "ok");
            const isCfmAny = Boolean(entry);

            if (state.sourceFilter === "CFM" && !isCfmAny) return;
            if (state.sourceFilter === "OTHER" && isCfmAny) return;

            if (query) {
                const hay = normalizeText(`${c.code} ${c.name} ${entry ? entry.sourceCode + " " + entry.sourceName : ""}`);
                if (!hay.includes(query)) return;
            }

            if (!groups[c.sem]) groups[c.sem] = [];
            groups[c.sem].push({ course: c, entry, isCfmOk, isCfmAny });
        });

        // Agregar grupo de electivos y otros ramos CFM reales del PDF
        if (Array.isArray(period.extras) && period.extras.length && state.sourceFilter !== "OTHER") {
            const extraItems = [];
            period.extras.forEach(extra => {
                if (query) {
                    const hay = normalizeText(`${extra.code} ${extra.name} ${extra.sourceName || ""}`);
                    if (!hay.includes(query)) return;
                }
                extraItems.push({
                    course: {
                        sem: 99,
                        name: extra.name,
                        code: extra.code,
                        credits: Number(extra.credits || 4),
                        category: extra.category || "ESP",
                        prer: [],
                        dictatesIn: period.paridad || "",
                        isExtra: true
                    },
                    entry: extra,
                    isCfmOk: extra.status === "ok",
                    isCfmAny: true
                });
            });
            if (extraItems.length) {
                groups[99] = extraItems;
            }
        }

        coursePickerEl.innerHTML = "";
        const semKeys = Object.keys(groups).map(Number).sort((a, b) => a - b);
        if (!semKeys.length) {
            const empty = document.createElement("p");
            empty.className = "text-muted small mb-0 p-3";
            empty.textContent = "No hay ramos que coincidan con el filtro.";
            coursePickerEl.appendChild(empty);
            return;
        }

        semKeys.forEach(sem => {
            const groupEl = document.createElement("div");
            groupEl.className = "horario-sem-group";

            const heading = document.createElement("div");
            heading.className = "horario-sem-title";
            heading.textContent = sem === 99
                ? "Electivos / Otros CFM"
                : `Semestre ${ROMAN_SEM[sem - 1] || sem}`;
            groupEl.appendChild(heading);

            groups[sem].forEach(({ course, entry, isCfmOk }) => {
                const row = document.createElement("div");
                row.className = `horario-course-item${state.selected.has(course.code) ? " is-selected" : ""}`;

                let badgeHtml = "";
                if (isCfmOk) {
                    const isEquiv = entry.sourceCode !== course.code;
                    badgeHtml = `<span class="horario-badge is-cfm">${isEquiv ? `CFM · ${escapeHtml(entry.sourceCode)}` : "CFM"}</span>`;
                } else if (entry && entry.status === "convenir") {
                    badgeHtml = `<span class="horario-badge is-tbd">A convenir</span>`;
                } else if (entry && entry.status === "tbd") {
                    badgeHtml = `<span class="horario-badge is-tbd">Por asignar</span>`;
                } else {
                    badgeHtml = `<span class="horario-badge is-other" title="Si no aparece en el horario de la CFM, lo dicta otra facultad que no es la CFM.">Otra facultad</span>`;
                }

                const label = document.createElement("label");
                label.className = "horario-course-label";
                label.innerHTML = `
                    <input type="checkbox" ${state.selected.has(course.code) ? "checked" : ""}>
                    <span class="horario-course-info">
                        <span class="horario-course-name">${escapeHtml(course.name)}</span>
                        <span class="horario-course-meta tabular-nums">${escapeHtml(course.code)} · ${course.credits} cr. ${badgeHtml}</span>
                    </span>
                `;

                const cb = label.querySelector("input");
                cb.addEventListener("change", () => {
                    if (cb.checked) {
                        state.selected.add(course.code);
                        if (state.selectedOption[course.code] === undefined) {
                            state.selectedOption[course.code] = 0;
                        }
                    } else {
                        state.selected.delete(course.code);
                    }
                    resetComboNav();
                    clearFeedback();
                    row.classList.toggle("is-selected", cb.checked);
                    renderTimetable();
                });

                row.appendChild(label);

                // Selector de sección/lab cuando el ramo está seleccionado y tiene múltiples opciones
                if (isCfmOk && entry.options.length > 1 && state.selected.has(course.code)) {
                    const sel = document.createElement("select");
                    sel.className = "form-control form-control-sm horario-opt-select";
                    sel.setAttribute("aria-label", `Opción de horario para ${course.name}`);
                    entry.options.forEach((opt, oi) => {
                        const o = document.createElement("option");
                        o.value = String(oi);
                        o.textContent = opt.label;
                        if ((state.selectedOption[course.code] || 0) === oi) o.selected = true;
                        sel.appendChild(o);
                    });
                    sel.addEventListener("change", () => {
                        state.selectedOption[course.code] = Number(sel.value) || 0;
                        resetComboNav();
                        clearFeedback();
                        renderTimetable();
                    });
                    row.appendChild(sel);
                }

                groupEl.appendChild(row);
            });

            coursePickerEl.appendChild(groupEl);
        });
    }

    function buildCellMap() {
        const cellMap = {}; // "LU-1" -> [ { course, entry, session, optionLabel } ]
        const external = [];

        state.selected.forEach(code => {
            const course = getCourseByCode(code);
            if (!course) return;
            const entry = getCourseEntry(code);
            if (!entry || entry.status !== "ok" || !entry.options.length) {
                external.push({ course, entry });
                return;
            }
            const oi = Math.min(state.selectedOption[code] || 0, entry.options.length - 1);
            const opt = entry.options[oi];
            opt.sessions.forEach((origSession, si) => {
                const oKey = overrideKey(code, oi, si);
                const ov = state.sessionOverrides[oKey];
                const slots = getSessionSlots(origSession, ov);
                const origBloques = Array.isArray(origSession.bloques) && origSession.bloques.length
                    ? origSession.bloques
                    : [1];
                slots.forEach((slot, slotIdx) => {
                    const key = `${slot.dia}-${slot.bloque}`;
                    if (!cellMap[key]) cellMap[key] = [];
                    const slotMoved = slot.dia !== origSession.dia || slot.bloque !== Number(origBloques[slotIdx]);
                    cellMap[key].push({
                        course,
                        entry,
                        session: { ...origSession, dia: slot.dia, bloques: [slot.bloque] },
                        optionLabel: opt.label,
                        isCustom: false,
                        courseCode: code,
                        optionIdx: oi,
                        sessionIdx: si,
                        slotIdx,
                        isMoved: slotMoved
                    });
                });
            });
        });

        state.customBlocks.forEach(cb => {
            const customCourse = {
                sem: 0,
                name: cb.name,
                code: `PROPIO:${cb.name}`,
                credits: 0,
                category: "FIN",
                isCustom: true,
                customId: cb.id
            };
            const cbBloques = Array.isArray(cb.bloques) && cb.bloques.length ? cb.bloques : [1];
            cbBloques.forEach((b, slotIdx) => {
                const key = `${cb.dia}-${b}`;
                if (!cellMap[key]) cellMap[key] = [];
                cellMap[key].push({
                    course: customCourse,
                    entry: null,
                    session: {
                        tipo: cb.tipo || "OTRO",
                        dia: cb.dia,
                        bloques: [b],
                        sala: cb.sala || ""
                    },
                    optionLabel: "Bloque propio",
                    isCustom: true,
                    customId: cb.id,
                    slotIdx,
                    isMoved: false
                });
            });
        });

        return { cellMap, external };
    }

    function renderTimetable() {
        if (!tableBodyEl || !state.horariosData) return;
        const { cellMap, external } = buildCellMap();
        const dias = state.horariosData.dias;
        const bloques = state.horariosData.bloques;

        let conflictCells = 0;
        let totalCredits = 0;
        state.selected.forEach(code => {
            const c = getCourseByCode(code);
            if (c) totalCredits += c.credits;
        });

        tableBodyEl.innerHTML = "";
        bloques.forEach(bl => {
            const tr = document.createElement("tr");

            const tdNum = document.createElement("td");
            tdNum.className = "col-bloque tabular-nums";
            tdNum.textContent = String(bl.n);
            tr.appendChild(tdNum);

            const tdHora = document.createElement("td");
            tdHora.className = "col-hora tabular-nums";
            tdHora.textContent = `${bl.inicio}–${bl.fin}`;
            tr.appendChild(tdHora);

            dias.forEach(d => {
                const td = document.createElement("td");
                td.dataset.dia = d.id;
                td.dataset.bloque = String(bl.n);
                const items = cellMap[`${d.id}-${bl.n}`] || [];
                if (items.length > 1) {
                    td.className = "horario-cell has-conflict";
                    conflictCells++;
                } else if (items.length === 1) {
                    td.className = "horario-cell has-class";
                } else {
                    td.className = "horario-cell";
                }

                // Destino de drag & drop para cualquier ramo o bloque propio
                td.addEventListener("dragover", (ev) => {
                    if (!state.draggingPayload) return;
                    ev.preventDefault();
                    ev.dataTransfer.dropEffect = "move";
                    td.classList.add("is-drop-target");
                });
                td.addEventListener("dragleave", () => {
                    td.classList.remove("is-drop-target");
                });
                td.addEventListener("drop", (ev) => {
                    td.classList.remove("is-drop-target");
                    let payload = state.draggingPayload;
                    if (!payload && ev.dataTransfer) {
                        try {
                            payload = JSON.parse(ev.dataTransfer.getData("application/json"));
                        } catch (err) {}
                    }
                    if (!payload) return;
                    ev.preventDefault();
                    state.draggingPayload = null;
                    if (payload.isCustom) {
                        moveCustomBlock(payload.customId, payload.slotIdx, d.id, bl.n);
                    } else {
                        moveCfmSession(payload.courseCode, payload.optionIdx, payload.sessionIdx, payload.slotIdx, d.id, bl.n);
                    }
                });

                items.forEach(({ course, session, isCustom, customId, courseCode, optionIdx, sessionIdx, slotIdx, isMoved }) => {
                    const card = document.createElement("div");
                    card.className = `horario-event${isCustom ? " is-custom" : ""}${isMoved ? " is-moved" : ""}`;
                    card.style.borderLeftColor = isCustom ? "#0F766E" : getCategoryColor(course.category);
                    card.draggable = true;
                    card.title = "Arrastra con el mouse para mover este bloque a otro día u hora";
                    const salaText = session.sala ? ` · ${session.sala}` : "";
                    const tagHtml = isCustom
                        ? '<span class="horario-event-custom-tag">propio</span>'
                        : (isMoved ? '<span class="horario-event-custom-tag">movido</span>' : "");
                    const delBtn = isCustom
                        ? `<button type="button" class="horario-event-del" aria-label="Eliminar ${escapeHtml(course.name)}" title="Eliminar">&times;</button>`
                        : "";
                    card.innerHTML = `
                        ${delBtn}
                        <div class="horario-event-name">${escapeHtml(course.name)}${tagHtml}</div>
                        <div class="horario-event-meta tabular-nums">${escapeHtml(TIPO_LABEL[session.tipo] || session.tipo)}${escapeHtml(salaText)}</div>
                    `;
                    const payload = isCustom
                        ? { isCustom: true, customId, slotIdx }
                        : { isCustom: false, courseCode, optionIdx, sessionIdx, slotIdx };
                    card.addEventListener("dragstart", (ev) => {
                        state.draggingPayload = payload;
                        card.classList.add("is-dragging");
                        if (ev.dataTransfer) {
                            ev.dataTransfer.setData("application/json", JSON.stringify(payload));
                            ev.dataTransfer.setData("text/plain", isCustom ? customId : `${courseCode}-${sessionIdx}`);
                            ev.dataTransfer.effectAllowed = "move";
                        }
                    });
                    card.addEventListener("dragend", () => {
                        state.draggingPayload = null;
                        card.classList.remove("is-dragging");
                        tableBodyEl.querySelectorAll(".is-drop-target").forEach(el => el.classList.remove("is-drop-target"));
                    });
                    if (isCustom) {
                        const btnDel = card.querySelector(".horario-event-del");
                        if (btnDel) {
                            btnDel.addEventListener("click", (ev) => {
                                ev.stopPropagation();
                                deleteCustomBlock(customId);
                            });
                        }
                    }
                    td.appendChild(card);
                });

                if (items.length > 1) {
                    const tag = document.createElement("div");
                    tag.className = "horario-conflict-tag";
                    tag.textContent = "TOPE";
                    td.appendChild(tag);
                }

                tr.appendChild(td);
            });

            tableBodyEl.appendChild(tr);
        });

        if (resetMovesBtn) {
            resetMovesBtn.hidden = Object.keys(state.sessionOverrides).length === 0;
        }

        if (statsEl) {
            const rText = state.selected.size === 1 ? "1 ramo" : `${state.selected.size} ramos`;
            const cbText = state.customBlocks.length > 0
                ? ` · ${state.customBlocks.length} propio${state.customBlocks.length === 1 ? "" : "s"}`
                : "";
            const cStatus = conflictCells > 0
                ? `<span class="horario-stat-conflict">${conflictCells} bloque${conflictCells === 1 ? "" : "s"} con tope</span>`
                : `<span class="horario-stat-ok">Sin topes</span>`;
            statsEl.innerHTML = `${rText}${cbText} · ${totalCredits} créditos · ${cStatus}`;
        }

        if (externalBoxEl && externalListEl) {
            if (external.length > 0) {
                externalBoxEl.hidden = false;
                externalListEl.innerHTML = "";
                external.forEach(({ course, entry }) => {
                    const li = document.createElement("li");
                    if (entry && entry.nota) {
                        li.innerHTML = `<strong>${escapeHtml(course.code)} · ${escapeHtml(course.name)}:</strong> ${escapeHtml(entry.nota)}`;
                    } else {
                        li.innerHTML = `<strong>${escapeHtml(course.code)} · ${escapeHtml(course.name)}:</strong> No aparece en el horario CFM. Si no aparece aquí, lo dicta otra facultad que no es la CFM.`;
                    }
                    externalListEl.appendChild(li);
                });
            } else {
                externalBoxEl.hidden = true;
            }
        }

        renderEvaluaciones();
    }

    function timeToMinutes(hhmm) {
        if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
        const [h, m] = hhmm.split(":").map(Number);
        return h * 60 + m;
    }

    function formatDateEs(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Por confirmar";
        const [y, m, d] = iso.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
        const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
        return `${dias[dt.getDay()]} ${d} ${meses[m - 1]}`;
    }

    function collectSelectedEvaluaciones() {
        const evalPeriod = state.evalData && state.evalData.periodos && state.evalData.periodos[state.periodId];
        if (!evalPeriod || !evalPeriod.publicado) return { evalPeriod, items: [], conflictCount: 0 };

        const items = [];
        state.selected.forEach(code => {
            const course = getCourseByCode(code);
            const list = evalPeriod.ramos && evalPeriod.ramos[code];
            if (!course || !Array.isArray(list)) return;
            list.forEach(ev => {
                items.push({
                    code,
                    courseName: course.name,
                    tipo: ev.tipo || "E",
                    fecha: ev.fecha || null,
                    inicio: ev.inicio || null,
                    fin: ev.fin || null,
                    aula: ev.aula || "",
                    nota: ev.nota || "",
                    conflictWith: []
                });
            });
        });

        // Ordenar cronológicamente; las sin fecha van al final
        items.sort((a, b) => {
            if (a.fecha && !b.fecha) return -1;
            if (!a.fecha && b.fecha) return 1;
            if (a.fecha !== b.fecha) return (a.fecha || "").localeCompare(b.fecha || "");
            if (a.inicio !== b.inicio) return (a.inicio || "").localeCompare(b.inicio || "");
            return a.courseName.localeCompare(b.courseName);
        });

        // TOPE únicamente si coinciden MISMO DÍA y HORARIO SOLAPADO
        for (let i = 0; i < items.length; i++) {
            const a = items[i];
            if (!a.fecha) continue;
            const aIni = timeToMinutes(a.inicio);
            const aFin = timeToMinutes(a.fin);
            if (aIni === null || aFin === null) continue;
            for (let j = i + 1; j < items.length; j++) {
                const b = items[j];
                if (b.fecha !== a.fecha) continue;
                const bIni = timeToMinutes(b.inicio);
                const bFin = timeToMinutes(b.fin);
                if (bIni === null || bFin === null) continue;
                if (aIni < bFin && bIni < aFin) {
                    a.conflictWith.push(`${b.courseName} (${b.tipo})`);
                    b.conflictWith.push(`${a.courseName} (${a.tipo})`);
                }
            }
        }

        const conflictCount = items.filter(it => it.conflictWith.length > 0).length;
        return { evalPeriod, items, conflictCount };
    }

    function renderEvaluaciones() {
        if (!evalBodyEl) return;
        const { evalPeriod, items, conflictCount } = collectSelectedEvaluaciones();
        const datedCount = items.filter(it => it.fecha && it.inicio && it.fin).length;

        if (downloadIcsBtn) {
            downloadIcsBtn.disabled = datedCount === 0;
        }

        if (!evalPeriod || !evalPeriod.publicado) {
            if (evalStatusBadgeEl) evalStatusBadgeEl.hidden = true;
            evalBodyEl.innerHTML = `
                <p class="text-muted small mb-0">
                    ${escapeHtml((evalPeriod && evalPeriod.mensaje) || "Aún no hay calendario de evaluaciones publicado para este semestre.")}
                    Puedes revisar novedades en
                    <a href="https://www.cfm.cl/pregrado/calendario-de-evaluaciones/" target="_blank" rel="noopener">cfm.cl/pregrado/calendario-de-evaluaciones</a>.
                </p>
            `;
            return;
        }

        if (!state.selected.size) {
            if (evalStatusBadgeEl) evalStatusBadgeEl.hidden = true;
            evalBodyEl.innerHTML = '<p class="text-muted small mb-0">Selecciona ramos en tu horario para ver sus fechas de certámenes y evaluaciones.</p>';
            return;
        }

        if (!items.length) {
            if (evalStatusBadgeEl) evalStatusBadgeEl.hidden = true;
            evalBodyEl.innerHTML = '<p class="text-muted small mb-0">Los ramos seleccionados no tienen evaluaciones publicadas en el calendario CFM de este semestre.</p>';
            return;
        }

        if (evalStatusBadgeEl) {
            evalStatusBadgeEl.hidden = false;
            if (conflictCount > 0) {
                evalStatusBadgeEl.className = "eval-status-badge is-conflict";
                evalStatusBadgeEl.textContent = conflictCount === 1
                    ? "1 evaluación con tope de horario"
                    : `${conflictCount} evaluaciones con tope de horario`;
            } else {
                evalStatusBadgeEl.className = "eval-status-badge is-ok";
                evalStatusBadgeEl.textContent = "Sin topes de horario";
            }
        }

        const rowsHtml = items.map(ev => {
            const hasConflict = ev.conflictWith.length > 0;
            const tipoClass = ev.tipo === "ER" ? "eval-tipo-badge is-er" : "eval-tipo-badge";
            const horaText = ev.inicio && ev.fin ? `${ev.inicio}–${ev.fin}` : "Por definir";
            const detalle = [ev.aula || "", ev.nota || ""].filter(Boolean).join(" · ") || "Por asignar";
            const conflictPill = hasConflict
                ? `<span class="eval-conflict-pill" title="Topa con: ${escapeHtml(ev.conflictWith.join(', '))}">TOPE</span>`
                : "";
            return `
                <tr class="eval-row${hasConflict ? " has-conflict" : ""}">
                    <td><span class="${tipoClass}">${escapeHtml(ev.tipo)}</span></td>
                    <td><strong>${escapeHtml(ev.courseName)}</strong>${conflictPill}<div class="text-muted small tabular-nums">${escapeHtml(ev.code)}</div></td>
                    <td class="tabular-nums">${escapeHtml(formatDateEs(ev.fecha))}</td>
                    <td class="tabular-nums">${escapeHtml(horaText)}</td>
                    <td>${escapeHtml(detalle)}</td>
                </tr>
            `;
        }).join("");

        evalBodyEl.innerHTML = `
            <div class="eval-table-wrap">
                <table class="eval-table">
                    <thead>
                        <tr>
                            <th>Eval.</th>
                            <th>Asignatura</th>
                            <th>Fecha</th>
                            <th>Horario</th>
                            <th>Sala / Nota</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
            <p class="eval-note mb-0">
                Nota: tener dos o más certámenes el mismo día en <strong>distinto horario</strong> no se marca como tope.
                Revisa siempre el syllabus de cada asignatura ante posibles reprogramaciones.
            </p>
        `;
    }

    function escapeIcs(str) {
        return String(str || "")
            .replace(/\\/g, "\\\\")
            .replace(/;/g, "\\;")
            .replace(/,/g, "\\,")
            .replace(/\n/g, "\\n");
    }

    function toIcsDateTime(isoDate, hhmm) {
        const d = isoDate.replace(/-/g, "");
        const t = hhmm.replace(":", "") + "00";
        return `${d}T${t}`;
    }

    function downloadICS() {
        const { items } = collectSelectedEvaluaciones();
        const events = items.filter(ev => ev.fecha && ev.inicio && ev.fin);
        if (!events.length) {
            showFeedback("No hay evaluaciones con fecha y hora confirmada para exportar a .ics.", "warn");
            return;
        }

        const now = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
        const lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Malla UdeC Estadistica//Calendario Evaluaciones//ES",
            "CALSCALE:GREGORIAN",
            "METHOD:PUBLISH",
            "X-WR-CALNAME:Certámenes Estadística UdeC " + state.periodId,
            "X-WR-TIMEZONE:America/Santiago"
        ];

        events.forEach((ev, idx) => {
            const uid = `${ev.code}-${ev.tipo}-${ev.fecha}-${idx}@malla-udec-estadistica`;
            const descParts = [`Código: ${ev.code}`, `Periodo: ${state.periodId}`];
            if (ev.nota) descParts.push(ev.nota);
            if (ev.conflictWith.length) descParts.push(`TOPE con: ${ev.conflictWith.join(", ")}`);
            lines.push(
                "BEGIN:VEVENT",
                `UID:${uid}`,
                `DTSTAMP:${now}`,
                `DTSTART;TZID=America/Santiago:${toIcsDateTime(ev.fecha, ev.inicio)}`,
                `DTEND;TZID=America/Santiago:${toIcsDateTime(ev.fecha, ev.fin)}`,
                `SUMMARY:${escapeIcs(`${ev.tipo} - ${ev.courseName}`)}`,
                `LOCATION:${escapeIcs(ev.aula || "UdeC")}`,
                `DESCRIPTION:${escapeIcs(descParts.join(" | "))}`,
                "END:VEVENT"
            );
        });

        lines.push("END:VCALENDAR");
        const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `certamenes_estadistica_udec_${state.periodId}.ics`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showFeedback(`Calendario certamenes_estadistica_udec_${state.periodId}.ics exportado (${events.length} evaluaciones).`, "ok");
    }

    function downloadXLSX() {
        if (!state.selected.size && !state.customBlocks.length) {
            showFeedback("Selecciona al menos un ramo o agrega un bloque propio antes de descargar el archivo XLSX.", "warn");
            return;
        }
        if (typeof XLSX === "undefined") {
            showFeedback("No se pudo cargar la librería para generar XLSX. Revisa tu conexión y recarga la página.", "error");
            return;
        }

        const { cellMap, external } = buildCellMap();
        const dias = state.horariosData.dias;
        const bloques = state.horariosData.bloques;
        const periodLabel = getCurrentPeriod() ? getCurrentPeriod().label : state.periodId;

        // Paleta Okabe-Ito de 8 colores aptos para daltonismo (contraste WCAG AA+)
        const COURSE_PALETTE = [
            { bg: "0072B2", fg: "FFFFFF" }, // azul
            { bg: "E69F00", fg: "000000" }, // naranjo
            { bg: "009E73", fg: "000000" }, // verde azulado
            { bg: "D55E00", fg: "000000" }, // bermellón
            { bg: "F0E442", fg: "000000" }, // amarillo
            { bg: "56B4E9", fg: "000000" }, // celeste
            { bg: "CC79A7", fg: "000000" }, // púrpura rojizo
            { bg: "262626", fg: "FFFFFF" }  // carbón
        ];

        const courseColorMap = {};
        let colorIdx = 0;
        const allKeys = Array.from(new Set([
            ...Array.from(state.selected).sort(),
            ...state.customBlocks.map(cb => `PROPIO:${cb.name}`).sort()
        ]));
        allKeys.forEach(code => {
            courseColorMap[code] = COURSE_PALETTE[colorIdx % COURSE_PALETTE.length];
            colorIdx++;
        });

        const thinBorder = {
            top: { style: "thin", color: { rgb: "000000" } },
            bottom: { style: "thin", color: { rgb: "000000" } },
            left: { style: "thin", color: { rgb: "000000" } },
            right: { style: "thin", color: { rgb: "000000" } }
        };

        const headerFill = { patternType: "solid", fgColor: { rgb: "F2F2F2" } };
        const whiteFill = { patternType: "solid", fgColor: { rgb: "FFFFFF" } };
        const conflictFill = { patternType: "solid", fgColor: { rgb: "FECACA" } };

        const makeCell = (v, s, t) => ({ v, t: t || (typeof v === "number" ? "n" : "s"), s });

        const suffixForTipo = (tipo) => {
            if (tipo === "P") return " (P)";
            if (tipo === "L") return " (L)";
            if (tipo === "TEST") return " (TEST)";
            return "";
        };

        const ws = {};
        const merges = [];
        const rowsMeta = [{ hpt: 12 }]; // Row 1 vacía (margen superior)

        // Row 2: Encabezados (B2:H2)
        rowsMeta.push({ hpt: 24 });
        const headers = ["Hora", "Bloque", ...dias.map(d => d.nombre)];
        headers.forEach((h, i) => {
            const addr = XLSX.utils.encode_cell({ r: 1, c: i + 1 }); // B=1 .. H=7
            ws[addr] = makeCell(h, {
                font: { name: "Aptos Narrow", sz: 14, bold: true, color: { rgb: "000000" } },
                fill: headerFill,
                alignment: { horizontal: "center", vertical: "center" },
                border: thinBorder
            });
        });

        // Bloques 1..12 (2 filas por bloque: nombre arriba, sala abajo)
        bloques.forEach((bl, bi) => {
            const rTop = 2 + bi * 2; // 0-indexed (row 3 = index 2)
            const rBot = rTop + 1;
            rowsMeta.push({ hpt: 20 });
            rowsMeta.push({ hpt: 17 });

            // Columna B: número de bloque fusionado (B3:B4, ...)
            merges.push({ s: { r: rTop, c: 1 }, e: { r: rBot, c: 1 } });
            ws[XLSX.utils.encode_cell({ r: rTop, c: 1 })] = makeCell(bl.n, {
                font: { name: "Aptos Narrow", sz: 14, bold: true, color: { rgb: "000000" } },
                fill: headerFill,
                alignment: { horizontal: "center", vertical: "center" },
                border: thinBorder
            }, "n");
            ws[XLSX.utils.encode_cell({ r: rBot, c: 1 })] = makeCell("", {
                fill: headerFill,
                border: thinBorder
            });

            // Columna C: rango de hora fusionado (C3:C4, ...)
            merges.push({ s: { r: rTop, c: 2 }, e: { r: rBot, c: 2 } });
            ws[XLSX.utils.encode_cell({ r: rTop, c: 2 })] = makeCell(`${bl.inicio} - ${bl.fin}`, {
                font: { name: "Aptos Narrow", sz: 13, bold: false, color: { rgb: "000000" } },
                fill: headerFill,
                alignment: { horizontal: "center", vertical: "center" },
                border: thinBorder
            });
            ws[XLSX.utils.encode_cell({ r: rBot, c: 2 })] = makeCell("", {
                fill: headerFill,
                border: thinBorder
            });

            // Columnas D..H: Lunes a Viernes
            dias.forEach((d, di) => {
                const colIdx = 3 + di;
                const items = cellMap[`${d.id}-${bl.n}`] || [];

                const topBorder = {
                    top: { style: "thin", color: { rgb: "000000" } },
                    left: { style: "thin", color: { rgb: "000000" } },
                    right: { style: "thin", color: { rgb: "000000" } }
                };
                const botBorder = {
                    bottom: { style: "thin", color: { rgb: "000000" } },
                    left: { style: "thin", color: { rgb: "000000" } },
                    right: { style: "thin", color: { rgb: "000000" } }
                };

                if (!items.length) {
                    ws[XLSX.utils.encode_cell({ r: rTop, c: colIdx })] = makeCell("", {
                        fill: whiteFill,
                        border: topBorder
                    });
                    ws[XLSX.utils.encode_cell({ r: rBot, c: colIdx })] = makeCell("", {
                        fill: whiteFill,
                        border: botBorder
                    });
                } else if (items.length === 1) {
                    const { course, session } = items[0];
                    const colorEntry = courseColorMap[course.code] || COURSE_PALETTE[0];
                    const fill = { patternType: "solid", fgColor: { rgb: colorEntry.bg } };
                    const titleText = `${course.name}${suffixForTipo(session.tipo)}`;
                    const salaText = session.sala || "";

                    ws[XLSX.utils.encode_cell({ r: rTop, c: colIdx })] = makeCell(titleText, {
                        font: { name: "Aptos Narrow", sz: 11, bold: true, color: { rgb: colorEntry.fg } },
                        fill,
                        alignment: { horizontal: "center", vertical: "center", wrapText: true },
                        border: topBorder
                    });
                    ws[XLSX.utils.encode_cell({ r: rBot, c: colIdx })] = makeCell(salaText, {
                        font: { name: "Aptos Narrow", sz: 10, bold: true, color: { rgb: colorEntry.fg } },
                        fill,
                        alignment: { horizontal: "center", vertical: "center", wrapText: true },
                        border: botBorder
                    });
                } else {
                    // Tope de horario
                    const titleText = items.map(({ course, session }) => `${course.name}${suffixForTipo(session.tipo)}`).join(" / ");
                    const salaText = `TOPE · ${items.map(({ session }) => session.sala || "—").join(" / ")}`;
                    ws[XLSX.utils.encode_cell({ r: rTop, c: colIdx })] = makeCell(titleText, {
                        font: { name: "Aptos Narrow", sz: 10, bold: true, color: { rgb: "991B1B" } },
                        fill: conflictFill,
                        alignment: { horizontal: "center", vertical: "center", wrapText: true },
                        border: topBorder
                    });
                    ws[XLSX.utils.encode_cell({ r: rBot, c: colIdx })] = makeCell(salaText, {
                        font: { name: "Aptos Narrow", sz: 9, bold: true, color: { rgb: "991B1B" } },
                        fill: conflictFill,
                        alignment: { horizontal: "center", vertical: "center", wrapText: true },
                        border: botBorder
                    });
                }
            });
        });

        ws["!ref"] = XLSX.utils.encode_range({
            s: { r: 0, c: 0 },
            e: { r: 1 + bloques.length * 2, c: 7 }
        });
        ws["!merges"] = merges;
        ws["!rows"] = rowsMeta;
        ws["!cols"] = [
            { wch: 4 },  // A (margen)
            { wch: 10 }, // B (Hora / número bloque)
            { wch: 18 }, // C (Bloque / rango horario)
            { wch: 28 }, // D (Lunes)
            { wch: 28 }, // E (Martes)
            { wch: 28 }, // F (Miércoles)
            { wch: 28 }, // G (Jueves)
            { wch: 28 }  // H (Viernes)
        ];

        // Hoja 2: Resumen de ramos seleccionados
        const summaryRows = [
            ["Semestre", periodLabel],
            ["Fuente horarios CFM", "https://www.cfm.cl/pregrado/horarios/"],
            [],
            ["Código Malla", "Asignatura", "Créditos", "Estado", "Código CFM", "Opción / Detalle"]
        ];

        state.selected.forEach(code => {
            const course = getCourseByCode(code);
            if (!course) return;
            const entry = getCourseEntry(code);
            if (entry && entry.status === "ok" && entry.options.length) {
                const oi = Math.min(state.selectedOption[code] || 0, entry.options.length - 1);
                const opt = entry.options[oi];
                summaryRows.push([
                    course.code,
                    course.name,
                    course.credits,
                    "CFM",
                    entry.sourceCode,
                    `${opt.label}: ${formatSessionsInline(opt.sessions)}`
                ]);
            } else if (entry) {
                summaryRows.push([
                    course.code,
                    course.name,
                    course.credits,
                    entry.status === "convenir" ? "A convenir (CFM)" : "Por asignar (CFM)",
                    entry.sourceCode,
                    entry.nota || "Sin bloques publicados aún."
                ]);
            } else {
                summaryRows.push([
                    course.code,
                    course.name,
                    course.credits,
                    "Otra facultad / no en CFM",
                    "—",
                    "Si no aparece en el horario CFM, lo dicta otra facultad que no es la CFM."
                ]);
            }
        });

        state.customBlocks.forEach(cb => {
            const bText = cb.bloques.length > 1
                ? `${cb.bloques[0]}-${cb.bloques[cb.bloques.length - 1]}`
                : `${cb.bloques[0]}`;
            const sala = cb.sala ? ` (${cb.sala})` : "";
            summaryRows.push([
                "Propio",
                cb.name,
                "—",
                "Bloque propio / otra facultad",
                "—",
                `${TIPO_LABEL[cb.tipo] || cb.tipo} ${cb.dia} ${bText}${sala}`
            ]);
        });

        if (external.length) {
            summaryRows.push([]);
            summaryRows.push(["Nota", "Los ramos que no aparecen en el horario de la CFM son dictados por otra facultad que no es la CFM."]);
        }

        const wsResumen = XLSX.utils.aoa_to_sheet(summaryRows);
        wsResumen["!cols"] = [
            { wch: 14 },
            { wch: 42 },
            { wch: 10 },
            { wch: 24 },
            { wch: 12 },
            { wch: 62 }
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, state.periodId);
        XLSX.utils.book_append_sheet(wb, wsResumen, "Resumen");
        XLSX.writeFile(wb, `horario_estadistica_udec_${state.periodId}.xlsx`);
        showFeedback(`Archivo horario_estadistica_udec_${state.periodId}.xlsx descargado.`, "ok");
    }

    function hexToRgb(hex) {
        const clean = String(hex || "").replace("#", "");
        const n = parseInt(clean, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function downloadPDF() {
        if (!state.selected.size && !state.customBlocks.length) {
            showFeedback("Selecciona al menos un ramo o agrega un bloque propio antes de descargar el archivo PDF.", "warn");
            return;
        }
        if (!window.jspdf || typeof window.jspdf.jsPDF !== "function") {
            showFeedback("No se pudo cargar la librería para generar PDF. Revisa tu conexión y recarga la página.", "error");
            return;
        }

        const { cellMap, external } = buildCellMap();
        const dias = state.horariosData.dias;
        const bloques = state.horariosData.bloques;
        const periodLabel = getCurrentPeriod() ? getCurrentPeriod().label : state.periodId;

        // Misma paleta Okabe-Ito de 8 colores aptos para daltonismo que el XLSX
        const COURSE_PALETTE = [
            { bg: "0072B2", fg: "FFFFFF" }, // azul
            { bg: "E69F00", fg: "000000" }, // naranjo
            { bg: "009E73", fg: "000000" }, // verde azulado
            { bg: "D55E00", fg: "000000" }, // bermellón
            { bg: "F0E442", fg: "000000" }, // amarillo
            { bg: "56B4E9", fg: "000000" }, // celeste
            { bg: "CC79A7", fg: "000000" }, // púrpura rojizo
            { bg: "262626", fg: "FFFFFF" }  // carbón
        ];

        const courseColorMap = {};
        let colorIdx = 0;
        const allKeys = Array.from(new Set([
            ...Array.from(state.selected).sort(),
            ...state.customBlocks.map(cb => `PROPIO:${cb.name}`).sort()
        ]));
        allKeys.forEach(code => {
            courseColorMap[code] = COURSE_PALETTE[colorIdx % COURSE_PALETTE.length];
            colorIdx++;
        });

        const suffixForTipo = (tipo) => {
            if (tipo === "P") return " (P)";
            if (tipo === "L") return " (L)";
            if (tipo === "TEST") return " (TEST)";
            return "";
        };

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

        // Encabezado del documento
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.text(`Horario Ingeniería Estadística (UdeC) — ${periodLabel}`, 12, 12);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text("Fuente: cfm.cl (Pregrado > Horarios) · Si un ramo no aparece en el horario CFM, lo dicta otra facultad.", 12, 17);

        const head = [["Hora", "Bloque", ...dias.map(d => d.nombre)]];
        const cellMeta = {}; // "r-c" -> { bg, fg, bold }

        const body = bloques.map((bl, ri) => {
            const row = [String(bl.n), `${bl.inicio} - ${bl.fin}`];
            dias.forEach((d, di) => {
                const items = cellMap[`${d.id}-${bl.n}`] || [];
                const colIdx = di + 2;
                if (!items.length) {
                    row.push("");
                } else if (items.length === 1) {
                    const { course, session } = items[0];
                    const colorEntry = courseColorMap[course.code] || COURSE_PALETTE[0];
                    const title = `${course.name}${suffixForTipo(session.tipo)}`;
                    const sala = session.sala ? `\n${session.sala}` : "";
                    row.push(`${title}${sala}`);
                    cellMeta[`${ri}-${colIdx}`] = { bg: colorEntry.bg, fg: colorEntry.fg, bold: true };
                } else {
                    const title = items.map(({ course, session }) => `${course.name}${suffixForTipo(session.tipo)}`).join(" / ");
                    const sala = items.map(({ session }) => session.sala || "—").join(" / ");
                    row.push(`TOPE: ${title}\n${sala}`);
                    cellMeta[`${ri}-${colIdx}`] = { bg: "FECACA", fg: "991B1B", bold: true };
                }
            });
            return row;
        });

        doc.autoTable({
            startY: 20,
            head,
            body,
            theme: "grid",
            margin: { left: 10, right: 10, bottom: 14 },
            styles: {
                font: "helvetica",
                fontSize: 7.2,
                cellPadding: 1.6,
                halign: "center",
                valign: "middle",
                lineColor: [0, 0, 0],
                lineWidth: 0.2,
                textColor: [15, 23, 42],
                minCellHeight: 12.2
            },
            headStyles: {
                fillColor: [242, 242, 242],
                textColor: [0, 0, 0],
                fontStyle: "bold",
                fontSize: 8.5,
                minCellHeight: 8
            },
            columnStyles: {
                0: { cellWidth: 11, fillColor: [242, 242, 242], fontStyle: "bold" },
                1: { cellWidth: 23, fillColor: [242, 242, 242] },
                2: { cellWidth: 48.6 },
                3: { cellWidth: 48.6 },
                4: { cellWidth: 48.6 },
                5: { cellWidth: 48.6 },
                6: { cellWidth: 48.6 }
            },
            didParseCell: (data) => {
                if (data.section === "body" && data.column.index >= 2) {
                    const meta = cellMeta[`${data.row.index}-${data.column.index}`];
                    if (meta) {
                        data.cell.styles.fillColor = hexToRgb(meta.bg);
                        data.cell.styles.textColor = hexToRgb(meta.fg);
                        data.cell.styles.fontStyle = meta.bold ? "bold" : "normal";
                    }
                }
            }
        });

        // Nota al pie con ramos fuera de CFM (si hay seleccionados)
        if (external.length) {
            const finalY = Math.min((doc.lastAutoTable && doc.lastAutoTable.finalY) || 190, 194);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.setTextColor(71, 85, 105);
            const names = external.map(({ course }) => `${course.code} ${course.name}`).join(" · ");
            const noteLine = `Sin horario CFM (otra facultad o por asignar): ${names}`;
            doc.text(doc.splitTextToSize(noteLine, 275).slice(0, 2), 12, finalY + 5);
        }

        doc.save(`horario_estadistica_udec_${state.periodId}.pdf`);
        showFeedback(`Archivo horario_estadistica_udec_${state.periodId}.pdf descargado en horizontal.`, "ok");
    }

    // Eventos UI
    if (searchEl) searchEl.addEventListener("input", renderCoursePicker);
    if (sourceFilterEl) {
        const btns = sourceFilterEl.querySelectorAll("[data-source]");
        btns.forEach(btn => {
            btn.addEventListener("click", () => {
                state.sourceFilter = btn.getAttribute("data-source");
                btns.forEach(b => {
                    const active = b === btn;
                    b.classList.toggle("active", active);
                    b.setAttribute("aria-pressed", active ? "true" : "false");
                });
                renderCoursePicker();
            });
        });
    }

    const suggestBtn = document.getElementById("suggestFromMallaBtn");
    const autoGenBtn = document.getElementById("autoGenerateBtn");
    const downloadBtn = document.getElementById("downloadXlsxBtn");
    const downloadPdfBtn = document.getElementById("downloadPdfBtn");
    const clearBtn = document.getElementById("clearScheduleBtn");
    const prevComboBtn = document.getElementById("prevComboBtn");
    const nextComboBtn = document.getElementById("nextComboBtn");
    const semesterPresetEl = document.getElementById("semesterPresetSelect");

    function applySemesterPreset(semNum) {
        const period = getCurrentPeriod();
        const semCourses = state.mallaCourses.filter(c => c.sem === semNum && isOfferedInPeriod(c, period));
        if (!semCourses.length) {
            state.selected.clear();
            state.selectedOption = {};
            resetComboNav();
            renderCoursePicker();
            renderTimetable();
            showFeedback(`El Semestre ${ROMAN_SEM[semNum - 1] || semNum} no tiene ramos publicados para ${period ? period.label : state.periodId}.`, "warn");
            return;
        }

        state.selected = new Set(semCourses.map(c => c.code));
        state.selectedOption = {};
        semCourses.forEach(c => {
            state.selectedOption[c.code] = 0;
        });

        // Limpiar filtro de origen/búsqueda para que se vean todos los ramos cargados
        if (searchEl) searchEl.value = "";
        state.sourceFilter = "ALL";
        if (sourceFilterEl) {
            sourceFilterEl.querySelectorAll("[data-source]").forEach(b => {
                const active = b.getAttribute("data-source") === "ALL";
                b.classList.toggle("active", active);
                b.setAttribute("aria-pressed", active ? "true" : "false");
            });
        }

        resetComboNav();
        renderCoursePicker();

        // Desplazar la lista al grupo del semestre elegido
        const semTitle = ROMAN_SEM[semNum - 1] ? `Semestre ${ROMAN_SEM[semNum - 1]}` : `Semestre ${semNum}`;
        if (coursePickerEl) {
            const target = Array.from(coursePickerEl.querySelectorAll(".horario-sem-title"))
                .find(el => el.textContent.trim() === semTitle);
            if (target) {
                target.scrollIntoView({ block: "start", behavior: "smooth" });
            }
        }

        autoGenerateSchedule(false);
    }

    if (semesterPresetEl) {
        semesterPresetEl.addEventListener("change", () => {
            const val = Number(semesterPresetEl.value);
            if (!val) return;
            applySemesterPreset(val);
        });
    }

    if (suggestBtn) suggestBtn.addEventListener("click", () => {
        if (semesterPresetEl) semesterPresetEl.value = "";
        suggestFromMalla();
    });
    if (autoGenBtn) autoGenBtn.addEventListener("click", () => autoGenerateSchedule(false));
    if (downloadBtn) downloadBtn.addEventListener("click", downloadXLSX);
    if (downloadPdfBtn) downloadPdfBtn.addEventListener("click", downloadPDF);
    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            state.selected.clear();
            state.selectedOption = {};
            state.sessionOverrides = {};
            saveSessionOverrides();
            if (semesterPresetEl) semesterPresetEl.value = "";
            resetComboNav();
            clearFeedback();
            renderCoursePicker();
            renderTimetable();
        });
    }
    if (resetMovesBtn) {
        resetMovesBtn.addEventListener("click", () => {
            state.sessionOverrides = {};
            saveSessionOverrides();
            renderTimetable();
            showFeedback("Horarios restaurados a la publicación oficial de la CFM.", "ok");
        });
    }
    if (prevComboBtn) prevComboBtn.addEventListener("click", () => applySolution(state.solutionIdx - 1));
    if (nextComboBtn) nextComboBtn.addEventListener("click", () => applySolution(state.solutionIdx + 1));
    if (downloadIcsBtn) downloadIcsBtn.addEventListener("click", downloadICS);

    // Formulario de bloques propios / otra facultad
    const cbStartEl = document.getElementById("cbStart");
    const cbEndEl = document.getElementById("cbEnd");
    if (cbStartEl && cbEndEl) {
        cbStartEl.addEventListener("change", () => {
            if (Number(cbEndEl.value) < Number(cbStartEl.value)) {
                cbEndEl.value = cbStartEl.value;
            }
        });
        cbEndEl.addEventListener("change", () => {
            if (Number(cbEndEl.value) < Number(cbStartEl.value)) {
                cbStartEl.value = cbEndEl.value;
            }
        });
    }

    if (customBlockFormEl) {
        customBlockFormEl.addEventListener("submit", (ev) => {
            ev.preventDefault();
            const name = (document.getElementById("cbName").value || "").trim();
            if (!name) return;
            const dia = document.getElementById("cbDia").value || "LU";
            const tipo = document.getElementById("cbTipo").value || "OTRO";
            const start = Math.max(1, Math.min(12, Number(document.getElementById("cbStart").value) || 1));
            const end = Math.max(start, Math.min(12, Number(document.getElementById("cbEnd").value) || start));
            const sala = (document.getElementById("cbSala").value || "").trim();
            const bloques = Array.from({ length: end - start + 1 }, (_, k) => start + k);

            state.customBlocks.push({
                id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name,
                dia,
                tipo,
                bloques,
                sala
            });
            saveCustomBlocks();
            resetComboNav();
            renderCustomBlocksList();
            renderTimetable();
            customBlockFormEl.reset();
            if (cbStartEl && cbEndEl) {
                cbStartEl.value = "1";
                cbEndEl.value = "1";
            }
            if (customBlocksPanelEl) customBlocksPanelEl.open = true;
            const bText = bloques.length > 1 ? `${start}-${end}` : `${start}`;
            showFeedback(`Bloque propio "${name}" agregado (${dia} ${bText}). Puedes arrastrarlo en la tabla con el mouse.`, "ok");
        });
    }

    // Carga de datos
    Promise.all([
        fetch(`../data/horarios_CFM.json?v=${version}`, { cache: "no-cache" }).then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status} en horarios_CFM.json`);
            return r.json();
        }),
        fetch(`../data/data_EST.json?v=${version}`, { cache: "no-cache" }).then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status} en data_EST.json`);
            return r.json();
        }),
        fetch(`../data/colors_EST.json?v=${version}`, { cache: "no-cache" }).then(r => {
            if (!r.ok) return {};
            return r.json();
        }),
        fetch(`../data/evaluaciones_CFM.json?v=${version}`, { cache: "no-cache" }).then(r => {
            if (!r.ok) return null;
            return r.json();
        }).catch(() => null)
    ]).then(([horariosData, dataEst, colorsEst, evalData]) => {
        state.horariosData = horariosData;
        state.evalData = evalData;
        state.categories = colorsEst || {};

        const courses = [];
        Object.keys(dataEst).forEach(semKey => {
            const semNum = parseInt(semKey.replace("s", ""), 10) || 1;
            dataEst[semKey].forEach(item => {
                courses.push({
                    sem: semNum,
                    name: item[0],
                    code: String(item[1]),
                    credits: Number(item[3] || item[2] || 0),
                    category: item[4],
                    prer: Array.isArray(item[5]) ? item[5].map(String) : [],
                    dictatesIn: String(item[6] || "").trim().toUpperCase()
                });
            });
        });
        state.mallaCourses = courses;

        loadCustomBlocks();
        loadSessionOverrides();
        buildPeriodSwitch();
        renderCustomBlocksList();
        renderCoursePicker();
        renderTimetable();
    }).catch(err => {
        console.error("Error al cargar generador de horario:", err);
        if (coursePickerEl) {
            coursePickerEl.innerHTML = '<p class="fatal-error-box mb-0 m-2" role="alert">No se pudieron cargar los horarios CFM. Recarga la página.</p>';
        }
    });
})();
