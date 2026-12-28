"use strict";

const brl = (v) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (v, d = 2) =>
  Number(v || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

function escapeHtml(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function api(url, options = {}) {
  const resposta = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || "Erro inesperado.");
  return dados;
}

document.addEventListener("DOMContentLoaded", () => {
  initSubtabs();
  initCalculadora();
  initResina();
  initComparador();
  initRolos();
  initFoto();
  carregarHistorico();
  initLinksUteis();
});

/* ============================ sub-abas ============================ */

function ativarPainel(painelId) {
  const botoes = document.querySelectorAll(".subtab[data-painel]");
  const paineis = document.querySelectorAll(".painel-calc");
  if (!botoes.length || !paineis.length) return;

  botoes.forEach((b) => b.classList.toggle("active", b.dataset.painel === painelId));
  paineis.forEach((p) => p.classList.toggle("oculto", p.id !== painelId));
}

function initSubtabs() {
  const botoes = document.querySelectorAll(".subtab[data-painel]");
  if (!botoes.length) return;

  botoes.forEach((btn) => {
    btn.addEventListener("click", () => ativarPainel(btn.dataset.painel));
  });

  const hash = window.location.hash;
  if (hash === "#tab-resina") ativarPainel("painel-resina");
  else if (hash === "#tab-comparador") ativarPainel("painel-comparador");
  else if (hash === "#tab-rolos") ativarPainel("painel-rolos");
}

/* ============================ calculadora FDM ============================ */

let ultimoResultado = null;

function initCalculadora() {
  const form = document.getElementById("form-calcular");
  if (!form) return;

  const inputMargemLucro = form.querySelector('[name="margem_lucro"]');
  const chipsMargem = form.querySelectorAll(".chip-margem");

  chipsMargem.forEach((chip) => {
    chip.addEventListener("click", () => {
      chipsMargem.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      if (inputMargemLucro) {
        inputMargemLucro.value = chip.dataset.margem;
      }
    });
  });

  inputMargemLucro?.addEventListener("input", () => {
    chipsMargem.forEach((c) => {
      c.classList.toggle("active", c.dataset.margem === inputMargemLucro.value);
    });
  });

  document.getElementById("btn-usar-custo-real")?.addEventListener("click", async () => {
    const tipo = form.querySelector('[name="tipo"]')?.value || "PLA";
    try {
      const dados = await api(`/api/compras-filamento/custo-real?tipo=${encodeURIComponent(tipo)}`);
      const precoKgInput = form.querySelector('[name="preco_kg"]');
      if (precoKgInput && dados.preco_medio_por_kg) {
        precoKgInput.value = Number(dados.preco_medio_por_kg).toFixed(2);
      }
    } catch (erro) {
      alert(erro.message + "\nCadastre suas compras na aba 'Meus Rolos' primeiro.");
    }
  });

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const dados = new FormData(form);

    const corpo = {
      nome: (dados.get("nome") || "").toString().trim(),
      peso_g: parseFloat(dados.get("peso_g")),
      preco_kg: parseFloat(dados.get("preco_kg")),
      tipo: dados.get("tipo"),
      diametro_mm: parseFloat(dados.get("diametro_mm")),
      margem_lucro:
        dados.get("margem_lucro") !== "" && !isNaN(parseFloat(dados.get("margem_lucro")))
          ? parseFloat(dados.get("margem_lucro"))
          : 100,
      tempo_horas: parseFloat(dados.get("tempo_horas") || 0) || 0,
      potencia_w: parseFloat(dados.get("potencia_w") || 150) || 150,
      custo_kwh: parseFloat(dados.get("custo_kwh") || 0.85) || 0.85,
      taxa_falha_pct: parseFloat(dados.get("taxa_falha_pct") || 0) || 0,
      preco_impressora: parseFloat(dados.get("preco_impressora") || 0) || 0,
      vida_util_horas: parseFloat(dados.get("vida_util_horas") || 0) || 0,
      custos_adicionais: parseFloat(dados.get("custos_adicionais") || 0) || 0,
    };

    try {
      const resultado = await api("/api/calcular", {
        method: "POST",
        body: JSON.stringify(corpo),
      });
      ultimoResultado = { ...corpo, ...resultado };
      renderResultado(resultado, corpo.nome);
      document.getElementById("acoes-resultado").classList.remove("oculto");
    } catch (erro) {
      alert(erro.message);
    }
  });

  ligarAcoesResultado({
    btnSalvar: "btn-salvar",
    btnCopiar: "btn-copiar-whatsapp",
    btnImprimir: "btn-imprimir",
    acoes: "acoes-resultado",
    obterResultado: () => ultimoResultado,
  });
}

