"""Reconhecimento local de parâmetros de impressão 3D em fotos (OCR + interpretação).

Lê capturas de tela de fatiadores e cards de modelos (Bambu Studio, Orca,
PrusaSlicer, Cura, MakerWorld, Printables...) e extrai camada, paredes,
preenchimento, tempo, quantidade de peças, material e peso em gramas.

Funciona 100% offline: usa RapidOCR (modelos ONNX embutidos no pacote), sem
chave de API nem custo por requisição. A interpretação dos valores é feita com
expressões regulares tolerantes a variações de idioma e de espaçamento do OCR.
"""

import io
import re
import threading
import unicodedata

import numpy as np
from PIL import Image, ImageOps

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_LADO_PX = 3200
MIN_LADO_PX_PARA_AMPLIAR = 900
SCORE_MINIMO = 0.45

_ocr = None
_ocr_lock = threading.Lock()
_MOTOR_V1 = "v1"  # rapidocr-onnxruntime (Python < 3.13, mais rápido)
_MOTOR_V3 = "v3"  # rapidocr (Python >= 3.13)

# Ordem: nomes mais específicos primeiro para não casar substratos.
_PADROES_MATERIAL = (
    ("PETG", r"\bpetg\b"),
    ("ABS", r"\babs\b"),
    ("TPU", r"\btpu\b"),
    ("ASA", r"\basa\b"),
    ("NYLON", r"\b(?:nylon|pa12|pa6|poliamida)\b"),
    ("PLA", r"\bpla\b"),
    ("PC", r"\bpc\b"),
    ("RESINA", r"\b(?:resina|photopolymer)\b"),
)

_CAMPOS_PRINCIPAIS = (
    "peso_g",
    "material",
    "camada_mm",
    "paredes",
    "preenchimento_pct",
    "tempo_horas",
)


def _obter_ocr():
    """Carrega o motor OCR uma única vez (o primeiro uso leva alguns segundos)."""
    global _ocr
    if _ocr is None:
        with _ocr_lock:
            if _ocr is None:
                try:
                    from rapidocr_onnxruntime import RapidOCR
                    versao = _MOTOR_V1
                except ImportError:
                    try:
                        from rapidocr import RapidOCR
                        versao = _MOTOR_V3
                    except ImportError as exc:
                        raise RuntimeError(
                            "OCR local não instalado. Execute: pip install -r requirements.txt"
                        ) from exc
                _ocr = (RapidOCR(), versao)
    return _ocr


def _normalizar(texto):
    """Minúsculas, sem acentos e vírgula decimal convertida para ponto."""
    t = unicodedata.normalize("NFKD", str(texto or ""))
    t = "".join(c for c in t if not unicodedata.combining(c))
    return t.lower().replace(",", ".")


def _primeiro_float(padroes, texto):
    for padrao in padroes:
        m = re.search(padrao, texto)
        if m:
            for grupo in m.groups():
                if grupo:
                    try:
                        return float(grupo.replace(",", "."))
                    except ValueError:
                        break
    return None


def _primeiro_int(padroes, texto):
    valor = _primeiro_float(padroes, texto)
    return int(valor) if valor is not None else None


def _extrair_camada(texto):
    valor = _primeiro_float(
        (
            r"(?<!\d)(\d+(?:\.\d+)?)\s*mm\s*(?:de\s*)?(?:altura\s*de\s*)?(?:camada|layer(?:\s*height)?)",
            r"(?:altura\s*de\s*camada|camada|layer(?:\s*height)?)\s*(?:[:=]|de)?\s*(\d+(?:\.\d+)?)\s*mm?",
            r"(?<!\d)(\d+(?:\.\d+)?)\s*mm(?![a-z])",
        ),
        texto,
    )
    if valor is not None and 0.02 <= valor <= 2.0:
        return round(valor, 3)
    return None


