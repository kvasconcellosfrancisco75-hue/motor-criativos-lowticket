"""Mescla dados do Google Maps + Instagram, filtra, pontua e gera o CSV de leads."""
import csv, json, re, sys
from datetime import datetime, timezone, timedelta

maps_path, ig_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
REGIAO = sys.argv[4] if len(sys.argv) > 4 else "ilha"
TODAY = datetime(2026, 12, 11, tzinfo=timezone.utc)

BAIRROS = ["Praia da Bandeira", "Bandeira", "Jardim Guanabara", "Cocotá", "Tauá", "Freguesia",
           "Portuguesa", "Ribeira", "Moneró", "Zumbi", "Pitangueiras", "Cacuia", "Jardim Carioca",
           "Galeão", "Bancários", "Cidade Universitária", "Praia da Olaria"]
REGIOES = {
    "ilha": (["Ilha do Governador"], BAIRROS),
    "leopoldina": (["Penha", "Olaria", "Ramos"],
                   ["Penha Circular", "Penha", "Olaria", "Ramos"]),
}
MARCAS, BAIRROS = REGIOES[REGIAO]
KW_BIO = re.compile(r"encomend|pedido|orçament|orcament|delivery|entrega|whats|zap|agend|reserv|faça seu|faca seu", re.I)
IG_RE = re.compile(r"instagram\.com/([A-Za-z0-9_.]+)", re.I)
REJECT_IG = {"p", "reel", "explore", "accounts", "stories", "tv"}


def norm(s):
    return re.sub(r"\W+", "", (s or "").lower())


def ig_handle(url):
    m = IG_RE.search(url or "")
    if m and m.group(1).lower() not in REJECT_IG:
        return m.group(1).rstrip(".").lower()
    return ""


maps = json.load(open(maps_path))
ig = {}
try:
    for p in json.load(open(ig_path)):
        if p.get("username"):
            ig[p["username"].lower()] = p
except FileNotFoundError:
    pass

raw = len(maps)
seen, rows = set(), []
for m in maps:
    if m.get("permanentlyClosed") or m.get("temporarilyClosed"):
        continue
    addr = m.get("address") or ""
    hood = m.get("neighborhood") or ""
    if not any(b.lower() in (addr + " " + hood).lower() for b in MARCAS + BAIRROS):
        continue  # fora da região
    key = m.get("placeId") or norm(m.get("title")) + norm(m.get("phone"))
    if key in seen:
        continue
    seen.add(key)

    site = m.get("website") or ""
    handle = ig_handle(site)
    for extra in (m.get("instagrams") or []):
        handle = handle or ig_handle(extra)
    own_site = site if site and not re.search(r"instagram|facebook|wa\.me|whatsapp|linktr|ifood|google", site, re.I) else ""
    phone = m.get("phone") or ""
    if not phone and not handle:
        continue

    p = ig.get(handle, {}) if handle else {}
    followers = p.get("followersCount")
    bio = p.get("biography") or ""
    last = ""
    posts = p.get("latestPosts") or []
    ts = [x.get("timestamp") for x in posts if x.get("timestamp")]
    if ts:
        last = max(ts)[:10]

    nota, obs = 0, []
    if last and datetime.fromisoformat(last).replace(tzinfo=timezone.utc) >= TODAY - timedelta(days=30):
        nota += 1
    if phone or re.search(r"wa\.me|whats", bio + site, re.I):
        nota += 1
    if bio and KW_BIO.search(bio):
        nota += 1
    if not own_site:
        nota += 1
    if followers is not None and 300 <= followers <= 10000:
        nota += 1

    if handle and not p:
        obs.append("Instagram não verificado")
    if p and p.get("private"):
        obs.append("perfil privado")
    if p.get("postsCount") is not None:
        obs.append(f"{p['postsCount']} posts")
    if m.get("totalScore"):
        obs.append(f"Google {m['totalScore']} ({m.get('reviewsCount') or 0} aval.)")
    if bio:
        obs.append("bio: " + re.sub(r"\s+", " ", bio)[:90])

    rows.append({
        "nota": nota, "nome": m.get("title") or "", "categoria": m.get("categoryName") or "",
        "bairro": hood or next((b for b in BAIRROS if b.lower() in addr.lower()), ""),
        "whatsapp_ou_telefone": phone, "instagram": f"https://instagram.com/{handle}" if handle else "",
        "seguidores": followers if followers is not None else "", "ultimo_post": last,
        "site": own_site, "observacao": " | ".join(obs), "_endereco": addr,
    })

rows.sort(key=lambda r: (-r["nota"], -(r["seguidores"] or 0) if isinstance(r["seguidores"], int) else 0))
cols = ["nota", "nome", "categoria", "bairro", "whatsapp_ou_telefone", "instagram", "seguidores", "ultimo_post", "site", "observacao"]
with open(out_path, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
    w.writeheader()
    w.writerows(rows)

print(f"bruto={raw} filtrado={len(rows)} nota4ou5={sum(r['nota'] >= 4 for r in rows)} com_ig={sum(bool(r['instagram']) for r in rows)}")
for r in rows[:20]:
    print(f"{r['nota']} | {r['nome']} | {r['categoria']} | {r['bairro']} | {r['whatsapp_ou_telefone']} | {r['instagram']} | {r['seguidores']} | {r['ultimo_post']}")
