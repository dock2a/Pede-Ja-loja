// Fominhass Parceiros — app do restaurante
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection,
  query, where, onSnapshot, serverTimestamp, writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAXREwDwR2iaU_XJpwSnwvFPQKT-6UGIg4",
  authDomain: "pede-ja-91137.firebaseapp.com",
  projectId: "pede-ja-91137",
  storageBucket: "pede-ja-91137.firebasestorage.app",
  messagingSenderId: "928887468524",
  appId: "1:928887468524:web:de48c7983c93a27d78d0c9",
};

const fb = initializeApp(firebaseConfig, "fominhass-loja"); // nome próprio = sessão de login separada dos outros apps
const auth = getAuth(fb);
const db = getFirestore(fb);

// ---------- utilidades ----------
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = (n) => BRL.format(Number(n) || 0);
const num = (v) => {
  let s = String(v ?? "").trim();
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
};
const millis = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : Date.now());
const ago = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(ms).toLocaleDateString("pt-BR");
};

const LOGO = `<img src="mascote.png" alt="" height="38" style="width:auto;display:block">`;
const ICON = {
  pedidos: `<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>`,
  cardapio: `<svg viewBox="0 0 24 24"><path d="M4 5h16M4 12h16M4 19h10"/></svg>`,
  avaliacoes: `<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>`,
  ajustes: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
};

const STATUS = {
  novo: ["Novo", "coral"], preparo: ["Em preparo", "warn"], pronto: ["Pronto", "ok"],
  saiu: ["Saiu para entrega", "navy"], entregue: ["Entregue", "ok"], recusado: ["Recusado", ""],
  "aguardando-pix": ["Aguardando Pix", ""],
};
const ehPix = (p) => p.pagamento === "Pix Fominhass";
// valor que o Fominhass repassa à loja nos pedidos pagos por Pix no app
const repasseDe = (p) => {
  const itens = Number(p.subtotal) || 0, pct = p.comissaoPct ?? taxaPct();
  return Math.round((itens - Math.round(itens * pct) / 100 + (Number(p.taxaEntrega) || 0) - (p.cupom ? Number(p.cupom.loja) || 0 : 0) - (p.retorno ? Number(p.retorno.loja) || 0 : 0)) * 100) / 100;
};
const ABERTOS = ["novo", "preparo", "pronto", "saiu"];
// Pedido agendado: fica guardado em "Agendados" e só toca o alarme perto da hora
const antecAg = () => Math.max(10, Math.min(120, Number(S.rest && S.rest.antecedenciaAgenda) || 40));
const futuro = (p) => p.status === "novo" && Number(p.agendadoPara) > 0 && Date.now() < Number(p.agendadoPara) - antecAg() * 60000;
const quandoTxt = (ms) => { const d = new Date(ms), h = new Date(); h.setHours(0, 0, 0, 0); const x = new Date(ms); x.setHours(0, 0, 0, 0); const diff = Math.round((x - h) / 86400000); return (diff === 0 ? "hoje" : diff === 1 ? "amanhã" : d.toLocaleDateString("pt-BR")) + " às " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

// ---------- estado ----------
const S = {
  loading: true, user: null, rest: null, needSetup: false, fatal: "",
  authMode: "entrar", erro: "",
  tab: "pedidos", sub: "agora",
  produtos: [], pedidos: [], unsubs: [], firstOrders: true, pendingProfile: null, editando: null, foto: "",
};

const taxaPct = () => 12;

// ---------- pontos (1 ponto por R$ 1 nos itens; valem só na loja; expiram 90 dias após cada pedido) ----------
const DIA_MS = 86400000, VALIDADE_DIAS = 90, MIN_PONTOS = 100;
const tms = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : (typeof t === "number" ? t : Date.now()));
function calcPontos(pedidos, resgates, cfg, agora = Date.now()) {
  const desde = cfg && cfg.pontosDesde ? tms(cfg.pontosDesde) : null;
  const fim = cfg && cfg.pontosEncerradoEm ? tms(cfg.pontosEncerradoEm) : null;
  const ev = [];
  if (desde !== null) pedidos.forEach((p) => {
    const t = tms(p.createdAt), pts = Math.floor(Number(p.subtotal) || 0);
    if (p.status === "entregue" && pts > 0 && t >= desde && (fim === null || t < fim)) ev.push({ k: 0, t, pts });
  });
  resgates.forEach((r) => { if (r.status !== "recusado") ev.push({ k: 1, t: tms(r.createdAt), pts: Number(r.pontos) || 0 }); });
  ev.sort((a, b) => a.t - b.t || a.k - b.k);
  let lotes = [], deficit = 0;
  ev.forEach((e) => {
    lotes = lotes.filter((l) => e.t - l.t < VALIDADE_DIAS * DIA_MS);
    if (e.k === 0) lotes.push({ t: e.t, pts: e.pts });
    else {
      let falta = e.pts;
      for (const l of lotes) { const u = Math.min(l.pts, falta); l.pts -= u; falta -= u; if (!falta) break; }
      lotes = lotes.filter((l) => l.pts > 0); deficit += falta;
    }
  });
  lotes = lotes.filter((l) => agora - l.t < VALIDADE_DIAS * DIA_MS);
  return { saldo: lotes.reduce((a, l) => a + l.pts, 0), prox: lotes.length ? Math.max(0, Math.ceil((lotes[0].t + VALIDADE_DIAS * DIA_MS - agora) / DIA_MS)) : null, deficit };
}

const AV_OPCOES = {
  atendimento: { titulo: "Atendimento", ops: [["Muito Bom", 5, "#1F7A44"], ["Bom", 4, "#2E9E5B"], ["Regular", 3, "#E8A317"], ["Ruim", 1, "#E0443A"]] },
  produto: { titulo: "Produto", ops: [["Muito Bom", 5, "#1F7A44"], ["Bom", 4, "#2E9E5B"], ["Regular", 3, "#E8A317"], ["Ruim", 1, "#E0443A"]] },
  entrega: { titulo: "Entrega", ops: [["Rápido", 5, "#2E9E5B"], ["Demorou um Pouco", 3, "#E8A317"], ["Demorada", 1, "#E0443A"]] },
};
const avCor = (k, nome) => { const o = AV_OPCOES[k].ops.find((x) => x[0] === nome); return o ? o[2] : "#5B6272"; };
const avAbreMensagem = (a) => a && (a.atendimento === "Ruim" || a.produto === "Ruim" || a.entrega === "Demorada");
// ---------- aviso de pedido novo ----------
let audioCtx = null;
function destravarAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (e) {}
}
document.addEventListener("pointerdown", destravarAudio, { once: false });
function bip() {
  try {
    destravarAudio();
    if (!audioCtx) return;
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, audioCtx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.22);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.25);
    });
  } catch (e) {}
}
let toastTimer;
function toast(msg, coral) {
  document.querySelectorAll(".toast").forEach((n) => n.remove());
  const t = document.createElement("div");
  t.className = "toast" + (coral ? " coral" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 4000);
}
let alarmeTimer = null, somAlarme = null;
function paraSom() { try { if (somAlarme) { somAlarme.pause(); somAlarme.currentTime = 0; } } catch (e) {} }
function alarme() {
  const n = S.pedidos.filter((p) => p.status === "novo" && !futuro(p)).length;
  document.title = n ? `(${n}) Pedido novo! · Fominhass` : "Fominhass Parceiros";
  if (n && !alarmeTimer) {
    try {
      if (!somAlarme) { somAlarme = new Audio("alarme.mp3"); somAlarme.loop = true; }
      somAlarme.currentTime = 0; somAlarme.play().catch(() => {});
    } catch (e) {}
    setTimeout(() => { if (alarmeTimer && (!somAlarme || somAlarme.paused)) bip(); }, 700);
    alarmeTimer = setInterval(() => {
      if (!S.pedidos.some((p) => p.status === "novo" && !futuro(p))) return alarme();
      try { navigator.vibrate && navigator.vibrate([250, 120, 250, 120, 400]); } catch (e) {}
      if (!somAlarme || somAlarme.paused) { try { somAlarme.play().catch(() => bip()); } catch (e) { bip(); } }
    }, 7000);
  }
  if (!n && alarmeTimer) { clearInterval(alarmeTimer); alarmeTimer = null; paraSom(); }
}
async function avisoSistema() {
  try {
    if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
    const op = { body: "Toque para abrir e aceitar.", icon: "icon-192.png", badge: "icon-192.png", vibrate: [250, 120, 250, 120, 400], tag: "pedido-novo", renotify: true, requireInteraction: true };
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    if (reg) reg.showNotification("🔔 Pedido novo!", op); else new Notification("🔔 Pedido novo!", op);
  } catch (e) {}
}
let telaLigada = null;
async function manterTela() {
  try {
    if (!("wakeLock" in navigator) || telaLigada || document.hidden) return;
    telaLigada = await navigator.wakeLock.request("screen");
    telaLigada.addEventListener("release", () => { telaLigada = null; });
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.user) manterTela(); });
const avisosCard = () => ("Notification" in window && Notification.permission === "default"
  ? `<div class="card sand"><div class="row"><div class="col"><b>Avisos no celular</b><span>Receba o aviso de pedido novo mesmo com o app em segundo plano.</span></div><button class="btn coral sm" data-act="avisos">Ativar</button></div></div>` : "");
function alertaNovo() {
  avisoSistema();
  try { navigator.vibrate && navigator.vibrate([250, 120, 250, 120, 400]); } catch (e) {}
  toast("🔔 Pedido novo chegou!", true);
}