def _extrair_paredes(texto):
    valor = _primeiro_int(
        (
            r"(?<!\d)(\d+)\s*(?:paredes?|walls?(?:\s*loops?)?|perimeters?|contornos?|voltas?|loops?)",
            r"(?:paredes?|walls?(?:\s*loops?)?|perimeters?|contornos?)\s*(?:[:=]|de)?\s*(\d+)",
        ),
        texto,
    )
    if valor is not None and 1 <= valor <= 30:
        return valor
    return None


def _extrair_preenchimento(texto):
    valor = _primeiro_float(
        (
            r"(?<!\d)(\d+(?:\.\d+)?)\s*%\s*(?:de\s*)?(?:preenchimento|infill|densidade|fill)",
            r"(?:preenchimento|infill|densidade)\s*(?:[:=]|de)?\s*(\d+(?:\.\d+)?)\s*%?",
            r"(?<!\d)(\d+(?:\.\d+)?)\s*%",
        ),
        texto,
    )
    if valor is not None and 0 <= valor <= 100:
        return round(valor, 1)
    return None


def _extrair_tempo(texto):
    # "1h30" / "1 h 30 min" / "3 horas 15 minutos" (lookbehind evita "1.4h1peca")
    composto = re.search(
        r"(?<![\d.])(\d+)\s*h(?:oras?)?\s*(\d{1,2})\s*(?:min(?:utos?)?|m)?(?![a-z])",
        texto,
    )
    if composto:
        horas, minutos = int(composto.group(1)), int(composto.group(2))
        if 0 <= minutos <= 59 and horas <= 200:
            return round(horas + minutos / 60.0, 2)

    valor = _primeiro_float(
        (
            r"(?<!\d)(\d+(?:\.\d+)?)\s*h(?:oras?|rs?)?(?![a-z])",
            r"(?:tempo|time|duracao|print\s*time)\s*(?:[:=]|de)?\s*(\d+(?:\.\d+)?)\s*h?",
            r"(?<!\d)(\d+)\s*:\s*(\d{2})\s*h",
        ),
        texto,
    )
    if valor is not None and 0 < valor <= 200:
        return round(valor, 2)
    return None


def _extrair_quantidade(texto):
    valor = _primeiro_int(
        (
            r"(?<!\d)(\d+)\s*(?:pecas?|pieces?|parts?|unidades?|copies?)",
            r"(?:pecas?|pieces?|parts?|quantidade|qtd)\s*(?:[:=]|de)?\s*(\d+)",
        ),
        texto,
    )
    if valor is not None and 1 <= valor <= 1000:
        return valor
    return 1


def _extrair_material(texto):
    encontrados = []
    for material, padrao in _PADROES_MATERIAL:
        for m in re.finditer(padrao, texto):
            encontrados.append((m.start(), material))
    if not encontrados:
        return None
    # Prefere o material que aparece junto do peso (ex.: "PLA (33 g)").
    pesos = list(re.finditer(r"(?<!\d)(\d+(?:\.\d+)?)\s*(?:g|gr|gramas?)\b", texto))
    if pesos:
        pos_peso = pesos[0].start()
        encontrados.sort(key=lambda item: abs(item[0] - pos_peso))
    return encontrados[0][1]


def _extrair_peso(texto, material=None):
    padrao_g = r"(?<!\d)(\d+(?:\.\d+)?)\s*(?:g|gr|gramas?)\b"

    if material:
        for material_nome, padrao in _PADROES_MATERIAL:
            if material_nome != material:
                continue
            for m in re.finditer(padrao, texto):
                janela = texto[max(0, m.start() - 20): m.end() + 22]
                p = re.search(padrao_g, janela)
                if p:
                    valor = float(p.group(1))
                    if 0.1 <= valor <= 20000:
                        return round(valor, 2)

    valor = _primeiro_float(
        (
            r"(?:peso|weight|filamento|material|total)\s*(?:[:=]|de)?\s*" + padrao_g,
            padrao_g,
        ),
        texto,
    )
    if valor is not None and 0.1 <= valor <= 20000:
        return round(valor, 2)
    return None


