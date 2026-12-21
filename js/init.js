const ASSET_VERSION = '20261221-3';
window.ASSET_VERSION = ASSET_VERSION;

function getEffectiveTheme() {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getContrastPreference() {
    const saved = localStorage.getItem('contrast');
    if (saved === 'high' || saved === 'normal') return saved;
    if (window.matchMedia && (
        window.matchMedia('(prefers-contrast: more)').matches ||
        window.matchMedia('(forced-colors: active)').matches
    )) {
        return 'high';
    }
    return 'normal';
}

function getFontPreference() {
    return localStorage.getItem('font') === 'dyslexic' ? 'dyslexic' : 'default';
}

let activeMalla = null;
let fontLayoutRequest = 0;

function waitForCurrentFont() {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
    const family = getFontPreference() === 'dyslexic' ? 'OpenDyslexic' : 'Plus Jakarta Sans';
    const weights = family === 'OpenDyslexic' ? ['400', '700'] : ['400', '500', '600', '700'];
    return Promise.all(
        weights.map(weight => document.fonts.load(`${weight} 16px "${family}"`))
    ).then(() => document.fonts.ready).catch(() => {});
}

function waitForInitialFont() {
    if (getFontPreference() !== 'dyslexic') return Promise.resolve();
    return waitForCurrentFont();
}

function refreshMallaFontLayout() {
    const requestId = ++fontLayoutRequest;
    return waitForCurrentFont().then(() => {
        if (requestId !== fontLayoutRequest) return;
        if (activeMalla && typeof activeMalla.refitLabels === 'function') {
            activeMalla.refitLabels();
        }
    }).catch(() => {});
}

function updateThemeMetaColor(theme) {
    const themeMetas = document.querySelectorAll('meta[name="theme-color"]');
    if (!themeMetas.length) return;
    const highContrast = getContrastPreference() === 'high';
    let color;
    if (highContrast) {
        color = theme === 'dark' ? '#000000' : '#FFFFFF';
    } else {
        color = theme === 'dark' ? '#0B1220' : '#F4F6FA';
    }
    themeMetas.forEach(meta => meta.setAttribute('content', color));
}

function applyContrast(contrast) {
    const root = document.documentElement;
    const isHigh = contrast === 'high';
    if (isHigh) {
        root.setAttribute('data-contrast', 'high');
    } else {
        root.removeAttribute('data-contrast');
    }
    const btn = document.getElementById('contrastToggle');
    if (btn) {
        const contrastIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>';
        btn.innerHTML = contrastIcon + '<span>Alto contraste</span>';
        btn.setAttribute('aria-pressed', isHigh ? 'true' : 'false');
        btn.removeAttribute('aria-label');
        btn.title = isHigh ? 'Desactivar alto contraste' : 'Activar alto contraste';
    }
    updateThemeMetaColor(getEffectiveTheme());
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const darkLink = document.getElementById('dark-mode-css');
    if (darkLink) {
        darkLink.media = theme === 'dark' ? 'all' : 'not all';
    }
    updateThemeMetaColor(theme);
    const btn = document.getElementById('themeToggle');
    if (btn) {
        const sunIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
        const moonIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
        btn.innerHTML = theme === 'dark' ? (sunIcon + '<span>Claro</span>') : (moonIcon + '<span>Oscuro</span>');
        btn.title = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
    }
}

function applyFont(font) {
    const root = document.documentElement;
    const isDyslexic = font === 'dyslexic';
    if (isDyslexic) {
        root.setAttribute('data-font', 'dyslexic');
    } else {
        root.removeAttribute('data-font');
    }
    const btn = document.getElementById('fontToggle');
    if (btn) {
        const fontIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 19L7 5l4.5 14"/><path d="M4.1 14.5h5.8"/><path d="M14 19v-8.5a2.5 2.5 0 0 1 5 0V19"/><path d="M14 14a2.5 2.5 0 0 1 5 0"/></svg>';
        btn.innerHTML = fontIcon + '<span>Dislexia</span>';
        btn.setAttribute('aria-pressed', isDyslexic ? 'true' : 'false');
        btn.setAttribute('aria-label', isDyslexic ? 'Desactivar fuente OpenDyslexic para dislexia' : 'Activar fuente OpenDyslexic para dislexia');
        btn.title = isDyslexic ? 'Desactivar fuente OpenDyslexic para dislexia' : 'Activar fuente OpenDyslexic para dislexia';
    }
}

applyContrast(getContrastPreference());
applyTheme(getEffectiveTheme());
applyFont(getFontPreference());

// La aplicación ya no usa Service Worker. Limpiamos registros/cachés antiguos
// que puedan estar sirviendo versiones viejas de los scripts o datos.
const clearOldCaches = typeof caches !== 'undefined'
    ? caches.keys()
        .then(keys => Promise.all(keys.map(key => caches.delete(key))))
        .catch(() => {})
    : Promise.resolve();

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations()
        .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
        .then(results => {
            const unregisteredAny = results.some(Boolean);
            return clearOldCaches.then(() => {
                if (unregisteredAny) {
                    try {
                        if (!sessionStorage.getItem('sw_cleaned_v2')) {
                            sessionStorage.setItem('sw_cleaned_v2', '1');
                            window.location.reload();
                        }
                    } catch (err) {}
                }
            });
        })
        .catch(() => {});
}

