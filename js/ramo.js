let width = 100;
let height = 100;

class Ramo {
    static get width() {
        return width
    }

    static get height() {
        return height
    }

    static getDisplayWidth(scaleX) {
        return width * scaleX;
    }

    static getDisplayHeight(scaleY){
        return height * scaleY;
    }


    constructor(name, sigla, credits, category, prer = [], id, malla, creditsSCT = 0, isCustom = false, dictatesIn="", plev = false) {
        // Propiedades del ramo
        this.name = name;
        this.sigla = sigla;
        this.credits = credits;
        this.category = category;
        this.prer = new Set(prer);
        if (creditsSCT){
            this.creditsSCT = creditsSCT
        } else {
            this.creditsSCT = credits
        }
        this.USMtoSCT = false
        this.dictatesIn = dictatesIn
        this.plev = Boolean(plev)

        // Propiedades para renderizado e interacciones
        this.malla = malla
        this.isCustom = isCustom
        this.beenEdited= false
        this.id = id;
        this.ramo = null;
        this.approved = false;
        //console.log(this.category)
    }

    // Auto explanatorio
    getSCTCredits() {
        return this.creditsSCT
    }

    // Auto explanatorio
    getUSMCredits() {
        return this.credits;
    }

    // Actualiza los créditos de la asignatura (sistema único UdeC)
    updateCredits(creditsUSM, creditsSCT = 0) {
        this.credits = creditsUSM
        if (creditsSCT)
            this.creditsSCT = creditsSCT
        else
            this.creditsSCT = creditsUSM
    }

    // Retorna los creditos del tipo correcto según como el usuario lo pida
    getDisplayCredits() {
        if (this.malla.sct) {
            return  this.getSCTCredits()
        } else {
            return this.getUSMCredits()
        }
    }

    // renderiza el ramo
    draw(canvas, posX, posY, scaleX, scaleY) {
        this.ramo = canvas.append('g')
            .attr("cursor", "pointer")
            .attr("role", "img")
            .classed("subject", true)
            // .attr("alt", "Texto de prueba")
            .attr('id', this.sigla);
        // Se establecen tamaños
        let sizeX = this.constructor.getDisplayWidth(scaleX),
            sizeY = this.constructor.getDisplayHeight(scaleY);
        let graybar = sizeY / 5;
        let credits = this.getDisplayCredits(this.credits);
        let color = this.malla.categories[this.category][0]

        let dictatesIn = {"":"¿ambos semestres?", "P": "semestres pares", "I": "semestres impares", "A": "ambos semestres"}
        let prers = ""
        let prerSize = this.prer.size - 1
        let counter = 0
        this.prer.forEach(prer => {
            if (counter === 0)
                prers += prer
            else if (counter === prerSize)
                prers += " y " + prer
            else
                prers += ", " + prer
            counter +=1
        })
        this.ramo.append("title").text(
            "Ramo " + this.sigla+ ", " + this.name+ ". Este ramo tiene " +
            this.getSCTCredits() + " créditos UdeC. Se dicta en " + dictatesIn[this.dictatesIn] + " y "
            + (this.prer.size ? "tiene como prerrequisitos a " + prers : "no tiene prerrequisitos") + "."
            + (this.plev ? " También se dicta en PLEV." : ""))

        const clipId = "clip-" + (this.malla.currentMalla || "m") + "-" + this.id + "-" + Math.round(posX);
        this.ramo.append("defs")
            .append("clipPath")
            .attr("id", clipId)
            .append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX)
            .attr("height", sizeY)
            .attr("rx", 7)
            .attr("ry", 7);

        const inner = this.ramo.append("g")
            .attr("class", "card-inner")
            .attr("clip-path", "url(#" + clipId + ")");

