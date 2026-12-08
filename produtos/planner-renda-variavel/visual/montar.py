"""Gera o HTML diagramado do Planner a partir do markdown editorial.

Uso: python3 montar.py  -> visual/planner.html e visual/complementos.html
"""
import re
import pathlib
import markdown

AQUI = pathlib.Path(__file__).parent
FONTE = AQUI.parent / "planner-financeiro-quem-ganha-por-servico.md"

FOTO_DO_BLOCO = {
    "0": ("celular.jpg", "Comece pelo acesso"),
    "1": ("maquininha.jpg", "Tudo que entra"),
    "2": ("unha.jpg", "O que custa trabalhar"),
    "3": ("notas.jpg", "O salário que você se paga"),
    "4": ("calendario.jpg", "Semana a semana"),
    "5": ("moedas.jpg", "Mês fraco, mês forte"),
    "E": ("planner.jpg", "Como a planilha funciona"),
}

# figuras (adesivos): uma por bloco na faixa de abertura, uma no canto do título
# conforme o tipo de página e uma no pé da página quando sobra espaço
ADESIVO_ABERTURA = {"0": "caneta", "1": "pilha-notas", "2": "maleta", "3": "casa",
                    "4": "grafico", "5": "porquinho", "E": "calculadora"}
FUNDOS = ["porquinho", "pilha-moedas", "saco", "maco-notas", "moedas", "grafico", "coracao",
          "pilha-notas", "moeda-grande", "calculadora", "notas-voando"]


def adesivo_fundo(p, usados):
    n = int(p["num"] or 0) + 3 * int(p["comp"] or 0)
    for k in range(len(FUNDOS)):
        nome = FUNDOS[(n + k) % len(FUNDOS)]
        if nome not in usados:
            return nome
    return "coracao"


# página 3: trabalho e casa separados, ilustrando o primeiro diferencial
TRABALHO_CASA = """
<div class="trabalho-casa">
  <figure><img src="img/adesivos/maleta.png" alt=""><figcaption>Dinheiro do trabalho</figcaption></figure>
  <div class="seta"><span>retirada fixa</span><svg viewBox="0 0 120 30"><path d="M4 18 C40 2, 80 2, 112 16"/><path d="M100 6 L113 16 L99 24"/></svg></div>
  <figure><img src="img/adesivos/casa.png" alt=""><figcaption>Dinheiro da casa</figcaption></figure>
</div>"""
ADESIVO_PAGINA = {
    "2": [("notas-voando", "dir", 24, 8)],
    "4": [("estrela", "esq", 13, -10), ("estrela2", "dir", 11, 12)],
    "6": [("estrela", "dir", 12, 10)],
    "7": [("moeda-grande", "dir", 20, 10)],
    "33": [("estrela", "esq", 13, -12), ("coracao", "dir", 16, 10)],
    "34": [("coracao", "dir", 17, 8), ("estrela2", "esq", 12, -8)],
    "C1": [("maco-notas", "dir", 28, 8)],
    "C2": [("nota", "dir", 26, -6), ("calculadora", "esq", 20, -8)],
    "C3": [("saco", "dir", 24, 8)],
}


def adesivos_do_canto(p):
    chave = f"C{p['comp']}" if p["comp"] else p["num"]
    if chave in ADESIVO_PAGINA:
        return ADESIVO_PAGINA[chave]
    t = p["titulo"]
    if p["abertura"]:
        return []
    if t.startswith("Exemplo preenchido"):
        return [("moeda", "dir", 19, 10), ("estrela", "esq", 11, -10)]
    if t.startswith("Exercício"):
        return [("caneta", "dir", 22, 18)]
    if t.startswith("Ficha reutilizável"):
        return [("caneta-azul", "dir", 13, 22), ("estrela2", "esq", 10, -8)]
    if p["bloco"] == "E":
        return [("pincel", "dir", 9, 25)]
    return []


def img_adesivo(nome, lado, largura, giro, classe="adesivo"):
    return (f'<img class="{classe} {lado}" src="img/adesivos/{nome}.png" alt="" '
            f'style="width:{largura}mm;transform:rotate({giro}deg)">')


ALERTA = re.compile(r"^(Atenção|Sobre o DAS|Se o caixa|Se nada disso)", re.I)

