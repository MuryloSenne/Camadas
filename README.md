# Filamentos 3D · Calculadora & Precificação de Impressão 3D

Aplicação Flask para makers e profissionais de impressão 3D: precificação
inteligente de peças, cálculo de custos (filamento, energia, depreciação e
falhas), histórico com estatísticas, guia técnico de materiais e curadoria de
links úteis.

## Funcionalidades

### 1. 🧮 Calculadora & Precificação
- **Cálculo por peso (g)**: usa o peso informado pelo fatiador, sem medir a peça.
- **Valor de venda automático**: sugere preço e lucro líquido pela margem desejada
  (atalhos de 50%, 100%, 200% e 300%).
- **Custos de produção opcionais**: energia elétrica (W × horas × tarifa),
  depreciação da impressora, margem de segurança para falhas e custos extras
  (parafusos, ímãs, embalagem, primer, lixa).
- **Materiais**: PLA, PETG, ABS, TPU/Flexível, ASA, Nylon (PA), PC e Resina UV.
- **📷 Reconhecer Foto (OCR local)**: envie, arraste ou cole (`Ctrl+V`) a captura do fatiador ou o card do modelo; a IA local lê camada, paredes, preenchimento, tempo, quantidade, material e peso (g), preenche os campos para conferência e calcula o valor da peça automaticamente usando o custo real dos seus rolos. Sem chave de API e sem custo por uso.
- **Compartilhamento**: copiar orçamento para WhatsApp e imprimir/salvar em PDF.

### 2. 📊 Histórico com Estatísticas
- Persistência em banco (SQLite local / D1 na nuvem) com migração automática.
- Painel de estatísticas: peças, filamento consumido, faturamento e lucro total.
- Filtro em tempo real por nome da peça ou material.
- Exportação CSV para Excel/Google Sheets (`/api/historico/exportar.csv`).

### 3. 🆚 Comparador, Resina & Compras
- **Comparador de filamentos**: ranqueia qual material fica mais barato para a mesma peça.
- **Calculadora de resina (SLA/DLP)**: custo por peça, rendimento por litro e custo do lote.
- **Registro de compras**: guarda quanto você pagou em cada rolo e usa o
  **custo real por grama** na precificação.

### 4. 📖 Guia de Materiais
Temperatura do bico e da mesa, ventoinha, dicas de aderência, dificuldade e
aplicações recomendadas para cada material.

### 5. 🔗 Links Úteis
Mais de 30 links: repositórios STL (Printables, Thingiverse, Makerworld…),
fatiadores (Bambu Studio, PrusaSlicer, Cura, OrcaSlicer), comunidades
brasileiras, lojas e fabricantes.

---

## Como Rodar (local)

```powershell
python -m pip install Flask     # dependência
python app.py                   # inicia o servidor
```

Acesse **http://127.0.0.1:5000** — a tela de apresentação abre primeiro e o
botão **🚀 Entrar na aplicação** leva para a calculadora (`/calculadora`).

### Sobre o reconhecimento de foto

A aba **📷 Reconhecer Foto** usa OCR ONNX local na CPU, sem APIs pagas nem chave:
`rapidocr-onnxruntime` no Python 3.12 e `rapidocr` (v3) no Python 3.13+ — o
`requirements.txt` escolhe o pacote certo automaticamente pela versão do Python.
Aceita JPG/PNG/WEBP de até 10 MB, entende textos em português e inglês e tolera
variações de espaçamento do OCR. A primeira análise carrega o modelo (alguns
segundos); as seguintes são mais rápidas. Os valores reconhecidos aparecem
editáveis antes de calcular, e o preço/kg é preenchido automaticamente com o
custo real dos rolos cadastrados em **Meus Rolos** (quando disponível).

> No **Render Free** (512 MB de RAM), o pacote de OCR ocupa memória extra apenas
> quando uma foto é analisada; o `gunicorn` já inicia com `--timeout 120` para
> aguardar o carregamento do modelo. Se o plano free reiniciar durante o OCR,
> configure uma instância com mais memória ou use a calculadora manual.

---

## Publicar na Cloudflare (gratuito)