        inner.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX )
            .attr("height", sizeY)
            .attr("fill", color);

        // above bar
        inner.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX )
            .attr("height", graybar)
            .attr("fill", '#334155')
            .classed('bars', true);

        // below bar
        inner.append("rect")
            .attr("x", posX)
            .attr("y", posY + sizeY - graybar)
            .attr("width", sizeX )
            .attr("height", graybar)
            .attr("fill", '#334155')
            .classed('bars', true);

        // credits rect
        inner.append("rect")
            .attr("x", posX + sizeX  - 22 * scaleX)
            .attr("y", posY + sizeY - graybar)
            .attr("width", 22 * scaleX)
            .attr("height", graybar)
            .attr("fill", 'white');

        // texto créditos
        inner.append("text")
            .attr("x", posX + sizeX  - 22 * scaleX + 22 * scaleX / 2)
            .attr("y", posY + sizeY - graybar / 2)
            .text(credits)
            .attr("font-weight", "600")
            .attr("fill", "#0F172A")
            .attr("dominant-baseline", "central")
            .attr("text-anchor", "middle")
            .attr("font-size", 11.5 * scaleY);

        // Nombre ramo
        inner.append("text")
            .attr("x", posX + sizeX  / 2)
            .attr("y", posY + sizeY / 2)
            .attr("dy", 0)
            .text(this.name)
            .attr("class", "ramo-label")
            .attr("fill", () => {
                if (this.needsWhiteText(color))
                    return "white";
                return '#0F172A';
            })
            .attr("font-weight", "600")
            .attr("font-size", 12)
            .attr("text-anchor", "middle")
            .attr("dominant-baseline", "central");

        // Código
        inner.append("text")
            .attr("x", posX + 5)
            .attr("y", posY + 10)
            .attr("dominant-baseline", "central")
            .text(this.sigla)
            .attr("font-weight", "600")
            .attr("fill", "white")
            .attr("font-size", scaleX < 0.85 ? 10 : 11);

        // Indicador de semestres / PLEV
        if (this.plev) {
            inner.append("text")
                .attr("x", posX + sizeX - (scaleX < 0.85 ? 29 : 34))
                .attr("y", posY + 10)
                .attr("dominant-baseline", "central")
                .attr("text-anchor", "middle")
                .text("PLEV")
                .attr("font-weight", "700")
                .attr("fill", "#38BDF8")
                .attr("font-size", scaleX < 0.85 ? 8 : 9);
        } else if (this.dictatesIn === "P" || this.dictatesIn === "I") {
            inner.append("text")
                .attr("x", posX + sizeX - (scaleX < 0.85 ? 25 : 29))
                .attr("y", posY + 10)
                .attr("dominant-baseline", "central")
                .attr("text-anchor", "middle")
                .text(this.dictatesIn)
                .attr("font-weight", "700")
                .attr("fill", "#FDE047")
                .attr("font-size", scaleX < 0.85 ? 10 : 11);
        }
        this.drawActions(posX, posY, sizeX, sizeY, inner);

        // id
        inner.append("circle")
            .attr("cx", posX + sizeX  - 10)
            .attr("cy", posY + graybar / 2)
            .attr("fill", "white")
            .attr("r", 7.5);
        inner.append("text")
            .attr("x", posX + sizeX  - 10)
            .attr("y", posY + graybar / 2)
            .attr("dominant-baseline", "central")
            .attr("text-anchor", "middle")
            .attr("fill", "#0F172A")
            .attr("font-weight", "600")
            .attr('font-size', 9.5)
            .text(this.id);

        // outer crisp rounded border
        this.ramo.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX)
            .attr("height", sizeY)
            .attr("rx", 7)
            .attr("ry", 7)
            .attr("fill", "none")
            .attr("class", "card-border");

        // prerr circles!
        this.drawPrers(posX, posY, sizeX, sizeY, scaleX);
        this.createActionListeners();
        this.labelSize = {
            width: sizeX - 8,
            height: sizeY / 5 * 3
        };
        this.wrap(this.labelSize.width, this.labelSize.height);
    }

    drawPrers(posX, posY, sizeX, sizeY, scaleX, graybar = sizeY / 5) {
        let c_x = 0;
        let prerGroup = this.ramo.append("foreignObject");
            prerGroup.attr("x", posX)
            prerGroup.attr("y", posY + sizeY - graybar)
            prerGroup.attr("width", sizeX  - 22 * scaleX)
            prerGroup.attr("height", graybar);
        prerGroup = prerGroup.append("xhtml:div")
        prerGroup.classed("prer-container", true)
        prerGroup = prerGroup.append("svg")
            prerGroup.attr("width", 5)
            prerGroup.attr("height", graybar);

        let startF1RPath = "M18 18 H9 A 9 9 0 0 1 9 0 h18 Z"
        let endF1RPath = "M0 0 H9 A 9 9 0 0 1 9 17 H0 Z"

        this.prer.forEach((p) => {
            let r = 9,
                fontsize = 10,
                variantX = 5;
            let variantY = 5;
            if (scaleX < 0.83) {
                r--;
                fontsize--;
                variantX = 1;
                variantY--;
            }

            if (p.constructor === Array) {

                let pLength = p.length
                p.forEach((subPrer, index) => {
                    prerGroup.attr("width", (r + 1) * 2 + Number(prerGroup.attr("width")));

                    let startF1RPath = `M${r * 2 + c_x + 1 + variantX} ${graybar / 2 + r} H${r + 1 + c_x + variantX} A ${r} ${r} 0 0 1 ${r + 1 + c_x + variantX} ${graybar / 2 - r} H${r * 2 + 1 + c_x + variantX} Z`
                    let midF1RPath = `M${1 + c_x + variantX} ${graybar / 2 - r} H${r * 2 + c_x + 1 + variantX} V${graybar / 2 + r} H${1 + c_x + variantX} Z`
                    let endF1RPath = `M${1 + c_x + variantX} ${graybar / 2 - r} H${r + 1 + c_x + variantX} A ${r} ${r} 0 0 1 ${r + 1 + c_x + variantX} ${graybar / 2 + r} H${1 + c_x + variantX} Z`

                    let prerColor = this.malla.categories[this.malla.ALLSUBJECTS[subPrer].category][0]
                    let pPath = index === 0 ? startF1RPath : (index === pLength - 1 ? endF1RPath : midF1RPath)

                    let prer = prerGroup.append("g")
                    prer.append("path")
                        .attr('d', pPath)
                        .attr('fill', prerColor)
                        .attr('stroke', 'white');
                    prer.append('text')
                        .attr('x',1 + r + c_x + variantX)
                        .attr('y', graybar / 2)
                        .text(this.malla.ALLSUBJECTS[subPrer].id)
                        .attr("dominant-baseline", "central")
                        .attr("text-anchor", "middle")
                        .attr("font-size", fontsize)
                        .attr("dy", 0)
                        .attr('fill', () => {
                            if (this.needsWhiteText(prerColor))
                                return "white";
                            return '#222222';
                        });

                    c_x += r * 2;
                })

            } else {
            prerGroup.attr("width", (r + 1) * 2 + Number(prerGroup.attr("width")));

            let prerColor = this.malla.categories[this.malla.ALLSUBJECTS[p].category][0]
            let prer = prerGroup.append("g")
            prer.append("circle")
                .attr('cx', r + c_x + 1 + variantX)
                .attr('cy', graybar / 2)
                .attr('r', r)
                .attr('fill', prerColor)
                .attr('stroke', 'white');
            prer.append('text')
                .attr('x',1 + r + c_x + variantX)
                .attr('y', graybar / 2)
                .text(this.malla.ALLSUBJECTS[p].id)
                .attr("dominant-baseline", "central")
                .attr("text-anchor", "middle")
                .attr("font-size", fontsize)
                .attr("dy", 0)
                .attr('fill', () => {
                    if (this.needsWhiteText(prerColor))
                        return "white";
                    return '#222222';
                });
            c_x += r * 2;
            }
        });
    
    }

    // renderiza las animaciones de interacción
    drawActions(posX, posY, sizeX, sizeY, target) {
        if (this.ramo == null)
            return null;
        const container = target || this.ramo;

        container.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX)
            .attr("height", sizeY)
            .attr("rx", 7)
            .attr("ry", 7)
            .attr("fill", 'white')
            .attr("opacity", "0.001")
            .attr("class", "non-approved");

        let cross = container.append('g')
            .attr("class", "cross")
            .attr("opacity", 0)
            .style("pointer-events", "none");
        cross.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX)
            .attr("height", sizeY)
            .attr("rx", 7)
            .attr("ry", 7)
            .attr("fill", "#0F172A")
            .attr("opacity", 0.34);
        cross.append("line")
            .attr("x1", posX + 6)
            .attr("y1", posY + 22)
            .attr("x2", posX + sizeX - 6)
            .attr("y2", posY + sizeY - 22)
            .attr("stroke", "#FFFFFF")
            .attr("stroke-opacity", 0.72)
            .attr("stroke-width", 2.75)
            .attr("stroke-linecap", "round");
        cross.append("circle")
            .attr("cx", posX + sizeX / 2)
            .attr("cy", posY + sizeY / 2)
            .attr("r", 12)
            .attr("fill", "#10B981")
            .attr("stroke", "#FFFFFF")
            .attr("stroke-width", 1.75);
        cross.append("path")
            .attr("d", `M${posX + sizeX / 2 - 5},${posY + sizeY / 2} L${posX + sizeX / 2 - 1.5},${posY + sizeY / 2 + 3.5} L${posX + sizeX / 2 + 5.5},${posY + sizeY / 2 - 3.5}`)
            .attr("fill", "none")
            .attr("stroke", "#FFFFFF")
            .attr("stroke-width", 2.2)
            .attr("stroke-linecap", "round")
            .attr("stroke-linejoin", "round");
    }

    // Crea las reacciones a las interacciones del usuario
    createActionListeners() {
        this.ramo.on("click", () => this.isBeingClicked());
        this.ramo.on("contextmenu", () => {
            if (d3.event) d3.event.preventDefault();
            if (typeof window.showSubjectInfoModal === "function") {
                window.showSubjectInfoModal(this);
            }
        });
    }

    // se llama cuando se pulsa del ramo
    isBeingClicked() {
        this.approveRamo();
        this.malla.verifyPrer();
        this.malla.updateStats();
        this.malla.saveApproved();
    }

    // Auto explanatorio
    approveRamo() {
        if (!this.approved) {
            if (!this.isCustom)
                this.ramo.select(".cross").transition().delay(20).attr("opacity", "1");
            this.malla.approveSubject(this)
        } else {
            if (!this.isCustom)
                this.ramo.select(".cross").transition().delay(20).attr("opacity", "0");
            this.malla.deApproveSubject(this)
            }
        this.approved = !this.approved;
    }

    // Se pone el ramo en el estado inicial
    cleanRamo() {
        // Se llama a metodos internos necesarios que "limpien" el ramo
        if (this.approved) {
            this.approveRamo()
        }
    }

    // Se verifica que el ramo tenga los prerrequisitos cumplidos
    verifyPrer() {
        if (this.isCustom)
            return;
        let _a = [];
        this.malla.APPROVED.forEach(function(ramo) {
            _a.push(ramo.sigla);
        });
        _a = new Set(_a);
        for (let r of this.prer) {
            if (r.constructor === Array) {
                for (let subR of r) {
                    if (!_a.has(subR)) {
                        this.ramo.classed("prer-locked", true);
                        this.ramo.select(".non-approved").transition().delay(20).attr("opacity", "0.71");
                        return;
                    }
                }
            } else if (!_a.has(r)) {
                this.ramo.classed("prer-locked", true);
                this.ramo.select(".non-approved").transition().delay(20).attr("opacity", "0.71");
                return;
            }
        }
        this.ramo.classed("prer-locked", false);
        this.ramo.select(".non-approved").transition().delay(20).attr("opacity", "0.0");
    }

    // Reajusta la etiqueta cuando cambia la tipografía (por ejemplo, OpenDyslexic)
    refitLabel() {
        if (!this.ramo || !this.labelSize) return;
        const text = this.ramo.select(".ramo-label");
        if (text.empty()) return;
        text.text(this.name);
        text.attr("font-size", 12);
        text.attr("dy", 0);
        this.wrap(this.labelSize.width, this.labelSize.height);
    }

    // Ajusta la etiqueta a OpenDyslexic: prueba tamaños y recompone las líneas
    // para aprovechar el ancho disponible antes de reducir la letra.
    fitWrappedLabel(text, sizeX, sizeY, lineHeight) {
        const words = text.text().split(/\s+/).filter(Boolean);
        let chosenLines = null;

        for (let fontSize = 12; fontSize >= 4; fontSize--) {
            text.attr("font-size", String(fontSize));
            text.text(null);
            const probe = text.append("tspan")
                .attr("x", text.attr("x"))
                .attr("dominant-baseline", "central")
                .attr("dy", "0em");
            const lines = [];
            let currentLine = [];
            let fits = true;

            for (const word of words) {
                currentLine.push(word);
                probe.text(currentLine.join(" "));
                if (probe.node().getComputedTextLength() > sizeX) {
                    if (currentLine.length === 1) {
                        fits = false;
                        break;
                    }
                    currentLine.pop();
                    lines.push(currentLine.join(" "));
                    currentLine = [word];
                    probe.text(word);
                    if (probe.node().getComputedTextLength() > sizeX) {
                        fits = false;
                        break;
                    }
                }
            }
            if (!fits) continue;
            if (currentLine.length) lines.push(currentLine.join(" "));

            text.text(null);
            lines.forEach((line, index) => {
                text.append("tspan")
                    .attr("x", text.attr("x"))
                    .attr("dominant-baseline", "central")
                    .attr("dy", (index === 0 ? 0 : lineHeight) + "em")
                    .text(line);
            });
            text.attr("dy", 0);

            if (text.node().getBoundingClientRect().height <= sizeY - 5 || fontSize === 4) {
                chosenLines = lines;
                break;
            }
        }

        if (!chosenLines) {
            // Respaldo: mantiene el nombre visible aunque no quepa en el ancho
            text.attr("font-size", "4");
            text.text(null);
            text.append("tspan")
                .attr("x", text.attr("x"))
                .attr("dominant-baseline", "central")
                .attr("dy", "0em")
                .text(words.join(" "));
            text.attr("dy", 0);
            return;
        }

        if (chosenLines.length !== 1) {
            const firstTspan = text.selectAll("tspan").filter((d, i) => i === 0);
            firstTspan.attr("dy", -(lineHeight * chosenLines.length / 2 - lineHeight / 2) + "em");
        }
        text.attr("dy", 0);
    }

    // función para encuadrar texto
    wrap(sizeX,sizeY) {
        let text = this.ramo.select(".ramo-label");
        if (document.documentElement.getAttribute("data-font") === "dyslexic") {
            this.fitWrappedLabel(text, sizeX + 4, sizeY, 1.2);
            return;
        }
        // let emEquivalent = convertEm(1, text.node());
        let words = text.text().split(/\s+/).reverse(),
            word,
            line = [],
            lineNumber = 0,
            lineHeight = 1.1, // ems
/*            y = text.attr("y"),
            dy = 0,*/
            fontsize = parseInt(text.attr("font-size"),10),
            tspan = text.text(null).append("tspan").attr("x", text.attr("x")).attr("dominant-baseline", "central").attr("dy", 0 + "em"),
            textLines,
            textHeight;
            word = words.pop();
        const MIN_FONT_SIZE = 4;
        while (word) {
            line.push(word);
            tspan.text(line.join(" "));
            while (tspan.node().getComputedTextLength() > sizeX) {
                if (line.length === 1) {
                    if (fontsize <= MIN_FONT_SIZE) break;
                    text.attr("font-size", String(--fontsize));
                }
                else {
                    line.pop();
                    tspan.text(line.join(" "));
                    line = [word];
                    // console.log(lineNumber + 1, lineHeight, dy, (lineNumber + 1) * lineHeight + dy,((lineNumber + 1) * lineHeight + dy) + "em");
                    tspan = text.append("tspan").attr("x", text.attr("x")).attr("dominant-baseline", "central").attr("dy",  lineHeight + "em").text(word);
                }
            }
            word = words.pop();
        }
        let texts = text.selectAll('tspan');
        text.attr("dy", 0); // forzar actualización de ems

        textLines = texts._groups[0].length;
        textHeight = text.node().getBoundingClientRect().height;


        while (textHeight > sizeY - 5 && fontsize > MIN_FONT_SIZE) {
            text.attr("font-size", String(--fontsize));
            text.attr("dy", 0); // forzar actualización de ems
            textHeight = text.node().getBoundingClientRect().height;
            lineNumber = 0;
        }

        if (textLines !== 1) {
            let firstTspan = texts.filter(function (d, i) { return i === 0 });
            firstTspan.attr("dy", - (lineHeight * textLines / 2 - lineHeight / 2) + "em");
        }

        text.attr("dy", 0); // forzar actualización de ems


        // Funciones
        // function getElementFontSize(context) {
        //     // Returns a number
        //     return parseFloat(
        //         // of the computed font-size, so in px
        //         getComputedStyle(
        //             // for the given context
        //             context ||
        //             // or the root <html> element
        //             document.documentElement
        //         ).fontSize
        //     );
        // }

        // function convertEm(value, context) {
        //     return value * getElementFontSize(context);
        // }
    }

    // retorna true si el color contrasta mejor con texto blanco
    needsWhiteText(colorHex) {
        // Convert hex to RGB first
        let r = 0, g = 0, b = 0;
        if (colorHex.length === 4) {
            r = "0x" + colorHex[1] + colorHex[1];
            g = "0x" + colorHex[2] + colorHex[2];
            b = "0x" + colorHex[3] + colorHex[3];
        } else if (colorHex.length === 7) {
            r = "0x" + colorHex[1] + colorHex[2];
            g = "0x" + colorHex[3] + colorHex[4];
            b = "0x" + colorHex[5] + colorHex[6];
        }
        // console.log(r,g,b)
        // Then to HSL
        let rgb = [0, 0, 0];
        rgb[0] = r / 255;
        rgb[1] = g / 255;
        rgb[2] = b / 255;

        for (let color in rgb) {
            if (rgb[color] <= 0.03928) {
                rgb[color] /= 12.92
            } else {
                rgb[color] = Math.pow(((rgb[color] + 0.055) / 1.055), 2.4)
            }

        }

        // c <= 0.03928 then c = c/12.92 else c = ((c+0.055)/1.055) ^ 2.4
        let l = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        // Elige blanco (#FFFFFF, L=1) si logra mayor contraste WCAG que texto oscuro (#0F172A, L=0.0085)
        return (1.05 / (l + 0.05)) >= ((l + 0.05) / 0.0585);
    }

}