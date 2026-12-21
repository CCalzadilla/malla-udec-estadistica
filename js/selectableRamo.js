
class SelectableRamo extends Ramo {

    constructor(name, sigla, credits, sector, prer, id, malla, creditsSCT = 0, isCustom=false, dictatesIn = "", plev = false) {
        super(name, sigla, credits, sector, prer, id, malla, creditsSCT, isCustom, dictatesIn, plev);
        this.isCustom = isCustom;
        this.selected = false;
    }

    drawActions(posX, posY, sizeX, sizeY, target) {
        super.drawActions(posX, posY, sizeX, sizeY, target);
        this.ramo.append("rect")
            .attr("x", posX)
            .attr("y", posY)
            .attr("width", sizeX)
            .attr("height", sizeY)
            .attr("rx", 7)
            .attr("ry", 7)
            .attr("stroke", '#10B981')
            .attr("stroke-width", '4')
            .attr("opacity", "0")
            .attr("fill", "none")
            .style("pointer-events", "none")
            .attr("class", "selected");
    }

    // acciones a realizar cuando se clickea el ramo
    isBeingClicked() {
        this.selectRamo()
    }

    // se selecciona o deselecciona el ramo con su respectiva animación
    selectRamo() {
        if (this.approved) { // Si el ramo esta aprobado, no se selecciona
            if (!this.isCustom) {

                this.showWarning()
            }
            return;
        }

        if (!this.selected) { // Ramo se ha seleccionado

            if (!this.isCustom)
                this.ramo.select(".selected").transition().delay(20).attr("opacity", ".8");

            this.malla.semesterManager.addSubject(this);

        } else { // Ramo ya no esta seleccionado
            if (!this.isCustom)
                this.ramo.select(".selected").transition().delay(20).attr("opacity", "0");

            this.malla.semesterManager.removeSubject(this)
            let card = d3.select('#p-' + this.sigla);
            card.transition().duration(300).style("opacity", "0.001").remove();

        }
        this.selected = !this.selected;
    };

    // activa la animación de warning con el color que se desee
    showWarning(warningColor = "#EF4444") {
        if (!this.isCustom) {
            this.ramo.select(".selected").attr('stroke',warningColor);
            let animation = this.ramo.select(".selected").transition().duration(200).attr("opacity", ".9")
                .transition().duration(150).attr("opacity", ".4")
                .transition().duration(150).attr("opacity", ".9")
                .transition().duration(200).attr("opacity", "0")
                .attr('stroke','#10B981');
            if (this.selected) {
                animation.transition().attr("opacity", ".95")
            }
        }
    }
}