ICONES = {
    "dica": '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    "alerta": '<svg viewBox="0 0 24 24"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.5"/></svg>',
    "livro": '<svg viewBox="0 0 24 24"><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/></svg>',
    "caixas": '<svg viewBox="0 0 24 24"><rect x="2" y="8" width="8" height="10" rx="1.5"/><rect x="14" y="8" width="8" height="10" rx="1.5"/><path d="M10 13h4M12 11l2 2-2 2"/></svg>',
    "retirada": '<svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><circle cx="12" cy="15" r="2.5"/></svg>',
    "escudo": '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
    "cadeado": '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
}


def svg(nome):
    return ICONES[nome]


def preparar(texto):
    """Ajustes de markdown antes da conversão."""
    brutas = [l for l in texto.split("\n") if not l.startswith("[Diagramação")]

    def proxima(i):
        for l in brutas[i + 1:]:
            if l.strip():
                return l
        return ""

    def simples(l):
        return bool(l.strip()) and not re.match(r"^(\||- |\s|\d+\. |#|>|<|\*\*[^*]+\*\*$)", l)

    linhas = []
    pular = set()
    for i, linha in enumerate(brutas):
        if i in pular:
            continue
        m = re.fullmatch(r"\*\*([^*]+)\*\*", linha.strip())
        if m:
            rotulo = m.group(1).strip()
            num = re.match(r"(\d+)\.\s+(.+)", rotulo)
            seguinte = proxima(i)
            if num:
                # item numerado com explicação: vira cartão
                j = brutas.index(seguinte, i + 1)
                pular.add(j)
                linhas += ["", f'<div class="cartao"><span class="cartao-n">{num.group(1)}</span>'
                           f'<div><p class="cartao-t">{num.group(2)}</p><p>{seguinte.strip()}</p></div></div>', ""]
            elif rotulo.endswith(".") and re.match(r"^(- |\d+\. )", seguinte):
                # frase de comando antes de uma lista: chamada, não subtítulo
                linhas += ["", f'<p class="chamada">{rotulo}</p>', ""]
            else:
                linhas += ["", "### " + rotulo.rstrip(":"), ""]
            continue
        # "**Subtítulo** — nota" ou "**Subtítulo** (nota)": subtítulo + nota pequena
        m = re.match(r"^\*\*([^*]+)\*\*\s*(—\s*.+|\(.+)$", linha)
        if m and not m.group(1).endswith((":", "?")):
            nota = m.group(2).strip().lstrip("—").strip().rstrip(":")
            if nota.startswith("(") and nota.endswith(")"):
                nota = nota[1:-1]
            nota = nota[0].upper() + nota[1:]
            if not nota.endswith("."):
                nota += "."
            linhas += ["", "### " + m.group(1), "", f'<p class="nota">{nota}</p>', ""]
            continue
        # duas linhas de texto seguidas são dois parágrafos
        if simples(linha) and linhas and simples(linhas[-1]):
            linhas.append("")
        # sublista com 3 espaços vira 4 (padrão do markdown)
        linha = re.sub(r"^   (- )", r"    \1", linha)
        # linhas de preencher (____) viram traço para escrever
        linha = re.sub(r"_{3,}", lambda m: f'<span class="linha" style="width:{min(len(m.group(0)) * 2.2, 60):.0f}mm"></span>', linha)
        linhas.append(linha)
    # listas precisam de linha em branco antes, mas não entre os itens
    item = re.compile(r"^(- |\d+\. )")
    saida = []
    for linha in linhas:
        if item.match(linha) and saida and saida[-1].strip() and not item.match(saida[-1]):
            saida.append("")
        saida.append(linha)
    return "\n".join(saida)