function showFatalError(message) {
    const canvas = document.querySelector('.canvas');
    const text = message || 'No se pudo cargar la malla. Recarga la página o revisa la consola.';
    if (canvas) {
        canvas.innerHTML = '';
        const box = document.createElement('p');
        box.className = 'fatal-error-box';
        box.setAttribute('role', 'alert');
        box.textContent = text;
        canvas.appendChild(box);
    }
}

let vh = window.innerHeight * 0.01;
// Then we set the value in the --vh custom property to the root of the document
document.documentElement.style.setProperty('--vh', `${vh}px`);
window.addEventListener('resize', () => {
    // We execute the same script as before
    let vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
});

function render(props) {
    return function(tok, i) {
        return (i % 2) ? props[tok] : tok;
    };
}
let relaPath = './'
let prioridad = document.URL.includes('prioridad')
let contact = document.URL.includes("contact")
let fullCareerName = ""
let texts = "Malla"
if (prioridad)
    texts = "Prioridad"

if (texts !== "Malla" || contact) {
    relaPath = '../'
}
// Disabled due to safari bug
/*if ('serviceWorker' in navigator) {
    console.log("Service worker compatible")
    window.addEventListener('load', function() {
        navigator.serviceWorker.register(relaPath + 'serviceWorker.js').then(function(registration) {
            // Registration was successful
            console.log('ServiceWorker registration successful with scope: ', registration.scope);
        }, function(err) {
            // registration failed :(
            console.log('ServiceWorker registration failed: ', err);
        });
    });
}*/

let params = new URLSearchParams(window.location.search)

let carr = 'EST'
localStorage.setItem("currentCarreer", carr)

// update the url for feedback
if (params.has('m') && params.get('m') !== carr) {
    let url = new URL(window.location.href)
    url.searchParams.set('m', carr)
    window.history.replaceState({}, '', url);
}

let sct = true
if (params.get('SCT') === "false")
    sct = false