def _extrair_diametro(texto):
    valor = _primeiro_float(
        (
            r"(?:diametro|diameter|filamento)\s*(?:[:=])?\s*(\d\.\d{2})\s*mm",
            r"(?<!\d)(1\.75|2\.85)\s*mm",
        ),
        texto,
    )
    return valor if valor in (1.75, 2.85) else None


def interpretar_texto(texto_bruto):
    """Extrai os parâmetros de impressão de um texto já reconhecido pelo OCR."""
    texto = _normalizar(texto_bruto)
    material = _extrair_material(texto)
    campos = {
        "peso_g": _extrair_peso(texto, material),
        "material": material,
        "camada_mm": _extrair_camada(texto),
        "paredes": _extrair_paredes(texto),
        "preenchimento_pct": _extrair_preenchimento(texto),
        "tempo_horas": _extrair_tempo(texto),
        "quantidade_pecas": _extrair_quantidade(texto),
        "diametro_mm": _extrair_diametro(texto),
    }
    encontrados = [c for c in _CAMPOS_PRINCIPAIS if campos.get(c) is not None]
    confianca = round(len(encontrados) / len(_CAMPOS_PRINCIPAIS), 2)

    alertas = []
    if campos["peso_g"] is None:
        alertas.append("Não foi possível identificar o peso em gramas na foto; informe manualmente.")
    if campos["material"] is None:
        alertas.append("Não foi possível identificar o material; selecione manualmente.")
    if campos["tempo_horas"] is None:
        alertas.append("Tempo de impressão não encontrado; o custo de energia não será calculado.")

    return {
        "campos": campos,
        "encontrados": encontrados,
        "confianca": confianca,
        "alertas": alertas,
    }


def _preparar_imagem(conteudo):
    if not conteudo:
        raise ValueError("Envie uma foto para análise.")
    if len(conteudo) > MAX_UPLOAD_BYTES:
        raise ValueError("A imagem é muito grande (máximo 10 MB).")

    try:
        img = Image.open(io.BytesIO(conteudo))
        img.load()
        img = ImageOps.exif_transpose(img)
    except Exception as exc:
        raise ValueError("Arquivo de imagem inválido. Use JPG, PNG ou WEBP.") from exc

    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")

    largura, altura = img.size
    if max(largura, altura) > MAX_LADO_PX:
        img.thumbnail((MAX_LADO_PX, MAX_LADO_PX), Image.Resampling.LANCZOS)
    elif max(largura, altura) < MIN_LADO_PX_PARA_AMPLIAR:
        fator = min(2.5, MIN_LADO_PX_PARA_AMPLIAR / max(largura, altura))
        img = img.resize(
            (max(1, int(largura * fator)), max(1, int(altura * fator))),
            Image.Resampling.LANCZOS,
        )
    return np.array(img)


def analisar_imagem(conteudo):
    """Executa OCR local e devolve os campos reconhecidos + linhas lidas."""
    imagem = _preparar_imagem(conteudo)
    motor, versao = _obter_ocr()
    try:
        resultados = motor(imagem)
    except RuntimeError:
        raise
    except Exception as exc:
        raise RuntimeError("Não foi possível processar a imagem com o OCR.") from exc

    linhas = []
    if versao == _MOTOR_V3:
        txts = getattr(resultados, "txts", None) or []
        scores = getattr(resultados, "scores", None) or []
        for texto, score in zip(txts, scores):
            if texto and float(score) >= SCORE_MINIMO:
                linhas.append(str(texto).strip())
    else:
        for item in (resultados or [None])[0] or []:
            if len(item) >= 3:
                _, texto, score = item[:3]
                if texto and float(score) >= SCORE_MINIMO:
                    linhas.append(str(texto).strip())

    if not linhas:
        return {
            **interpretar_texto(""),
            "linhas_ocr": [],
            "erro": "Nenhum texto legível encontrado na foto. Tente uma imagem mais nítida ou recorte o card do fatiador.",
        }

    interpretacao = interpretar_texto("\n".join(linhas))
    return {**interpretacao, "linhas_ocr": linhas}
