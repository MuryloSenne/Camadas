"""Persistência do histórico de impressões e compras de filamento em SQLite."""

import csv
import io
import os
import sqlite3
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("DB_PATH") or os.path.join(BASE_DIR, "filamentos.db")


def conectar():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with conectar() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS historico (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                criado_em TEXT NOT NULL,
                nome TEXT NOT NULL,
                peso_g REAL NOT NULL,
                tipo TEXT NOT NULL,
                diametro_mm REAL NOT NULL,
                preco_kg REAL NOT NULL,
                custo REAL NOT NULL,
                preco_grama REAL NOT NULL,
                preco_metro REAL NOT NULL,
                valor_venda REAL NOT NULL DEFAULT 0,
                lucro REAL NOT NULL DEFAULT 0,
                tempo_horas REAL NOT NULL DEFAULT 0,
                custo_energia REAL NOT NULL DEFAULT 0,
                custo_total REAL NOT NULL DEFAULT 0
            )
            """
        )
        # Migração automática de colunas para bancos existentes
        colunas = [c[1] for c in conn.execute("PRAGMA table_info(historico)").fetchall()]
        migracoes = [
            ("valor_venda", "REAL NOT NULL DEFAULT 0"),
            ("lucro", "REAL NOT NULL DEFAULT 0"),
            ("tempo_horas", "REAL NOT NULL DEFAULT 0"),
            ("custo_energia", "REAL NOT NULL DEFAULT 0"),
            ("custo_total", "REAL NOT NULL DEFAULT 0"),
        ]
        for col, tipo in migracoes:
            if col not in colunas:
                conn.execute(f"ALTER TABLE historico ADD COLUMN {col} {tipo}")

        # Tabela de compras de filamento (para calcular custo real por grama)
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS compras_filamento (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                comprado_em TEXT NOT NULL,
                tipo TEXT NOT NULL,
                marca TEXT NOT NULL DEFAULT '',
                nome TEXT NOT NULL DEFAULT '',
                preco_pago REAL NOT NULL,
                peso_g REAL NOT NULL,
                loja TEXT NOT NULL DEFAULT '',
                url TEXT NOT NULL DEFAULT ''
            )
            """
        )


