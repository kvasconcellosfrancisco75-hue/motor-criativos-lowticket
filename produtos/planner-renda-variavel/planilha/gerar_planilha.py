import sys, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

VERDE, CREME, TERRA, PREENCHE = "1F4D3A", "FBF7F0", "C9734A", "F6E3D8"
f_head = Font(name="Arial", bold=True, color="FFFFFF", size=11)
fill_head = PatternFill("solid", fgColor=VERDE)
fill_in = PatternFill("solid", fgColor=PREENCHE)
fill_calc = PatternFill("solid", fgColor=CREME)
fill_terra = PatternFill("solid", fgColor=TERRA)
fino = Side(style="thin", color="E2D6C6")
borda = Border(left=fino, right=fino, top=fino, bottom=fino)
BRL = '"R$" #,##0.00'
DATA = "DD/MM/YYYY"
LINHAS = 500
NOME_ENT, NOME_SIN, NOME_GAS = "Entrou", "Sinais e quem me deve", "Gastei pra trabalhar"
NOME_MES, NOME_CX, NOME_SAL, NOME_CASA = "Meu mês", "Minhas caixinhas", "Meu salário da semana", "Contas da casa"
q = lambda n: f"'{n}'"

wb = Workbook()

def titulo(ws, texto, sub=None):
    ws["A1"] = texto
    ws["A1"].font = Font(name="Arial", bold=True, size=16, color=VERDE)
    if sub:
        ws["A2"] = sub
        ws["A2"].font = Font(name="Arial", italic=True, size=10, color="6B5E50")

def cabecalho(ws, linha, nomes, larguras):
    for i, (n, w) in enumerate(zip(nomes, larguras)):
        c = ws.cell(row=linha, column=i + 1, value=n)
        c.font, c.fill, c.border = f_head, fill_head, borda
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[linha].height = 30

def faixa(ws, col, ini, fim, fill, fmt=None):
    for r in range(ini, fim + 1):
        c = ws.cell(row=r, column=col)
        c.fill, c.border = fill, borda
        c.font = Font(name="Arial", size=11)
        if fmt: c.number_format = fmt

# ---------- 0 Comece aqui
ws = wb.active; ws.title = "Comece aqui"
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 6; ws.column_dimensions["B"].width = 90
ws["B2"] = "Planilha pra Quem Ganha Todo Dia"
ws["B2"].font = Font(name="Arial", bold=True, size=20, color=VERDE)
ws["B3"] = "Fechar o mês sabendo quanto entrou, quanto foi pro trabalho e quanto ficou pra ti."
ws["B3"].font = Font(name="Arial", size=12, color="3A3A3A")
passos = [
    ("1", "Arquivo → Fazer uma cópia. Assim a planilha fica tua e só tu mexe nela."),
    ("2", "Abre no app Google Planilhas do celular. Dá pra lançar em 10 segundos, entre um cliente e outro."),
    ("3", "Cada dinheiro que entrar, lança na aba Entrou. Cada gasto do trabalho, na aba Gastei pra trabalhar. Depois olha a aba Meu mês."),
]
r = 5
for n, t in passos:
    ws.cell(row=r, column=1, value=n).font = Font(name="Arial", bold=True, size=16, color="FFFFFF")
    ws.cell(row=r, column=1).fill = fill_terra
    ws.cell(row=r, column=1).alignment = Alignment(horizontal="center", vertical="center")
    c = ws.cell(row=r, column=2, value=t); c.font = Font(name="Arial", size=12)
    c.alignment = Alignment(wrap_text=True, vertical="center"); ws.row_dimensions[r].height = 36
    r += 2