// ---------- Firebase: dados ----------
function desligar() { S.unsubs.forEach((u) => { try { u(); } catch (e) {} }); S.unsubs = []; if (alarmeTimer) { clearInterval(alarmeTimer); alarmeTimer = null; } paraSom(); document.title = "Fominhass Parceiros"; }
// pausa automática: cozinha cheia
const emAndamento = () => S.pedidos.filter((p) => (p.status === "novo" && !futuro(p)) || p.status === "preparo").length;
function verificaPausa() {
  const r = S.rest; if (!r || r.status !== "ativo" || S.pausando) return;
  const lim = Number(r.limitePedidos) || 0, n = emAndamento();
  if (S.sobrepoe && n < lim) S.sobrepoe = false;
  const deve = lim > 0 && n >= lim && !!r.aberto && !S.sobrepoe;
  if (!!r.pausado === deve) return;
  S.pausando = true;
  updateDoc(doc(db, "restaurants", S.user.uid), { pausado: deve }).then(() => { if (deve) toast("Cozinha cheia: pausamos novos pedidos por enquanto."); }).catch(() => {}).finally(() => { S.pausando = false; });
}
function ligar(uid) {
  desligar();
  S.firstOrders = true; S.produtos = []; S.pedidos = []; S.resgates = []; S.brindes = []; S.avals = [];
  S.unsubs.push(onSnapshot(query(collection(db, "avaliacoes"), where("rid", "==", uid)), (s) => {
    S.avals = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => tms(b.createdAt) - tms(a.createdAt));
    refresh();
  }, falhaLeitura));
  S.unsubs.push(onSnapshot(query(collection(db, "resgates"), where("rid", "==", uid)), (s) => {
    S.resgates = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => tms(b.createdAt) - tms(a.createdAt));
    refresh();
  }, falhaLeitura));
  S.unsubs.push(onSnapshot(collection(db, "restaurants", uid, "brindes"), (s) => {
    S.brindes = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (Number(a.pontos) || 0) - (Number(b.pontos) || 0));
    refresh();
  }, falhaLeitura));
  S.unsubs.push(onSnapshot(doc(db, "restaurants", uid), (s) => { if (s.exists()) { S.rest = s.data(); verificaPausa(); refresh(); } }, falhaLeitura));
  S.unsubs.push(onSnapshot(collection(db, "restaurants", uid, "produtos"), (s) => {
    S.produtos = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    refresh();
  }, falhaLeitura));
  S.unsubs.push(onSnapshot(query(collection(db, "retornos"), where("rid", "==", uid)), (s) => { S.retornos = s.docs.map((d) => ({ id: d.id, ...d.data() })); if (S.tab === "pedidos" && S.sub === "sumiram") refresh(true); }, () => {}));
  S.unsubs.push(onSnapshot(query(collection(db, "orders"), where("restaurantId", "==", uid)), (s) => {
    S.pedidos = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.status !== "aguardando-pix").sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
    if (!S.firstOrders) {
      let chegou = false;
      s.docChanges().forEach((c) => {
        const x = c.doc.data();
        if (c.type === "added" && x.status === "novo") chegou = true;
        // pedido pago por Pix: aparece quando o Fominhass confirma o pagamento
        if (c.type === "modified" && x.status === "novo" && x.pixConfirmadoEm && !(S.pixAvisados || (S.pixAvisados = new Set())).has(c.doc.id)) { S.pixAvisados.add(c.doc.id); chegou = true; }
      });
      if (chegou) alertaNovo();
    }
    S.firstOrders = false;
    alarme(); manterTela(); verificaPausa();
    refresh();
  }, falhaLeitura));
}
// A cada 20 s vê se algum pedido agendado chegou na hora de avisar a cozinha
setInterval(() => {
  if (!S.user || !S.pedidos) return;
  const av = S.agAvisados || (S.agAvisados = new Set());
  let chegou = false;
  S.pedidos.forEach((p) => { if (p.status === "novo" && Number(p.agendadoPara) > 0 && !futuro(p) && !av.has(p.id)) { av.add(p.id); if (Date.now() - (Number(p.agendadoPara) - antecAg() * 60000) < 6 * 3600000) chegou = true; } });
  if (chegou) alertaNovo();
  alarme(); refresh();
}, 20000);
document.addEventListener("input", (e) => {
  const k = e.target && e.target.dataset && e.target.dataset.rt; if (!k) return;
  const c = rtCfg(); c[k] = (k === "valor" || k === "minimo") ? e.target.value : Number(e.target.value);
});
document.addEventListener("change", (e) => { if (e.target && e.target.dataset && e.target.dataset.rt === "dias") refresh(true); });
function falhaLeitura(e) {
  console.error(e);
  toast("Não consegui carregar os dados. Verifique a internet e as regras do Firebase.");
}

onAuthStateChanged(auth, async (u) => {
  desligar();
  S.user = u; S.rest = null; S.needSetup = false; S.fatal = "";
  if (!u) { S.loading = false; S.tab = "pedidos"; render(); return; }
  S.loading = true; render();
  try {
    const ref = doc(db, "restaurants", u.uid);
    let snap = await getDoc(ref);
    if (!snap.exists() && S.pendingProfile) {
      await setDoc(ref, { ...S.pendingProfile, aberto: false, exclusivo: false, status: "pendente", createdAt: serverTimestamp() });
      S.pendingProfile = null;
      snap = await getDoc(ref);
    }
    if (!snap.exists()) { S.needSetup = true; S.loading = false; render(); return; }
    S.rest = snap.data();
    ligar(u.uid);
    S.loading = false; render();
  } catch (e) {
    console.error(e);
    S.fatal = "Não consegui abrir sua loja. Verifique a internet e se as regras do Firestore foram publicadas.";
    S.loading = false; render();
  }
});

// ---------- telas ----------
function render() {
  closeSheet();
  if (S.loading) { app.innerHTML = `<div class="center" style="align-items:center;color:var(--muted)">Carregando…</div>`; return; }
  if (S.fatal) { app.innerHTML = `<div class="center"><div class="err">${esc(S.fatal)}</div><button class="btn block" data-act="sair" style="margin-top:14px">Sair</button></div>`; return; }
  if (!S.user) return viewAuth();
  if (S.needSetup) return viewSetup();
  app.innerHTML = `<div id="hdr" style="position:sticky;top:0;z-index:5"></div><div id="content" class="page"></div><div id="nav"></div>`;
  refresh(true);
}

function refresh(tudo) {
  if (!S.user || !S.rest) return;
  const h = document.getElementById("hdr"); if (!h) return;
  h.innerHTML = viewHeader();
  document.getElementById("nav").innerHTML = viewNav();
  const c = document.getElementById("content");
  // Na tela de ajustes não redesenha sozinho, para não apagar o que você está digitando.
  if (tudo || S.tab !== "ajustes") c.innerHTML = S.tab === "pedidos" ? viewPedidos() : S.tab === "cardapio" ? viewCardapio() : S.tab === "avaliacoes" ? viewAvaliacoes() : viewAjustes(); if (S.tab === "ajustes") { pintaCats(); pintaBairros(); pintaPontos(); }
}

function viewHeader() {
  const aberta = !!S.rest.aberto;
  return `<div class="hdr">${LOGO}<div class="grow"><small>Painel do restaurante</small><b>${esc(S.rest.nome)}</b></div><span class="pill ${aberta ? "ok" : ""}">${aberta ? "Aberta" : "Fechada"}</span></div>`;
}
function viewNav() {
  const novos = S.pedidos.filter((p) => p.status === "novo" && !futuro(p)).length;
  const b = (k, nome) => `<button data-act="tab" data-tab="${k}" class="${S.tab === k ? "on" : ""}">${ICON[k]}${nome}${k === "pedidos" && novos ? `<span class="badge">${novos}</span>` : ""}</button>`;
  return `<nav class="nav">${b("pedidos", "Pedidos")}${b("cardapio", "Cardápio")}${b("avaliacoes", "Avaliações")}${b("ajustes", "Ajustes")}</nav>`;
}

// --- login / cadastro ---
function viewAuth() {
  const cad = S.authMode === "cadastro";
  app.innerHTML = `<div class="center">
    <div class="logo-big">${LOGO.replace('height="38"', 'height="52"')}<div><div class="brand" style="font-size:24px">Fominhass</div><div style="font-size:12px;color:var(--muted);font-weight:600">Parceiros · app do restaurante</div></div></div>
    <div class="tabs2"><button class="chip ${cad ? "" : "on"}" data-act="modo" data-modo="entrar">Entrar</button><button class="chip ${cad ? "on" : ""}" data-act="modo" data-modo="cadastro">Cadastrar meu restaurante</button></div>
    <form id="${cad ? "f-cadastro" : "f-entrar"}" autocomplete="on">
      ${cad ? `<label>Nome do restaurante</label><input class="inp" name="nome" required maxlength="60">
      <label>WhatsApp / telefone</label><input class="inp" name="telefone" type="tel" inputmode="tel" maxlength="20">
      <label>Taxa de entrega (R$)</label><input class="inp" name="taxa" inputmode="decimal" placeholder="Ex.: 5,00">` : ""}
      <label>E-mail</label><input class="inp" name="email" type="email" required autocomplete="email">
      <label>Senha</label><input class="inp" name="senha" type="password" required minlength="6" autocomplete="${cad ? "new-password" : "current-password"}" placeholder="Mínimo de 6 caracteres">
      ${cad ? `<label style="display:flex;gap:10px;align-items:flex-start;margin-top:16px;font-size:13px;font-weight:500;line-height:1.4"><input type="checkbox" name="aceite" value="1" required style="width:20px;height:20px;margin-top:1px;flex:none"><span>Li e aceito o <a href="termos.html" target="_blank" rel="noopener">Termo de Parceria</a> (comissão de 12% sobre os itens dos pedidos entregues).</span></label>` : ""}
      ${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
      <button class="btn coral block" style="margin-top:18px" type="submit">${cad ? "Criar minha conta" : "Entrar"}</button>
      ${cad ? "" : `<div style="text-align:center;margin-top:14px"><button type="button" class="link" data-act="esqueci">Esqueci minha senha</button></div>`}
    </form></div>`;
}
function viewSetup() {
  app.innerHTML = `<div class="center"><h1 class="brand" style="font-size:22px">Falta pouco</h1><p class="sub">Complete os dados do seu restaurante.</p>
    <form id="f-setup"><label>Nome do restaurante</label><input class="inp" name="nome" required maxlength="60">
    <label>WhatsApp / telefone</label><input class="inp" name="telefone" type="tel" inputmode="tel">
    <label>Taxa de entrega (R$)</label><input class="inp" name="taxa" inputmode="decimal" placeholder="Ex.: 5,00">
    ${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
    <button class="btn coral block" style="margin-top:18px" type="submit">Salvar</button></form>
    <button class="btn line block" data-act="sair" style="margin-top:12px">Sair</button></div>`;
}

// --- avaliações dos clientes ---
function viewAvaliacoes() {
  const L = S.avals, n = L.length;
  const media = (k) => (n ? L.reduce((t, a) => t + (Number(a.notas && a.notas[k]) || 0), 0) / n : 0);
  const geral = n ? (media("atendimento") + media("produto") + media("entrega")) / 3 : 0;
  const chip = (k, v) => `<span style="display:inline-block;background:${avCor(k, v)};color:#fff;font-weight:600;font-size:12px;padding:5px 10px;border-radius:999px;margin:4px 6px 0 0">${AV_OPCOES[k].titulo}: ${esc(v)}</span>`;
  const resumo = n ? `<div class="card" style="text-align:center;padding:18px"><div style="font-size:13px;color:var(--muted);font-weight:600">Nota geral</div>
      <div style="font-family:'Unbounded',sans-serif;font-weight:700;font-size:40px;margin:4px 0">★ ${geral.toFixed(1).replace(".", ",")}</div>
      <div style="font-size:13px;color:var(--muted)">${n} avaliaç${n === 1 ? "ão" : "ões"}</div>
      <div class="row" style="justify-content:space-around;margin-top:14px;gap:6px">${["atendimento", "produto", "entrega"].map((k) => `<div class="col" style="align-items:center"><b>${media(k).toFixed(1).replace(".", ",")}</b><span style="font-size:12px">${AV_OPCOES[k].titulo}</span></div>`).join("")}</div></div>` : "";
  return `<div class="title">avaliações</div>${resumo}
    ${n ? L.map((a) => `<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between"><b>${esc(a.clienteNome || "Cliente")}</b><span style="font-size:12px;color:var(--muted)">${ago(tms(a.createdAt))}</span></div>
      <div>${chip("atendimento", a.atendimento)}${chip("produto", a.produto)}${chip("entrega", a.entrega)}</div>
      ${a.mensagem ? `<div style="margin-top:10px;background:#FFF4E8;border-radius:14px;padding:12px"><div style="font-size:12px;font-weight:700;color:var(--coral-d);margin-bottom:4px">💬 Mensagem privada do cliente</div><div style="font-size:14px;line-height:1.45;white-space:pre-wrap">${esc(a.mensagem)}</div></div>` : ""}</div>`).join("") : `<div class="empty">Ainda não há avaliações.<br>Depois que um pedido for entregue, o cliente pode avaliar a loja.</div>`}`;
}

