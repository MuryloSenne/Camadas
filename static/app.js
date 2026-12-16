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
  initCalculadora();
  carregarHistorico();
  initLinksUteis();
});

/* ============================ calculadora ============================ */

let ultimoResultado = null;

function initCalculadora() {
  const form = document.getElementById("form-calcular");
  if (!form) return;

  const inputMargemLucro = form.querySelector('[name="margem_lucro"]');
  const chipsMargem = form.querySelectorAll(".chip-margem");

  // Cliques nos atalhos rápidos de margem (50%, 100%, 200%, 300%)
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
      if (c.dataset.margem === inputMargemLucro.value) {
        c.classList.add("active");
      } else {
        c.classList.remove("active");
      }
    });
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
      custos_adicionais: parseFloat(dados.get("custos_adicionais") || 0) || 0,
      preco_impressora: parseFloat(dados.get("preco_impressora") || 0) || 0,
      vida_util_horas: parseFloat(dados.get("vida_util_horas") || 0) || 0,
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

  // Salvar no histórico
  document.getElementById("btn-salvar")?.addEventListener("click", async () => {
    if (!ultimoResultado) return;
    try {
      await api("/api/historico", {
        method: "POST",
        body: JSON.stringify(ultimoResultado),
      });
      document.getElementById("acoes-resultado").classList.add("oculto");
      await carregarHistorico();
      alert("✅ Peça salva no histórico com sucesso!");
    } catch (erro) {
      alert(erro.message);
    }
  });

  // Copiar orçamento formatado para WhatsApp
  document.getElementById("btn-copiar-whatsapp")?.addEventListener("click", () => {
    if (!ultimoResultado) return;
    const r = ultimoResultado;
    const nomePeca = r.nome || "Peça 3D Personalizada";
    const tempoTexto = r.tempo_horas > 0 ? `\n⏱️ *Tempo estimado de impressão:* ${num(r.tempo_horas, 1)}h` : "";
    const textoWhatsapp =
      `🧵 *ORÇAMENTO DE IMPRESSÃO 3D*\n` +
      `━━━━━━━━━━━━━━━━\n\n` +
      `📦 *Item:* ${nomePeca}\n` +
      `⚙️ *Material:* ${r.tipo} (${num(r.peso_g, 0)}g)\n` +
      (r.valor_venda > 0
        ? `💰 *Valor da Peça:* ${brl(r.valor_venda)}\n`
        : "") +
      `${tempoTexto}\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `_Preço válido por 7 dias. Produzido com filamento de alta qualidade._\n` +
      `✨ *Ficamos à disposição para iniciar a produção!*`;

    navigator.clipboard.writeText(textoWhatsapp).then(() => {
      const btn = document.getElementById("btn-copiar-whatsapp");
      const textoOriginal = btn.innerHTML;
      btn.innerHTML = "✅ Orçamento copiado!";
      setTimeout(() => {
        btn.innerHTML = textoOriginal;
      }, 3000);
    }).catch(() => {
      alert("Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.");
    });
  });

  // Imprimir ou salvar como PDF
  document.getElementById("btn-imprimir")?.addEventListener("click", () => {
    window.print();
  });
}

function renderResultado(r, nome) {
  const caixa = document.getElementById("resultado");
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
    r.custos_adicionais > 0 ||
    r.custo_falha > 0 ||
    r.custo_depreciacao > 0;

  const linhasCustos = [
    `<div class="custo-linha"><span class="custo-ico">🧵</span><span class="custo-nome">Filamento <small>${num(r.peso_g, 0)} g · ${escapeHtml(r.tipo)}</small></span><span class="custo-val">${brl(r.custo_filamento)}</span></div>`,
    r.custo_energia > 0
      ? `<div class="custo-linha"><span class="custo-ico">⚡</span><span class="custo-nome">Energia elétrica <small>${num(r.tempo_horas, 1)}h · ${num(r.potencia_w, 0)}W · ${brl(r.custo_kwh)}/kWh</small></span><span class="custo-val">${brl(r.custo_energia)}</span></div>`
      : "",
    r.custo_depreciacao > 0
      ? `<div class="custo-linha"><span class="custo-ico">🖨️</span><span class="custo-nome">Depreciação da impressora <small>${brl(r.depreciacao_hora)}/h × ${num(r.tempo_horas, 1)}h</small></span><span class="custo-val">${brl(r.custo_depreciacao)}</span></div>`
      : "",
    r.custos_adicionais > 0
      ? `<div class="custo-linha"><span class="custo-ico">🔩</span><span class="custo-nome">Extras / acabamento</span><span class="custo-val">${brl(r.custos_adicionais)}</span></div>`
      : "",
    r.custo_falha > 0
      ? `<div class="custo-linha"><span class="custo-ico">🛡️</span><span class="custo-nome">Margem de risco / falhas <small>${num(r.taxa_falha_pct, 0)}% sobre o custo</small></span><span class="custo-val">${brl(r.custo_falha)}</span></div>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const detalhamentoCustos = temCustosAvancados
    ? `
      <div class="caixa-custos">
        <div class="caixa-custos-titulo">Detalhamento dos custos de produção</div>
        <div class="custo-lista">
          ${linhasCustos}
          <div class="custo-linha custo-total">
            <span class="custo-ico">∑</span>
            <span class="custo-nome">Custo total de produção</span>
            <span class="custo-val">${brl(r.custo_total)}</span>
          </div>
        </div>
        <div class="custo-margem-linha">
          <span>Margem aplicada: <b>${num(r.margem_lucro, 1)}%</b></span>
          <span>Lucro estimado: <b class="lucro-valor ${lucroPositivo ? "pos" : "neg"}">${brl(r.lucro)}</b></span>
        </div>
      </div>
    `
    : "";

  const specs = r.especificacoes || {};
  const bannerSpecs = specs.temp_bico
    ? `
      <div class="specs-resumo-banner">
        <span>💡 Dicas de fatiamento para <strong>${escapeHtml(r.tipo)}</strong>:</span>
        <small>Bico: ${escapeHtml(specs.temp_bico)} · Mesa: ${escapeHtml(specs.temp_mesa)} · Cooler: ${escapeHtml(specs.cooler)}</small>
      </div>
    `
    : "";

  caixa.innerHTML = `
    <div class="resultado-titulo">
      <h3>Resultado da precificação</h3>
      <span class="resultado-resumo">${escapeHtml(r.tipo)} · ${num(r.peso_g, 0)} g${r.tempo_horas > 0 ? ` · ${num(r.tempo_horas, 1)}h de impressão` : ""}</span>
    </div>

    <div class="grid-destaques">
      <div class="destaque venda-principal">
        <span class="rotulo">Valor de venda sugerido</span>
        <strong>${brl(r.valor_venda)}</strong>
        <span class="muted">${nome ? escapeHtml(nome) + " · " : ""}Preço recomendado para sua peça</span>
        <span class="badge-margem badge-ok">${r.margem_lucro >= 0 ? "+" : ""}${num(r.margem_lucro, 1)}% sobre o custo</span>
      </div>
      <div class="destaque lucro ${lucroPositivo ? "positivo" : "negativo"}">
        <span class="rotulo">Seu lucro na peça</span>
        <strong>${brl(r.lucro)}</strong>
        <span class="badge-margem ${lucroPositivo ? "badge-ok" : "badge-erro"}">
          ${lucroPositivo ? "✅ Venda lucrativa" : "⚠️ Venda abaixo do custo"}
        </span>
      </div>
      <div class="destaque custo-card">
        <span class="rotulo">Custo de produção</span>
        <strong>${brl(r.custo_total || r.custo)}</strong>
        <span class="muted">${num(r.peso_g, 0)} g de ${escapeHtml(r.tipo)} (${brl(r.preco_kg)}/kg)</span>
        ${r.custo_energia > 0 || r.custo_depreciacao > 0 ? `<span class="muted">Inclui energia${r.custo_depreciacao > 0 ? " e depreciação" : ""}</span>` : ""}
      </div>
    </div>

    ${detalhamentoCustos}

    ${
      faixasHtml
        ? `
      <div class="regua-precos">
        <h3>Faixas de preço recomendadas para o mercado 3D</h3>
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
      <div><span>Metros com 1 kg</span><b>${num(r.metros_por_kg, 0)} m</b></div>
    </div>
  `;
  caixa.classList.remove("oculto");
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

    // Event listener do filtro de histórico
    const inputFiltro = document.getElementById("filtro-historico");
    inputFiltro?.replaceWith(inputFiltro.cloneNode(true)); // remove listeners duplicados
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
      <span class="stat-rotulo">Total de Peças</span>
      <strong>${s.total_impressoes || 0}</strong>
      <small>impressões salvas</small>
    </div>
    <div class="stat-card">
      <span class="stat-rotulo">Filamento Consumido</span>
      <strong>${num((s.total_peso_g || 0) / 1000, 2)} kg</strong>
      <small>${num(s.total_peso_g || 0, 0)} gramas</small>
    </div>
    <div class="stat-card">
      <span class="stat-rotulo">Faturamento Total</span>
      <strong>${brl(s.total_vendas)}</strong>
      <small>valor de venda somado</small>
    </div>
    <div class="stat-card destaque-lucro">
      <span class="stat-rotulo">Lucro Acumulado</span>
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
        <td><button class="btn ghost apagar" data-id="${item.id}" title="Excluir do histórico">✕</button></td>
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
    lista.innerHTML = `<p class="carregando">Carregando links e referências…</p>`;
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

  // Agrupa por categoria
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
          <div class="link-emoji">${escapeHtml(link.emoji || "🔗")}</div>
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