O projeto está preparado para o plano gratuito da Cloudflare (Python Workers +
banco D1). Passo a passo completo em **[DEPLOY_CLOUDFLARE.md](DEPLOY_CLOUDFLARE.md)** — resumo:

```powershell
uv run pywrangler login                                  # entra na sua conta
uv run pywrangler d1 create filamentos                   # cria o banco (copie o id p/ wrangler.jsonc)
uv run pywrangler d1 execute filamentos --remote --file=schema.sql
python tools\empacotar_web.py                            # embute templates/ e static/
uv run pywrangler deploy                                 # publica e gera a URL .workers.dev
```

---

## Rotas

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/` | Tela de apresentação (entrada da aplicação) |
| GET | `/calculadora` | Página da Calculadora & Precificação |
| GET | `/guia-materiais` | Guia de materiais e parâmetros 3D |
| GET | `/links` | Página de links úteis e comunidades |
| POST | `/api/calcular` | Calcula custos, valor de venda e faixas |
| GET | `/api/historico` | Lista o histórico de impressões |
| POST | `/api/historico` | Salva uma impressão no histórico |
| DELETE | `/api/historico/<id>` | Remove um registro do histórico |
| GET | `/api/historico/estatisticas` | Métricas consolidadas (faturamento, lucro…) |
| GET | `/api/historico/exportar.csv` | Download do histórico em CSV |
| GET | `/api/guia-materiais` | Dados do guia em JSON |
| GET | `/api/links` | Lista de links úteis por categoria |
| POST | `/api/calcular-comparativo` | Compara vários filamentos e ranqueia do mais barato ao mais caro |
| POST | `/api/calcular-resina` | Custo de resina UV por peça (ml, preço/litro, desperdício) |
| POST | `/api/compras-filamento` | Registra compra de um rolo (preço, peso, tipo, loja) |
| GET | `/api/compras-filamento` | Lista compras (filtro opcional `?tipo=PLA`) |
| GET | `/api/compras-filamento/custo-real?tipo=PLA` | Custo médio real por grama/kg |
| DELETE | `/api/compras-filamento/<id>` | Remove uma compra registrada |
| POST | `/api/reconhecer-foto` | Lê uma foto (`multipart/form-data`, campo `foto`) com OCR local e retorna os parâmetros reconhecidos |

---

## Exemplos de uso das APIs

### 🆚 Comparador de filamentos
```json
POST /api/calcular-comparativo
{
  "peso_g": 85,
  "filamentos": [
    {"nome": "PLA Marca A", "preco_kg": 60, "tipo": "PLA"},
    {"nome": "PETG Marca B", "preco_kg": 90, "tipo": "PETG"},
    {"nome": "PLA Marca C", "preco_kg": 45, "tipo": "PLA"}
  ]
}
```

### 💧 Calculadora de resina (SLA/DLP)
```json
POST /api/calcular-resina
{
  "volume_ml": 12,
  "preco_litro": 180,
  "numero_pecas": 1,
  "desperdicio_pct": 5
}
```

### 🧾 Registro de compra de filamento
```json
POST /api/compras-filamento
{
  "tipo": "PLA",
  "preco_pago": 60,
  "peso_g": 1000,
  "marca": "Marca X",
  "nome": "PLA 1kg",
  "loja": "KaBuM",
  "url": "https://..."
}
```

---

## Estrutura do projeto

```
app.py                    Rotas Flask (páginas + API)
calculadora.py            Regras de cálculo (custo, venda, comparativo, resina)
database.py               Persistência: SQLite local ou D1 no Cloudflare
links_uteis.py            Curadoria de links úteis
worker.py                 Entrada do Cloudflare Workers
wrangler.jsonc            Configuração do Workers + ligação com o D1
pyproject.toml            Dependências (Flask) e ferramentas do pywrangler
schema.sql                Tabelas aplicadas no D1
tools/empacotar_web.py    Gera web_assets.py (templates + CSS/JS embutidos)
web_assets.py             Gerado — não edite na mão
templates/                Páginas (apresentação, calculadora, guia, links)
static/                   style.css e app.js
DEPLOY_CLOUDFLARE.md      Passo a passo de publicação gratuita
```