// --- resgates de pontos ---
function cardsResgates() {
  const pend = S.resgates.filter((x) => x.status === "pendente");
  if (!pend.length) return "";
  return pend.map((x) => {
    const peds = S.pedidos.filter((p) => p.clienteId === x.clienteId);
    const pt = calcPontos(peds, S.resgates.filter((y) => y.clienteId === x.clienteId), S.rest);
    return `<div class="card new"><div class="row"><b style="font-size:15px;font-weight:600">🎁 Resgate de pontos</b><span class="pill">${Number(x.pontos) || 0} pts</span></div>
      <div class="col" style="margin-top:6px"><b>${esc(x.clienteNome)}</b><span>${esc(x.clienteTelefone || "")} · ${ago(tms(x.createdAt))}</span><span>Brinde: <b style="color:var(--navy)">${esc(x.nome)}</b></span>
      ${pt.deficit > 0 ? `<span style="color:var(--coral-d);font-weight:600">⚠ O cliente não tem pontos suficientes. Recuse este resgate.</span>` : `<span>Envie o brinde junto no próximo pedido dele.</span>`}</div>
      <div class="acts"><button class="btn line" data-act="resgate" data-id="${esc(x.id)}" data-to="recusado">Recusar</button><button class="btn coral" data-act="resgate" data-id="${esc(x.id)}" data-to="entregue">Brinde entregue</button></div></div>`;
  }).join("");
}

// --- pedidos ---
function viewPedidos() {
  const r = S.rest;
  const agendados = S.pedidos.filter(futuro).sort((a, b) => Number(a.agendadoPara) - Number(b.agendadoPara));
  const agora = S.pedidos.filter((p) => ABERTOS.includes(p.status) && !futuro(p));
  const feitos = S.pedidos.filter((p) => !ABERTOS.includes(p.status)).slice(0, 30);
  const lista = S.sub === "agora" ? agora : S.sub === "agendados" ? agendados : feitos;
  const nSumidos = clientesSumidos().length;
  const pixPagos = S.pedidos.filter((p) => ehPix(p) && p.pixConfirmadoEm && p.status === "entregue");
  const pend = pixPagos.filter((p) => !p.repasseEm), pagos = pixPagos.filter((p) => p.repasseEm);
  const soma = (a) => a.reduce((t, p) => t + repasseDe(p), 0);
  const repasses = `<div class="card"><div class="row"><div class="col"><b>A receber do Fominhass</b><span>${pend.length} pedido(s) pagos por Pix já entregues</span></div><b style="font-size:20px">${money(soma(pend))}</b></div>
    <p class="sub" style="margin:8px 0 0;font-size:12px;line-height:1.4">O Fominhass faz o Pix para a chave cadastrada em Ajustes. Já recebido: ${money(soma(pagos))}.</p>${S.rest && S.rest.chavePix ? "" : `<p class="sub" style="margin:8px 0 0;font-size:13px;color:var(--coral-d);font-weight:600">Cadastre a sua chave Pix em Ajustes para receber os repasses.</p>`}</div>
    ${[...pend, ...pagos].slice(0, 40).map((p) => `<div class="card"><div class="row"><b style="font-size:15px;font-weight:600">Pedido #${esc(p.id.slice(-5).toUpperCase())}</b><span class="pill ${p.repasseEm ? "ok" : "coral"}">${p.repasseEm ? "Pago" : "Pendente"}</span></div><div class="row" style="margin-top:6px"><span class="itens" style="margin:0">${esc(p.clienteNome || "")} · ${ago(millis(p.createdAt))}</span><b>${money(repasseDe(p))}</b></div></div>`).join("")}`;
  return `
  <div class="title">pedidos</div>
  ${cardsResgates()}
  ${avisosCard()}
  ${r.status === "suspenso" ? `<div class="card sand"><div class="col"><b>Loja suspensa pelo Fominhass</b><span>Os clientes não veem a sua loja no momento. Fale com o Fominhass para saber o motivo.</span></div></div>` : r.status !== "ativo" ? `<div class="card sand"><div class="col"><b>Aguardando aprovação do Fominhass</b><span>Você já pode montar o cardápio. Os clientes só veem a sua loja depois da aprovação.</span></div></div>` : ""}
  ${r.pausado && r.aberto ? `<div class="card sand"><div class="col"><b>⏸ Pausa automática ligada</b><span>Você tem ${emAndamento()} pedidos em andamento (limite ${Number(r.limitePedidos) || 0}). Os clientes veem "muito movimentada" e não conseguem pedir. Volta sozinho quando você despachar alguns.</span></div><button class="btn line block" style="margin-top:10px" data-act="sobrepor">Continuar recebendo mesmo assim</button></div>` : ""}
  <div class="card"><div class="row"><div class="col"><b>Loja aberta</b><span>${r.aberto ? "Recebendo pedidos" : "Fechada: clientes não conseguem pedir"}</span></div><button class="toggle ${r.aberto ? "on" : ""}" data-act="aberto" aria-label="Abrir ou fechar a loja"></button></div></div>
  <div class="tabs2"><button class="chip ${S.sub === "agora" ? "on" : ""}" data-act="sub" data-sub="agora">Agora (${agora.length})</button>${r.agendamento === true || agendados.length ? `<button class="chip ${S.sub === "agendados" ? "on" : ""}" data-act="sub" data-sub="agendados">📅 Agendados (${agendados.length})</button>` : ""}<button class="chip ${S.sub === "feitos" ? "on" : ""}" data-act="sub" data-sub="feitos">Concluídos</button><button class="chip ${S.sub === "repasses" ? "on" : ""}" data-act="sub" data-sub="repasses">Repasses</button><button class="chip ${S.sub === "sumiram" ? "on" : ""}" data-act="sub" data-sub="sumiram">💌 Sumiram (${nSumidos})</button></div>
  ${S.sub === "repasses" ? repasses : S.sub === "sumiram" ? viewSumiram() : lista.length ? lista.map(cardPedido).join("") : `<div class="empty">${S.sub === "agora" ? "Nenhum pedido no momento.<br>Quando chegar, você ouve um aviso aqui." : S.sub === "agendados" ? "Nenhum pedido agendado.<br>Eles aparecem aqui e tocam o alarme perto da hora." : "Nada por aqui ainda."}</div>`}`;
}
function cardPedido(p) {
  const [nome, cor] = STATUS[p.status] || [p.status, ""];
  const pct = p.comissaoPct ?? taxaPct();
  const itens = Number(p.subtotal) || 0;
  const comissao = Math.round(itens * pct) / 100;
  const entrega = Number(p.taxaEntrega) || 0;
  const recebe = itens - comissao + entrega;
  const lista = (p.itens || []).map((i) => `${esc(i.qtd)}x ${esc(i.nome)}`).join("<br>");
  let acoes = "";
  const fut = futuro(p);
  if (fut) acoes = `<div class="acts"><button class="btn line" data-act="status" data-id="${esc(p.id)}" data-to="recusado">Recusar</button></div>`;
  else if (p.status === "novo") acoes = `<div class="acts"><button class="btn line" data-act="status" data-id="${esc(p.id)}" data-to="recusado">Recusar</button><button class="btn coral" data-act="status" data-id="${esc(p.id)}" data-to="preparo">Aceitar pedido</button></div>`;
  else if (p.status === "preparo") acoes = `<div class="acts"><button class="btn" data-act="status" data-id="${esc(p.id)}" data-to="pronto">Marcar como pronto</button></div>`;
  else if (p.status === "pronto") acoes = `<div class="acts"><button class="btn" data-act="status" data-id="${esc(p.id)}" data-to="saiu">Saiu para entrega</button></div>`;
  else if (p.status === "saiu") acoes = `<div class="acts"><button class="btn coral" data-act="status" data-id="${esc(p.id)}" data-to="entregue">Marcar como entregue</button></div>`;
  return `<div class="card ${p.status === "novo" && !fut ? "new" : ""}">
    <div class="row"><b style="font-size:15px;font-weight:600">Pedido #${esc(p.id.slice(-5).toUpperCase())}</b><span class="pill ${cor}">${nome}</span></div>
    ${p.agendadoPara && ["novo", "preparo"].includes(p.status) ? `<div class="itens" style="margin:6px 0 0"><b style="color:var(--coral-d)">📅 Agendado para ${esc(quandoTxt(Number(p.agendadoPara)))}</b>${fut ? `<br>O alarme toca ${antecAg()} min antes.` : `<br>Prepare para a hora marcada.`}</div>` : ""}
    <div class="col" style="margin-top:6px"><b>${esc(p.clienteNome)}</b><span>${esc(p.clienteTelefone || "")} · ${ago(millis(p.createdAt))}</span><span>${esc(p.endereco || "")}${p.bairro ? " · bairro " + esc(p.bairro) : ""}</span></div>
    <div class="itens">${lista}${Array.isArray(p.brindes) && p.brindes.length ? `<br><b style="color:var(--coral-d)">🎁 Brinde de pontos: ${p.brindes.map((b) => esc(b.nome)).join(", ")}</b>` : ""}${p.cupom ? `<br><b style="color:#1D7A44">🎟 Cupom de boas-vindas: cliente teve ${money(p.cupom.valor)} de desconto (R$ ${(Number(p.cupom.loja) || 0).toFixed(2).replace(".", ",")} sai da sua loja)</b>` : ""}${p.retorno ? `<br><b style="color:#1D7A44">🎁 Cupom de retorno: cliente teve ${money(p.retorno.valor)} de desconto (sai da sua loja)</b>` : ""}${p.indicacao ? `<br><b style="color:#1D7A44">🤝 Desconto de indicação: ${money(p.indicacao.valor)} (pago pelo Fominhass, não sai da sua loja)</b>` : ""}${p.obs ? `<br><i>Obs.: ${esc(p.obs)}</i>` : ""}</div>
    ${ehPix(p)
      ? `<div class="itens">Pagamento: <b style="color:#1D7A44">Pix já pago ao Fominhass ✓</b><br><b>Não cobre nada do cliente.</b> O Fominhass repassa o valor para você.</div>
    <div class="calc">
      <div class="r"><span>Valor dos itens</span><span>${money(itens)}</span></div>
      <div class="r m"><span>Comissão do Fominhass (${pct}%)</span><span>− ${money(comissao)}</span></div>
      <div class="r m"><span>Entrega</span><span>+ ${money(entrega)}</span></div>
      ${p.retorno ? `<div class="r m"><span>Cupom de retorno (sua parte)</span><span>− ${money(Number(p.retorno.loja) || 0)}</span></div>` : ""}
      ${p.cupom ? `<div class="r m"><span>Cupom (sua parte)</span><span>− ${money(Number(p.cupom.loja) || 0)}</span></div>` : ""}
      <div class="r t"><span>O Fominhass repassa</span><span>${money(repasseDe(p))}</span></div>
      ${p.status === "entregue" ? `<div class="r m"><span>Repasse</span><span>${p.repasseEm ? "✓ Pago" : "Pendente"}</span></div>` : ""}
    </div>`
      : `<div class="itens">Pagamento: <b style="color:var(--navy)">${esc(p.pagamento || "—")}</b></div>
    <div class="calc">
      <div class="r"><span>Valor dos itens</span><span>${money(itens)}</span></div>
      <div class="r m"><span>Comissão do Fominhass (${pct}%)</span><span>− ${money(comissao)}</span></div>
      <div class="r m"><span>Entrega (fica com você)</span><span>+ ${money(entrega)}</span></div>
      <div class="r t"><span>Você recebe</span><span>${money(recebe)}</span></div>
    </div>`}${acoes}</div>`;
}