notas = [
    "Células cor de pêssego: é ali que tu escreve. Células creme: a planilha calcula sozinha, não precisa mexer.",
    "Cada aba tem uma linha de EXEMPLO com dados de mentira. Apaga ela quando lançar o teu primeiro valor.",
    "A aba Contas da casa é opcional. Se não quiser usar, deixa em branco que nada quebra.",
    "Categorias de gasto e nomes das contas da casa são teus: muda, apaga ou acrescenta na caixinha ao lado da tabela.",
    "Vídeo de 3 minutos mostrando o uso: (link do vídeo)",
]
for t in notas:
    c = ws.cell(row=r, column=2, value=t); c.font = Font(name="Arial", size=11, color="3A3A3A")
    c.alignment = Alignment(wrap_text=True); ws.row_dimensions[r].height = 30; r += 1

# ---------- 1 Entrou
ws = wb.create_sheet(NOME_ENT)
cabecalho(ws, 1, ["Data", "Cliente ou serviço", "Valor", "Forma", "Semana ⚙", "Mês ⚙"], [13, 30, 14, 17, 13, 13])
faixa(ws, 1, 2, LINHAS, fill_in, DATA); faixa(ws, 2, 2, LINHAS, fill_in)
faixa(ws, 3, 2, LINHAS, fill_in, BRL); faixa(ws, 4, 2, LINHAS, fill_in)
faixa(ws, 5, 2, LINHAS, fill_calc, DATA); faixa(ws, 6, 2, LINHAS, fill_calc, "MM/YYYY")
for i in range(2, LINHAS + 1):
    ws[f"E{i}"] = f'=IF(A{i}="","",A{i}-WEEKDAY(A{i},2)+1)'
    ws[f"F{i}"] = f'=IF(A{i}="","",DATE(YEAR(A{i}),MONTH(A{i}),1))'
ws["A2"] = dt.date(2026, 12, 9); ws["B2"] = "EXEMPLO: Ana, pé e mão"; ws["C2"] = 60; ws["D2"] = "Pix"
dv = DataValidation(type="list", formula1='"Pix,Dinheiro,Cartão débito,Cartão crédito,Outro"', allow_blank=True)
ws.add_data_validation(dv); dv.add(f"D2:D{LINHAS}")
ws.freeze_panes = "A2"

# ---------- 2 Sinais
ws = wb.create_sheet(NOME_SIN)
cabecalho(ws, 1, ["Data do serviço", "Cliente", "Valor total", "Sinal recebido", "Vence em", "Já recebi tudo?", "Falta receber ⚙", "Situação ⚙"], [14, 26, 14, 14, 13, 14, 15, 13])
for col, fmt in [(1, DATA), (2, None), (3, BRL), (4, BRL), (5, DATA), (6, None)]:
    faixa(ws, col, 2, 300, fill_in, fmt)
faixa(ws, 7, 2, 300, fill_calc, BRL); faixa(ws, 8, 2, 300, fill_calc)
for i in range(2, 301):
    ws[f"G{i}"] = f'=IF(B{i}="","",IF(F{i}="Sim",0,C{i}-D{i}))'
    ws[f"H{i}"] = f'=IF(B{i}="","",IF(F{i}="Sim","Pago",IF(AND(E{i}<>"",E{i}<TODAY()),"Atrasado","A receber")))'
ws["A2"] = dt.date(2026, 12, 20); ws["B2"] = "EXEMPLO: Noiva Júlia"; ws["C2"] = 400; ws["D2"] = 100
ws["E2"] = dt.date(2026, 12, 20); ws["F2"] = "Não"
dv = DataValidation(type="list", formula1='"Sim,Não"', allow_blank=True); ws.add_data_validation(dv); dv.add("F2:F300")
ws["J1"] = "Como usar"; ws["J1"].font = Font(name="Arial", bold=True, color=VERDE)
ws["J2"] = "Quando o dinheiro cair (sinal ou resto), lança também na aba Entrou."
ws["J3"] = "Recebeu tudo? Marca Sim e a linha some do total a receber."
ws.column_dimensions["J"].width = 60
ws.freeze_panes = "A2"

