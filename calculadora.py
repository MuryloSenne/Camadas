"""Lógica de cálculo de gasto de filamento e precificação para impressão 3D."""

import math

# Densidade média dos principais materiais em g/cm³.
DENSIDADES = {
    "PLA": 1.24,
    "PETG": 1.27,
    "ABS": 1.04,
    "TPU": 1.21,
    "ASA": 1.07,
    "NYLON": 1.14,
    "PC": 1.20,
    "RESINA": 1.10,
}
TIPOS = tuple(DENSIDADES)
DIAMETROS = (1.75, 2.85)

# Guia de parâmetros de impressão por material
GUIA_MATERIAIS = {
    "PLA": {
        "nome": "PLA (Ácido Polilático)",
        "temp_bico": "190°C - 220°C",
        "temp_mesa": "50°C - 60°C",
        "cooler": "100%",
        "adesao": "PEI liso/texturizado, fita azul ou cola bastão",
        "dificuldade": "Fácil",
        "destaque": "Fácil de imprimir, sem odor forte, ideal para peças decorativas, protótipos e miniaturas.",
    },
    "PETG": {
        "nome": "PETG (Polietileno Tereftalato)",
        "temp_bico": "220°C - 250°C",
        "temp_mesa": "70°C - 85°C",
        "cooler": "30% - 50%",
        "adesao": "PEI texturizado ou cola bastão (evite vidro puro sem desmoldante)",
        "dificuldade": "Média",
        "destaque": "Excelente resistência mecânica, química e térmica moderada. Ótimo para peças funcionais.",
    },
    "ABS": {
        "nome": "ABS (Acrilonitrila Butadieno Estireno)",
        "temp_bico": "230°C - 260°C",
        "temp_mesa": "90°C - 110°C",
        "cooler": "0% (desligado)",
        "adesao": "Mesa quente + gabinete fechado essencial contra empenamento (warp)",
        "dificuldade": "Difícil",
        "destaque": "Alta resistência a impacto e temperatura. Aceita acabamento com vapor de acetona.",
    },
    "TPU": {
        "nome": "TPU / Flexível",
        "temp_bico": "210°C - 235°C",
        "temp_mesa": "40°C - 60°C",
        "cooler": "50% - 100%",
        "adesao": "PEI ou fita azul. Velocidade baixa (20-35 mm/s), Direct Drive preferível",
        "dificuldade": "Média",
        "destaque": "Extremamente flexível, resistente à abrasão e impacto. Ideal para capas, coxins e pneus.",
    },
    "ASA": {
        "nome": "ASA (Acrilonitrila Estireno Acrilato)",
        "temp_bico": "240°C - 265°C",
        "temp_mesa": "95°C - 110°C",
        "cooler": "0% - 20%",
        "adesao": "Gabinete fechado obrigatório",
        "dificuldade": "Difícil",
        "destaque": "Propriedades similares ao ABS mas com excelente proteção contra radiação UV e intempéries.",
    },
    "NYLON": {
        "nome": "Nylon / PA (Poliamida)",
        "temp_bico": "245°C - 275°C",
        "temp_mesa": "75°C - 95°C",
        "cooler": "0%",
        "adesao": "Adesivo específico, manter filamento 100% desidratado",
        "dificuldade": "Avançada",
        "destaque": "Super tenaz, auto-lubrificante e resistente ao desgaste. Perfeito para engrenagens industriais.",
    },
    "PC": {
        "nome": "PC (Policarbonato)",
        "temp_bico": "260°C - 300°C",
        "temp_mesa": "100°C - 120°C",
        "cooler": "0%",
        "adesao": "Gabinete fechado em alta temperatura",
        "dificuldade": "Avançada",
        "destaque": "Máxima resistência ao impacto e temperaturas superiores a 110°C.",
    },
    "RESINA": {
        "nome": "Resina UV 405nm (SLA/DLP/LCD - Anycubic Photon, Elegoo)",
        "temp_bico": "N/A (Luz UV)",
        "temp_mesa": "N/A (Ambiente 22-30°C)",
        "cooler": "N/A",
        "adesao": "Nivelamento rigoroso da mesa metálica",
        "dificuldade": "Média",
        "destaque": "Detalhes microscópicos, camadas invisíveis. Exige lavagem com álcool isopropílico e cura UV.",
    },
}


def gramas_por_metro(tipo="PLA", diametro_mm=1.75):
    """Calcula quantas gramas pesa 1 metro de filamento."""
    densidade = DENSIDADES.get(tipo.upper(), DENSIDADES["PLA"])
    raio_cm = (diametro_mm / 10.0) / 2.0
    area_cm2 = math.pi * raio_cm ** 2
    volume_cm3_por_metro = area_cm2 * 100.0
    return volume_cm3_por_metro * densidade


