#!/usr/bin/env python3
"""Actualiza automáticamente el bloque 2027-1 de data/horarios_CFM.json
a partir de los PDFs oficiales publicados en https://cfm.udec.cl/pdf/horarios/.

Reglas de diseño:
- Nunca incluye nombres de profesores ni ayudantes.
- Respeta la distinción T-S-L (2-2-2 / 3-2-2): si un ramo tiene ambas sesiones
  de Seminario/Práctica y Laboratorio, las conserva juntas en "Sección 1".
- Conserva las secciones numeradas de Cálculo III (521227) si no hay cambios
  estructurales incompatibles.
- Solo modifica data/horarios_CFM.json si detecta cambios reales en horarios,
  salas o estado de los ramos.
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
DATA_PATH = ROOT / "data" / "horarios_CFM.json"
PERIOD_ID = "2027-1"
BASE_URL = "https://cfm.udec.cl/pdf/horarios/"
DAY_MAP = {
    "LU": "LU",
    "LUN": "LU",
    "LUNES": "LU",
    "MA": "MA",
    "MAR": "MA",
    "MARTES": "MA",
    "MI": "MI",
    "MIE": "MI",
    "MIÉ": "MI",
    "MIERCOLES": "MI",
    "MIÉRCOLES": "MI",
    "JU": "JU",
    "JUE": "JU",
    "JUEVES": "JU",
    "VI": "VI",
    "VIE": "VI",
    "VIERNES": "VI",
}


def download_pdf(filename: str, dest: Path) -> Path:
    url = BASE_URL + filename
    req = urllib.request.Request(url, headers={"User-Agent": "malla-udec-estadistica-bot/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
    if not data.startswith(b"%PDF"):
        raise RuntimeError(f"El archivo descargado desde {url} no parece ser un PDF válido.")
    dest.write_bytes(data)
    return dest


def parse_blocks(text: str) -> list[int]:
    """Convierte '3-4', '7-8-9', '5', '8- 9- 10' en lista ordenada de enteros 1..12."""
    nums = [int(n) for n in re.findall(r"\d+", text or "")]
    valid = [n for n in nums if 1 <= n <= 12]
    # Expandir rangos simples tipo "3-5" -> [3, 4, 5] solo si son 2 números no consecutivos
    if len(valid) == 2 and valid[1] > valid[0] + 1 and (valid[1] - valid[0]) <= 4:
        return list(range(valid[0], valid[1] + 1))
    return sorted(set(valid))


def split_parts(raw: str) -> list[str]:
    """Separa celdas con '/' o saltos de línea conservando partes no vacías."""
    if not raw:
        return []
    parts = [p.strip() for p in re.split(r"[\n/]+", raw) if p.strip()]
    return parts


def normalize_day_token(token: str) -> tuple[str | None, bool]:
    """Retorna (dia_id, es_test) para un token tipo 'LU', 'TEST JU', etc."""
    t = (token or "").upper().strip()
    is_test = "TEST" in t
    t_clean = t.replace("TEST", "").strip()
    for key, val in DAY_MAP.items():
        if t_clean == key:
            return val, is_test
    # Buscar token de día dentro del string
    for m in re.findall(r"[A-ZÁÉÍÓÚ]{2,}", t_clean):
        if m in DAY_MAP:
            return DAY_MAP[m], is_test
    return None, is_test


def parse_slot_group(dia_raw: str, hora_raw: str, sala_raw: str, default_tipo: str) -> list[dict]:
    """Convierte columnas (DIA, HORA, SALA) de una fila CFM en sesiones normalizadas."""
    dias = split_parts(dia_raw)
    horas = split_parts(hora_raw)
    salas = split_parts(sala_raw)

    if not dias or not horas:
        return []

    if len(dias) == 1 and len(horas) > 1:
        dia, is_test = normalize_day_token(dias[0])
        if not dia:
            return []
        merged_blocks: set[int] = set()
        for hr_tok in horas:
            merged_blocks.update(parse_blocks(hr_tok))
        if not merged_blocks:
            return []
        sala = re.sub(r"\s+", " ", salas[0]).strip() if salas else "Por asignar"
        if not sala or sala.upper() in ("A-XX", "XX"):
            sala = "Por asignar"
        return [
            {
                "tipo": "TEST" if is_test else default_tipo,
                "dia": dia,
                "bloques": sorted(merged_blocks),
                "sala": sala,
            }
        ]

    sessions: list[dict] = []
    for idx, d_tok in enumerate(dias):
        dia, is_test = normalize_day_token(d_tok)
        if not dia:
            continue
        hr_tok = horas[idx] if idx < len(horas) else horas[-1]
        bloques = parse_blocks(hr_tok)
        if not bloques:
            continue
        if salas:
            sala = salas[idx] if idx < len(salas) else salas[-1]
        else:
            sala = "Por asignar"
        sala = re.sub(r"\s+", " ", sala).strip()
        if not sala or sala.upper() in ("A-XX", "XX"):
            sala = "Por asignar"
        sessions.append(
            {
                "tipo": "TEST" if is_test else default_tipo,
                "dia": dia,
                "bloques": bloques,
                "sala": sala,
            }
        )
    return sessions


def extract_pdf_rows(pdf_path: Path) -> dict[str, dict]:
    """Extrae un diccionario code -> metadata cruda desde un PDF CFM."""
    found: dict[str, dict] = {}
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables() or []:
                for row in table:
                    if not row or len(row) < 17:
                        continue
                    code_cell = (row[2] or "").replace("\n", " ").strip()
                    m = re.search(r"\b(\d{6})\b", code_cell)
                    if not m:
                        continue
                    code = m.group(1)
                    if code in found:
                        continue
                    found[code] = {
                        "code": code,
                        "name": re.sub(r"\s+", " ", (row[3] or "")).strip(),
                        "tsl": re.sub(r"\s+", " ", (row[4] or "")).strip(),
                        "sec": (row[9] or "").strip(),
                        "t_dia": row[10] or "",
                        "t_hora": row[11] or "",
                        "t_sala": row[12] or "",
                        "p_dia": row[14] or "",
                        "p_hora": row[15] or "",
                        "p_sala": row[16] or "",
                    }
    return found


def build_single_section_sessions(raw: dict) -> list[dict]:
    """Construye la lista de sesiones para ramos de 1 sección."""
    t_sessions = parse_slot_group(raw["t_dia"], raw["t_hora"], raw["t_sala"], "T")

    # Determinar si el ramo tiene S/P + L separados (formato T-S-L como 2-2-2 o 3-2-2)
    is_tsl = bool(re.match(r"^\d+-\d+-\d+", raw["tsl"]))
    p_dias = split_parts(raw["p_dia"])
    p_horas = split_parts(raw["p_hora"])
    p_salas = split_parts(raw["p_sala"])

    p_sessions: list[dict] = []
    for idx, d_tok in enumerate(p_dias):
        dia, is_test = normalize_day_token(d_tok)
        if not dia:
            continue
        hr_tok = p_horas[idx] if idx < len(p_horas) else (p_horas[-1] if p_horas else "")
        bloques = parse_blocks(hr_tok)
        if not bloques:
            continue
        if p_salas:
            sala = p_salas[idx] if idx < len(p_salas) else p_salas[-1]
        else:
            sala = "Por asignar"
        sala = re.sub(r"\s+", " ", sala).strip()
        if not sala or sala.upper() in ("A-XX", "XX"):
            sala = "Por asignar"

        if is_test:
            tipo = "TEST"
        elif is_tsl and len(p_dias) >= 2:
            tipo = "P" if idx == 0 else "L"
        elif "LC-EST" in sala.upper() or "LC-3" in sala.upper():
            tipo = "L"
        else:
            tipo = "P"

        p_sessions.append(
            {
                "tipo": tipo,
                "dia": dia,
                "bloques": bloques,
                "sala": sala,
            }
        )

    # Si un ramo tiene teoría dividida en 2 bloques el mismo día/sala (ej: 523567 MA 2-3 y 4-5)
    # mantenemos el resultado normalizado.
    return t_sessions + p_sessions


def update_entry(entry: dict, raw: dict, source_code: str) -> tuple[dict, bool]:
    """Actualiza una entrada (ramo o extra) a partir de su fila cruda del PDF.
    Solo actualiza automáticamente ramos de 1 sección (o cuando pasan de tbd -> ok).
    Para ramos multi-sección existentes (ej. 521227 con 5 secciones), solo actualiza
    si el ramo no tenía opciones aún.
    """
    updated = json.loads(json.dumps(entry))
    prev_status = entry.get("status")
    has_multi_sections = len(entry.get("options") or []) > 1

    # No sobrescribir ramos multi-sección ya curados manualmente (como Cálculo III)
    if has_multi_sections:
        return updated, False

    t_dia_up = (raw["t_dia"] or "").upper()
    if "CONVENIR" in t_dia_up:
        new_status = "convenir"
        if prev_status == "convenir":
            return updated, False
        updated["status"] = new_status
        updated["nota"] = "Horario a convenir en el Departamento de Estadística."
        updated["options"] = []
        return updated, True

    sessions = build_single_section_sessions(raw)
    if not sessions:
        # Sigue sin bloques asignados en el PDF
        return updated, False

    # Solo actualizar automáticamente si:
    # 1) Estaba pendiente ("tbd" / "convenir") y ahora SÍ tiene bloques publicados, o
    # 2) El número de bloques o salas cambió respecto a lo que había guardado.
    new_opt = {"label": "Sección 1", "sessions": sessions}
    prev_opts = entry.get("options") or []

    def canon(opts: list[dict]) -> str:
        # Comparar ignorando diferencias cosméticas de espacios/puntos en salas
        norm = []
        for o in opts:
            s_norm = sorted(
                (s["dia"], tuple(s["bloques"]), re.sub(r"[\s.]+", "", s["sala"].lower()))
                for s in o.get("sessions", [])
            )
            norm.append(s_norm)
        return json.dumps(norm, ensure_ascii=False)

    if prev_status == "ok" and canon(prev_opts) == canon([new_opt]):
        return updated, False

    # Evitar pisar salas asignadas con "Por asignar" si antes ya había sala real
    if prev_status == "ok" and prev_opts:
        prev_has_real_rooms = any(
            s.get("sala") not in ("", "Por asignar", "Por sala asignada")
            for s in prev_opts[0].get("sessions", [])
        )
        new_all_blank_rooms = all(
            s.get("sala") in ("", "Por asignar")
            for s in sessions
        )
        if prev_has_real_rooms and new_all_blank_rooms:
            return updated, False

    updated["status"] = "ok"
    updated.pop("nota", None)
    updated["options"] = [new_opt]
    return updated, True


def main() -> int:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    period = data["periodos"].get(PERIOD_ID)
    if not period:
        print(f"No se encontró el periodo {PERIOD_ID} en {DATA_PATH}", file=sys.stderr)
        return 1

    raw_by_code: dict[str, dict] = {}
    with tempfile.TemporaryDirectory() as tmp:
        for src in period.get("fuentes", []):
            archivo = src.get("archivo")
            if not archivo:
                continue
            pdf_file = Path(tmp) / archivo
            print(f"Descargando {archivo}...")
            download_pdf(archivo, pdf_file)
            parsed = extract_pdf_rows(pdf_file)
            print(f"  -> {len(parsed)} asignaturas leídas desde {archivo}")
            for code, info in parsed.items():
                raw_by_code.setdefault(code, info)

    changes: list[str] = []

    for mcode, entry in period.get("ramos", {}).items():
        scode = entry.get("sourceCode") or mcode
        raw = raw_by_code.get(scode)
        if not raw:
            continue
        updated, changed = update_entry(entry, raw, scode)
        if changed:
            period["ramos"][mcode] = updated
            changes.append(f"{mcode} ({entry.get('sourceName', scode)}): {entry.get('status')} -> {updated.get('status')}")

    for idx, entry in enumerate(period.get("extras", [])):
        scode = entry.get("sourceCode") or entry.get("code")
        raw = raw_by_code.get(scode)
        if not raw:
            continue
        updated, changed = update_entry(entry, raw, scode)
        if changed:
            period["extras"][idx] = updated
            changes.append(f"extra {scode} ({entry.get('name', scode)}): {entry.get('status')} -> {updated.get('status')}")

    if not changes:
        print("Sin cambios en horarios 2027-1.")
        gh_out = os.environ.get("GITHUB_OUTPUT")
        if gh_out:
            with open(gh_out, "a", encoding="utf-8") as f:
                f.write("changed=false\n")
        return 0

    data["actualizado"] = dt.date.today().isoformat()
    DATA_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("Cambios detectados y guardados en data/horarios_CFM.json:")
    for ch in changes:
        print("  -", ch)

    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as f:
            f.write("changed=true\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