// document.addEventListener("DOMContentLoaded", loadViews)
//
// window.addEventListener("load", function () {console.log("load")})
// function loadViews() {
    // obtener vistas
    let includes = document.querySelectorAll('[data-include]')
    let promises = []
    let welcomeTexts = {}
    includes.forEach(include => {
        let fileURL = relaPath + 'views/' + include.attributes['data-include'].nodeValue + '.html?v=' + ASSET_VERSION;
        promises.push(fetch(fileURL, { cache: 'no-cache' }).then(response => {
            if (!response.ok) throw new Error('HTTP ' + response.status + ' al cargar ' + fileURL);
            return response.text();
        }).then(data => {
            include.insertAdjacentHTML("afterbegin", data)
        }))
    })
    let fileURL = relaPath + "data/welcomeTexts.json?v=" + ASSET_VERSION
    promises.push(fetch(fileURL, { cache: 'no-cache' }).then(response => {
        if (!response.ok) throw new Error('HTTP ' + response.status + ' al cargar ' + fileURL);
        return response.json();
    }))
    let bigPromise = Promise.all(promises).then((datas) => {
        welcomeTexts = datas.pop()[texts]

        let home = document.getElementById("goToHome")
        let mallaLink = document.getElementById("goToMalla")
        let calculator = document.getElementById("goToCalculator")
        let goToContact = document.getElementById("contact")
        let footerContact = document.getElementById("footerContact")
        const themeBtn = document.getElementById("themeToggle")
        if (themeBtn) {
            applyTheme(getEffectiveTheme())
            themeBtn.addEventListener("click", () => {
                const next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
                localStorage.setItem('theme', next);
                applyTheme(next);
            })
        }
        const contrastBtn = document.getElementById("contrastToggle")
        if (contrastBtn) {
            applyContrast(getContrastPreference())
            contrastBtn.addEventListener("click", () => {
                const next = getContrastPreference() === 'high' ? 'normal' : 'high';
                localStorage.setItem('contrast', next);
                applyContrast(next);
            })
        }
        const fontBtn = document.getElementById("fontToggle")
        if (fontBtn) {
            applyFont(getFontPreference())
            fontBtn.addEventListener("click", () => {
                const next = getFontPreference() === 'dyslexic' ? 'default' : 'dyslexic';
                localStorage.setItem('font', next);
                applyFont(next);
                refreshMallaFontLayout();
            })
        }
        if (mallaLink) {
            mallaLink.setAttribute("href", relaPath + '?m=' + carr)
            if (!prioridad && !contact) {
                mallaLink.classList.add("active")
            }
        }
        if (footerContact) {
            footerContact.setAttribute("href", relaPath + "contact/")
        }
        if (!prioridad)
            calculator.setAttribute("href", relaPath + 'prioridad/?m=' + carr)
        else
            calculator.classList.add("active")
        if (contact)
            goToContact.classList.add("active")
        goToContact.setAttribute("href", relaPath + "contact/")
        home.setAttribute("href", relaPath + '?m=' + carr)
        const carrerasURL = relaPath + 'data/carreras.json?v=' + ASSET_VERSION;
        return fetch(carrerasURL, { cache: 'no-cache' }).then(response => {
            if (!response.ok) throw new Error('HTTP ' + response.status + ' al cargar ' + carrerasURL);
            return response;
        })
    }).then(response => response.json()).then((careers,) => {
        //if (!mallaPersonal) {
            let tabTpl1 = document.querySelector('script[data-template="tab-template1"]').text.split(/\${(.+?)}/g);
            let tabTpl2 = document.querySelector('script[data-template="tab-template2"]').text.split(/\${(.+?)}/g);
            if (contact) {
                document.querySelectorAll(".carrers").forEach(element => element.remove())
            }

            careers.forEach(career => {
                if (career['Link'] === carr) {
                    fullCareerName = career["Nombre"]
                    welcomeTexts["welcomeTitle"] = welcomeTexts["welcomeTitle"].replace("CARRERA", career['Nombre'])
                    $('.carrera').text(career['Nombre'])
                    let title = document.title.slice(0, 17)
                    title += " " + career['Nombre']
                    title += document.title.slice(17)
                    document.title = title
                }
            });

            $('#carreras1-nav').append(careers.map(function (values) {
                return tabTpl1.map(render(values)).join('');
            }));
            $('#carreras2-nav').append(careers.map(function (values) {
                return tabTpl2.map(render(values)).join('');
            }));
            if ( document.querySelector(".overlay-content h1")){
            document.querySelector(".overlay-content h1").textContent = welcomeTexts["welcomeTitle"]
            document.querySelector(".overlay-content h5").textContent = welcomeTexts["welcomeDesc"]
        }
    })