# ---------- 3 Gastei
ws = wb.create_sheet(NOME_GAS)
cabecalho(ws, 1, ["Data", "Categoria", "Descrição", "Valor", "Semana ⚙", "Mês ⚙"], [13, 18, 28, 14, 13, 13])
faixa(ws, 1, 2, LINHAS, fill_in, DATA); faixa(ws, 2, 2, LINHAS, fill_in)
faixa(ws, 3, 2, LINHAS, fill_in); faixa(ws, 4, 2, LINHAS, fill_in, BRL)
faixa(ws, 5, 2, LINHAS, fill_calc, DATA); faixa(ws, 6, 2, LINHAS, fill_calc, "MM/YYYY")
for i in range(2, LINHAS + 1):
    ws[f"E{i}"] = f'=IF(A{i}="","",A{i}-WEEKDAY(A{i},2)+1)'
    ws[f"F{i}"] = f'=IF(A{i}="","",DATE(YEAR(A{i}),MONTH(A{i}),1))'
ws["A2"] = dt.date(2026, 12, 9); ws["B2"] = "Gasolina"; ws["C2"] = "EXEMPLO: ida até a cliente"; ws["D2"] = 50
ws.column_dimensions["G"].width = 3
cabecalho_cat = ws.cell(row=1, column=8, value="Minhas categorias ✎")
cabecalho_cat.font, cabecalho_cat.fill = f_head, PatternFill("solid", fgColor=TERRA)
ws.column_dimensions["H"].width = 22
faixa(ws, 8, 2, 16, fill_in)
for i, cat in enumerate(["Material", "Gasolina", "Maquininha", "Aplicativo", "Reposição"], start=2):
    ws[f"H{i}"] = cat
ws["H18"] = "Muda os nomes à vontade."
ws["H18"].font = Font(name="Arial", italic=True, size=9, color="6B5E50")
dv = DataValidation(type="list", formula1="=$H$2:$H$16", allow_blank=True); ws.add_data_validation(dv); dv.add(f"B2:B{LINHAS}")
ws.freeze_panes = "A2"

# ---------- 4 Meu mês
ws = wb.create_sheet(NOME_MES)
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 28
for c in "BCD": ws.column_dimensions[c].width = 16
titulo(ws, "Meu mês")
ws["A3"] = "Mês que quero ver ✎"; ws["A3"].font = Font(name="Arial", bold=True)
ws["B3"] = "=DATE(YEAR(TODAY()),MONTH(TODAY()),1)"
ws["B3"].number_format = "MM/YYYY"; ws["B3"].fill = fill_in; ws["B3"].border = borda
ws["C3"] = "Escreve 01/mês/ano pra ver outro mês"; ws["C3"].font = Font(name="Arial", italic=True, size=9, color="6B5E50")
E, G, C = q(NOME_ENT), q(NOME_GAS), q(NOME_CASA)
linhas = [
    ("Entrou no mês", f"=SUMIFS({E}!C:C,{E}!F:F,$B$3)"),
    ("Foi pro trabalho", f"=SUMIFS({G}!D:D,{G}!F:F,$B$3)"),
    ("Ficou pra ti", "=B5-B6"),
    ("Contas da casa (se usar)", f"=SUMIFS({C}!C:C,{C}!D:D,$B$3)"),
    ("Sobra depois da casa", '=IF(B8=0,"",B7-B8)'),
    ("Ainda tenho pra receber", f"=SUM({q(NOME_SIN)}!G:G)"),
]
for i, (rot, f) in enumerate(linhas, start=5):
    a = ws.cell(row=i, column=1, value=rot); b = ws.cell(row=i, column=2, value=f)
    a.font = Font(name="Arial", size=12); b.font = Font(name="Arial", size=12, bold=True)
    b.number_format = BRL; a.border = b.border = borda; a.fill = b.fill = fill_calc
