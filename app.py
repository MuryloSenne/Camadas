"""Aplicação Flask: calculadora de filamento, precificação de peças, guia de materiais e links úteis."""

import os

from flask import Flask, Response, jsonify, render_template, request

import calculadora
import database
import links_uteis
import reconhecedor

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024
database.init_db()


@app.errorhandler(413)
def arquivo_grande_demais(_exc):
    return jsonify({"erro": "Arquivo muito grande. Envie uma imagem de até 10 MB."}), 413


# ---------------------------------------------------------------- páginas


@app.get("/")
def apresentacao():
    """Tela de apresentação (entrada da aplicação)."""
    return render_template("apresentacao.html")


@app.get("/calculadora")
def pagina_calculadora():
    return render_template("index.html")


@app.get("/links")
def pagina_links():
    return render_template("links.html")


@app.get("/guia-materiais")
def pagina_guia_materiais():
    return render_template("guia_materiais.html", materiais=calculadora.GUIA_MATERIAIS)


@app.get("/problemas")
def pagina_problemas():
    return render_template("problemas_impressao.html")


@app.get("/favicon.ico")
def favicon():
    return "", 204


# ---------------------------------------------------------------- API


@app.post("/api/calcular")
def api_calcular():
    dados = request.get_json(silent=True) or {}
    try:
        resultado = calculadora.calcular(
            peso_g=dados.get("peso_g"),
            preco_kg=dados.get("preco_kg"),
            tipo=dados.get("tipo", "PLA"),
            diametro_mm=dados.get("diametro_mm", 1.75),
            valor_venda=dados.get("valor_venda"),
            margem_lucro=dados.get("margem_lucro"),
            tempo_horas=dados.get("tempo_horas", 0.0),
            potencia_w=dados.get("potencia_w", 150.0),
            custo_kwh=dados.get("custo_kwh", 0.85),
            taxa_falha_pct=dados.get("taxa_falha_pct", 0.0),
            custos_adicionais=dados.get("custos_adicionais", 0.0),
            preco_impressora=dados.get("preco_impressora", 0.0),
            vida_util_horas=dados.get("vida_util_horas", 0.0),
        )
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    return jsonify(resultado)


@app.get("/api/historico")
def api_historico_listar():
    return jsonify(database.listar())


@app.get("/api/historico/estatisticas")
def api_historico_estatisticas():
    return jsonify(database.estatisticas())


@app.get("/api/historico/exportar.csv")
def api_historico_exportar_csv():
    csv_data = database.exportar_csv()
    return Response(
        "\ufeff" + csv_data,  # BOM UTF-8 para o Excel abrir com acentuação correta
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=historico_impressoes_3d.csv"},
    )


@app.post("/api/historico")
def api_historico_salvar():
    dados = request.get_json(silent=True) or {}
    try:
        resultado = calculadora.calcular(
            peso_g=dados.get("peso_g"),
            preco_kg=dados.get("preco_kg"),
            tipo=dados.get("tipo", "PLA"),
            diametro_mm=dados.get("diametro_mm", 1.75),
            valor_venda=dados.get("valor_venda"),
            margem_lucro=dados.get("margem_lucro"),
            tempo_horas=dados.get("tempo_horas", 0.0),
            potencia_w=dados.get("potencia_w", 150.0),
            custo_kwh=dados.get("custo_kwh", 0.85),
            taxa_falha_pct=dados.get("taxa_falha_pct", 0.0),
            custos_adicionais=dados.get("custos_adicionais", 0.0),
            preco_impressora=dados.get("preco_impressora", 0.0),
            vida_util_horas=dados.get("vida_util_horas", 0.0),
        )
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400

    nome = (dados.get("nome") or "Impressão").strip()[:80] or "Impressão"
    item_id = database.salvar(nome, resultado)
    return jsonify({"id": item_id, **resultado}), 201


@app.delete("/api/historico/<int:item_id>")
def api_historico_apagar(item_id):
    if database.apagar(item_id):
        return jsonify({"ok": True})
    return jsonify({"erro": "Registro não encontrado."}), 404


