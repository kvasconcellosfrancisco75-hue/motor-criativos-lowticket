// Publica a pasta pwa/ como Worker "quem-ganha-todo-dia" na Cloudflare (workers.dev).
// As chaves (HOOK, ADMIN, ASSINA) ficam guardadas como segredos do Worker e não são apagadas aqui.
// Uso: node publicar.mjs  (curl passa pelo proxy do ambiente, que autentica as chamadas à Cloudflare)
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CONTA = "6fd2fa131a0c2fafb5f1d66958bc3ab3", NOME = "quem-ganha-todo-dia";
const API = `https://api.cloudflare.com/client/v4/accounts/${CONTA}/workers/scripts/${NOME}`;
const TIPOS = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", webmanifest: "application/manifest+json", png: "image/png" };

const dir = new URL("./pwa/", import.meta.url);
const arquivos = {};
for (const f of readdirSync(dir)) arquivos["/" + f] = { t: TIPOS[f.split(".").pop()], b: readFileSync(new URL(f, dir)).toString("base64") };

const worker = readFileSync(new URL("./servidor.js", import.meta.url), "utf8").replace("const A = __ARQUIVOS__;", () => "const A = " + JSON.stringify(arquivos) + ";");
const KV_ID = "24504fbfc8074a57944b9cc8f883ebba";
const tmp = mkdtempSync(join(tmpdir(), "qgtd-"));
writeFileSync(join(tmp, "worker.js"), worker);
writeFileSync(join(tmp, "metadata.json"), JSON.stringify({ main_module: "worker.js", compatibility_date: "2026-11-01", bindings: [{ type: "kv_namespace", name: "KV", namespace_id: KV_ID }], keep_bindings: ["secret_text"] }));

const curl = (...a) => {
  const j = JSON.parse(execFileSync("curl", ["-s", ...a], { encoding: "utf8" }));
  if (!j.success) { console.error(JSON.stringify(j.errors)); process.exit(1); }
  return j;
};
curl("-X", "PUT", API, "-F", `metadata=@${join(tmp, "metadata.json")};type=application/json`, "-F", `worker.js=@${join(tmp, "worker.js")};type=application/javascript+module`);
curl("-X", "POST", API + "/subdomain", "-H", "content-type: application/json", "-d", JSON.stringify({ enabled: true, previews_enabled: false }));
const s = curl(`https://api.cloudflare.com/client/v4/accounts/${CONTA}/workers/subdomain`);
console.log(`publicado: https://${NOME}.${s.result.subdomain}.workers.dev`);
