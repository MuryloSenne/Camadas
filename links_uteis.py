"""Links úteis para makers de impressão 3D — comunidades, tutoriais e lojas."""

from dataclasses import asdict, dataclass
from typing import List


@dataclass
class Link:
    titulo: str
    url: str
    descricao: str
    categoria: str
    emoji: str = "🔗"

    def to_dict(self):
        return asdict(self)


LINKS: List[Link] = [
    # ─── Comunidades BR ───────────────────────────────────────────
    Link(
        titulo="Grupo Impressão 3D Brasil (Facebook)",
        url="https://www.facebook.com/groups/impressao3dbrasil",
        descricao="Maior comunidade brasileira de impressão 3D no Facebook, com dicas, fotos e suporte.",
        categoria="Comunidade",
        emoji="👥",
    ),
    Link(
        titulo="Reddit r/impressao3d",
        url="https://www.reddit.com/r/impressao3d/",
        descricao="Comunidade BR no Reddit para tirar dúvidas, compartilhar prints e discutir equipamentos.",
        categoria="Comunidade",
        emoji="👥",
    ),
    Link(
        titulo="Reddit r/3Dprinting",
        url="https://www.reddit.com/r/3Dprinting/",
        descricao="Maior comunidade mundial de impressão 3D (inglês). Dicas, top prints e novidades.",
        categoria="Comunidade",
        emoji="👥",
    ),
    Link(
        titulo="Grupo Bambu Lab Brasil (Facebook)",
        url="https://www.facebook.com/groups/bambulabbrasil",
        descricao="Comunidade específica para usuários de impressoras Bambu Lab no Brasil.",
        categoria="Comunidade",
        emoji="👥",
    ),
    Link(
        titulo="Grupo Creality Brasil (Facebook)",
        url="https://www.facebook.com/groups/crealitybrasil",
        descricao="Comunidade de usuários Creality (Ender, CR-10, etc.) no Brasil.",
        categoria="Comunidade",
        emoji="👥",
    ),
    Link(
        titulo="Grupo Anycubic Brasil (Facebook)",
        url="https://www.facebook.com/groups/anycubicbrasil",
        descricao="Comunidade de usuários Anycubic no Brasil — suporte para séries Kobra (FDM) e Photon (Resina).",
        categoria="Comunidade",
        emoji="👥",
    ),

    # ─── Repositórios de modelos ──────────────────────────────────
    Link(
        titulo="Printables.com",
        url="https://www.printables.com",
        descricao="Repositório oficial da Prusa Research: milhares de modelos gratuitos, ranking de popularidade e comunidade ativa.",
        categoria="Modelos 3D",
        emoji="📦",
    ),
    Link(
        titulo="Thingiverse",
        url="https://www.thingiverse.com",
        descricao="O repositório mais antigo e popular do mundo. Acervo enorme de modelos gratuitos para STL.",
        categoria="Modelos 3D",
        emoji="📦",
    ),
    Link(
        titulo="Makerworld (Bambu Lab)",
        url="https://makerworld.com",
        descricao="Plataforma da Bambu Lab com modelos otimizados para a série de impressoras Bambu. Muitos modelos com perfis de impressão prontos.",
        categoria="Modelos 3D",
        emoji="📦",
    ),
    Link(
        titulo="Cults3D",
        url="https://cults3d.com",
        descricao="Mix de modelos gratuitos e pagos. Boa curadoria de designs exclusivos e peças para venda.",
        categoria="Modelos 3D",
        emoji="📦",
    ),
    Link(
        titulo="MyMiniFactory",
        url="https://www.myminifactory.com",
        descricao="Modelos testados e garantidos para impressão. Bom para miniaturas e props geek.",
        categoria="Modelos 3D",
        emoji="📦",
    ),
    Link(
        titulo="CGTrader",
        url="https://www.cgtrader.com/free-3d-print-models",
        descricao="Grande acervo de modelos 3D para impressão, incluindo muitos gratuitos em alta qualidade.",
        categoria="Modelos 3D",
        emoji="📦",
    ),

    # ─── Software de fatiamento ───────────────────────────────────
    Link(
        titulo="Bambu Studio (slicer Bambu Lab)",
        url="https://bambulab.com/en/download/studio",
        descricao="Slicer oficial da Bambu Lab — rápido, intuitivo e com suporte a múltiplas placas e cores.",
        categoria="Software",
        emoji="💻",
    ),
    Link(
        titulo="PrusaSlicer",
        url="https://www.prusa3d.com/page/prusaslicer_424/",
        descricao="Slicer gratuito e open-source da Prusa Research. Excelente para qualquer impressora FDM.",
        categoria="Software",
        emoji="💻",
    ),
    Link(
        titulo="Ultimaker Cura",
        url="https://ultimaker.com/software/ultimaker-cura/",
        descricao="Slicer gratuito da Ultimaker — o mais usado do mundo, compatível com centenas de impressoras.",
        categoria="Software",
        emoji="💻",
    ),
    Link(
        titulo="OrcaSlicer",
        url="https://github.com/SoftFever/OrcaSlicer/releases",
        descricao="Fork do Bambu Studio com recursos avançados de calibração, suporte aprimorado e compatível com qualquer impressora FDM.",
        categoria="Software",
        emoji="💻",
    ),
    Link(
        titulo="Anycubic Photon Workshop",
        url="https://www.anycubic.com/pages/firmware-software",
        descricao="Slicer oficial da Anycubic para impressoras de resina (Série Photon) e perfis para série Kobra (FDM).",
        categoria="Software",
        emoji="💻",
    ),

    # ─── Tutoriais & Referência ───────────────────────────────────
    Link(
        titulo="Teaching Tech (YouTube)",
        url="https://www.youtube.com/@TeachingTech",
        descricao="Canal top de referência para calibração de impressoras, revisões e tutoriais técnicos (inglês).",
        categoria="Tutorial",
        emoji="🎥",
    ),
    Link(
        titulo="Make Anything (YouTube)",
        url="https://www.youtube.com/@MakeAnything",
        descricao="Canal focado em projetos criativos e impressão 3D aplicada. Muito inspirador.",
        categoria="Tutorial",
        emoji="🎥",
    ),
    Link(
        titulo="Impressão3D.info (BR)",
        url="https://www.impressao3d.info",
        descricao="Portal brasileiro com tutoriais, notícias e comparativos de impressoras e filamentos.",
        categoria="Tutorial",
        emoji="🎥",
    ),
    Link(
        titulo="Obico (Remote Monitoring)",
        url="https://www.obico.io",
        descricao="Monitore suas impressoras remotamente com IA para detectar falhas de impressão. Gratuito para uso básico.",
        categoria="Ferramentas",
        emoji="🛠️",
    ),

    # ─── Lojas BR (busca manual) ──────────────────────────────────
    Link(
        titulo="Buscar no KaBuM",
        url="https://www.kabum.com.br/busca/filamento-3d",
        descricao="Loja BR especializada em tech. Boa variedade de filamentos e impressoras com entrega rápida.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Buscar no Pichau",
        url="https://www.pichau.com.br/busca?q=filamento+3d",
        descricao="Loja BR de hardware e impressão 3D — frequentemente tem promoções competitivas.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Buscar na Terabyte",
        url="https://www.terabyteshop.com.br/busca/?str=filamento+3d",
        descricao="Boa loja de tecnologia com seção de impressão 3D e frete competitivo para todo o Brasil.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Filamentos no Mercado Livre",
        url="https://lista.mercadolivre.com.br/filamento-3d#D[A:filamento 3d]",
        descricao="Maior marketplace BR — enorme variedade de marcas e preços, com avaliações de compradores reais.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Filamentos no Aliexpress",
        url="https://pt.aliexpress.com/w/wholesale-filamento-3d.html",
        descricao="Importação direta da China — preços muito baixos, mas prazo de entrega longo (20-60 dias).",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Impressoras 3D no Aliexpress",
        url="https://pt.aliexpress.com/w/wholesale-impressora-3d.html",
        descricao="Impressoras direto do fabricante. Bom para modelos Bambu, Creality, Elegoo a preço de importação.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Anycubic — Loja Oficial com Envio ao Brasil",
        url="https://store.anycubic.com/pt-br",
        descricao="Loja oficial da Anycubic com preços em BRL. Linhas Kobra 2/3, Photon Mono, resinas e filamentos originais.",
        categoria="Loja",
        emoji="🛒",
    ),
    Link(
        titulo="Filamentos e Resinas Anycubic (Oficial)",
        url="https://store.anycubic.com/pt-br/collections/filament",
        descricao="Filamentos PLA, PETG, ABS e resinas UV Standard/Water-Washable direto da fabricante Anycubic.",
        categoria="Loja",
        emoji="🛒",
    ),

    # ─── Referência técnica ───────────────────────────────────────
    Link(
        titulo="RepRap Wiki",
        url="https://reprap.org/wiki/RepRap",
        descricao="Wiki técnica do movimento open-source RepRap — referência para entender como funciona uma impressora FDM.",
        categoria="Referência",
        emoji="📚",
    ),
    Link(
        titulo="Filamento ou Densidades (Simplify3D)",
        url="https://www.simplify3d.com/resources/materials-guide/",
        descricao="Guia de materiais de impressão 3D: temperaturas ideais, densidades, propriedades e aplicações de PLA, PETG, ABS, TPU e mais.",
        categoria="Referência",
        emoji="📚",
    ),
    Link(
        titulo="Marlin Firmware",
        url="https://marlinfw.org",
        descricao="Firmware open-source mais usado em impressoras 3D. Documentação completa para configuração e tuning.",
        categoria="Referência",
        emoji="📚",
    ),
]


def listar(categoria: str = None) -> list:
    """Retorna todos os links, filtrando opcionalmente por categoria."""
    resultado = LINKS
    if categoria:
        resultado = [l for l in LINKS if l.categoria.lower() == categoria.lower()]
    return [l.to_dict() for l in resultado]


def categorias() -> list:
    """Retorna lista de categorias únicas disponíveis."""
    seen = []
    for link in LINKS:
        if link.categoria not in seen:
            seen.append(link.categoria)
    return seen