function ligarAcoesResultado({ btnSalvar, btnCopiar, btnImprimir, acoes, obterResultado }) {
  document.getElementById(btnSalvar)?.addEventListener("click", async () => {
    const resultado = obterResultado();
    if (!resultado) return;
    try {
      await api("/api/historico", {
        method: "POST",
        body: JSON.stringify(resultado),
      });
      document.getElementById(acoes).classList.add("oculto");
      await carregarHistorico();
    } catch (erro) {
      alert(erro.message);
    }
  });

  document.getElementById(btnCopiar)?.addEventListener("click", () => {
    const r = obterResultado();
    if (!r) return;
    const nomePeca = r.nome || "Peça 3D Personalizada";
    const tempoTexto = r.tempo_horas > 0 ? `\nTempo estimado: ${num(r.tempo_horas, 1)}h` : "";
    const textoWhatsapp =
      `*ORÇAMENTO DE IMPRESSÃO 3D*\n\n` +
      `Item: ${nomePeca}\n` +
      `Material: ${r.tipo} (${num(r.peso_g, 0)}g)\n` +
      `Valor da peça: *${brl(r.valor_venda)}*${tempoTexto}\n\n` +
      `_Orçamento válido por 7 dias._`;

    navigator.clipboard
      .writeText(textoWhatsapp)
      .then(() => {
        const btn = document.getElementById(btnCopiar);
        const textoOriginal = btn.textContent;
        btn.textContent = "Copiado para a área de transferência";
        setTimeout(() => {
          btn.textContent = textoOriginal;
        }, 2500);
      })
      .catch(() => {
        alert("Não foi possível copiar automaticamente.");
      });
  });

  document.getElementById(btnImprimir)?.addEventListener("click", () => {
    window.print();
  });
}

function renderResultado(r, nome, destinoId = "resultado") {
  const caixa = document.getElementById(destinoId);
  if (!caixa) return;
  const lucroPositivo = r.lucro >= 0;

  const faixasHtml = (r.faixas || [])
    .map(
      (f) => `
      <div class="faixa-item ${f.margem == Math.round(r.margem_lucro) ? "selecionada" : ""}">
        <span class="faixa-nome">${escapeHtml(f.nome)}</span>
        <span class="faixa-valor">${brl(f.venda)}</span>
        <span class="faixa-lucro">+${brl(f.lucro)} lucro</span>
      </div>`
    )
    .join("");

  const temCustosAvancados =
    r.custo_energia > 0 ||
    r.custo_depreciacao > 0 ||
    r.custos_adicionais > 0 ||
    r.custo_falha > 0;

  const detalhamentoCustos = temCustosAvancados
    ? `
      <div class="detalhe-custos-grid">
        <div class="detalhe-item"><span>Material:</span> <b>${brl(r.custo_filamento)}</b></div>
        ${r.custo_energia > 0 ? `<div class="detalhe-item"><span>Energia (${num(r.tempo_horas, 1)}h):</span> <b>${brl(r.custo_energia)}</b></div>` : ""}
        ${r.custo_depreciacao > 0 ? `<div class="detalhe-item"><span>Depreciação:</span> <b>${brl(r.custo_depreciacao)}</b></div>` : ""}
        ${r.custos_adicionais > 0 ? `<div class="detalhe-item"><span>Insumos extras:</span> <b>${brl(r.custos_adicionais)}</b></div>` : ""}
        ${r.custo_falha > 0 ? `<div class="detalhe-item"><span>Margem de falha:</span> <b>${brl(r.custo_falha)}</b></div>` : ""}
        <div class="detalhe-item destaque-soma"><span>Custo total:</span> <b>${brl(r.custo_total)}</b></div>
      </div>
    `
    : "";

  const specs = r.especificacoes || {};
  const bannerSpecs = specs.temp_bico
    ? `
      <div class="specs-resumo-banner">
        <span>Parâmetros sugeridos para ${escapeHtml(r.tipo)}</span>
        <small>Bico: ${escapeHtml(specs.temp_bico)} · Mesa: ${escapeHtml(specs.temp_mesa)} · Ventoinha: ${escapeHtml(specs.cooler)}</small>
      </div>
    `
    : "";

  caixa.innerHTML = `
    <div class="grid-destaques">
      <div class="destaque venda-principal">
        <span class="rotulo">Valor de venda sugerido</span>
        <strong>${brl(r.valor_venda)}</strong>
        <span class="muted">${nome ? escapeHtml(nome) + " · " : ""}Preço recomendado</span>
      </div>
      <div class="destaque lucro ${lucroPositivo ? "positivo" : "negativo"}">
        <span class="rotulo">Lucro líquido</span>
        <strong>${brl(r.lucro)}</strong>
        <span class="badge-margem ${lucroPositivo ? "badge-ok" : "badge-erro"}">
          ${r.margem_lucro >= 0 ? "+" : ""}${num(r.margem_lucro, 1)}% sobre o custo
        </span>
      </div>
      <div class="destaque">
        <span class="rotulo">Custo de produção</span>
        <strong>${brl(r.custo_total || r.custo)}</strong>
        <span class="muted">${num(r.peso_g, 0)} g de ${escapeHtml(r.tipo)} (${brl(r.preco_kg)}/kg)</span>
      </div>
    </div>

    ${detalhamentoCustos}

    ${
      faixasHtml
        ? `
      <div class="regua-precos">
        <h3>Faixas de preço</h3>
        <div class="faixas-grid">${faixasHtml}</div>
      </div>
    `
        : ""
    }

    ${bannerSpecs}

    <div class="mini-grid" style="margin-top: 14px;">
      <div><span>Preço por grama</span><b>${brl(r.preco_grama)}</b></div>
      <div><span>Gramas por metro</span><b>${num(r.gramas_por_metro, 2)} g/m</b></div>
      <div><span>Preço por metro</span><b>${brl(r.preco_metro)}</b></div>
      <div><span>Metros por kg</span><b>${num(r.metros_por_kg, 0)} m</b></div>
    </div>
  `;
  caixa.classList.remove("oculto");
}