def salvar(nome, resultado):
    custo_total = resultado.get("custo_total", resultado.get("custo", 0.0))
    with conectar() as conn:
        cur = conn.execute(
            """
            INSERT INTO historico
                (criado_em, nome, peso_g, tipo, diametro_mm, preco_kg,
                 custo, preco_grama, preco_metro, valor_venda, lucro,
                 tempo_horas, custo_energia, custo_total)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                datetime.now().isoformat(timespec="seconds"),
                nome,
                resultado["peso_g"],
                resultado["tipo"],
                resultado["diametro_mm"],
                resultado["preco_kg"],
                resultado["custo"],
                resultado["preco_grama"],
                resultado["preco_metro"],
                resultado.get("valor_venda", 0.0) or 0.0,
                resultado.get("lucro", 0.0) or 0.0,
                resultado.get("tempo_horas", 0.0) or 0.0,
                resultado.get("custo_energia", 0.0) or 0.0,
                custo_total,
            ),
        )
        return cur.lastrowid


def listar(limite=200):
    with conectar() as conn:
        rows = conn.execute(
            "SELECT * FROM historico ORDER BY id DESC LIMIT ?", (limite,)
        ).fetchall()
        return [dict(row) for row in rows]


def estatisticas():
    """Calcula totais consolidados do histórico de impressões."""
    with conectar() as conn:
        row = conn.execute(
            """
            SELECT
                COUNT(*) as total_impressoes,
                COALESCE(SUM(peso_g), 0) as total_peso_g,
                COALESCE(SUM(custo), 0) as total_custo_filamento,
                COALESCE(SUM(CASE WHEN custo_total > 0 THEN custo_total ELSE custo END), 0) as total_custo,
                COALESCE(SUM(valor_venda), 0) as total_vendas,
                COALESCE(SUM(lucro), 0) as total_lucro,
                COALESCE(SUM(tempo_horas), 0) as total_horas
            FROM historico
            """
        ).fetchone()
        return dict(row) if row else {}


def exportar_csv():
    """Gera o histórico completo em formato CSV."""
    itens = listar(limite=1000)
    output = io.StringIO()
    writer = csv.writer(output, delimiter=";", quoting=csv.QUOTE_MINIMAL)

    writer.writerow([
        "ID",
        "Data/Hora",
        "Nome da Peça",
        "Material",
        "Diâmetro (mm)",
        "Peso (g)",
        "Preço Filamento (R$/kg)",
        "Custo Filamento (R$)",
        "Tempo (h)",
        "Custo Energia (R$)",
        "Custo Total (R$)",
        "Valor de Venda (R$)",
        "Lucro (R$)",
    ])

    for item in itens:
        custo_total = item.get("custo_total") or item.get("custo", 0.0)
        writer.writerow([
            item["id"],
            item["criado_em"],
            item["nome"],
            item["tipo"],
            item["diametro_mm"],
            item["peso_g"],
            f"{item['preco_kg']:.2f}".replace(".", ","),
            f"{item['custo']:.2f}".replace(".", ","),
            f"{item.get('tempo_horas', 0.0):.2f}".replace(".", ","),
            f"{item.get('custo_energia', 0.0):.2f}".replace(".", ","),
            f"{custo_total:.2f}".replace(".", ","),
            f"{item.get('valor_venda', 0.0):.2f}".replace(".", ","),
            f"{item.get('lucro', 0.0):.2f}".replace(".", ","),
        ])

    return output.getvalue()


def apagar(item_id):
    with conectar() as conn:
        cur = conn.execute("DELETE FROM historico WHERE id = ?", (item_id,))
        return cur.rowcount > 0


# ---------------------------------------------------------------- compras de filamento


def salvar_compra(tipo, preco_pago, peso_g, marca="", nome="", loja="", url=""):
    """Registra a compra de um rolo de filamento para calcular custo real por grama."""
    try:
        preco_pago = float(preco_pago)
        peso_g = float(peso_g)
    except (TypeError, ValueError):
        raise ValueError("Preço e peso devem ser números válidos.")
    if preco_pago <= 0:
        raise ValueError("O preço pago deve ser maior que zero.")
    if peso_g <= 0:
        raise ValueError("O peso do rolo deve ser maior que zero.")

    tipo = str(tipo or "PLA").upper()
    if tipo not in __import__("calculadora").DENSIDADES:
        raise ValueError("Tipo de filamento inválido.")

    with conectar() as conn:
        cur = conn.execute(
            """
            INSERT INTO compras_filamento
                (comprado_em, tipo, marca, nome, preco_pago, peso_g, loja, url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                datetime.now().isoformat(timespec="seconds"),
                tipo,
                marca.strip(),
                nome.strip(),
                preco_pago,
                peso_g,
                loja.strip(),
                url.strip(),
            ),
        )
        return cur.lastrowid


def listar_compras(tipo=None, limite=200):
    """Lista compras registradas, opcionalmente filtradas por tipo."""
    with conectar() as conn:
        if tipo:
            rows = conn.execute(
                "SELECT * FROM compras_filamento WHERE tipo = ? ORDER BY id DESC LIMIT ?",
                (tipo, limite),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM compras_filamento ORDER BY id DESC LIMIT ?",
                (limite,),
            ).fetchall()
        return [dict(row) for row in rows]


def custo_por_grama_real(tipo):
    """Calcula o custo médio real por grama baseado no que foi pago nos rolos.

    Retorna None se não houver compras registradas para o tipo.
    """
    tipo = str(tipo or "PLA").upper()
    with conectar() as conn:
        row = conn.execute(
            """
            SELECT
                SUM(preco_pago) as total_pago,
                SUM(peso_g) as total_peso_g,
                COUNT(*) as total_compras
            FROM compras_filamento
            WHERE tipo = ?
            """,
            (tipo,),
        ).fetchone()

    if not row:
        return None

    total_pago = row["total_pago"] or 0.0
    total_peso_g = row["total_peso_g"] or 0.0
    if total_peso_g <= 0:
        return None
    return {
        "tipo": tipo,
        "total_pago": round(total_pago, 2),
        "total_peso_g": round(total_peso_g, 2),
        "total_compras": row["total_compras"],
        "preco_medio_por_grama": round(total_pago / total_peso_g, 4),
        "preco_medio_por_kg": round((total_pago / total_peso_g) * 1000.0, 2),
    }


def apagar_compra(compra_id):
    with conectar() as conn:
        cur = conn.execute("DELETE FROM compras_filamento WHERE id = ?", (compra_id,))
        return cur.rowcount > 0