def calcular(
    peso_g,
    preco_kg,
    tipo="PLA",
    diametro_mm=1.75,
    valor_venda=None,
    margem_lucro=None,
    tempo_horas=0.0,
    potencia_w=150.0,
    custo_kwh=0.85,
    taxa_falha_pct=0.0,
    custos_adicionais=0.0,
    preco_impressora=0.0,
    vida_util_horas=0.0,
):
    """Calcula o custo detalhado de impressão e sugere o valor de venda ideal."""
    try:
        peso_g = float(peso_g)
        preco_kg = float(preco_kg)
        diametro_mm = float(diametro_mm)
        tempo_horas = float(tempo_horas or 0.0)
        potencia_w = float(potencia_w or 150.0)
        custo_kwh = float(custo_kwh or 0.85)
        taxa_falha_pct = float(taxa_falha_pct or 0.0)
        custos_adicionais = float(custos_adicionais or 0.0)
        preco_impressora = float(preco_impressora or 0.0)
        vida_util_horas = float(vida_util_horas or 0.0)
    except (TypeError, ValueError):
        raise ValueError("Informe números válidos para peso e preço.")

    tipo = str(tipo or "PLA").upper()
    if peso_g <= 0:
        raise ValueError("O peso da peça deve ser maior que zero.")
    if preco_kg <= 0:
        raise ValueError("O preço do quilo deve ser maior que zero.")
    if tipo not in DENSIDADES:
        raise ValueError("Tipo de filamento/material inválido.")
    if diametro_mm <= 0:
        raise ValueError("Diâmetro do filamento inválido.")

    # 1. Custo do material
    custo_filamento = (peso_g / 1000.0) * preco_kg
    preco_grama = preco_kg / 1000.0
    gpm = gramas_por_metro(tipo, diametro_mm)
    preco_metro = preco_grama * gpm
    metros_por_kg = 1000.0 / gpm

    # 2. Custo de energia elétrica (potência x horas x R$/kWh)
    custo_energia = 0.0
    if tempo_horas > 0 and potencia_w > 0 and custo_kwh > 0:
        kwh = (potencia_w * tempo_horas) / 1000.0
        custo_energia = kwh * custo_kwh

    # 3. Depreciação da impressora (preço da máquina / vida útil em horas x horas da peça)
    depreciacao_hora = 0.0
    custo_depreciacao = 0.0
    if preco_impressora > 0 and vida_util_horas > 0:
        depreciacao_hora = preco_impressora / vida_util_horas
        if tempo_horas > 0:
            custo_depreciacao = depreciacao_hora * tempo_horas

    # 4. Custo base e margem de segurança para falhas
    custo_base = (
        custo_filamento + custo_energia + custo_depreciacao + custos_adicionais
    )
    custo_falha = custo_base * (max(0.0, taxa_falha_pct) / 100.0)
    custo_total = custo_base + custo_falha

    # 5. Valor de venda e lucro
    v_venda = None
    if valor_venda not in (None, ""):
        try:
            v_venda = float(valor_venda)
            if v_venda < 0:
                raise ValueError("O valor de venda não pode ser negativo.")
        except (TypeError, ValueError) as err:
            if "negativo" in str(err):
                raise
            raise ValueError("Valor de venda inválido.")

    m_lucro = None
    if margem_lucro not in (None, ""):
        try:
            m_lucro = float(margem_lucro)
        except (TypeError, ValueError):
            raise ValueError("Margem de lucro inválida.")

    if v_venda is not None:
        lucro = v_venda - custo_total
        m_lucro = (lucro / custo_total * 100.0) if custo_total > 0 else 0.0
    else:
        # Padrão: 100% de margem sobre o custo total
        if m_lucro is None:
            m_lucro = 100.0
        v_venda = custo_total * (1.0 + m_lucro / 100.0)
        lucro = v_venda - custo_total

    # Faixas de mercado baseadas no custo total
    faixas = [
        {"nome": "Econômico (1,5x)", "margem": 50, "venda": round(custo_total * 1.5, 2), "lucro": round(custo_total * 0.5, 2)},
        {"nome": "Padrão (2x)", "margem": 100, "venda": round(custo_total * 2.0, 2), "lucro": round(custo_total * 1.0, 2)},
        {"nome": "Recomendado 3D (3x)", "margem": 200, "venda": round(custo_total * 3.0, 2), "lucro": round(custo_total * 2.0, 2)},
        {"nome": "Premium (4x)", "margem": 300, "venda": round(custo_total * 4.0, 2), "lucro": round(custo_total * 3.0, 2)},
    ]

    return {
        "peso_g": round(peso_g, 2),
        "preco_kg": round(preco_kg, 2),
        "tipo": tipo,
        "diametro_mm": diametro_mm,
        "custo": round(custo_filamento, 2),
        "custo_filamento": round(custo_filamento, 2),
        "custo_energia": round(custo_energia, 2),
        "custo_depreciacao": round(custo_depreciacao, 2),
        "depreciacao_hora": round(depreciacao_hora, 4),
        "preco_impressora": round(preco_impressora, 2),
        "vida_util_horas": round(vida_util_horas, 1),
        "custo_falha": round(custo_falha, 2),
        "custos_adicionais": round(custos_adicionais, 2),
        "custo_total": round(custo_total, 2),
        "tempo_horas": round(tempo_horas, 2),
        "potencia_w": round(potencia_w, 1),
        "custo_kwh": round(custo_kwh, 4),
        "taxa_falha_pct": round(taxa_falha_pct, 1),
        "preco_grama": round(preco_grama, 4),
        "gramas_por_metro": round(gpm, 3),
        "preco_metro": round(preco_metro, 4),
        "metros_por_kg": round(metros_por_kg, 1),
        "valor_venda": round(v_venda, 2),
        "lucro": round(lucro, 2),
        "margem_lucro": round(m_lucro, 1),
        "faixas": faixas,
        "especificacoes": GUIA_MATERIAIS.get(tipo, {}),
    }