// }

function removePopUp() {
    d3.select("body").style("overflow", "initial")
    d3.selectAll(".overlay").style("-webkit-backdrop-filter", "blur(0px) contrast(100%)");
    d3.selectAll(".overlay").style("backdrop-filter", "blur(0px) contrast(100%)");
    d3.select(".overlay-content").transition().style("filter", "opacity(0)")
    d3.select(".overlay").transition().style("filter", "opacity(0)").on('end', function() {
        d3.select(this).remove();
    })
}

function doRendering () {
    let fulfillBeforeFirstRender = []
      if (contact)
          return

      if (typeof d3 === 'undefined') {
          showFatalError('No se pudo cargar la librería gráfica (D3). Revisa tu conexión y recarga la página.');
          return;
      }

      if (sct) {
          const creditsExampleEl = document.getElementById("creditsExample");
          if (creditsExampleEl) {
              creditsExampleEl.textContent = "Créditos UdeC";
          }
      }


      let malla = null
      let semesterManager = null
      if (prioridad) {
          malla = new Malla(sct, SelectableRamo, 0.804, 1)
          malla.enableCreditsSystem()
      } else {
          malla = new Malla(sct);
          malla.enableCreditsStats()
          malla.enableCreditsSystem()
          malla.enableSave()
          document.getElementById("cleanApprovedButton").addEventListener("click", () => malla.cleanSubjects())

      }
      activeMalla = malla
      fulfillBeforeFirstRender.push(malla.setCareer(carr, fullCareerName, relaPath))
      let drawnMalla = Promise.all(fulfillBeforeFirstRender) .then((val) => {
          return malla.drawMalla(".canvas")
      });
      const onDrawError = err => {
          console.error("Error al dibujar la malla:", err);
          showFatalError('No se pudo cargar la malla curricular. Revisa que existan data/data_' + carr + '.json y data/colors_' + carr + '.json.');
      };
      drawnMalla.then(() => {
          malla.updateStats()
          malla.displayCreditSystem()
          malla.showColorDescriptions(".color-description")
          refreshMallaFontLayout()
      }).catch(onDrawError)
      drawnMalla.then(() => {
          if (prioridad){
              semesterManager = new Priorix(malla, "#priorix")
              semesterManager.subjectsInManySemesters = true
              semesterManager.mallaEditor.loadSubjects()
          }
          malla.setSemesterManager(semesterManager)

          const initMallaState = () => {
              if (prioridad) {
                  if (malla.semesterManager) malla.semesterManager.loadSemesters()
              } else {
                  malla.loadApproved()
              }
              malla.enablePrerCheck()
              malla.updateStats()
          }
          const overlayEl = document.getElementById("overlay")
          if (overlayEl) {
              overlayEl.addEventListener("click", initMallaState)
          } else {
              initMallaState()
          }

          // Cargar metadatos adicionales (equivalencias y horarios referenciales)
          window.subjectInfoData = {}
          fetch(relaPath + "data/info_" + carr + ".json?v=" + ASSET_VERSION, { cache: 'no-cache' })
              .then(r => r.ok ? r.json() : {})
              .then(info => { window.subjectInfoData = info || {} })
              .catch(() => {})

          // Modal de información al hacer clic derecho sobre un ramo
          window.showSubjectInfoModal = function(subject) {
              const modal = document.getElementById("subjectInfoModal")
              if (!modal) return
              const titleEl = document.getElementById("subjectInfoTitle")
              const bodyEl = document.getElementById("subjectInfoBody")
              const info = (window.subjectInfoData && window.subjectInfoData[subject.sigla]) || {}
              const catInfo = malla.categories[subject.category]
              const catName = catInfo ? catInfo[1] : subject.category
              const catColor = catInfo ? catInfo[0] : "#64748B"
              const dictatesMap = {
                  "I": "Solo semestre impar",
                  "P": "Solo semestre par",
                  "A": "Ambos semestres (impar y par)",
                  "": "Sin información confirmada"
              }
              let offerText = dictatesMap[subject.dictatesIn] || "Sin información confirmada"
              if (subject.plev) offerText += " · PLEV"

              let prerItems = []
              subject.prer.forEach(p => {
                  const s = malla.ALLSUBJECTS[p]
                  prerItems.push(s ? `<li><strong>${s.sigla}</strong> · ${s.name}</li>` : `<li>${p}</li>`)
              })

              titleEl.textContent = `${subject.sigla} · ${subject.name}`
              let html = `
                  <div class="modal-meta">
                      <span class="meta-dot" style="background:${catColor}"></span>
                      <span>${catName}</span>
                      <span>·</span>
                      <span class="tabular-nums">${subject.getSCTCredits()} créditos UdeC</span>
                      <span>·</span>
                      <span>${offerText}</span>
                  </div>
                  <p class="mb-1"><strong>Prerrequisitos:</strong></p>
                  ${prerItems.length ? `<ul class="pl-4 mb-2">${prerItems.join('')}</ul>` : '<p class="text-muted mb-2">Ninguno</p>'}
              `
              if (info.descripcion) {
                  html += `<p class="mb-2"><strong>Descripción:</strong> ${info.descripcion}</p>`
              }
              if (Array.isArray(info.contenidos) && info.contenidos.length) {
                  html += `<p class="mb-1"><strong>Contenidos principales:</strong></p><ul class="pl-4 mb-2">${info.contenidos.map(c => `<li>${c}</li>`).join('')}</ul>`
              }
              if (info.evaluacion) {
                  html += `<p class="mb-2"><strong>Evaluación referencial:</strong> ${info.evaluacion}</p>`
              }
              if (info.equiv) {
                  html += `<p class="mb-2"><strong>Equivalencia o código antiguo:</strong> ${info.equiv}</p>`
              }
              if (info.horario) {
                  html += `<p class="mb-2"><strong>Horario referencial:</strong> ${info.horario}</p>`
              }
              if (info.nota) {
                  html += `<p class="mb-0 text-muted">${info.nota}</p>`
              }
              bodyEl.innerHTML = html
              if (window.jQuery && $('#subjectInfoModal').modal) {
                  $('#subjectInfoModal').modal('show')
              }
          }

          // Filtro visual por paridad / PLEV + búsqueda rápida
          const filterBar = document.getElementById("parityFilter")
          const searchInput = document.getElementById("subjectSearch")
          let activeParityMode = "ALL"

          const normalizeText = (str) => String(str || "")
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")

          const applyWorkspaceFilters = () => {
              const query = searchInput ? normalizeText(searchInput.value.trim()) : ""
              Object.values(malla.ALLSUBJECTS).forEach(subj => {
                  if (!subj.ramo) return
                  let parityMatch = true
                  if (activeParityMode === "I") parityMatch = subj.dictatesIn === "I" || subj.dictatesIn === "A"
                  else if (activeParityMode === "P") parityMatch = subj.dictatesIn === "P" || subj.dictatesIn === "A"
                  else if (activeParityMode === "A") parityMatch = subj.dictatesIn === "A"
                  else if (activeParityMode === "PLEV") parityMatch = Boolean(subj.plev)

                  const searchMatch = !query
                      || normalizeText(subj.name).includes(query)
                      || normalizeText(subj.sigla).includes(query)

                  const match = parityMatch && searchMatch
                  subj.ramo.classed("filter-dimmed", !match)
                  subj.ramo.classed("search-highlight", Boolean(query) && match)
              })
          }

          if (filterBar) {
              const buttons = filterBar.querySelectorAll("[data-filter]")
              buttons.forEach(btn => {
                  btn.addEventListener("click", () => {
                      activeParityMode = btn.getAttribute("data-filter")
                      buttons.forEach(b => {
                          const isActive = b === btn
                          b.classList.toggle("active", isActive)
                          b.setAttribute("aria-pressed", isActive ? "true" : "false")
                      })
                      applyWorkspaceFilters()
                  })
              })
          }

          if (searchInput) {
              searchInput.addEventListener("input", applyWorkspaceFilters)
          }

          // Exportar / Importar avance (ramos aprobados + notas de la calculadora)
          const exportBtn = document.getElementById("exportProgress")
          if (exportBtn) {
              exportBtn.addEventListener("click", () => {
                  const approvedKey = "approvedRamos_" + carr
                  const gradesKey = "priorixUserData" + carr
                  const payload = {
                      carrera: carr,
                      exportedAt: new Date().toISOString(),
                      approvedRamos: localStorage.getItem(approvedKey),
                      priorixUserData: localStorage.getItem(gradesKey),
                      theme: localStorage.getItem("theme"),
                      contrast: localStorage.getItem("contrast"),
                      font: localStorage.getItem("font")
                  }
                  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement("a")
                  a.href = url
                  a.download = "avance_estadistica_udec.json"
                  document.body.appendChild(a)
                  a.click()
                  a.remove()
                  URL.revokeObjectURL(url)
              })
          }

          const importBtn = document.getElementById("importProgress")
          const importFile = document.getElementById("importProgressFile")
          if (importBtn && importFile) {
              importBtn.addEventListener("click", () => importFile.click())
              importFile.addEventListener("change", (ev) => {
                  const file = ev.target.files && ev.target.files[0]
                  if (!file) return
                  const reader = new FileReader()
                  reader.onload = () => {
                      try {
                          const data = JSON.parse(reader.result)
                          if (data.approvedRamos !== undefined && data.approvedRamos !== null) {
                              localStorage.setItem("approvedRamos_" + carr, data.approvedRamos)
                          }
                          if (data.priorixUserData !== undefined && data.priorixUserData !== null) {
                              localStorage.setItem("priorixUserData" + carr, data.priorixUserData)
                          }
                          if (data.theme === "dark" || data.theme === "light") {
                              localStorage.setItem("theme", data.theme)
                          }
                          if (data.contrast === "high" || data.contrast === "normal") {
                              localStorage.setItem("contrast", data.contrast)
                          }
                          if (data.font === "dyslexic" || data.font === "default") {
                              localStorage.setItem("font", data.font)
                          }
                          location.reload()
                      } catch (err) {
                          alert("El archivo JSON no es válido.")
                      }
                  }
                  reader.readAsText(file)
              })
          }


      }).catch(onDrawError)
  };

function changeCreditsSystem() {
    let key = 'SCT'
    let value = 'false'
    const params = new URLSearchParams(window.location.search);
    if (params.has(key)) {
        value = !('true' === params.get(key))
    }
    key = encodeURI(key); value = encodeURI(value);
    var kvp = document.location.search.substr(1).split('&');

    var i=kvp.length; var x; while(i--)
{
    x = kvp[i].split('=');

    if (x[0]===key)
    {
        x[1] = value;
        kvp[i] = x.join('=');
        break;
    }
}

    if(i<0) {kvp[kvp.length] = [key,value].join('=');}

    //this will reload the page, it's likely better to store this until finished
    document.location.search = kvp.join('&');
}

bigPromise.then(() => waitForInitialFont()).then(() => {
    try {
        doRendering()
    } catch (err) {
        console.error("Error al inicializar la página:", err);
        showFatalError();
    }
}).catch(err => {
    console.error("Error al cargar los datos iniciales:", err);
    showFatalError();
})