/* ============================ calculadora Resina ============================ */

function initResina() {
  const form = document.getElementById("form-resina");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dados = new FormData(form);
    const corpo = {
      volume_ml: parseFloat(dados.get("volume_ml")),
      preco_litro: parseFloat(dados.get("preco_litro")),
      numero_pecas: parseInt(dados.get("numero_pecas") || "1", 10),
      desperdicio_pct: parseFloat(dados.get("desperdicio_pct") || "0"),
    };

    try {
      const r = await api("/api/calcular-resina", {
        method: "POST",
        body: JSON.stringify(corpo),
      });
      const caixa = document.getElementById("resultado-resina");
      caixa.innerHTML = `
        <div class="grid-destaques">
          <div class="destaque venda-principal">
            <span class="rotulo">Custo por peça</span>
            <strong>${brl(r.custo_por_peca)}</strong>
            <span class="muted">${r.numero_pecas} peça(s) na mesa</span>
          </div>
          <div class="destaque">
            <span class="rotulo">Custo total do lote</span>
            <strong>${brl(r.custo_total_lote)}</strong>
            <span class="muted">${num(r.volume_efetivo_ml, 1)} mL com desperdício</span>
          </div>
          <div class="destaque lucro positivo">
            <span class="rotulo">Rendimento por litro</span>
            <strong>${num(r.pecas_por_litro, 1)} peças/L</strong>
            <span class="muted">${brl(r.preco_por_ml)} por mL</span>
          </div>
        </div>
      `;
      caixa.classList.remove("oculto");
    } catch (erro) {
      alert(erro.message);
    }
  });
}

/* ============================ comparador de filamentos ============================ */

