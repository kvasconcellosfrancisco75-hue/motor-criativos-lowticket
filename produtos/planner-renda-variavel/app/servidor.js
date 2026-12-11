// Worker do app Quem Ganha Todo Dia: serve os arquivos do app e controla quem pode entrar.
// publicar.mjs troca __ARQUIVOS__ pelos arquivos da pasta pwa/.
// Ligações (bindings): KV (lista de compradores), HOOK (parte secreta do endereço do webhook),
// ADMIN (chave das ações manuais) e ASSINA (chave que assina o token de cada aparelho).
const A = __ARQUIVOS__;
const dec = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const MAX_APARELHOS = 3, DIAS_APARELHO = 30, DIA = 864e5;
const LIBERA = new Set(["purchase_approved"]);
const CORTA = new Set(["refund", "chargeback"]);

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const limpa = e => String(e || "").trim().toLowerCase();
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 120;
const igual = (a, b) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

async function assina(env, texto) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.ASSINA), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texto)));
  return btoa(String.fromCharCode(...s)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const ler = async (env, email) => { const v = await env.KV.get("c:" + email); return v ? JSON.parse(v) : null; };
const gravar = (env, email, r) => env.KV.put("c:" + email, JSON.stringify(r));
const ativos = (r, agora) => (r.aparelhos || []).filter(a => agora - a.visto < DIAS_APARELHO * DIA);

// Aviso da Cakto: libera na compra aprovada, corta no reembolso ou chargeback.
async function webhook(req, env) {
  let p; try { p = await req.json(); } catch { await env.KV.put("ultimo-erro", JSON.stringify({ quando: Date.now(), erro: "json" })); return json({ ok: false }, 400); }
  const itens = Array.isArray(p.data) ? p.data : [p.data || {}];
  const evento = String(p.event || "");
  for (const d of itens) {
    const email = limpa(d.customer && d.customer.email);
    if (!emailOk(email)) continue;
    const r = (await ler(env, email)) || { aparelhos: [] };
    if (LIBERA.has(evento)) Object.assign(r, { status: "ativo", nome: String((d.customer && d.customer.name) || r.nome || "").slice(0, 80), pedido: d.id || r.pedido || "", produto: (d.product && d.product.name) || r.produto || "", desde: r.desde || Date.now() });
    else if (CORTA.has(evento)) Object.assign(r, { status: "cortado", cortadoEm: Date.now(), motivo: evento });
    else continue;
    await gravar(env, email, r);
  }
  await env.KV.put("ultimo-evento", JSON.stringify({ evento, quando: Date.now(), itens: itens.length }));
  return json({ ok: true });
}

// Primeira entrada num aparelho: e-mail da compra.
async function entrar(req, env) {
  let b; try { b = await req.json(); } catch { return json({ ok: false, erro: "pedido" }, 400); }
  const email = limpa(b.email), ap = String(b.aparelho || "").slice(0, 64);
  if (!emailOk(email) || ap.length < 16) return json({ ok: false, erro: "pedido" }, 400);
  const r = await ler(env, email);
  if (!r || r.status !== "ativo") return json({ ok: false, erro: "nao_encontrado" }, 404);
  const agora = Date.now(); let lista = ativos(r, agora);
  const ja = lista.find(a => a.id === ap);
  if (ja) ja.visto = agora;
  else if (lista.length >= MAX_APARELHOS) return json({ ok: false, erro: "limite", max: MAX_APARELHOS }, 409);
  else lista.push({ id: ap, visto: agora, desde: agora });
  r.aparelhos = lista; await gravar(env, email, r);
  return json({ ok: true, nome: r.nome || "", token: await assina(env, email + "|" + ap) });
}

// Conferência a cada abertura com internet: o acesso continua valendo?
async function conferir(req, env) {
  let b; try { b = await req.json(); } catch { return json({ ok: false, erro: "pedido" }, 400); }
  const email = limpa(b.email), ap = String(b.aparelho || ""), tk = String(b.token || "");
  if (!emailOk(email) || !igual(tk, await assina(env, email + "|" + ap))) return json({ ok: false, erro: "token" }, 401);
  const r = await ler(env, email);
  if (!r || r.status !== "ativo") return json({ ok: false, erro: "cortado" }, 403);
  const agora = Date.now(); let lista = ativos(r, agora);
  const ja = lista.find(a => a.id === ap);
  if (!ja) {
    if (lista.length >= MAX_APARELHOS) return json({ ok: false, erro: "limite", max: MAX_APARELHOS }, 409);
    lista.push({ id: ap, visto: agora, desde: agora }); r.aparelhos = lista; await gravar(env, email, r);
  } else if (agora - ja.visto > DIA) { ja.visto = agora; r.aparelhos = lista; await gravar(env, email, r); }
  return json({ ok: true, nome: r.nome || "" });
}

// Ações manuais: liberar, cortar, zerar aparelhos, ver um comprador.
async function admin(req, env) {
  let b; try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const email = limpa(b.email);
  if (b.acao === "ultimo") return json({ ok: true, ultimo: JSON.parse((await env.KV.get("ultimo-evento")) || "null") });
  if (b.acao === "chegadas") return json({ ok: true, chegadas: JSON.parse((await env.KV.get("chegadas")) || "[]") });
  if (!emailOk(email)) return json({ ok: false, erro: "email" }, 400);
  const r = (await ler(env, email)) || { aparelhos: [] };
  if (b.acao === "ver") return json({ ok: true, comprador: r });
  if (b.acao === "liberar") Object.assign(r, { status: "ativo", nome: String(b.nome || r.nome || "").slice(0, 80), desde: r.desde || Date.now(), manual: true });
  else if (b.acao === "cortar") Object.assign(r, { status: "cortado", cortadoEm: Date.now(), motivo: "manual" });
  else if (b.acao === "zerar") r.aparelhos = [];
  else if (b.acao === "apagar") { await env.KV.delete("c:" + email); return json({ ok: true }); }
  else return json({ ok: false, erro: "acao" }, 400);
  await gravar(env, email, r);
  return json({ ok: true, comprador: r });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (req.method !== "GET" && !p.startsWith("/api/cakto") && p !== "/api/entrar" && p !== "/api/conferir" && !p.startsWith("/api/admin/")) {
      const ant = JSON.parse((await env.KV.get("chegadas")) || "[]");
      ant.unshift({ quando: Date.now(), metodo: req.method, outroEndereco: p.slice(0, 40), agente: (req.headers.get("user-agent") || "").slice(0, 60) });
      await env.KV.put("chegadas", JSON.stringify(ant.slice(0, 10)));
    }
    if (p.startsWith("/api/")) {
      if (p.startsWith("/api/cakto")) {
        const certo = !!env.HOOK && igual(p, "/api/cakto/" + env.HOOK);
        const reg = { quando: Date.now(), metodo: req.method, enderecoCerto: certo, tamanho: p.length, agente: (req.headers.get("user-agent") || "").slice(0, 60), tipo: (req.headers.get("content-type") || "").slice(0, 60) };
        const ant = JSON.parse((await env.KV.get("chegadas")) || "[]"); ant.unshift(reg); await env.KV.put("chegadas", JSON.stringify(ant.slice(0, 10)));
        if (certo && req.method !== "POST") return json({ ok: true });
      }
      if (req.method !== "POST") return json({ ok: false }, 405);
      if (p === "/api/entrar") return entrar(req, env);
      if (p === "/api/conferir") return conferir(req, env);
      if (env.HOOK && igual(p, "/api/cakto/" + env.HOOK)) return webhook(req, env);
      if (env.ADMIN && igual(p, "/api/admin/" + env.ADMIN)) return admin(req, env);
      return json({ ok: false }, 404);
    }
    const f = A[p] || A["/index.html"];
    const h = { "content-type": f.t, "x-content-type-options": "nosniff", "cache-control": p.endsWith(".png") ? "public, max-age=604800" : "no-cache" };
    return new Response(dec(f.b), { headers: h });
  }
};