def calcular_comparativo(peso_g, filamentos):
    """Compara vários filamentos para a mesma peça e ranqueia do mais barato ao mais caro.

    filamentos: lista de dicts com chaves opcionais:
        nome, preco_kg, tipo, diametro_mm, tempo_horas, potencia_w,
        custo_kwh, taxa_falha_pct, custos_adicionais
    """
    peso_g = float(peso_g)
    if peso_g <= 0:
        raise ValueError("O peso da peça deve ser maior que zero.")

    resultados = []
    for f in filamentos:
        try:
            r = calcular(
                peso_g=peso_g,
                preco_kg=f.get("preco_kg", 0),
                tipo=f.get("tipo", "PLA"),
                diametro_mm=f.get("diametro_mm", 1.75),
                tempo_horas=f.get("tempo_horas", 0.0),
                potencia_w=f.get("potencia_w", 150.0),
                custo_kwh=f.get("custo_kwh", 0.85),
                taxa_falha_pct=f.get("taxa_falha_pct", 0.0),
                custos_adicionais=f.get("custos_adicionais", 0.0),
                preco_impressora=f.get("preco_impressora", 0.0),
                vida_util_horas=f.get("vida_util_horas", 0.0),
            )
            r["nome"] = f.get("nome") or f.get("tipo") or "Filamento"
            resultados.append(r)
        except (ValueError, TypeError):
            continue

    resultados.sort(key=lambda r: r["custo_total"])

    if resultados:
        mais_caro = resultados[-1]["custo_total"]
        for i, r in enumerate(resultados, 1):
            r["posicao"] = i
            r["economia_vs_mais_caro"] = round(mais_caro - r["custo_total"], 2)

    return resultados


def calcular_resina(volume_ml, preco_litro, numero_pecas=1, desperdicio_pct=5.0):
    """Calcula custo de resina UV por peça (SLA / DLP / LCD).

    volume_ml: ml de resina usados por peça (inclui suportes se houver)
    preco_litro: preço de 1 litro da resina
    numero_pecas: quantas peças serão impressas no mesmo lote
    desperdicio_pct: % de resina perdida na limpeza / copo / escorrer
    """
    try:
        volume_ml = float(volume_ml)
        preco_litro = float(preco_litro)
        numero_pecas = max(1, int(numero_pecas or 1))
        desperdicio_pct = float(desperdicio_pct or 0.0)
    except (TypeError, ValueError):
        raise ValueError("Informe números válidos para volume e preço.")

    if volume_ml <= 0:
        raise ValueError("O volume de resina deve ser maior que zero.")
    if preco_litro <= 0:
        raise ValueError("O preço do litro deve ser maior que zero.")

    preco_ml = preco_litro / 1000.0
    volume_com_desperdicio = volume_ml * (1.0 + desperdicio_pct / 100.0)
    custo_por_peca = volume_com_desperdicio * preco_ml
    pecas_por_litro = 1000.0 / volume_com_desperdicio

    return {
        "volume_ml": round(volume_ml, 2),
        "preco_litro": round(preco_litro, 2),
        "preco_ml": round(preco_ml, 4),
        "desperdicio_pct": round(desperdicio_pct, 1),
        "volume_com_desperdicio_ml": round(volume_com_desperdicio, 2),
        "numero_pecas": numero_pecas,
        "custo_por_peca": round(custo_por_peca, 4),
        "custo_total_lote": round(custo_por_peca * numero_pecas, 2),
        "pecas_por_litro": round(pecas_por_litro, 1),
    }