// --- cardápio ---
function viewCardapio() {
  const grupos = {};
  S.produtos.forEach((p) => { const k = normC(p.combo ? "Combos" : (p.categoria || "Outros")); (grupos[k] = grupos[k] || []).push(p); });
  const cats = [...(grupos["combos"] ? ["Combos"] : []), ...catsOrdenadas(S.produtos.filter((x) => !x.combo))];
  return `<div class="title">cardápio</div><p class="sub">Acabou um item? Toque no botão ao lado dele e ele some do app do cliente.</p>
  ${cats.map((c) => `<div class="cat">${esc(c)}</div>${(grupos[normC(c)] || []).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR")).map(cardProduto).join("")}`).join("")}
  ${S.produtos.length ? "" : `<div class="empty">Seu cardápio está vazio.<br>Adicione o primeiro item.</div>`}
  ${S.produtos.some((p) => p.disponivel === false) ? `<button class="btn line block" style="margin-top:12px" data-act="liberar-todos">✅ Liberar todos os esgotados</button>` : ""}
  <button class="btn dashed" data-act="novo-item">+ Adicionar item</button>
  <button class="btn dashed" data-act="novo-combo">🔥 Criar combo em promoção</button>`;
}
function cardProduto(p) {
  const on = p.disponivel !== false;
  return `<div class="card item ${on ? "" : "off"}" style="padding:10px 12px">
    <div class="thumb" style="overflow:hidden">${fotoHtml(p.foto, 48)}</div>
    <button class="col" style="flex:1;text-align:left;min-width:0" data-act="editar-item" data-id="${esc(p.id)}"><b>${p.combo ? "🔥 Combo · " : ""}${esc(p.nome)}</b><span>${money(p.preco)} · ${on ? "Disponível" : "<b style='color:var(--navy)'>Esgotado hoje</b>"}</span></button>
    <button class="toggle ${on ? "on" : ""}" data-act="disp" data-id="${esc(p.id)}" aria-label="Disponível ou esgotado"></button></div>`;
}
// --- fotos dos itens (ficam guardadas dentro do próprio item, já reduzidas) ---
const fotoOk = (s) => typeof s === "string" && s.startsWith("data:image/");
const fotoHtml = (s, tam) => fotoOk(s)
  ? `<img src="${esc(s)}" alt="" style="width:${tam}px;height:${tam}px;object-fit:cover;display:block">`
  : "🍽️";
function previewFoto() {
  const el = document.getElementById("foto-prev");
  if (el) el.innerHTML = fotoHtml(S.foto, 72);
  const rm = document.getElementById("foto-rm");
  if (rm) rm.style.display = fotoOk(S.foto) ? "" : "none";
}
function reduzirFoto(file, max = 700, lim = 140000) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.8, out = c.toDataURL("image/jpeg", q);
      while (out.length > lim && q > 0.4) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
      ok(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error("imagem")); };
    img.src = url;
  });
}
document.addEventListener("change", async (e) => {
  if (e.target.id !== "foto-in" || !e.target.files || !e.target.files[0]) return;
  try { S.foto = await reduzirFoto(e.target.files[0]); previewFoto(); }
  catch (er) { toast("Não consegui usar essa foto. Tente outra."); }
  e.target.value = "";
});

// --- logo da loja (guardada reduzida no próprio documento da loja) ---
const logoHtml = (s) => fotoOk(s) ? `<img src="${esc(s)}" alt="" style="width:72px;height:72px;object-fit:cover;display:block">` : `<span style="font-size:28px;font-weight:700;color:var(--coral-d)">${esc(String((S.rest && S.rest.nome) || "?").trim().charAt(0).toUpperCase())}</span>`;
function previewLogo() {
  const el = document.getElementById("logo-prev");
  if (el) el.innerHTML = logoHtml(S.rest && S.rest.logo);
  const rm = document.getElementById("logo-rm");
  if (rm) rm.style.display = S.rest && fotoOk(S.rest.logo) ? "" : "none";
}
document.addEventListener("change", async (e) => {
  if (e.target.id !== "logo-in" || !e.target.files || !e.target.files[0]) return;
  try {
    const out = await reduzirFoto(e.target.files[0], 300, 50000);
    await updateDoc(doc(db, "restaurants", S.user.uid), { logo: out });
    S.rest.logo = out; previewLogo(); toast("Logo salva.");
  } catch (er) { toast("Não consegui salvar a logo. Tente outra foto."); }
  e.target.value = "";
});

// --- combos (aparecem só dentro da loja, para o cliente que entra para comprar) ---
// --- programa de pontos (dono) ---
function pintaPontos() {
  const box = document.getElementById("pontos-box"); if (!box) return;
  const r = S.rest, ativo = r.pontosAtivo === true, enc = r.pontosEncerrado === true;
  const dt = (t) => new Date(tms(t)).toLocaleDateString("pt-BR");
  const status = !ativo
    ? `<div class="col"><b>Programa desligado</b><span>O cliente ganha 1 ponto a cada R$ 1 em itens e troca por brindes que você cadastra abaixo (a partir de ${MIN_PONTOS} pontos). Os pontos valem só na sua loja e expiram 90 dias depois de cada pedido. Depois de ativado, não dá para desfazer: só encerrar.</span></div><button type="button" class="btn coral block" style="margin-top:10px" data-act="pontos-ativar">Ativar programa de pontos</button>`
    : enc
      ? `<div class="col"><b>Programa encerrado em ${dt(r.pontosEncerradoEm)}</b><span>Não gera pontos novos. Os clientes ainda podem trocar os pontos que já têm até vencerem, por isso mantenha pelo menos um brinde.</span></div>`
      : `<div class="col"><b>Programa ativo desde ${dt(r.pontosDesde)}</b><span>Os pontos são dados quando você marca o pedido como entregue.</span></div><button type="button" class="btn line block" style="margin-top:10px;color:var(--coral-d)" data-act="pontos-encerrar">Encerrar programa (para de dar pontos novos)</button>`;
  box.innerHTML = `<div class="card">${status}</div>
    <div class="cat" style="margin-top:10px">Brindes que o cliente pode trocar</div>
    ${S.brindes.length ? S.brindes.map((b) => `<div class="card" style="padding:8px 10px;margin-top:6px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div class="col" style="min-width:0;flex:1"><b>${esc(b.nome)}</b><span>${Number(b.pontos) || 0} pontos</span></div><button type="button" class="btn line sm" data-act="brinde-del" data-id="${esc(b.id)}" style="color:var(--coral-d)" aria-label="Remover">✕</button></div></div>`).join("") : `<div class="empty" style="padding:10px">Nenhum brinde ainda.</div>`}
    <div class="row" style="gap:8px;margin-top:8px">
      <input class="inp" id="brinde-nome" maxlength="50" placeholder="Brinde. Ex.: Coca-cola 1L" style="flex:1">
      <input class="inp" id="brinde-pts" type="number" min="${MIN_PONTOS}" inputmode="numeric" placeholder="Pontos" style="width:96px;flex:none">
    </div>
    <button type="button" class="btn line block" style="margin-top:8px" data-act="brinde-add">Adicionar brinde</button>`;
}

// --- categorias do cardápio (o dono escolhe os nomes e a ordem) ---
const CATS_PADRAO = ["Hambúrgueres", "Porções", "Sobremesas", "Bebidas"];
const normC = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const catsAtuais = () => (S.rest && Array.isArray(S.rest.categorias) && S.rest.categorias.length ? [...S.rest.categorias] : [...CATS_PADRAO]);
function catsOrdenadas(prods) {
  const pres = new Map();
  prods.forEach((p) => { const k = normC(p.categoria || "Outros"); if (!pres.has(k)) pres.set(k, p.categoria || "Outros"); });
  const out = [];
  catsAtuais().forEach((n) => { const k = normC(n); if (pres.has(k)) { out.push(n); pres.delete(k); } });
  [...pres.values()].sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((n) => out.push(n));
  return out;
}
function pintaCats() {
  const box = document.getElementById("cats-box"); if (!box) return;
  const l = catsAtuais();
  box.innerHTML = l.map((c, i) => `<div class="card" style="padding:8px 10px;margin-bottom:6px"><div class="row" style="justify-content:space-between;align-items:center;gap:6px">
    <b style="flex:1;min-width:0">${esc(c)}</b>
    <button type="button" class="btn line sm" data-act="cat-up" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
    <button type="button" class="btn line sm" data-act="cat-down" data-i="${i}" ${i === l.length - 1 ? "disabled" : ""} aria-label="Descer">↓</button>
    <button type="button" class="btn line sm" data-act="cat-ren" data-i="${i}" aria-label="Renomear">✎</button>
    <button type="button" class="btn line sm" data-act="cat-del" data-i="${i}" aria-label="Remover" style="color:var(--coral-d)">✕</button></div></div>`).join("");
}
async function salvaCats(lista) {
  try { await updateDoc(doc(db, "restaurants", S.user.uid), { categorias: lista }); S.rest.categorias = lista; pintaCats(); return true; }
  catch (er) { toast("Não consegui salvar as categorias."); return false; }
}
// --- chamar de volta quem sumiu ---
const RT_APP = "https://dock2a.github.io/Pede-Ja-cliente/";
const rtCfg = () => (S.rt = S.rt || { dias: 30, valor: 8, validade: 7, minimo: 25 });
function clientesSumidos() {
  const lim = Date.now() - (Number(rtCfg().dias) || 30) * 86400000, m = new Map();
  S.pedidos.filter((p) => p.status !== "recusado" && p.clienteId).forEach((p) => {
    const t = millis(p.createdAt), x = m.get(p.clienteId) || { id: p.clienteId, nome: p.clienteNome, tel: p.clienteTelefone, ultimo: 0, n: 0 };
    x.n++; if (t >= x.ultimo) { x.ultimo = t; x.nome = p.clienteNome || x.nome; x.tel = p.clienteTelefone || x.tel; } m.set(p.clienteId, x);
  });
  return [...m.values()].filter((x) => x.ultimo < lim).sort((a, b) => b.n - a.n || a.ultimo - b.ultimo);
}
const retornoDo = (cid) => (S.retornos || []).find((x) => x.cid === cid) || null;
const dataBr = (ms) => new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const zapLink = (x, rt) => {
  let t = String(x.tel || "").replace(/\D/g, ""); if (t.length < 10) return "";
  if (t.length <= 11) t = "55" + t;
  const msg = `Oi, ${String(x.nome || "").split(" ")[0]}! Sentimos sua falta na ${S.rest.nome} 🍔 Te demos R$ ${Number(rt.valor).toFixed(2).replace(".", ",")} de desconto no seu próximo pedido pelo Fominhass (pedido mínimo de R$ ${Number(rt.minimo).toFixed(0)}), válido até ${dataBr(rt.expiraEm)}. O desconto entra sozinho na sacola: ${RT_APP}`;
  return `https://wa.me/${t}?text=${encodeURIComponent(msg)}`;
};
function viewSumiram() {
  const c = rtCfg(), lista = clientesSumidos();
  const opt = (v, a, suf) => `<option value="${v}" ${Number(a) === v ? "selected" : ""}>${v}${suf}</option>`;
  return `<div class="card"><b>💌 Chamar de volta quem sumiu</b>
    <p class="sub" style="margin:6px 0 10px;font-size:13px;line-height:1.4">Mande um cupom para quem já pediu na sua loja e não volta há um tempo. O desconto sai da sua loja e entra sozinho na sacola do cliente. Você avisa pelo WhatsApp com um toque.</p>
    <div class="row" style="gap:8px"><div class="col" style="flex:1"><span class="sub" style="font-size:12px">Sem pedir há</span><select class="inp" data-rt="dias">${[15, 30, 45, 60, 90].map((v) => opt(v, c.dias, " dias")).join("")}</select></div>
    <div class="col" style="flex:1"><span class="sub" style="font-size:12px">Desconto (R$)</span><input class="inp" data-rt="valor" inputmode="decimal" maxlength="5" value="${String(c.valor).replace(".", ",")}"></div></div>
    <div class="row" style="gap:8px;margin-top:8px"><div class="col" style="flex:1"><span class="sub" style="font-size:12px">Vale por</span><select class="inp" data-rt="validade">${[3, 7, 15].map((v) => opt(v, c.validade, " dias")).join("")}</select></div>
    <div class="col" style="flex:1"><span class="sub" style="font-size:12px">Pedido mínimo (R$)</span><input class="inp" data-rt="minimo" inputmode="decimal" maxlength="5" value="${String(c.minimo).replace(".", ",")}"></div></div>
  </div>
  ${lista.length ? lista.map((x) => { const rt = retornoDo(x.id), ativo = rt && rt.usado !== true && Number(rt.expiraEm) > Date.now(), usado = rt && rt.usado === true; const dias = Math.floor((Date.now() - x.ultimo) / 86400000);
    return `<div class="card"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div class="col" style="min-width:0"><b>${esc(x.nome || "Cliente")}</b><span class="sub" style="font-size:12px">${x.n} pedido(s) · último há ${dias} dias</span></div>
      ${ativo ? `<span class="pill ok">Cupom até ${dataBr(Number(rt.expiraEm))}</span>` : usado ? `<span class="pill">Cupom usado ✓</span>` : ""}</div>
      <div class="acts" style="margin-top:8px">${ativo ? (zapLink(x, rt) ? `<a class="btn line" target="_blank" rel="noopener" href="${esc(zapLink(x, rt))}">Avisar no WhatsApp</a>` : `<span class="sub" style="font-size:12px">Sem telefone para avisar.</span>`) : `<button class="btn coral" data-act="rt-enviar" data-c="${esc(x.id)}">Mandar cupom e avisar</button>`}</div></div>`; }).join("")
  : `<div class="empty">Nenhum cliente sumido por enquanto.<br>Quando alguém ficar ${Number(c.dias)} dias sem pedir, aparece aqui.</div>`}`;
}
// --- frete por bairro ---
const bairrosAtuais = () => (Array.isArray(S.rest && S.rest.fretePorBairro) ? S.rest.fretePorBairro.map((x) => ({ b: String(x.b), v: Number(x.v) || 0 })) : []);
function pintaBairros() {
  const box = document.getElementById("bairros-box"); if (!box) return;
  const l = bairrosAtuais();
  box.innerHTML = l.map((x, i) => `<div class="card" style="padding:8px 10px;margin-bottom:6px"><div class="row" style="justify-content:space-between;align-items:center;gap:6px">
    <b style="flex:1;min-width:0">${esc(x.b)}</b><span>${x.v ? money(x.v) : "Grátis"}</span>
    <button type="button" class="btn line sm" data-act="bairro-ed" data-i="${i}" aria-label="Mudar valor">✎</button>
    <button type="button" class="btn line sm" data-act="bairro-del" data-i="${i}" aria-label="Remover" style="color:var(--coral-d)">✕</button></div></div>`).join("");
}
async function salvaBairros(lista) {
  try { await updateDoc(doc(db, "restaurants", S.user.uid), { fretePorBairro: lista }); S.rest.fretePorBairro = lista; pintaBairros(); return true; }
  catch (er) { toast("Não consegui salvar os bairros."); return false; }
}
// --- capa da loja ---
const capaHtml = (s) => fotoOk(s) ? `<img src="${esc(s)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : `<span style="color:var(--muted);font-size:13px">Sem capa</span>`;
function previewCapa() {
  const el = document.getElementById("capa-prev"); if (el) el.innerHTML = capaHtml(S.rest && S.rest.capa);
  const rm = document.getElementById("capa-rm"); if (rm) rm.style.display = S.rest && fotoOk(S.rest.capa) ? "" : "none";
}
document.addEventListener("change", async (e) => {
  if (e.target.id !== "capa-in" || !e.target.files || !e.target.files[0]) return;
  try {
    const out = await reduzirFoto(e.target.files[0], 900, 120000);
    await updateDoc(doc(db, "restaurants", S.user.uid), { capa: out });
    S.rest.capa = out; previewCapa(); toast("Capa salva.");
  } catch (er) { toast("Não consegui salvar a capa. Tente outra foto."); }
  e.target.value = "";
});

function abrirCombo(p) {
  S.editando = p ? p.id : null;
  S.foto = p && fotoOk(p.foto) ? p.foto : "";
  const itens = S.produtos.filter((x) => !x.combo).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  const qtdDe = (id) => { const i = p && Array.isArray(p.itens) ? p.itens.find((x) => x.produtoId === id) : null; return i ? Number(i.qtd) || 0 : 0; };
  document.getElementById("sheet-root").innerHTML = `<div class="sheet-bg" data-act="fechar-bg"><div class="sheet" role="dialog">
    <h2 class="brand" style="font-size:18px">${p ? "Editar combo" : "Novo combo"}</h2>
    <form id="f-combo">
      <label>Nome do combo</label><input class="inp" name="nome" required maxlength="60" placeholder="Ex.: Combo Casal" value="${esc(p?.nome)}">
      <label>Escolha os produtos do combo e a quantidade de cada um</label>
      ${itens.length ? itens.map((x) => `<div class="card" style="padding:10px 12px;margin-bottom:6px"><div class="row" style="justify-content:space-between;align-items:center;gap:10px">
        <div class="col" style="min-width:0"><b>${esc(x.nome)}</b><span>${money(x.preco)}</span></div>
        <input class="inp" name="q_${esc(x.id)}" type="number" min="0" max="20" inputmode="numeric" value="${qtdDe(x.id)}" style="width:72px;text-align:center;flex:none"></div></div>`).join("") : `<div class="empty">Adicione itens ao cardápio primeiro.</div>`}
      <label>Preço do combo (R$)</label><input class="inp" name="preco" required inputmode="decimal" placeholder="Ex.: 59,90" value="${p ? (Number(p.preco) || 0).toFixed(2).replace(".", ",") : ""}">
      <label>Foto do combo (opcional)</label>
      <div style="display:flex;align-items:center;gap:14px">
        <div id="foto-prev" class="thumb" style="width:72px;height:72px;overflow:hidden">${fotoHtml(S.foto, 72)}</div>
        <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">
          <label class="btn line sm" style="margin:0;color:var(--navy);display:inline-flex;font-size:12px">Escolher foto<input type="file" id="foto-in" accept="image/*" hidden></label>
          <button type="button" id="foto-rm" class="link" data-act="tirar-foto" style="${fotoOk(S.foto) ? "" : "display:none"}">Remover foto</button>
        </div>
      </div>
      <div class="acts" style="margin-top:18px"><button type="button" class="btn line" data-act="fechar">Cancelar</button><button type="submit" class="btn coral">Salvar combo</button></div>
      ${p ? `<button type="button" class="btn line block" style="margin-top:10px;color:var(--coral-d)" data-act="apagar-item">Excluir combo</button>` : ""}
    </form></div></div>`;
}

function abrirItem(p) {
  S.editando = p ? p.id : null;
  S.foto = p && fotoOk(p.foto) ? p.foto : "";
  const cats = [...new Set(S.produtos.map((x) => x.categoria).filter(Boolean))];
  const sug = [...catsAtuais(), ...cats];
  document.getElementById("sheet-root").innerHTML = `<div class="sheet-bg" data-act="fechar-bg"><div class="sheet" role="dialog">
    <h2 class="brand" style="font-size:18px">${p ? "Editar item" : "Novo item"}</h2>
    <form id="f-item">
      <label>Foto do item (opcional)</label>
      <div style="display:flex;align-items:center;gap:14px">
        <div id="foto-prev" class="thumb" style="width:72px;height:72px;overflow:hidden">${fotoHtml(S.foto, 72)}</div>
        <div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start">
          <label class="btn line sm" style="margin:0;color:var(--navy);display:inline-flex;font-size:12px">Escolher foto<input type="file" id="foto-in" accept="image/*" hidden></label>
          <button type="button" id="foto-rm" class="link" data-act="tirar-foto" style="${fotoOk(S.foto) ? "" : "display:none"}">Remover foto</button>
        </div>
      </div>
      <label>Nome</label><input class="inp" name="nome" required maxlength="80" value="${esc(p?.nome)}">
      <label>Descrição (opcional)</label><textarea class="inp" name="descricao" maxlength="240">${esc(p?.descricao)}</textarea>
      <label>Preço (R$)</label><input class="inp" name="preco" required inputmode="decimal" placeholder="Ex.: 29,90" value="${p ? (Number(p.preco) || 0).toFixed(2).replace(".", ",") : ""}">
      <label>Categoria</label><input class="inp" name="categoria" required list="cats" maxlength="40" value="${esc(p?.categoria)}"><datalist id="cats">${[...new Set(sug)].map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <div class="acts" style="margin-top:18px"><button type="button" class="btn line" data-act="fechar">Cancelar</button><button type="submit" class="btn coral">Salvar</button></div>
      ${p ? `<button type="button" class="btn line block" style="margin-top:10px;color:var(--coral-d)" data-act="apagar-item">Excluir item</button>` : ""}
    </form></div></div>`;
}
function closeSheet() { const r = document.getElementById("sheet-root"); if (r) r.innerHTML = ""; S.editando = null; }

// --- ajustes ---
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
function horariosHtml(r) {
  const h = Array.isArray(r.horarios) && r.horarios.length === 7 ? r.horarios : [];
  return [1, 2, 3, 4, 5, 6, 0].map((d) => { const x = h[d] || {}; return `<div class="card" style="padding:8px 12px;margin-bottom:6px">
    <label style="display:flex;align-items:center;gap:8px;margin:0 0 6px;font-weight:600"><input type="checkbox" class="hor-on" data-d="${d}" ${x.on ? "checked" : ""}>${DIAS[d]}</label>
    <div class="row" style="align-items:center;gap:8px"><input class="inp hor-de" data-d="${d}" type="time" value="${esc(x.de || "18:00")}" style="flex:1;min-width:0;padding-left:10px;padding-right:6px"><span>às</span><input class="inp hor-ate" data-d="${d}" type="time" value="${esc(x.ate || "23:00")}" style="flex:1;min-width:0;padding-left:10px;padding-right:6px"></div></div>`; }).join("");
}
const horariosLidos = () => Array.from({ length: 7 }, (_, d) => ({ on: !!document.querySelector(`.hor-on[data-d="${d}"]`)?.checked, de: document.querySelector(`.hor-de[data-d="${d}"]`)?.value || "18:00", ate: document.querySelector(`.hor-ate[data-d="${d}"]`)?.value || "23:00" }));
function viewAjustes() {
  const r = S.rest;
  return `<div class="title">ajustes</div>
  <div class="card"><div class="col"><b>Plano com o Fominhass</b><span>Comissão de 12% sobre os itens · ${r.status === "ativo" ? "Loja aprovada" : r.status === "suspenso" ? "Loja suspensa" : "Aguardando aprovação"}</span></div></div>
  <label>Logo da loja</label>
  <div class="row" style="gap:14px;align-items:center;margin-bottom:6px">
    <div id="logo-prev" class="thumb" style="width:72px;height:72px;overflow:hidden;display:flex;align-items:center;justify-content:center">${logoHtml(r.logo)}</div>
    <div>
      <label class="btn line sm" style="margin:0;color:var(--navy);display:inline-flex;font-size:12px">Escolher logo<input type="file" id="logo-in" accept="image/*" hidden></label>
      <button type="button" id="logo-rm" class="link" data-act="tirar-logo" style="${fotoOk(r.logo) ? "" : "display:none"}">Remover logo</button>
    </div>
  </div>
  <label>Pedidos agendados</label>
  <div class="card" style="margin-bottom:6px">
    <div class="row" style="justify-content:space-between;align-items:center;gap:10px">
      <div class="col"><b>Aceitar pedidos agendados</b><span>O cliente escolhe o dia e a hora. O alarme toca perto da hora.</span></div>
      <button type="button" id="ag-btn" class="btn sm ${r.agendamento === true ? "coral" : "line"}" data-act="agenda-toggle">${r.agendamento === true ? "Ligado" : "Desligado"}</button>
    </div>
  </div>
  <label>Horário de funcionamento por dia (usado nos pedidos agendados)</label>
  <p class="sub" style="margin:0 0 8px;font-size:12px;line-height:1.4">O cliente só consegue agendar dentro destes horários. Marque os dias em que a loja abre. Se fechar depois da meia-noite, é só colocar a hora (ex.: 18:00 às 01:00).</p>
  <div id="hor-box">${horariosHtml(r)}</div>
  <div class="row" style="gap:8px;margin:6px 0 10px"><button type="button" class="btn line sm" style="flex:1" data-act="hor-copiar">Copiar a segunda para todos</button><button type="button" class="btn coral sm" style="flex:1" data-act="hor-salvar">Salvar horários</button></div>
  <label>Frete</label>
  <div class="card" style="margin-bottom:6px">
    <div class="row" style="justify-content:space-between;align-items:center;gap:10px">
      <div class="col"><b>Frete grátis hoje</b><span>Aparece no filtro "Frete grátis" do cliente</span></div>
      <button type="button" id="fg-btn" class="btn sm ${r.freteGratis === true ? "coral" : "line"}" data-act="frete-gratis">${r.freteGratis === true ? "Ligado" : "Desligado"}</button>
    </div>
  </div>
  <label>Cupom de boas-vindas</label>
  <div class="card" style="margin-bottom:6px">
    <div class="row" style="justify-content:space-between;align-items:center;gap:10px">
      <div class="col"><b>R$ 10 no 1º pedido do cliente</b><span>Pedido mínimo de R$ 25 em itens. R$ 5 saem da sua loja e R$ 5 o Fominhass cobre. Seu selo 🎟 aparece para quem ainda não pediu no app.</span></div>
      <button type="button" id="cp-btn" class="btn sm ${r.cupomBoasVindas === true ? "coral" : "line"}" data-act="cupom-bv">${r.cupomBoasVindas === true ? "Ligado" : "Desligado"}</button>
    </div>
  </div>
  <label>Capa da loja</label>
  <div class="row" style="gap:14px;align-items:center;margin-bottom:6px">
    <div id="capa-prev" class="thumb" style="width:150px;height:84px;overflow:hidden;display:flex;align-items:center;justify-content:center">${capaHtml(r.capa)}</div>
    <div>
      <label class="btn line sm" style="margin:0;color:var(--navy);display:inline-flex;font-size:12px">Escolher capa<input type="file" id="capa-in" accept="image/*" hidden></label>
      <button type="button" id="capa-rm" class="link" data-act="tirar-capa" style="${fotoOk(r.capa) ? "" : "display:none"}">Remover capa</button>
    </div>
  </div>
  <label>Programa de pontos</label>
  <div id="pontos-box"></div>
  <label>Categorias do cardápio (na ordem em que o cliente vê)</label>
  <div id="cats-box"></div>
  <div class="row" style="gap:8px;margin-bottom:6px">
    <input class="inp" id="cat-novo" maxlength="30" placeholder="Nova categoria. Ex.: Pizzas" style="flex:1">
    <button type="button" class="btn coral sm" data-act="cat-add">Adicionar</button>
  </div>
  <label>Frete por bairro — quem entrega é a sua loja</label>
  <p class="sub" style="margin:0 0 8px;font-size:12px;line-height:1.4">Cadastre os bairros que a sua loja atende, com o valor do frete de cada um (0 = grátis). O cliente escolhe o bairro na sacola. Se você não cadastrar nenhum, vale a taxa padrão para todos.</p>
  <div id="bairros-box"></div>
  <div class="row" style="gap:8px;margin-bottom:6px">
    <input class="inp" id="bairro-nome" maxlength="40" placeholder="Bairro. Ex.: Centro" style="flex:2">
    <input class="inp" id="bairro-valor" inputmode="decimal" maxlength="7" placeholder="R$ 5,00" style="flex:1">
    <button type="button" class="btn coral sm" data-act="bairro-add">Adicionar</button>
  </div>
  <button type="button" class="btn line block" data-act="loc-loja" style="margin-bottom:4px">📍 Usar a localização da loja</button>
  <div id="loc-msg" class="sub" style="font-size:12px;margin-bottom:10px">${Number.isFinite(Number(r.lat)) && r.lat !== "" && r.lat != null ? "✓ Localização da loja salva" : "Opcional: ajuda o cliente a achar sua loja em “Perto de mim”."}</div>
  <form id="f-ajustes">
    <label>Nome do restaurante</label><input class="inp" name="nome" required maxlength="60" value="${esc(r.nome)}">
    <label>WhatsApp / telefone</label><input class="inp" name="telefone" type="tel" inputmode="tel" maxlength="20" value="${esc(r.telefone)}">
    <label>Endereço do restaurante</label><input class="inp" name="endereco" maxlength="120" value="${esc(r.endereco)}">
    <label>Taxa de entrega padrão (R$) — vale só se você não cadastrar bairros</label><input class="inp" name="taxa" inputmode="decimal" value="${(Number(r.taxaEntrega) || 0).toFixed(2).replace(".", ",")}">
    <label>Pedido agendado: avisar a cozinha quantos minutos antes</label><input class="inp" name="antec" inputmode="numeric" maxlength="3" placeholder="Ex.: 40" value="${antecAg()}">
    <label>Tempo de preparo e entrega</label><input class="inp" name="tempo" maxlength="20" placeholder="Ex.: 30-40 min" value="${esc(r.tempoPreparo)}">
    <label>Pausa automática: limite de pedidos em andamento</label><input class="inp" name="limite" inputmode="numeric" maxlength="2" placeholder="Ex.: 8 (deixe vazio para não usar)" value="${Number(r.limitePedidos) > 0 ? Number(r.limitePedidos) : ""}">
    <p class="sub" style="margin-top:6px;font-size:12px;line-height:1.4">Quando os pedidos novos + em preparo chegarem nesse número, o app para de receber pedidos sozinho e volta quando a cozinha aliviar.</p>
    <label>Sua chave Pix (para receber os repasses do Fominhass)</label><input class="inp" name="chavePix" maxlength="80" placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" value="${esc(r.chavePix)}">
    <p class="sub" style="margin-top:6px;font-size:12px;line-height:1.4">Quando o cliente paga por Pix pelo app, o dinheiro entra no Fominhass. Depois de entregue, o Fominhass repassa o valor (menos a comissão) para essa chave.</p>
    <label>Horário de funcionamento</label><input class="inp" name="horario" maxlength="60" placeholder="Ex.: Abre seg a dom, das 18h às 23h" value="${esc(r.horario)}">
    <p class="sub" style="margin-top:6px;font-size:12px;line-height:1.4">Aparece para o cliente só quando a sua loja está fechada. Escreva do jeito que quiser.</p>
    <button class="btn coral block" style="margin-top:18px" type="submit">Salvar ajustes</button>
  </form>
  <button class="btn line block" style="margin-top:12px" data-act="teste">Criar pedido de teste</button>
  <p class="sub" style="margin-top:16px;text-align:center;font-size:13px"><a href="termos.html" target="_blank" rel="noopener">Termo de Parceria</a></p>
  <button class="btn line block" style="margin-top:12px" data-act="sair">Sair da conta</button>
  <p class="sub" style="margin-top:18px;text-align:center">${esc(S.user.email)}</p>`;
}

// ---------- ações ----------
const erroMsg = (e) => ({
  "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/invalid-email": "E-mail inválido.",
  "auth/user-not-found": "E-mail ou senha incorretos.", "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/email-already-in-use": "Esse e-mail já tem cadastro. Toque em Entrar.", "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/network-request-failed": "Sem internet. Tente de novo.", "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
  "auth/operation-not-allowed": "O login por e-mail e senha não está ativado no Firebase.",
}[e && e.code] || "Algo deu errado. Tente de novo.");

const ações = {
  modo: (t) => { S.authMode = t.dataset.modo; S.erro = ""; viewAuth(); },
  tab: (t) => { S.tab = t.dataset.tab; refresh(true); window.scrollTo(0, 0); },
  sub: (t) => { S.sub = t.dataset.sub; refresh(true); },
  sair: () => { signOut(auth); },
  esqueci: async () => {
    const email = (document.querySelector("#f-entrar [name=email]") || {}).value;
    if (!email) { S.erro = "Digite seu e-mail e toque em “Esqueci minha senha” de novo."; return viewAuth(); }
    try { await sendPasswordResetEmail(auth, email.trim()); toast("Enviamos um e-mail para trocar a senha."); } catch (e) { S.erro = erroMsg(e); viewAuth(); }
  },
  avisos: async () => {
    try { const r = await Notification.requestPermission(); toast(r === "granted" ? "Avisos ativados." : "Avisos não liberados. Você pode liberar nas configurações do navegador."); } catch (e) {}
    refresh(true);
  },
  aberto: async () => {
    const novo = !S.rest.aberto;
    S.rest.aberto = novo; refresh();
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { aberto: novo }); toast(novo ? "Loja aberta. Pedidos liberados." : "Loja fechada."); }
    catch (e) { S.rest.aberto = !novo; refresh(); toast("Não consegui salvar. Tente de novo."); }
  },
  status: async (t) => {
    const to = t.dataset.to;
    if (to === "recusado" && !confirm("Recusar este pedido?")) return;
    t.disabled = true;
    try {
      await updateDoc(doc(db, "orders", t.dataset.id), { status: to, updatedAt: serverTimestamp() });
      const ped = S.pedidos.find((x) => x.id === t.dataset.id);
      if (to === "entregue" && ped && ped.indicacao && ped.indicacao.tipo === "amigo") {
        try { await updateDoc(doc(db, "indicacoes", ped.clienteId), { entregue: true }); } catch (e2) { console.error(e2); }
      }
    } catch (e) { t.disabled = false; toast("Não consegui atualizar o pedido."); }
  },
  sobrepor: async () => {
    S.sobrepoe = true;
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { pausado: false }); toast("Voltou a receber pedidos."); } catch (e) { S.sobrepoe = false; toast("Não consegui salvar."); }
  },
  "liberar-todos": async () => {
    const off = S.produtos.filter((p) => p.disponivel === false); if (!off.length) return;
    if (!confirm(`Liberar ${off.length} item(ns) esgotado(s) de volta no cardápio?`)) return;
    try { const b = writeBatch(db); off.forEach((p) => b.update(doc(db, "restaurants", S.user.uid, "produtos", p.id), { disponivel: true })); await b.commit(); toast("Todos os itens foram liberados."); }
    catch (e) { toast("Não consegui salvar."); }
  },
  disp: async (t) => {
    const p = S.produtos.find((x) => x.id === t.dataset.id); if (!p) return;
    const novo = p.disponivel === false;
    try { await updateDoc(doc(db, "restaurants", S.user.uid, "produtos", p.id), { disponivel: novo }); } catch (e) { toast("Não consegui salvar."); }
  },
  "tirar-foto": () => { S.foto = ""; previewFoto(); },
  "hor-copiar": () => {
    const on = document.querySelector('.hor-on[data-d="1"]'), de = document.querySelector('.hor-de[data-d="1"]'), ate = document.querySelector('.hor-ate[data-d="1"]');
    [0, 2, 3, 4, 5, 6].forEach((d) => { document.querySelector(`.hor-on[data-d="${d}"]`).checked = on.checked; document.querySelector(`.hor-de[data-d="${d}"]`).value = de.value; document.querySelector(`.hor-ate[data-d="${d}"]`).value = ate.value; });
    toast("Copiado. Toque em Salvar horários.");
  },
  "hor-salvar": async () => {
    const h = horariosLidos();
    if (h.some((x) => x.on && (!x.de || !x.ate || x.de === x.ate))) { toast("Confira os horários: início e fim precisam ser diferentes."); return; }
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { horarios: h }); S.rest.horarios = h; toast("Horários salvos."); }
    catch (er) { toast("Não consegui salvar os horários."); }
  },
  "rt-enviar": async (t) => {
    const cid = t.dataset.c, c = rtCfg(), x = clientesSumidos().find((y) => y.id === cid); if (!x) return;
    const valor = Math.round(num(c.valor) * 100) / 100, minimo = Math.max(25, Math.round(num(c.minimo) * 100) / 100 || 25);
    if (!(valor >= 1 && valor <= 30)) { toast("O desconto precisa ficar entre R$ 1 e R$ 30."); return; }
    if (minimo > 200) { toast("O pedido mínimo pode ser no máximo R$ 200."); return; }
    const dados = { rid: S.user.uid, cid, valor, minimo, expiraEm: Date.now() + (Number(c.validade) || 7) * 86400000, usado: false, criadoEm: serverTimestamp(), nomeLoja: S.rest.nome };
    try {
      await setDoc(doc(db, "retornos", S.user.uid + "_" + cid), dados);
      (S.retornos = (S.retornos || []).filter((y) => y.cid !== cid)).push({ id: S.user.uid + "_" + cid, ...dados });
      refresh(true);
      const w = zapLink(x, dados); if (w) window.open(w, "_blank", "noopener"); else toast("Cupom enviado. Esse cliente não tem telefone para avisar.");
    } catch (er) { console.error(er); toast("Não consegui mandar o cupom. Esse cliente já tem um cupom ativo?"); }
  },
  "agenda-toggle": async () => {
    const novo = !(S.rest && S.rest.agendamento === true);
    if (novo && !(Array.isArray(S.rest.horarios) && S.rest.horarios.some((x) => x && x.on))) { toast("Primeiro salve o horário de funcionamento por dia."); return; }
    try {
      await updateDoc(doc(db, "restaurants", S.user.uid), { agendamento: novo });
      S.rest.agendamento = novo;
      const b = document.getElementById("ag-btn");
      if (b) { b.textContent = novo ? "Ligado" : "Desligado"; b.className = "btn sm " + (novo ? "coral" : "line"); }
      toast(novo ? "Pedidos agendados ligados." : "Pedidos agendados desligados.");
    } catch (er) { toast("Não consegui salvar."); }
  },
  "frete-gratis": async () => {
    const novo = !(S.rest && S.rest.freteGratis === true);
    try {
      await updateDoc(doc(db, "restaurants", S.user.uid), { freteGratis: novo });
      S.rest.freteGratis = novo;
      const b = document.getElementById("fg-btn");
      if (b) { b.textContent = novo ? "Ligado" : "Desligado"; b.className = "btn sm " + (novo ? "coral" : "line"); }
      toast(novo ? "Frete grátis ligado." : "Frete grátis desligado.");
    } catch (er) { toast("Não consegui salvar."); }
  },
  "cupom-bv": async () => {
    const novo = !(S.rest && S.rest.cupomBoasVindas === true);
    try {
      await updateDoc(doc(db, "restaurants", S.user.uid), { cupomBoasVindas: novo });
      S.rest.cupomBoasVindas = novo;
      const x = document.getElementById("cp-btn");
      if (x) { x.textContent = novo ? "Ligado" : "Desligado"; x.className = "btn sm " + (novo ? "coral" : "line"); }
      toast(novo ? "Cupom de boas-vindas ligado." : "Cupom de boas-vindas desligado.");
    } catch (er) { toast("Não consegui salvar."); }
  },
  "salvar-promo": async () => {
    const el = document.getElementById("promo-in"); const txt = el ? el.value.trim() : "";
    if (!txt) { toast("Escreva a promoção primeiro."); return; }
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { promocao: txt }); S.rest.promocao = txt; toast("Promoção publicada."); }
    catch (er) { toast("Não consegui salvar."); }
  },
  "tirar-promo": async () => {
    try {
      await updateDoc(doc(db, "restaurants", S.user.uid), { promocao: "" }); S.rest.promocao = "";
      const el = document.getElementById("promo-in"); if (el) el.value = "";
      toast("Promoção encerrada.");
    } catch (er) { toast("Não consegui salvar."); }
  },
  "pontos-ativar": async () => {
    if (!S.brindes.length) { toast("Cadastre pelo menos um brinde antes de ativar."); return; }
    if (!confirm("Ativar o programa de pontos? Depois de ativado não dá para desligar, só encerrar (os clientes continuam podendo trocar os pontos que já ganharam).")) return;
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { pontosAtivo: true, pontosDesde: serverTimestamp() }); toast("Programa de pontos ativado."); }
    catch (er) { console.error(er); toast("Não consegui ativar."); }
  },
  "pontos-encerrar": async () => {
    if (!S.brindes.length) { toast("Mantenha pelo menos um brinde para os clientes trocarem."); return; }
    if (!confirm("Encerrar o programa? Para de dar pontos novos. Os clientes ainda podem trocar os pontos que já têm, até vencerem, e você precisa entregar o brinde.")) return;
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { pontosEncerrado: true, pontosEncerradoEm: serverTimestamp() }); toast("Programa encerrado."); }
    catch (er) { console.error(er); toast("Não consegui encerrar."); }
  },
  "brinde-add": async () => {
    const n = document.getElementById("brinde-nome"), q = document.getElementById("brinde-pts");
    const nome = n ? n.value.trim() : "", pts = q ? parseInt(q.value, 10) : 0;
    if (!nome) { toast("Escreva o nome do brinde."); return; }
    if (!(pts >= MIN_PONTOS)) { toast("O brinde precisa custar pelo menos " + MIN_PONTOS + " pontos."); return; }
    try { await addDoc(collection(db, "restaurants", S.user.uid, "brindes"), { nome, pontos: pts, ativo: true, createdAt: serverTimestamp() }); if (n) n.value = ""; if (q) q.value = ""; toast("Brinde adicionado."); }
    catch (er) { console.error(er); toast("Não consegui salvar o brinde."); }
  },
  "brinde-del": async (t) => {
    if (S.rest.pontosEncerrado === true && S.brindes.length <= 1) { toast("Com o programa encerrado, mantenha pelo menos um brinde para os clientes trocarem."); return; }
    const b = S.brindes.find((x) => x.id === t.dataset.id); if (!b) return;
    if (!confirm(`Remover o brinde "${b.nome}"?`)) return;
    try { await deleteDoc(doc(db, "restaurants", S.user.uid, "brindes", b.id)); toast("Brinde removido."); }
    catch (er) { console.error(er); toast("Não consegui remover."); }
  },
  resgate: async (t) => {
    const to = t.dataset.to;
    try { await updateDoc(doc(db, "resgates", t.dataset.id), { status: to, updatedAt: serverTimestamp() }); toast(to === "entregue" ? "Resgate concluído." : "Resgate recusado. Os pontos voltam para o cliente."); }
    catch (er) { console.error(er); toast("Não consegui atualizar."); }
  },
  "tirar-capa": async () => {
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { capa: "" }); S.rest.capa = ""; previewCapa(); toast("Capa removida."); }
    catch (er) { toast("Não consegui remover."); }
  },
  "bairro-add": async () => {
    const n = document.getElementById("bairro-nome"), v = document.getElementById("bairro-valor");
    const nome = n ? n.value.trim() : ""; if (!nome) { toast("Escreva o nome do bairro."); return; }
    const val = Math.round(num(v ? v.value : 0) * 100) / 100; if (val < 0 || val > 200) { toast("Valor do frete inválido."); return; }
    const lista = bairrosAtuais();
    if (lista.length >= 40) { toast("No máximo 40 bairros."); return; }
    if (lista.some((x) => normC(x.b) === normC(nome))) { toast("Esse bairro já está na lista."); return; }
    lista.push({ b: nome, v: val });
    if (await salvaBairros(lista)) { if (n) n.value = ""; if (v) v.value = ""; }
  },
  "bairro-ed": async (t) => {
    const i = +t.dataset.i, lista = bairrosAtuais(); if (!lista[i]) return;
    const r = prompt(`Frete para ${lista[i].b} (R$, 0 = grátis):`, String(lista[i].v).replace(".", ",")); if (r === null) return;
    const val = Math.round(num(r) * 100) / 100; if (val < 0 || val > 200) { toast("Valor do frete inválido."); return; }
    lista[i].v = val; await salvaBairros(lista);
  },
  "bairro-del": async (t) => {
    const i = +t.dataset.i, lista = bairrosAtuais(); if (!lista[i]) return;
    if (!confirm(`Remover o bairro "${lista[i].b}"? Os clientes de lá não poderão mais pedir.`)) return;
    lista.splice(i, 1); await salvaBairros(lista);
  },
  "loc-loja": () => {
    const m = document.getElementById("loc-msg");
    if (!navigator.geolocation) { if (m) m.textContent = "Este aparelho não consegue pegar a localização."; return; }
    if (m) m.textContent = "Pegando a localização…";
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try { await updateDoc(doc(db, "restaurants", S.user.uid), { lat: pos.coords.latitude, lng: pos.coords.longitude }); S.rest.lat = pos.coords.latitude; S.rest.lng = pos.coords.longitude; if (m) m.textContent = "✓ Localização da loja salva"; }
      catch (er) { if (m) m.textContent = "Não consegui salvar a localização."; }
    }, () => { if (m) m.textContent = "Não consegui pegar a localização. Libere o acesso no navegador."; }, { enableHighAccuracy: true, timeout: 15000 });
  },
  "cat-add": async () => {
    const el = document.getElementById("cat-novo"); const nome = el ? el.value.trim() : "";
    if (!nome) { toast("Escreva o nome da categoria."); return; }
    const l = catsAtuais();
    if (l.some((c) => normC(c) === normC(nome))) { toast("Essa categoria já existe."); return; }
    l.push(nome); if (await salvaCats(l) && el) el.value = "";
  },
  "cat-up": async (t) => { const i = +t.dataset.i, l = catsAtuais(); if (i < 1) return; [l[i - 1], l[i]] = [l[i], l[i - 1]]; await salvaCats(l); },
  "cat-down": async (t) => { const i = +t.dataset.i, l = catsAtuais(); if (i >= l.length - 1) return; [l[i + 1], l[i]] = [l[i], l[i + 1]]; await salvaCats(l); },
  "cat-ren": async (t) => {
    const i = +t.dataset.i, l = catsAtuais(), antigo = l[i];
    const novo = (prompt("Novo nome da categoria:", antigo) || "").trim();
    if (!novo || novo === antigo) return;
    if (l.some((c, j) => j !== i && normC(c) === normC(novo))) { toast("Essa categoria já existe."); return; }
    l[i] = novo;
    if (!(await salvaCats(l))) return;
    try {
      await Promise.all(S.produtos.filter((p) => !p.combo && normC(p.categoria) === normC(antigo)).map((p) => updateDoc(doc(db, "restaurants", S.user.uid, "produtos", p.id), { categoria: novo })));
      toast("Categoria renomeada.");
    } catch (er) { toast("Renomeei a lista, mas alguns itens não mudaram. Tente de novo."); }
  },
  "cat-del": async (t) => {
    const i = +t.dataset.i, l = catsAtuais(), nome = l[i];
    const usados = S.produtos.filter((p) => !p.combo && normC(p.categoria) === normC(nome)).length;
    if (!confirm(usados ? `Tirar "${nome}" da lista? Os ${usados} item(ns) dela continuam no cardápio e aparecem no fim.` : `Remover a categoria "${nome}"?`)) return;
    l.splice(i, 1); await salvaCats(l);
  },
  "tirar-logo": async () => {
    try { await updateDoc(doc(db, "restaurants", S.user.uid), { logo: "" }); S.rest.logo = ""; previewLogo(); toast("Logo removida."); }
    catch (er) { toast("Não consegui remover."); }
  },
  "novo-item": () => abrirItem(null),
  "novo-combo": () => abrirCombo(null),
  "editar-item": (t) => { const p = S.produtos.find((x) => x.id === t.dataset.id); if (p && p.combo) abrirCombo(p); else abrirItem(p); },
  fechar: () => closeSheet(),
  "fechar-bg": (t, e) => { if (e.target === t) closeSheet(); },
  "apagar-item": async () => {
    if (!S.editando || !confirm("Excluir este item do cardápio?")) return;
    try { await deleteDoc(doc(db, "restaurants", S.user.uid, "produtos", S.editando)); closeSheet(); } catch (e) { toast("Não consegui excluir."); }
  },
  teste: async () => {
    const base = S.produtos.filter((p) => p.disponivel !== false).slice(0, 2);
    const itens = base.length ? base.map((p) => ({ nome: p.nome, qtd: 1, preco: Number(p.preco) || 0 })) : [{ nome: "Item de teste", qtd: 1, preco: 25 }];
    const subtotal = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
    const taxa = Number(S.rest.taxaEntrega) || 0;
    try {
      await addDoc(collection(db, "orders"), {
        restaurantId: S.user.uid, clienteId: S.user.uid, clienteNome: "Cliente de teste", clienteTelefone: "(00) 00000-0000",
        endereco: "Rua de teste, 123", itens, subtotal, taxaEntrega: taxa, total: subtotal + taxa,
        pagamento: "Dinheiro na entrega", status: "novo", teste: true, createdAt: serverTimestamp(),
      });
      S.tab = "pedidos"; S.sub = "agora"; refresh(true);
    } catch (e) { console.error(e); toast("Não consegui criar o pedido de teste."); }
  },
};

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const f = ações[t.dataset.act];
  if (f) f(t, e);
});

document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f));
  const btn = f.querySelector("button[type=submit]");
  const trava = (v) => { if (btn) btn.disabled = v; };
  if (f.id === "f-entrar") {
    trava(true); S.erro = "";
    try { await signInWithEmailAndPassword(auth, d.email.trim(), d.senha); }
    catch (er) { S.erro = erroMsg(er); viewAuth(); }
  } else if (f.id === "f-cadastro") {
    if (!d.aceite) { S.erro = "Para continuar, marque que leu e aceita o Termo de Parceria."; return viewAuth(); }
    trava(true); S.erro = "";
    S.pendingProfile = { aceiteTermos: { versao: "2026-12-06", em: new Date().toISOString() }, nome: d.nome.trim(), telefone: (d.telefone || "").trim(), endereco: "", taxaEntrega: num(d.taxa), tempoPreparo: "" };
    try { await createUserWithEmailAndPassword(auth, d.email.trim(), d.senha); }
    catch (er) { S.pendingProfile = null; S.erro = erroMsg(er); viewAuth(); }
  } else if (f.id === "f-setup") {
    trava(true);
    try {
      await setDoc(doc(db, "restaurants", S.user.uid), { nome: d.nome.trim(), telefone: (d.telefone || "").trim(), endereco: "", taxaEntrega: num(d.taxa), tempoPreparo: "", aberto: false, exclusivo: false, status: "pendente", createdAt: serverTimestamp() });
      S.needSetup = false; S.rest = (await getDoc(doc(db, "restaurants", S.user.uid))).data(); ligar(S.user.uid); render();
    } catch (er) { trava(false); S.erro = "Não consegui salvar. Tente de novo."; viewSetup(); }
  } else if (f.id === "f-ajustes") {
    trava(true);
    try {
      await updateDoc(doc(db, "restaurants", S.user.uid), { nome: d.nome.trim(), telefone: d.telefone.trim(), endereco: d.endereco.trim(), taxaEntrega: num(d.taxa), tempoPreparo: d.tempo.trim(), horario: (d.horario || "").trim(), chavePix: (d.chavePix || "").trim(), limitePedidos: Math.max(0, Math.min(99, parseInt(d.limite, 10) || 0)), antecedenciaAgenda: Math.max(10, Math.min(120, parseInt(d.antec, 10) || 40)) });
      toast("Ajustes salvos.");
    } catch (er) { toast("Não consegui salvar."); }
    trava(false);
  } else if (f.id === "f-combo") {
    const itens = S.produtos.filter((x) => !x.combo).map((x) => ({ produtoId: x.id, nome: x.nome, qtd: Math.max(0, Math.min(20, parseInt(d["q_" + x.id], 10) || 0)), preco: Number(x.preco) || 0 })).filter((x) => x.qtd > 0);
    if (!itens.length) { toast("Escolha pelo menos um produto para o combo."); return; }
    const normal = itens.reduce((t, i) => t + i.preco * i.qtd, 0);
    const preco = num(d.preco);
    if (!(preco > 0)) { toast("Coloque o preço do combo."); return; }
    trava(true);
    const lista = itens.map((i) => `${i.qtd}x ${i.nome}`).join(" + ");
    const dados = { nome: d.nome.trim(), descricao: lista, preco, precoNormal: Math.round(normal * 100) / 100, categoria: "Combos", combo: true,
      itens: itens.map((i) => ({ produtoId: i.produtoId, nome: i.nome, qtd: i.qtd })), foto: fotoOk(S.foto) ? S.foto : "" };
    try {
      if (S.editando) await updateDoc(doc(db, "restaurants", S.user.uid, "produtos", S.editando), dados);
      else await addDoc(collection(db, "restaurants", S.user.uid, "produtos"), { ...dados, disponivel: true, createdAt: serverTimestamp() });
      closeSheet(); toast("Combo salvo.");
    } catch (er) { console.error(er); trava(false); toast("Não consegui salvar o combo."); }
  } else if (f.id === "f-item") {
    trava(true);
    const dados = { nome: d.nome.trim(), descricao: (d.descricao || "").trim(), preco: num(d.preco), categoria: d.categoria.trim(), foto: fotoOk(S.foto) ? S.foto : "" };
    try {
      if (S.editando) await updateDoc(doc(db, "restaurants", S.user.uid, "produtos", S.editando), dados);
      else await addDoc(collection(db, "restaurants", S.user.uid, "produtos"), { ...dados, disponivel: true, createdAt: serverTimestamp() });
      closeSheet();
    } catch (er) { console.error(er); trava(false); toast("Não consegui salvar o item."); }
  }
});

// espaço para as janelas (folhas) e atualização do "há X min"
const root = document.createElement("div"); root.id = "sheet-root"; document.body.appendChild(root);
setInterval(() => { if (S.user && S.rest && S.tab === "pedidos") refresh(); }, 30000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