def pos(html):
    """Ajustes do HTML convertido: caixas de destaque, checkboxes, tabelas."""
    def caixa(m):
        rotulo, resto = m.group(1), m.group(2)
        tipo = "alerta" if ALERTA.match(rotulo) else "dica"
        return (f'<div class="caixa {tipo}"><span class="ic">{svg(tipo)}</span>'
                f'<p><strong>{rotulo}</strong>{resto}</p></div>')

    html = re.sub(r"<p><strong>([^<]+?:)</strong>(.*?)</p>", caixa, html, flags=re.S)
    html = html.replace("<li>[ ] ", '<li class="check"><span class="quad"></span>')
    html = re.sub(r"<ul>(\s*<li class=\"check\")", r'<ul class="checks">\1', html)
    html = html.replace("<table>", '<div class="tab"><table>').replace("</table>", "</table></div>")

    def linha(m):
        tr = m.group(0)
        if ">Previsto<" in tr:
            tr = tr.replace("<tr>", '<tr class="previsto">', 1)
        if re.search(r">(Total|Totais)[^<]*<", tr):
            tr = tr.replace("<tr>", '<tr class="total">', 1)
        return tr

    html = re.sub(r"<tr>.*?</tr>", linha, html, flags=re.S)
    html = re.sub(r"<td>(−|-)\s?R\$", r'<td class="neg">\1 R$', html)
    html = re.sub(r"<td>(<strong>)?(−|-)\s?R\$", r'<td class="neg">\1\2 R$', html)
    # tabelas de ficha em branco: linhas vazias mais altas
    html = re.sub(r"<tr>(<td>\d+</td>)(<td></td>)+</tr>",
                  lambda m: m.group(0).replace("<tr>", '<tr class="vazia">'), html)
    # só nos trechos de texto (fora das tags):
    # "R$ 150,00" e "1.350 + 1.500" não quebram no meio, e palavra curta
    # (artigo, preposição) não fica sozinha no fim da linha
    def texto(t):
        t = re.sub(r"R\$ (?=\S)", "R$\u00a0", t)
        t = re.sub(r"(?<=\d) ([×÷=+−→-]) (?=\d)", "\u00a0\\1 ", t)
        t = re.sub(r"(?<![\wÀ-ú])(a|o|e|é|de|do|da|dos|das|em|no|na|nos|nas|um|uma|com|por|para|que|se|ou|sem|ao|à|os|as|só|não|já|seu|sua) (?=\S)",
                   "\\1\u00a0", t, flags=re.I)
        return t

    partes_ = re.split(r"(<[^>]+>)", html)
    html = "".join(x if x.startswith("<") else texto(x) for x in partes_)
    return html


def md(texto):
    return pos(markdown.markdown(preparar(texto), extensions=["tables", "sane_lists"]))


def partes(texto):
    """Divide o markdown em páginas, guardando o bloco de cada uma."""
    paginas = []
    bloco = None
    abertura = None
    atual = None
    for linha in texto.split("\n"):
        m_bloco = re.match(r"^# (BLOCO (\d)|ESPECIFICAÇÃO|COMPLEMENTOS|ANEXO)\b(.*)", linha)
        if m_bloco:
            if atual:
                paginas.append(atual)
                atual = None
            if linha.startswith("# ANEXO"):
                break
            if linha.startswith("# COMPLEMENTOS"):
                bloco = "C"
                abertura = None
                continue
            bloco = m_bloco.group(2) or "E"
            nome = linha[2:].split("—", 1)[-1].strip()
            abertura = (bloco, nome.capitalize() if nome.isupper() else nome)
            continue
        m_pag = re.match(r"^## (Página (\d+)|Complemento (\d))\s*—\s*(.+)", linha)
        if m_pag:
            if atual:
                paginas.append(atual)
            atual = {
                "num": m_pag.group(2),
                "comp": m_pag.group(3),
                "titulo": m_pag.group(4).strip(),
                "bloco": bloco,
                "abertura": abertura,
                "corpo": [],
            }
            abertura = None
            continue
        if atual is not None:
            if linha.strip() == "---":
                continue
            atual["corpo"].append(linha)
    if atual:
        paginas.append(atual)
    return paginas


def nome_bloco(b):
    if b in (None, "C"):
        return ""
    if b == "E":
        return "Especificação da planilha"
    return f"Bloco {b}"


CAPA = """
<section class="pagina capa">
  <div class="capa-folhas"></div>
  <div class="placa">
    <div class="placa-sup">Planner</div>
    <div class="placa-titulo">FINANCEIRO</div>
  </div>
  <div class="pincel grande">para quem ganha por serviço</div>
  <p class="capa-promessa">Separe o dinheiro do trabalho, defina sua retirada e planeje o mês mesmo quando a renda varia.</p>
  <div class="mosaico">
    <img class="m1" src="img/unha.jpg" alt="">
    <img class="m2" src="img/cabelo.jpg" alt="">
    <img class="m3" src="img/maquininha.jpg" alt="">
    <img class="m4" src="img/notas.jpg" alt="">
    <div class="etiquetas">
      <span>Manicure</span><span>Cabeleireira</span><span>Diarista</span><span>Motorista</span><span>Freelancer</span>
    </div>
  </div>
  <div class="selo">Planner digital<br><b>+ planilha</b></div>
  <img class="adesivo capa-saco" src="img/adesivos/saco.png" alt="">
  <img class="adesivo capa-moedas" src="img/adesivos/pilha-moedas.png" alt="">
  <img class="adesivo capa-porco" src="img/adesivos/porquinho.png" alt="">
  <img class="adesivo capa-est1" src="img/adesivos/estrela.png" alt="">
  <img class="adesivo capa-est2" src="img/adesivos/estrela2.png" alt="">
  <img class="adesivo capa-calc" src="img/adesivos/calculadora.png" alt="">
  <div class="faixa-beneficios">
    <div><span class="ic">ICAIXAS</span>Separe trabalho<br>e casa</div>
    <div><span class="ic">IRETIRADA</span>Defina sua<br>retirada</div>
    <div><span class="ic">IESCUDO</span>Prepare o<br>mês fraco</div>
    <div><span class="ic">ICADEADO</span>Sem assinatura,<br>o arquivo é seu</div>
  </div>
</section>
""".replace("ICAIXAS", svg("caixas")).replace("IRETIRADA", svg("retirada")) \
   .replace("IESCUDO", svg("escudo")).replace("ICADEADO", svg("cadeado"))