function initComparador() {
  const lista = document.getElementById("comp-lista");
  const form = document.getElementById("form-comparador");
  if (!lista || !form) return;

  const criarLinha = (nome = "", tipo = "PLA", precoKg = "") => {
    const div = document.createElement("div");
    div.className = "comp-item";
    div.innerHTML = `
      <label>
        Nome / Marca
        <input type="text" class="comp-nome" value="${escapeHtml(nome)}" placeholder="Ex.: 3DLab PLA" required>
      </label>
      <label>
        Material
        <select class="comp-tipo">
          <option value="PLA" ${tipo === "PLA" ? "selected" : ""}>PLA</option>
          <option value="PETG" ${tipo === "PETG" ? "selected" : ""}>PETG</option>
          <option value="ABS" ${tipo === "ABS" ? "selected" : ""}>ABS</option>
          <option value="TPU" ${tipo === "TPU" ? "selected" : ""}>TPU</option>
          <option value="ASA" ${tipo === "ASA" ? "selected" : ""}>ASA</option>
        </select>
      </label>
      <label>
        Preço/kg (R$)
        <input type="number" class="comp-preco" min="0.01" step="0.01" value="${escapeHtml(precoKg)}" placeholder="110.00" required>
      </label>
      <label>
        Diâmetro
        <select class="comp-diametro">
          <option value="1.75">1,75 mm</option>
          <option value="2.85">2,85 mm</option>
        </select>
      </label>
      <button type="button" class="btn ghost sm comp-remover" title="Remover">Remover</button>
    `;
    div.querySelector(".comp-remover").addEventListener("click", () => {
      if (lista.children.length <= 2) {
        alert("Mantenha pelo menos 2 filamentos para comparar.");
        return;
      }
      div.remove();
    });
    lista.appendChild(div);
  };

  criarLinha("PLA Econômico", "PLA", "95");
  criarLinha("PETG Premium", "PETG", "135");

  document.getElementById("btn-add-comp")?.addEventListener("click", () => {
    criarLinha("", "PLA", "");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pesoG = parseFloat(document.getElementById("comp-peso-g").value);
    const filamentos = Array.from(lista.querySelectorAll(".comp-item")).map((row) => ({
      nome: row.querySelector(".comp-nome").value.trim(),
      tipo: row.querySelector(".comp-tipo").value,
      preco_kg: parseFloat(row.querySelector(".comp-preco").value),
      diametro_mm: parseFloat(row.querySelector(".comp-diametro").value),
    }));

    try {
      const r = await api("/api/calcular-comparativo", {
        method: "POST",
        body: JSON.stringify({ peso_g: pesoG, filamentos }),
      });
      const caixa = document.getElementById("resultado-comparador");
      const linhas = r.resultados
        .map(
          (item) => `
          <tr class="${item.mais_barato ? "melhor" : ""}">
            <td><strong>#${item.posicao}</strong></td>
            <td>${escapeHtml(item.nome)}</td>
            <td><span class="badge-tipo">${escapeHtml(item.tipo)}</span></td>
            <td>${brl(item.preco_kg)}</td>
            <td><strong>${brl(item.custo_peca)}</strong></td>
            <td>${item.mais_barato ? '<span class="badge-ok">Mais barato</span>' : `+${brl(item.diferenca_para_mais_barato)} (${num(item.percentual_mais_caro, 1)}%)`}</td>
          </tr>`
        )
        .join("");

      caixa.innerHTML = `
        <div class="tabela-wrap">
          <table class="tabela">
            <thead>
              <tr>
                <th>Pos.</th><th>Filamento</th><th>Material</th><th>Preço/kg</th>
                <th>Custo (${num(r.peso_g, 0)}g)</th><th>Diferença</th>
              </tr>
            </thead>
            <tbody>${linhas}</tbody>
          </table>
        </div>
      `;
      caixa.classList.remove("oculto");
    } catch (erro) {
      alert(erro.message);
    }
  });
}

/* ============================ meus rolos / compras ============================ */