ws["A7"].font = Font(name="Arial", size=14, bold=True, color="FFFFFF"); ws["A7"].fill = fill_head
ws["B7"].font = Font(name="Arial", size=14, bold=True, color="FFFFFF"); ws["B7"].fill = fill_head
ws.row_dimensions[7].height = 26
cabecalho(ws, 12, ["Semana que começa em", "Entrou", "Gastei", "Ficou pra ti"], [28, 16, 16, 16])
for k in range(6):
    r = 13 + k
    if k == 0:
        ws[f"A{r}"] = "=$B$3-WEEKDAY($B$3,2)+1"
    else:
        ws[f"A{r}"] = f'=IF(A{r-1}="","",IF(A{r-1}+7>EOMONTH($B$3,0),"",A{r-1}+7))'
    ws[f"B{r}"] = f'=IF(A{r}="","",SUMIFS({E}!C:C,{E}!E:E,A{r}))'
    ws[f"C{r}"] = f'=IF(A{r}="","",SUMIFS({G}!D:D,{G}!E:E,A{r}))'
    ws[f"D{r}"] = f'=IF(A{r}="","",B{r}-C{r})'
    for col in "ABCD":
        ws[f"{col}{r}"].border = borda; ws[f"{col}{r}"].fill = fill_calc
        ws[f"{col}{r}"].number_format = DATA if col == "A" else BRL
cabecalho(ws, 21, ["Como o dinheiro entrou", "No mês"], [28, 16])
for k, forma in enumerate(["Pix", "Dinheiro", "Cartão débito", "Cartão crédito", "Outro"]):
    r = 22 + k
    ws[f"A{r}"] = forma
    ws[f"B{r}"] = f"=SUMIFS({E}!C:C,{E}!D:D,A{r},{E}!F:F,$B$3)"
    ws[f"B{r}"].number_format = BRL
    for col in "AB": ws[f"{col}{r}"].border = borda; ws[f"{col}{r}"].fill = fill_calc

# ---------- 5 Caixinhas
ws = wb.create_sheet(NOME_CX)
titulo(ws, "Minhas caixinhas", "Dinheiro que tu separou pra um objetivo. Pra tirar, lança o valor negativo (ex.: -50).")
cabecalho(ws, 4, ["Caixinha ✎", "Meta ✎", "Já tem ⚙", "Progresso ⚙"], [22, 14, 14, 16])
for i in range(5, 17):
    ws[f"A{i}"].fill = ws[f"B{i}"].fill = fill_in
    ws[f"C{i}"].fill = ws[f"D{i}"].fill = fill_calc
    for col in "ABCD": ws[f"{col}{i}"].border = borda
    ws[f"B{i}"].number_format = ws[f"C{i}"].number_format = BRL
    ws[f"C{i}"] = f'=IF(A{i}="","",SUMIF($G:$G,A{i},$H:$H))'
    p = f"ROUND(MAX(0,MIN(1,C{i}/B{i}))*10,0)"
    ws[f"D{i}"] = f'=IF(OR(A{i}="",N(B{i})=0),"",REPT("▓",{p})&REPT("░",10-{p}))'
ws["A5"] = "EXEMPLO: Reserva"; ws["B5"] = 500
ws.column_dimensions["E"].width = 3
c = ws.cell(row=4, column=6, value="Data"); 
for col, n, w in [(6, "Data", 13), (7, "Caixinha", 22), (8, "Valor", 14)]:
    c = ws.cell(row=4, column=col, value=n); c.font, c.fill, c.border = f_head, fill_head, borda
    ws.column_dimensions[c.column_letter].width = w
faixa(ws, 6, 5, 300, fill_in, DATA); faixa(ws, 7, 5, 300, fill_in); faixa(ws, 8, 5, 300, fill_in, BRL)
ws["F5"] = dt.date(2026, 12, 9); ws["G5"] = "EXEMPLO: Reserva"; ws["H5"] = 30
ws["F3"] = "O que eu separei"; ws["F3"].font = Font(name="Arial", bold=True, color=VERDE)
dv = DataValidation(type="list", formula1="=$A$5:$A$16", allow_blank=True); ws.add_data_validation(dv); dv.add("G5:G300")

