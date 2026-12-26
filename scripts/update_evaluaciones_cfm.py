#!/usr/bin/env python3
"""Actualiza automáticamente el bloque 2027-1 de data/evaluaciones_CFM.json
a partir de los PDFs oficiales publicados en https://cfm.udec.cl/pdf/evaluaciones/.

Reglas de diseño:
- Nunca incluye nombres de profesores ni ayudantes.
- Si los PDFs de 2027-1 aún no existen (devuelven HTML en vez de %PDF),
  termina limpiamente sin modificar data/evaluaciones_CFM.json.
- Solo escribe cambios cuando detecta novedades reales.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parent.parent
EVAL_PATH = ROOT / "data" / "evaluaciones_CFM.json"
HORARIOS_PATH = ROOT / "data" / "horarios_CFM.json"
PERIOD_ID = "2027-1"
YEAR = 2027
BASE_URL = "https://cfm.udec.cl/pdf/evaluaciones/"
SOURCES = [
    {"dept": "EST", "archivo": "EVALEST271.pdf"},
    {"dept": "MAT", "archivo": "EVALMAT271.pdf"},
    {"dept": "DIM", "archivo": "EVALDIM271.pdf"},
]

MONTH_MAP = {
    "ene": 1, "enero": 1,
    "feb": 2, "febrero": 2,
    "mar": 3, "marzo": 3,
    "abr": 4, "abril": 4,
    "may": 5, "mayo": 5,
    "jun": 6, "junio": 6,
    "jul": 7, "julio": 7,
    "ago": 8, "agosto": 8,
    "sep": 9, "sept": 9, "set": 9, "septiembre": 9,
    "oct": 10, "octubre": 10,
    "nov": 11, "noviembre": 11,
    "dic": 12, "diciembre": 12,
}


def download_if_pdf(filename: str, dest: Path) -> bool:
    """Descarga filename; retorna False si aún no es un PDF real."""
    url = BASE_URL + filename
    req = urllib.request.Request(url, headers={"User-Agent": "malla-udec-estadistica-bot/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
    except Exception as exc:
        print(f"  (aviso) No se pudo descargar {filename}: {exc}")
        return False
    if not data.startswith(b"%PDF"):
        print(f"  -> {filename} aún no está publicado como PDF.")
        return False
    dest.write_bytes(data)
    return True


def clean(val: str | None) -> str:
    return re.sub(r"\s+", " ", (val or "").replace("\n", " ")).strip()


def parse_date_es(text: str) -> str | None:
    """Convierte '29-abr', '05/06', '17-jul' a '2027-MM-DD'."""
    t = (text or "").lower().strip()
    m = re.search(r"\b(\d{1,2})\s*[-/]\s*([a-záéíóú]+)\b", t)
    if m:
        day = int(m.group(1))
        mon_txt = m.group(2).rstrip(".")
        mon = MONTH_MAP.get(mon_txt)
        if not mon:
            for k, v in MONTH_MAP.items():
                if mon_txt.startswith(k):
                    mon = v
                    break
        if mon and 1 <= day <= 31:
            return f"{YEAR:04d}-{mon:02d}-{day:02d}"
    m2 = re.search(r"\b(\d{1,2})/(\d{1,2})\b", t)
    if m2:
        day, mon = int(m2.group(1)), int(m2.group(2))
        if 1 <= mon <= 12 and 1 <= day <= 31:
            return f"{YEAR:04d}-{mon:02d}-{day:02d}"
    return None


def parse_time_range(text: str) -> tuple[str | None, str | None]:
    """Convierte '13:15 a 15:00' o '8:15 A 10:00' en ('13:15', '15:00')."""
    m = re.search(r"(\d{1,2}:\d{2})\s*(?:a|A|-|–)\s*(\d{1,2}:\d{2})", text or "")
    if not m:
        return None, None
    def pad(hhmm: str) -> str:
        h, mn = hhmm.split(":")
        return f"{int(h):02d}:{mn}"
    return pad(m.group(1)), pad(m.group(2))


def parse_eval_pdf(pdf_path: Path, sc_map: dict[str, str]) -> dict[str, list[dict]]:
    """Extrae dict malla_code -> lista de evaluaciones desde un PDF EVAL*."""
    results: dict[str, list[dict]] = {}
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables() or []:
                for row in table:
                    if not row or len(row) < 20:
                        continue
                    code_cell = clean(row[2])
                    m = re.search(r"\b(\d{6})\b", code_cell)
                    if not m:
                        continue
                    sc = m.group(1)
                    if sc not in sc_map:
                        continue
                    mcode = sc_map[sc]
                    items: list[dict] = []
                    for label, idx in [("E1", 9), ("E2", 12), ("E3", 15), ("E4", 18), ("ER", 21)]:
                        if idx + 2 >= len(row):
                            continue
                        fecha_raw = clean(row[idx])
                        aula_raw = clean(row[idx + 1])
                        hora_raw = clean(row[idx + 2])
                        if not (fecha_raw or hora_raw):
                            continue
                        fecha_iso = parse_date_es(fecha_raw)
                        inicio, fin = parse_time_range(hora_raw)
                        nota = ""
                        low = (fecha_raw + " " + hora_raw + " " + aula_raw).lower()
                        if "syllabus" in low:
                            nota = "Ver Syllabus"
                        elif "convenir" in low:
                            nota = "A convenir"
                        ev: dict = {
                            "tipo": label,
                            "fecha": fecha_iso,
                            "inicio": inicio,
                            "fin": fin,
                            "aula": aula_raw,
                        }
                        if nota:
                            ev["nota"] = nota
                        if fecha_iso or nota:
                            items.append(ev)
                    if items and mcode not in results:
                        results[mcode] = items
    return results


def main() -> int:
    eval_data = json.loads(EVAL_PATH.read_text(encoding="utf-8"))
    horarios_data = json.loads(HORARIOS_PATH.read_text(encoding="utf-8"))

    h_period = horarios_data["periodos"].get(PERIOD_ID)
    if not h_period:
        print(f"No se encontró el periodo {PERIOD_ID} en {HORARIOS_PATH}", file=sys.stderr)
        return 1

    # Mapa sourceCode -> mallaCode
    sc_map: dict[str, str] = {}
    for mcode, info in h_period.get("ramos", {}).items():
        sc_map[info.get("sourceCode") or mcode] = mcode
    for ex in h_period.get("extras", []):
        sc_map[ex.get("sourceCode") or ex["code"]] = ex["code"]

    merged_ramos: dict[str, list[dict]] = {}
    active_sources: list[dict] = []

    with tempfile.TemporaryDirectory() as tmp:
        for src in SOURCES:
            archivo = src["archivo"]
            pdf_file = Path(tmp) / archivo
            print(f"Revisando {archivo}...")
            if not download_if_pdf(archivo, pdf_file):
                continue
            parsed = parse_eval_pdf(pdf_file, sc_map)
            print(f"  -> {len(parsed)} ramos con evaluaciones en {archivo}")
            active_sources.append({
                "dept": src["dept"],
                "archivo": archivo,
                "url": BASE_URL + archivo,
            })
            for mcode, evs in parsed.items():
                merged_ramos.setdefault(mcode, evs)

    if not merged_ramos:
        print("Sin evaluaciones publicadas aún para 2027-1.")
        gh_out = os.environ.get("GITHUB_OUTPUT")
        if gh_out:
            with open(gh_out, "a", encoding="utf-8") as f:
                f.write("changed=false\n")
        return 0

    prev_period = eval_data["periodos"].get(PERIOD_ID, {})
    new_period = {
        "label": f"{PERIOD_ID} (Impar)",
        "publicado": True,
        "fuentes": active_sources,
        "ramos": dict(sorted(merged_ramos.items())),
    }

    if json.dumps(prev_period, sort_keys=True, ensure_ascii=False) == json.dumps(new_period, sort_keys=True, ensure_ascii=False):
        print("Sin cambios en evaluaciones 2027-1.")
        gh_out = os.environ.get("GITHUB_OUTPUT")
        if gh_out:
            with open(gh_out, "a", encoding="utf-8") as f:
                f.write("changed=false\n")
        return 0

    eval_data["periodos"][PERIOD_ID] = new_period
    eval_data["actualizado"] = dt.date.today().isoformat()
    EVAL_PATH.write_text(json.dumps(eval_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Evaluaciones 2027-1 actualizadas ({len(merged_ramos)} ramos).")
    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as f:
            f.write("changed=true\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