function initRolos() {
  const form = document.getElementById("form-rolo");
  const lista = document.getElementById("lista-rolos");
  if (!form || !lista) return;

  async function carregarRolos() {
    try {
      const itens = await api("/api/compras-filamento");
      if (!itens.length) {
        lista.innerHTML = `<p class="muted">Nenhuma compra registrada ainda. Cadastre seus rolos acima para calcular o custo real por grama.</p>`;
        return;
      }

      const linhas = itens
        .map((item) => {
          const precoKgReal = item.peso_g > 0 ? (item.preco_pago / item.peso_g) * 1000 : 0;
          return `
          <tr>
            <td><span class="badge-tipo">${escapeHtml(item.tipo)}</span></td>
            <td><strong>${escapeHtml(item.marca || item.nome || "-")}</strong></td>
            <td>${brl(item.preco_pago)}</td>
            <td>${num(item.peso_g, 0)} g</td>
            <td><strong>${brl(precoKgReal)}/kg</strong></td>
            <td>${escapeHtml(item.loja || "-")}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn sm usar-rolo" data-tipo="${escapeHtml(item.tipo)}" data-preco="${precoKgReal.toFixed(2)}">Usar</button>
              <button type="button" class="btn ghost sm apagar-rolo" data-id="${item.id}">Excluir</button>
            </td>
          </tr>`;
        })
        .join("");

      lista.innerHTML = `
        <div class="tabela-wrap">
          <table class="tabela">
            <thead>
              <tr>
                <th>Material</th><th>Marca / Cor</th><th>Pago</th><th>Peso</th>
                <th>Custo Real/kg</th><th>Loja</th><th></th>
              </tr>
            </thead>
            <tbody>${linhas}</tbody>
          </table>
        </div>
      `;

      lista.querySelectorAll(".usar-rolo").forEach((btn) => {
        btn.addEventListener("click", () => {
          const formCalc = document.getElementById("form-calcular");
          if (formCalc) {
            const sel = formCalc.querySelector('[name="tipo"]');
            const inp = formCalc.querySelector('[name="preco_kg"]');
            if (sel) sel.value = btn.dataset.tipo;
            if (inp) inp.value = Number(btn.dataset.preco).toFixed(2);
            ativarPainel("painel-fdm");
          }
        });
      });

      lista.querySelectorAll(".apagar-rolo").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm("Remover esta compra?")) return;
          try {
            await api(`/api/compras-filamento/${btn.dataset.id}`, { method: "DELETE" });
            await carregarRolos();
          } catch (erro) {
            alert(erro.message);
          }
        });
      });
    } catch (erro) {
      lista.innerHTML = `<p class="erro">${escapeHtml(erro.message)}</p>`;
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dados = new FormData(form);
    const corpo = {
      tipo: dados.get("tipo"),
      marca: (dados.get("marca") || "").toString().trim(),
      preco_pago: parseFloat(dados.get("preco_pago")),
      peso_g: parseFloat(dados.get("peso_g")),
      loja: (dados.get("loja") || "").toString().trim(),
      url: (dados.get("url") || "").toString().trim(),
    };
    try {
      await api("/api/compras-filamento", {
        method: "POST",
        body: JSON.stringify(corpo),
      });
      form.reset();
      form.querySelector('[name="peso_g"]').value = "1000";
      await carregarRolos();
    } catch (erro) {
      alert(erro.message);
    }
  });

  carregarRolos();
}

/* ============================= histórico ============================= */

let listaHistoricoCompleta = [];

async function carregarHistorico() {
  const caixa = document.getElementById("historico");
  if (!caixa) return;

  try {
    const [itens, stats] = await Promise.all([
      api("/api/historico"),
      api("/api/historico/estatisticas").catch(() => ({})),
    ]);
    listaHistoricoCompleta = itens;

    renderEstatisticas(stats);
    renderTabelaHistorico(itens);

    const inputFiltro = document.getElementById("filtro-historico");
    inputFiltro?.replaceWith(inputFiltro.cloneNode(true));
    document.getElementById("filtro-historico")?.addEventListener("input", (e) => {
      const termo = e.target.value.toLowerCase().trim();
      const filtrados = listaHistoricoCompleta.filter(
        (item) =>
          item.nome.toLowerCase().includes(termo) ||
          item.tipo.toLowerCase().includes(termo)
      );
      renderTabelaHistorico(filtrados);
    });
  } catch (erro) {
    caixa.innerHTML = `<p class="erro">${escapeHtml(erro.message)}</p>`;
  }
}

function renderEstatisticas(s) {
  const caixa = document.getElementById("estatisticas-historico");
  if (!caixa) return;

  caixa.innerHTML = `
    <div class="stat-card">
      <span class="stat-rotulo">Peças salvas</span>
      <strong>${s.total_impressoes || 0}</strong>
      <small>registros no histórico</small>
    </div>
    <div class="stat-card">
      <span class="stat-rotulo">Material consumido</span>
      <strong>${num((s.total_peso_g || 0) / 1000, 2)} kg</strong>
      <small>${num(s.total_peso_g || 0, 0)} g</small>
    </div>
    <div class="stat-card">
      <span class="stat-rotulo">Faturamento total</span>
      <strong>${brl(s.total_vendas)}</strong>
      <small>soma das vendas</small>
    </div>
    <div class="stat-card destaque-lucro">
      <span class="stat-rotulo">Lucro acumulado</span>
      <strong>${brl(s.total_lucro)}</strong>
      <small>retorno líquido</small>
    </div>
  `;
}