def pagina(p):
    html = md("\n".join(p["corpo"]))
    titulo = p["titulo"]
    classes = ["pagina"]
    if "Ficha reutilizável" in titulo or "Checklist" in titulo:
        classes.append("ficha")
    if p["bloco"] == "E":
        classes.append("tecnica")
    topo = ""
    if p["abertura"]:
        b, nome = p["abertura"]
        foto, frase = FOTO_DO_BLOCO[b]
        rotulo = "Especificação" if b == "E" else f"Bloco {b}"
        topo = (f'<div class="abertura"><img src="img/{foto}" alt="">'
                f'<div class="abertura-txt"><span class="abertura-num">{rotulo}</span>'
                f'<span class="abertura-nome">{nome}</span>'
                f'<span class="abertura-frase">{frase}</span></div></div>')
        classes.append("com-abertura")
        topo = topo.replace('<div class="abertura">', '<div class="abertura">' +
                            img_adesivo(ADESIVO_ABERTURA[b], "faixa", 30, 9, "adesivo"), 1)
    cantos = "".join(img_adesivo(n, l, w, g) for n, l, w, g in adesivos_do_canto(p))
    usados = {n for n, *_ in adesivos_do_canto(p)}
    if p["abertura"]:
        usados.add(ADESIVO_ABERTURA[p["abertura"][0]])
    fundo = img_adesivo(adesivo_fundo(p, usados), "fundo", 40, -6, "adesivo-fundo")
    if p["num"] == "3":
        html += TRABALHO_CASA
        fundo = ""
    etiqueta = "" if p["abertura"] else nome_bloco(p["bloco"])
    if p["comp"]:
        etiqueta = f"Complemento opcional {p['comp']}"
        classes.append("complemento")
    rodape_num = p["num"] or ""
    return f"""
<section class="{' '.join(classes)}">
  {topo}
  {cantos}
  <header class="titulo-pag">
    {f'<span class="etiqueta">{etiqueta}</span>' if etiqueta else ''}
    <h2 class="placa-pag">{titulo}</h2>
  </header>
  <div class="conteudo">{html}</div>
  {fundo}
  <footer><span>Planner Financeiro para Quem Ganha por Serviço</span><span class="num">{rodape_num}</span></footer>
</section>"""


def documento(titulo, secoes):
    css = (AQUI / "estilo.css").read_text(encoding="utf-8")
    return f"""<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>{titulo}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;800;900&family=Inter:wght@400;500;600;700&family=Caveat+Brush&display=swap" rel="stylesheet">
<style>{css}</style></head>
<body>{''.join(secoes)}</body></html>"""


def main():
    paginas = partes(FONTE.read_text(encoding="utf-8"))
    principais = [p for p in paginas if p["num"] and p["num"] != "1"]
    for p in principais:
        if p["num"] in ("33", "34"):
            p["bloco"] = None
        if p["num"] == "34":
            p["corpo"].append('\n<img class="foto-final" src="img/sofa.jpg" alt="">')
    complementos = [p for p in paginas if p["comp"]]
    (AQUI / "planner.html").write_text(
        documento("Planner Financeiro", [CAPA] + [pagina(p) for p in principais]), encoding="utf-8")
    (AQUI / "complementos.html").write_text(
        documento("Complementos do Planner", [pagina(p) for p in complementos]), encoding="utf-8")
    print(len(principais) + 1, "páginas no planner,", len(complementos), "complementos")


if __name__ == "__main__":
    main()
