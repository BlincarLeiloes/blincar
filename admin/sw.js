// Painel da Blin Car como app: deixa instalar no celular e no computador e mostra as notificações da equipe.
// A notificação chega vazia (só "tem novidade"); aqui o app busca o aviso na planilha com o aparelho conectado.
// O painel guarda o endereço da planilha e o acesso deste aparelho no cache "blincar-app" (em CFG).
const CFG = "/__blincar-painel-cfg";
const ICONE = "icone-app-192.png", SELO = "badge-96.png";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// Sem internet: uma página simples no lugar do erro do navegador (o painel precisa da planilha).
const SEM_INTERNET = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Painel · Blin Car</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1012;color:#f2f0ec;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px">
<div><p style="font:italic 800 28px/1 sans-serif;margin:0 0 16px">BLIN <b style="color:#ec3a3f">CAR</b></p>
<p style="margin:0 0 20px">Sem internet agora. O painel precisa da internet para falar com a planilha.</p>
<button onclick="location.reload()" style="font:600 16px system-ui;padding:12px 20px;border-radius:12px;border:0;background:#ec3a3f;color:#fff">Tentar de novo</button></div></body></html>`;

self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(SEM_INTERNET, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});

async function lerCfg() {
  try {
    const r = await (await caches.open("blincar-app")).match(CFG);
    return r ? await r.json() : null;
  } catch {
    return null;
  }
}

async function guardarCfg(cfg) {
  const c = await caches.open("blincar-app");
  await c.put(CFG, new Response(JSON.stringify(cfg), { headers: { "Content-Type": "application/json" } }));
}

function mostrar(a, silenciosa) {
  return self.registration.showNotification(a.titulo || "Blin Car", {
    body: a.corpo || "", icon: ICONE, badge: SELO, tag: a.id || "blincar", lang: "pt-BR",
    timestamp: a.em || Date.now(), renotify: !silenciosa, silent: !!silenciosa, data: { link: a.link || "" }
  });
}

async function chegouPush() {
  const cfg = await lerCfg();
  let novos = [];
  if (cfg && cfg.url && cfg.acesso) {
    try {
      const r = await fetch(cfg.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ acao: "agenda_avisos", acesso: cfg.acesso, desde: cfg.desde || 0 })
      });
      const d = await r.json();
      if (d && d.ok && Array.isArray(d.avisos)) {
        novos = d.avisos.filter(a => a.tipo === "teste" || !Array.isArray(cfg.tipos) || cfg.tipos.includes(a.tipo));
        if (d.avisos.length) cfg.desde = Math.max(cfg.desde || 0, ...d.avisos.map(a => a.em));
        if (novos.length) cfg.ultimo = novos[novos.length - 1];
        await guardarCfg(cfg);
      }
    } catch {}
  }
  if (novos.length) {
    for (const a of novos) await mostrar(a, false);
    return;
  }
  // Dois avisos juntos: o primeiro push já mostrou os dois. O navegador exige uma notificação; repete a última sem som.
  if (cfg && cfg.ultimo && Date.now() - cfg.ultimo.em < 10 * 60000) return mostrar(cfg.ultimo, true);
  return mostrar({ titulo: "Blin Car", corpo: "Tem novidade no painel. Toque para abrir.", id: "blincar" }, false);
}

self.addEventListener("push", e => e.waitUntil(chegouPush()));

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || "";
  const alvo = new URL(link, self.registration.scope).href;
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const painel = abertas.find(c => c.url.startsWith(self.registration.scope));
    if (painel) {
      await painel.focus();
      if (link) painel.postMessage({ abrir: link });
      return;
    }
    await self.clients.openWindow(alvo);
  })());
});

// O navegador trocou o endereço das notificações: inscreve o novo na planilha.
function bytesDaChave(b64) {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
self.addEventListener("pushsubscriptionchange", e => e.waitUntil((async () => {
  const cfg = await lerCfg();
  if (!cfg || !cfg.url || !cfg.acesso || !cfg.chave || !Array.isArray(cfg.tipos) || !cfg.tipos.length) return;
  const nova = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDaChave(cfg.chave) });
  await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ acao: "agenda_push_inscrever", acesso: cfg.acesso, inscricao: nova.toJSON(), tipos: cfg.tipos, aparelho: cfg.aparelho || "" })
  });
})()));