# ---------- 6 Salário da semana
ws = wb.create_sheet(NOME_SAL)
ws.sheet_view.showGridLines = False
titulo(ws, "Meu salário da semana", "Quanto dá pra tirar pra ti toda semana sem passar aperto, olhando as últimas 4 semanas completas.")
cabecalho(ws, 4, ["Semana que começa em", "Ficou pra ti", "Lancei algo?"], [28, 16, 14])
for k in range(4):
    r = 5 + k
    ws[f"A{r}"] = f"=TODAY()-WEEKDAY(TODAY(),2)+1-{7*(k+1)}"
    ws[f"B{r}"] = f"=SUMIFS({E}!C:C,{E}!E:E,A{r})-SUMIFS({G}!D:D,{G}!E:E,A{r})"
    ws[f"C{r}"] = f'=IF(COUNTIF({E}!E:E,A{r})>0,"Sim","Não")'
    ws[f"A{r}"].number_format = DATA; ws[f"B{r}"].number_format = BRL
    for col in "ABC": ws[f"{col}{r}"].border = borda; ws[f"{col}{r}"].fill = fill_calc
ws["A10"] = "Sugestão de salário da semana"; ws["A10"].font = Font(name="Arial", bold=True, size=13, color="FFFFFF"); ws["A10"].fill = fill_head
ws["B10"] = '=IF(COUNTIF(C5:C8,"Sim")<4,"Lança pelo menos 4 semanas pra ver tua sugestão.",MAX(0,MIN(B5:B8)))'
ws["B10"].number_format = BRL; ws["B10"].font = Font(name="Arial", bold=True, size=13); ws["B10"].fill = fill_calc
ws["A11"] = "Média das 4 semanas (só pra comparar)"; ws["B11"] = '=IF(COUNTIF(C5:C8,"Sim")<4,"",AVERAGE(B5:B8))'
ws["B11"].number_format = BRL
ws["A13"] = "A sugestão usa a tua semana mais fraca das últimas 4. É uma sugestão feita com os teus números, não uma garantia de valor."
ws["A13"].font = Font(name="Arial", italic=True, size=10, color="6B5E50")

# ---------- 7 Contas da casa
ws = wb.create_sheet(NOME_CASA)
cabecalho(ws, 1, ["Data", "Conta", "Valor", "Mês ⚙"], [13, 22, 14, 13])
faixa(ws, 1, 2, 300, fill_in, DATA); faixa(ws, 2, 2, 300, fill_in); faixa(ws, 3, 2, 300, fill_in, BRL)
faixa(ws, 4, 2, 300, fill_calc, "MM/YYYY")
for i in range(2, 301):
    ws[f"D{i}"] = f'=IF(A{i}="","",DATE(YEAR(A{i}),MONTH(A{i}),1))'
ws["A2"] = dt.date(2026, 12, 5); ws["B2"] = "Luz"; ws["C2"] = 120
ws.column_dimensions["E"].width = 3
c = ws.cell(row=1, column=6, value="Minhas contas ✎"); c.font, c.fill = f_head, fill_terra
ws.column_dimensions["F"].width = 22
faixa(ws, 6, 2, 16, fill_in)
for i, n in enumerate(["Aluguel", "Luz", "Água", "Mercado", "Internet"], start=2): ws[f"F{i}"] = n
ws["F18"] = "Aba opcional. EXEMPLO na linha 2: apaga se não for usar."
ws["F18"].font = Font(name="Arial", italic=True, size=9, color="6B5E50")
dv = DataValidation(type="list", formula1="=$F$2:$F$16", allow_blank=True); ws.add_data_validation(dv); dv.add("B2:B300")
ws.freeze_panes = "A2"

for w in wb.worksheets:
    w.sheet_properties.tabColor = VERDE if w.title not in (NOME_MES, NOME_SAL) else TERRA
wb.save(sys.argv[1])
print("ok")