function renderTabelaHistorico(itens) {
  const caixa = document.getElementById("historico");
  if (!caixa) return;

  if (!itens.length) {
    caixa.innerHTML = `<p class="muted">Nenhuma impressão encontrada no histórico.</p>`;
    return;
  }

  const linhas = itens
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHtml(item.nome)}</strong></td>
        <td>${num(item.peso_g, 0)} g</td>
        <td><span class="badge-tipo">${escapeHtml(item.tipo)}</span></td>
        <td>${brl(item.preco_kg)}</td>
        <td>${brl(item.custo_total || item.custo)}</td>
        <td>${item.valor_venda > 0 ? brl(item.valor_venda) : "-"}</td>
        <td style="${item.valor_venda > 0 ? (item.lucro >= 0 ? "color: var(--ok); font-weight: 600;" : "color: var(--erro); font-weight: 600;") : ""}">${item.valor_venda > 0 ? brl(item.lucro) : "-"}</td>
        <td>${escapeHtml(item.criado_em.replace("T", " "))}</td>
        <td><button class="btn ghost sm apagar" data-id="${item.id}" title="Excluir do histórico">Excluir</button></td>
      </tr>`
    )
    .join("");

  caixa.innerHTML = `
    <div class="tabela-wrap">
      <table class="tabela">
        <thead>
          <tr>
            <th>Nome</th><th>Peso</th><th>Material</th><th>Preço/kg</th>
            <th>Custo</th><th>Venda</th><th>Lucro</th><th>Data</th><th></th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>
  `;

  caixa.querySelectorAll(".apagar").forEach((botao) => {
    botao.addEventListener("click", async () => {
      if (!confirm("Deseja realmente excluir este registro?")) return;
      try {
        await api(`/api/historico/${botao.dataset.id}`, { method: "DELETE" });
        await carregarHistorico();
      } catch (erro) {
        alert(erro.message);
      }
    });
  });
}

/* ============================= links úteis ============================= */

let linksCompletoCache = [];

function initLinksUteis() {
  const lista = document.getElementById("lista-links");
  if (!lista) return;

  let catAtiva = "";
  const inputBusca = document.getElementById("busca-links-texto");

  document.querySelectorAll("#filtros-links .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document
        .querySelectorAll("#filtros-links .chip")
        .forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      catAtiva = chip.dataset.cat;
      filtrarLinks();
    });
  });

  function filtrarLinks() {
    const termo = (inputBusca?.value || "").toLowerCase().trim();
    let filtrados = linksCompletoCache;
    if (catAtiva) {
      filtrados = filtrados.filter(
        (l) => l.categoria.toLowerCase() === catAtiva.toLowerCase()
      );
    }
    if (termo) {
      filtrados = filtrados.filter(
        (l) =>
          l.titulo.toLowerCase().includes(termo) ||
          l.descricao.toLowerCase().includes(termo) ||
          l.categoria.toLowerCase().includes(termo)
      );
    }
    renderLinks(lista, filtrados);
  }

  inputBusca?.addEventListener("input", filtrarLinks);

  async function carregar() {
    lista.innerHTML = `<p class="carregando">Carregando links…</p>`;
    try {
      const r = await api("/api/links");
      linksCompletoCache = r.links || [];
      filtrarLinks();
    } catch (err) {
      lista.innerHTML = `<p class="erro">${escapeHtml(err.message)}</p>`;
    }
  }

  carregar();
}

function renderLinks(caixa, links) {
  if (!links || !links.length) {
    caixa.innerHTML = `<p class="muted">Nenhum link encontrado para esta busca.</p>`;
    return;
  }

  const grupos = {};
  for (const link of links) {
    if (!grupos[link.categoria]) grupos[link.categoria] = [];
    grupos[link.categoria].push(link);
  }

  let html = "";
  for (const [cat, itens] of Object.entries(grupos)) {
    html += `<h2 class="links-secao-titulo">${escapeHtml(cat)} (${itens.length})</h2>`;
    html += `<div class="cards-links-grade">`;
    for (const link of itens) {
      html += `
        <a class="link-card" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
          <div class="link-info">
            <strong>${escapeHtml(link.titulo)}</strong>
            <p>${escapeHtml(link.descricao)}</p>
          </div>
          <span class="link-seta">↗</span>
        </a>`;
    }
    html += `</div>`;
  }

  caixa.innerHTML = html;
}

/* ============================ reconhecer foto (OCR local) ============================ */

let arquivoFoto = null;
let urlPreviewFoto = null;
let ultimoResultadoFoto = null;

function initFoto() {
  const dropzone = document.getElementById("foto-dropzone");
  if (!dropzone) return;

  const input = document.getElementById("foto-input");
  const btnTrocar = document.getElementById("btn-trocar-foto");
  const btnReconhecer = document.getElementById("btn-reconhecer");
  const btnRecalcular = document.getElementById("btn-foto-recalcular");
  const btnPreencher = document.getElementById("btn-foto-preencher");
  const status = document.getElementById("foto-status");
  const precoKgInput = document.getElementById("foto-preco-kg");
  let precoKgManual = false;
  let dadosConfiancaAtual = 0;

  precoKgInput?.addEventListener("input", () => {
    precoKgManual = true;
  });

  async function usarCustoReal(tipo, forcar = false) {
    if (!precoKgInput || (precoKgManual && !forcar)) return;
    try {
      const dados = await api(
        `/api/compras-filamento/custo-real?tipo=${encodeURIComponent(tipo || "PLA")}`
      );
      if (dados.preco_medio_por_kg) {
        precoKgInput.value = Number(dados.preco_medio_por_kg).toFixed(2);
      }
    } catch (_) {
      // Sem rolos cadastrados: o usuário informa o preço manualmente.
    }
  }

  usarCustoReal("PLA");

  function definirFoto(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Selecione uma imagem (JPG, PNG ou WEBP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("A imagem deve ter no máximo 10 MB.");
      return;
    }

    arquivoFoto = file;
    if (urlPreviewFoto) URL.revokeObjectURL(urlPreviewFoto);
    urlPreviewFoto = URL.createObjectURL(file);
    document.getElementById("foto-preview").src = urlPreviewFoto;
    document.getElementById("foto-nome-arquivo").textContent = file.name;
    document.getElementById("foto-vazio").classList.add("oculto");
    document.getElementById("foto-pre-visualizacao").classList.remove("oculto");
    btnReconhecer.disabled = false;
    status.textContent = "Foto pronta para análise.";
    document.getElementById("foto-resultado-ocr").classList.add("oculto");
    document.getElementById("resultado-foto").classList.add("oculto");
    document.getElementById("acoes-resultado-foto").classList.add("oculto");
    ultimoResultadoFoto = null;
  }

  dropzone.addEventListener("click", (e) => {
    if (e.target.closest("#btn-trocar-foto")) return;
    input.click();
  });
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
  btnTrocar?.addEventListener("click", (e) => {
    e.stopPropagation();
    input.click();
  });
  input.addEventListener("change", () => definirFoto(input.files?.[0]));

  ["dragenter", "dragover"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add("arrastando");
    })
  );
  ["dragleave", "drop"].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove("arrastando");
    })
  );
  dropzone.addEventListener("drop", (e) => definirFoto(e.dataTransfer?.files?.[0]));

  // Colar captura de tela diretamente (Ctrl+V)
  document.addEventListener("paste", (e) => {
    const item = Array.from(e.clipboardData?.items || []).find((i) =>
      i.type.startsWith("image/")
    );
    if (!item) return;
    const file = item.getAsFile();
    if (!file) return;
    e.preventDefault();
    definirFoto(file);
    analisarECalcular();
  });

  function preencherCampos(campos = {}) {
    const valor = (v) => (v === null || v === undefined ? "" : v);
    document.getElementById("foto-peso-g").value = valor(campos.peso_g);
    document.getElementById("foto-tempo-horas").value = valor(campos.tempo_horas);
    document.getElementById("foto-camada").value = valor(campos.camada_mm);
    document.getElementById("foto-paredes").value = valor(campos.paredes);
    document.getElementById("foto-preenchimento").value = valor(campos.preenchimento_pct);
    document.getElementById("foto-quantidade").value = valor(campos.quantidade_pecas || 1);

    const selectTipo = document.getElementById("foto-tipo");
    if (campos.material && [...selectTipo.options].some((o) => o.value === campos.material)) {
      selectTipo.value = campos.material;
    }

    document.getElementById("foto-resultado-ocr").classList.remove("oculto");
    const confianca = Math.round(Number(dadosConfiancaAtual || 0) * 100);
    document.getElementById("foto-confianca").textContent =
      confianca >= 80 ? `Leitura: ${confianca}%` : `Leitura parcial: ${confianca}%`;
    document.getElementById("foto-confianca").className =
      "foto-confianca " + (confianca >= 80 ? "alta" : "media");
  }

  async function analisarECalcular() {
    if (!arquivoFoto) {
      alert("Envie uma foto primeiro.");
      return;
    }
    btnReconhecer.disabled = true;
    status.textContent = "Lendo a foto com OCR local… (pode levar alguns segundos)";
    try {
      const formData = new FormData();
      formData.append("foto", arquivoFoto);
      const resposta = await fetch("/api/reconhecer-foto", {
        method: "POST",
        body: formData,
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) throw new Error(dados.erro || "Não foi possível ler a foto.");

      dadosConfiancaAtual = dados.confianca || 0;
      preencherCampos(dados.campos);

      const alertas = document.getElementById("foto-alertas");
      if (dados.alertas?.length) {
        alertas.innerHTML = dados.alertas.map((a) => `<div>• ${escapeHtml(a)}</div>`).join("");
        alertas.classList.remove("oculto");
      } else {
        alertas.classList.add("oculto");
      }
      document.getElementById("foto-linhas-ocr").textContent = (dados.linhas_ocr || []).join("\n");

      await usarCustoReal(dados.campos?.material, false);

      if (!dados.campos?.peso_g) {
        status.textContent = "Peso não encontrado — informe o peso (g) e clique em Recalcular.";
        return;
      }
      await calcularFoto();
    } catch (erro) {
      status.textContent = "";
      alert(erro.message);
    } finally {
      btnReconhecer.disabled = false;
    }
  }

  async function calcularFoto() {
    const pesoLido = parseFloat(document.getElementById("foto-peso-g").value);
    const quantidade = parseInt(document.getElementById("foto-quantidade").value || "1", 10);
    const pesoPorPeca = document.getElementById("foto-peso-por-peca").checked;
    const precoKg = parseFloat(precoKgInput.value);

    if (!(pesoLido > 0)) {
      alert("Informe o peso da peça em gramas.");
      return;
    }
    if (!(precoKg > 0)) {
      await usarCustoReal(document.getElementById("foto-tipo").value, true);
      if (!(parseFloat(precoKgInput.value) > 0)) {
        alert("Informe o preço do quilo do filamento para calcular o valor da peça.");
        return;
      }
    }

    const pesoFinal = pesoPorPeca && quantidade > 1 ? pesoLido * quantidade : pesoLido;
    const nomeBase = (arquivoFoto?.name || "Peça reconhecida por foto")
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim()
      .slice(0, 80) || "Peça reconhecida por foto";

    const corpo = {
      nome: nomeBase,
      peso_g: pesoFinal,
      preco_kg: parseFloat(precoKgInput.value),
      tipo: document.getElementById("foto-tipo").value,
      diametro_mm: 1.75,
      margem_lucro: parseFloat(document.getElementById("foto-margem").value || "100"),
      tempo_horas: parseFloat(document.getElementById("foto-tempo-horas").value || "0") || 0,
      potencia_w: 150,
      custo_kwh: 0.85,
      taxa_falha_pct: 5,
      custos_adicionais: 0,
    };

    try {
      const resultado = await api("/api/calcular", {
        method: "POST",
        body: JSON.stringify(corpo),
      });
      ultimoResultadoFoto = { ...corpo, ...resultado };
      renderResultado(resultado, corpo.nome, "resultado-foto");
      document.getElementById("acoes-resultado-foto").classList.remove("oculto");
      status.textContent = "Valor calculado a partir da foto.";
    } catch (erro) {
      status.textContent = "";
      alert(erro.message);
    }
  }

  btnReconhecer?.addEventListener("click", analisarECalcular);
  btnRecalcular?.addEventListener("click", calcularFoto);

  btnPreencher?.addEventListener("click", () => {
    const form = document.getElementById("form-calcular");
    if (!form || !ultimoResultadoFoto) return;
    const r = ultimoResultadoFoto;
    form.querySelector('[name="nome"]').value = r.nome || "";
    form.querySelector('[name="peso_g"]').value = r.peso_g;
    form.querySelector('[name="preco_kg"]').value = r.preco_kg;
    form.querySelector('[name="tipo"]').value = r.tipo;
    form.querySelector('[name="margem_lucro"]').value = r.margem_lucro;
    form.querySelector('[name="tempo_horas"]').value = r.tempo_horas || "";
    form.querySelectorAll(".chip-margem").forEach((c) =>
      c.classList.toggle("active", c.dataset.margem === String(r.margem_lucro))
    );
    document.getElementById("resultado").classList.add("oculto");
    document.getElementById("acoes-resultado").classList.add("oculto");
    ativarPainel("painel-fdm");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  ligarAcoesResultado({
    btnSalvar: "btn-salvar-foto",
    btnCopiar: "btn-copiar-whatsapp-foto",
    btnImprimir: "btn-imprimir-foto",
    acoes: "acoes-resultado-foto",
    obterResultado: () => ultimoResultadoFoto,
  });
}