@app.get("/api/guia-materiais")
def api_guia_materiais():
    return jsonify(calculadora.GUIA_MATERIAIS)


@app.get("/api/links")
def api_links():
    """Retorna a lista de links úteis, com filtro opcional por categoria."""
    categoria = request.args.get("categoria")
    return jsonify({
        "links": links_uteis.listar(categoria),
        "categorias": links_uteis.categorias(),
    })


# ---------------------------------------------------------------- API: comparativo de filamentos


@app.post("/api/calcular-comparativo")
def api_calcular_comparativo():
    """Compara vários filamentos para a mesma peça e ranqueia do mais barato ao mais caro."""
    dados = request.get_json(silent=True) or {}
    peso_g = dados.get("peso_g")
    filamentos = dados.get("filamentos", [])

    if not peso_g:
        return jsonify({"erro": "Informe o peso_g da peça."}), 400
    if not isinstance(filamentos, list) or len(filamentos) < 2:
        return jsonify({"erro": "Informe pelo menos 2 filamentos na lista 'filamentos'."}), 400

    try:
        resultado = calculadora.calcular_comparativo(peso_g=peso_g, filamentos=filamentos)
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400

    return jsonify({"peso_g": float(peso_g), "total": len(resultado), "resultados": resultado})


# ---------------------------------------------------------------- API: calculadora de resina


@app.post("/api/calcular-resina")
def api_calcular_resina():
    """Calcula custo de resina UV por peça (SLA / DLP / LCD)."""
    dados = request.get_json(silent=True) or {}
    try:
        resultado = calculadora.calcular_resina(
            volume_ml=dados.get("volume_ml"),
            preco_litro=dados.get("preco_litro"),
            numero_pecas=dados.get("numero_pecas", 1),
            desperdicio_pct=dados.get("desperdicio_pct", 5.0),
        )
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    return jsonify(resultado)


# ---------------------------------------------------------------- API: compras de filamento


@app.post("/api/compras-filamento")
def api_salvar_compra():
    """Registra a compra de um rolo de filamento (preço pago, peso, tipo, loja)."""
    dados = request.get_json(silent=True) or {}
    try:
        compra_id = database.salvar_compra(
            tipo=dados.get("tipo", "PLA"),
            preco_pago=dados.get("preco_pago"),
            peso_g=dados.get("peso_g"),
            marca=dados.get("marca", ""),
            nome=dados.get("nome", ""),
            loja=dados.get("loja", ""),
            url=dados.get("url", ""),
        )
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    return jsonify({"id": compra_id, "ok": True}), 201


@app.get("/api/compras-filamento")
def api_listar_compras():
    tipo = request.args.get("tipo")
    return jsonify(database.listar_compras(tipo=tipo))


@app.get("/api/compras-filamento/custo-real")
def api_custo_por_grama_real():
    """Retorna o custo médio real por grama/kg baseado no que foi pago nos rolos."""
    tipo = request.args.get("tipo", "PLA")
    resultado = database.custo_por_grama_real(tipo)
    if resultado is None:
        return jsonify({"erro": f"Nenhuma compra registrada para {tipo}."}), 404
    return jsonify(resultado)


@app.delete("/api/compras-filamento/<int:compra_id>")
def api_apagar_compra(compra_id):
    if database.apagar_compra(compra_id):
        return jsonify({"ok": True})
    return jsonify({"erro": "Compra não encontrada."}), 404


# ---------------------------------------------------------------- API: OCR de foto


@app.post("/api/reconhecer-foto")
def api_reconhecer_foto():
    """Lê uma foto do fatiador/card de impressão e extrai os parâmetros via OCR local."""
    foto = request.files.get("foto")
    if foto is None or not foto.filename:
        return jsonify({"erro": "Envie a foto no campo 'foto'."}), 400
    try:
        resultado = reconhecedor.analisar_imagem(foto.read())
    except ValueError as exc:
        return jsonify({"erro": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"erro": str(exc)}), 503
    if resultado.get("erro"):
        return jsonify(resultado), 422
    return jsonify(resultado)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(debug=debug, host="0.0.0.0", port=port)
