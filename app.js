// Pede Já — app do cliente
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail, sendEmailVerification,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { FOTOS } from "./fotos.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, collection,
  query, where, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAXREwDwR2iaU_XJpwSnwvFPQKT-6UGIg4",
  authDomain: "pede-ja-91137.firebaseapp.com",
  projectId: "pede-ja-91137",
  storageBucket: "pede-ja-91137.firebasestorage.app",
  messagingSenderId: "928887468524",
  appId: "1:928887468524:web:de48c7983c93a27d78d0c9",
};
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
const db = getFirestore(fb);

// ---------- utilidades ----------
const app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const money = (n) => BRL.format(Number(n) || 0);
const millis = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : Date.now());
const ago = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return new Date(ms).toLocaleDateString("pt-BR");
};
const km = (a, b) => {
  const R = 6371, r = (x) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const hasLoc = (o) => o && Number.isFinite(Number(o.lat)) && Number.isFinite(Number(o.lng)) && o.lat !== null && o.lng !== null && o.lat !== "";


const _st = document.createElement("style");
_st.textContent = `.hero-win{margin-top:16px;border-radius:26px;overflow:hidden;height:210px;position:relative}
.hero-trk{display:flex;height:100%;transition:transform .7s ease}
.hs{flex:none;width:100%;height:100%;position:relative;overflow:hidden}
.hs img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hart{position:absolute;right:-6px;top:16px;width:190px;height:150px}.hart svg{width:100%;height:100%}
.hov{position:absolute;left:0;right:0;bottom:0;padding:40px 18px 16px;background:linear-gradient(transparent,rgba(16,24,40,.8));color:#fff;display:flex;flex-direction:column;gap:2px}
.hov b{font-family:'Unbounded',sans-serif;font-weight:700;font-size:19px;letter-spacing:-.6px}.hov span{font-size:12px;font-weight:500;opacity:.92}`;
document.head.appendChild(_st);
document.addEventListener("error", (e) => { if (e.target && e.target.dataset && e.target.dataset.fb) e.target.remove(); }, true);

// ---------- desenhos ----------
const LOGO = (n = 38) => `<svg viewBox="0 0 120 120" width="${n}" height="${n}" aria-hidden="true"><circle cx="60" cy="60" r="60" fill="#FF4438"/><g fill="none" stroke="#FFF4E8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><polyline points="36,38 56,60 36,82" opacity="0.5"/><polyline points="62,38 82,60 62,82"/></g></svg>`;
const USE = (id, cls = "") => `<svg viewBox="0 0 200 160" class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const SVG_PRATO = `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#fff" stroke="#EDE5D6" stroke-width="4"/><circle cx="60" cy="60" r="38" fill="none" stroke="#EDE5D6" stroke-width="2"/><path d="M30 66 q0 -28 28 -28 v28 z" fill="#FFF4E8" stroke="#E8DCC6" stroke-width="2"/><ellipse cx="78" cy="48" rx="14" ry="10" fill="#6B3F26"/><path d="M62 74 q14 -10 30 0 q4 14 -14 16 q-18 0 -16 -16z" fill="#B4472F"/><circle cx="40" cy="82" r="9" fill="#4CAF50"/><circle cx="46" cy="86" r="5" fill="#E04B3A"/></svg>`;
const SVG_BEBIDA = `<svg viewBox="0 0 120 120"><path d="M70 6 L76 30" stroke="#101828" stroke-width="5" stroke-linecap="round"/><rect x="30" y="28" width="60" height="9" rx="4" fill="#101828"/><path d="M34 37 H86 L80 106 Q79 112 73 112 H47 Q41 112 40 106 Z" fill="#FF4438"/><path d="M36 56 H84 L82 72 H38 Z" fill="#FFF4E8"/><g fill="#fff" opacity=".7"><rect x="46" y="44" width="12" height="10" rx="2" transform="rotate(-8 52 49)"/><rect x="64" y="42" width="12" height="10" rx="2" transform="rotate(10 70 47)"/></g></svg>`;
const SVG_BAG = `<svg viewBox="0 0 120 120"><path d="M42 30 q0 -16 18 -16 q18 0 18 16" fill="none" stroke="#101828" stroke-width="6" stroke-linecap="round"/><rect x="12" y="26" width="96" height="30" rx="10" fill="#E03A2F"/><rect x="12" y="48" width="96" height="58" rx="10" fill="#FF4438"/><rect x="12" y="48" width="96" height="8" fill="#E03A2F"/><circle cx="60" cy="80" r="17" fill="#FFF4E8"/><g fill="none" stroke="#FF4438" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><polyline points="52,72 60,80 52,88" opacity=".5"/><polyline points="62,72 70,80 62,88"/></g></svg>`;
const SVG_MOTO = `<svg viewBox="0 0 120 80"><circle cx="24" cy="62" r="12" fill="#101828"/><circle cx="24" cy="62" r="5" fill="#FFF4E8"/><circle cx="92" cy="62" r="12" fill="#101828"/><circle cx="92" cy="62" r="5" fill="#FFF4E8"/><path d="M24 62 L44 46 H74 L92 62 M70 46 L80 28 H92" fill="none" stroke="#5B6272" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><rect x="2" y="26" width="30" height="26" rx="5" fill="#FF4438"/><rect x="2" y="26" width="30" height="7" rx="3" fill="#E03A2F"/><circle cx="55" cy="14" r="8" fill="#101828"/><path d="M52 24 L54 44 H70 L72 30 L84 30" fill="none" stroke="#101828" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON = {
  selo: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M8.6 14.3L7 22l5-3 5 3-1.6-7.7"/><path d="M12 6.3l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"/></svg>`,
  inicio: `<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8v10H3z"/><path d="M9 21v-6h6v6"/></svg>`,
  pedidos: `<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>`,
  perfil: `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>`,
  back: `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>`,
  bag: `<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>`,
  check: `<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>`,
};
const CATS = [
  { k: "lanche", nome: "Lanches", bg: "#FF4438", art: "f-burger" },
  { k: "pizza", nome: "Pizza", bg: "#101828", art: "f-pizza" },
  { k: "porc", nome: "Porções", bg: "#F1E4D0", art: "f-fries" },
  { k: "doce", nome: "Doces", bg: "#FFC21A", art: "f-shake" },
];
const ARTES = ["f-burger", "f-pizza", "f-fries", "f-shake", "f-burger"];
const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// ---------- bloqueio de nomes ----------
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[0]/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/@/g, "a").replace(/\$/g, "s");
const dedup = (s) => s.replace(/(.)\1+/g, "$1");
// trechos (aparecem em qualquer parte do nome)
const TRECHOS = ["porn", "xvideo", "putaria", "putinha", "vagabund", "arrombad", "buceta", "caralh", "foder", "fodase", "foda-se", "punheta", "viado", "viadinho", "bosta", "merda", "cacete", "porra", "estupr", "pedofil", "crioul", "nazist", "hitler", "idiot", "imbecil", "retardad", "otario", "babaca", "fuck", "shit", "nigg", "bitch", "cunt", "pussy", "whore", "slut", "nudes", "aleijad", "sapatao", "traveco", "neguinh", "macaco", "macaca"]
  .map((w) => dedup(norm(w).replace(/[^a-z]/g, "")));
// palavras inteiras (curtas, para não bloquear nomes normais)
const PALAVRAS = ["cu", "cuzao", "puta", "puto", "pqp", "fdp", "vsf", "tnc", "kkk", "sex", "sexo", "anus", "rape", "dick", "cock", "ass"].map((w) => dedup(norm(w)));
function nomeProibido(nome) {
  const n = norm(nome);
  const juntas = dedup(n.replace(/[^a-z]/g, ""));
  if (TRECHOS.some((t) => t && juntas.includes(t))) return true;
  const palavras = n.split(/[^a-z]+/).filter(Boolean).map(dedup);
  return palavras.some((p) => PALAVRAS.includes(p));
}

// ---------- estado ----------
const STATUS = {
  novo: ["Aguardando a loja aceitar", "coral", 1], preparo: ["Em preparo", "warn", 2], pronto: ["Pronto", "ok", 3],
  saiu: ["Saiu para entrega", "navy", 4], entregue: ["Entregue", "ok", 5], recusado: ["Recusado pela loja", "", 0],
};
const ABERTOS = ["novo", "preparo", "pronto", "saiu"];
const S = {
  fase: "intro", loading: true, user: null, perfil: null, needPerfil: false, fatal: "",
  authMode: "entrar", erro: "", draft: {}, loc: null, locMsg: "", pendingPerfil: null,
  view: "inicio", filtro: "", cat: "", busca: "", slide: 0, lojas: [], pedidos: [], unsubs: [],
  lojaId: null, produtos: [], unsubLoja: null, reorder: false,
  prodId: null, qtdProd: 1, sacolaTela: false, pontosTela: false, resgates: [], brindes: [], pagto: "Dinheiro", pedidoId: null,
  cart: { rid: "", nome: "", itens: [] }, motoVisto: false, bannerKey: "", hslide: 0,
};
try { const c = JSON.parse(localStorage.getItem("pj_cart") || "null"); if (c && Array.isArray(c.itens)) S.cart = c; } catch (e) {}
const salvaCart = () => { try { localStorage.setItem("pj_cart", JSON.stringify(S.cart)); } catch (e) {} };

let toastTimer;
function toast(msg) {
  document.querySelectorAll(".toast").forEach((n) => n.remove());
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3800);
}
const lojaPorId = (id) => S.lojas.find((l) => l.id === id);
const freteGratis = (l) => l && (l.freteGratis === true || (l.taxaEntrega !== undefined && Number(l.taxaEntrega) === 0));
const taxaDe = (l) => (freteGratis(l) ? 0 : Number(l && l.taxaEntrega) || 0);
const subtotal = () => S.cart.itens.reduce((s, i) => s + i.preco * i.qtd, 0);
const qtdTotal = () => S.cart.itens.reduce((s, i) => s + i.qtd, 0);

// ---------- abertura animada (igual ao layout) ----------
const timers = [];
const espera = (ms) => new Promise((ok) => timers.push(setTimeout(ok, ms)));
function fimIntro() { timers.forEach(clearTimeout); S.fase = "app"; render(); }
const LETRAS = `<svg viewBox="250 -85 690 270" width="240" height="94" role="img" aria-label="pede já"><g fill="none" stroke-width="24" transform="translate(260,0)"><g stroke="#101828"><path class="d d1" pathLength="1" d="M12 -20V100M12 -8H46A34 34 0 0 1 46 60H12"/><g transform="translate(116,0)"><path class="d d2" pathLength="1" d="M88 50A38 38 0 1 0 76.9 76.9"/><path class="d d2" pathLength="1" d="M12 50H98.5"/></g><g transform="translate(232,0)"><circle class="d d3" pathLength="1" cx="50" cy="50" r="38"/><path class="d d3" pathLength="1" d="M88 -70V100"/></g><g transform="translate(348,0)"><path class="d d4" pathLength="1" d="M88 50A38 38 0 1 0 76.9 76.9"/><path class="d d4" pathLength="1" d="M12 50H98.5"/></g></g><g stroke="#FF4438"><g transform="translate(478,0)"><path class="d d5" pathLength="1" d="M60 -20V50A38 38 0 0 1 22 88"/></g><g transform="translate(566,0)"><circle class="d d6" pathLength="1" cx="50" cy="50" r="38"/><path class="d d6" pathLength="1" d="M88 0V100"/><path class="acc" d="M44 -26L76 -66" stroke-width="20"/></g></g></g></svg>`;
async function abertura() {
  app.innerHTML = `<div class="intro" data-act="pular" style="gap:30px">
    <svg viewBox="0 0 120 120" width="128" height="128" role="img" aria-label="Pede Já"><circle class="sym-circle" cx="60" cy="60" r="60" fill="#FF4438"/><g fill="none" stroke="#FFF4E8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><polyline class="chev1" points="36,38 56,60 36,82" opacity="0.5" style="opacity:0"/><polyline class="chev2" points="62,38 82,60 62,82"/></g></svg>
    ${LETRAS}
    <div style="width:120px;height:4px;border-radius:2px;background:#F1E4D0;overflow:hidden;margin-top:18px"><div class="bar" style="width:100%;height:100%;border-radius:2px;background:#FF4438"></div></div>
    <div class="skip">toque para pular</div></div>`;
  await espera(3500); if (S.fase !== "intro") return;
  const foods = [USE("f-burger"), USE("f-pizza"), SVG_PRATO, SVG_BEBIDA];
  app.innerHTML = `<div class="intro" data-act="pular"><div class="stage">
    ${foods.map((f, i) => `<div class="food" id="fd${i}">${f}</div>`).join("")}
    <div class="bag" id="bag">${SVG_BAG}</div></div>
    <div class="bag-nome" id="bagn">Sacola Pronta</div><div class="skip">toque para pular</div></div>`;
  await espera(150);
  for (let i = 0; i < foods.length; i++) {
    if (S.fase !== "intro") return;
    const el = document.getElementById("fd" + i); if (!el) return;
    el.classList.add("on");
    await espera(800);
    if (i < foods.length - 1) { el.classList.remove("on"); el.classList.add("out"); await espera(250); }
    else { el.classList.remove("on"); el.classList.add("voa"); }
  }
  await espera(650); if (S.fase !== "intro") return;
  document.getElementById("bag")?.classList.add("bounce");
  document.getElementById("bagn")?.classList.add("on");
  await espera(1400);
  if (S.fase === "intro") fimIntro();
}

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

// ---------- Firebase ----------
function desligar() { S.unsubs.forEach((u) => { try { u(); } catch (e) {} }); S.unsubs = []; }
function ligar(uid) {
  desligar();
  S.unsubs.push(onSnapshot(query(collection(db, "restaurants"), where("status", "==", "ativo")), (s) => {
    S.lojas = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    refresh();
  }, falha));
  S.unsubs.push(onSnapshot(query(collection(db, "resgates"), where("clienteId", "==", uid)), (s) => {
    S.resgates = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => tms(b.createdAt) - tms(a.createdAt));
    refresh();
  }, falha));
  S.unsubs.push(onSnapshot(query(collection(db, "orders"), where("clienteId", "==", uid)), (s) => {
    S.pedidos = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
    refresh();
  }, falha));
}
function falha(e) { console.error(e); toast("Não consegui carregar. Verifique a internet e as regras do Firebase."); }

onAuthStateChanged(auth, async (u) => {
  desligar(); fechaLoja(); S.pedidoId = null; S.sacolaTela = false;
  S.user = u; S.perfil = null; S.needPerfil = false; S.fatal = ""; S.lojas = []; S.pedidos = []; S.resgates = []; S.pontosTela = false;
  if (!u) { S.loading = false; render(); return; }
  S.loading = true; render();
  try {
    const ref = doc(db, "users", u.uid);
    let snap = await getDoc(ref);
    if (!snap.exists() && S.pendingPerfil) {
      await setDoc(ref, { ...S.pendingPerfil, email: u.email || "", createdAt: serverTimestamp() });
      S.pendingPerfil = null; snap = await getDoc(ref);
    }
    if (!snap.exists()) { S.needPerfil = true; S.loading = false; render(); return; }
    S.perfil = snap.data(); ligar(u.uid);
    S.loading = false; render();
  } catch (e) {
    console.error(e);
    S.fatal = "Não consegui abrir sua conta. Verifique a internet e se as regras do Firestore foram atualizadas.";
    S.loading = false; render();
  }
});

// ---------- render geral ----------
function render() {
  if (S.fase === "intro") { if (!timers.length) abertura(); return; }
  if (S.loading) { app.innerHTML = `<div class="center" style="align-items:center;color:var(--muted)">Carregando…</div>`; return; }
  if (S.fatal) { app.innerHTML = `<div class="center"><div class="err">${esc(S.fatal)}</div><button class="btn block" data-act="sair" style="margin-top:14px">Sair</button></div>`; return; }
  if (!S.user) return viewAuth();
  if (!S.user.emailVerified) return viewVerificar();
  if (S.needPerfil) return viewCompletar();
  if (S.pedidoId) return viewPedido();
  if (S.pontosTela) return viewPontos();
  if (S.sacolaTela) return viewSacola();
  if (S.prodId) return viewProduto();
  if (S.lojaId) return viewLoja();
  app.innerHTML = `<div id="content" class="page"></div><nav class="nav" id="nav"></nav>`;
  S.bannerKey = "";
  refresh(true);
}

function refresh(tudo) {
  if (S.fase !== "app" || !S.user || !S.perfil) return;
  if (S.pedidoId) { viewPedido(true); return; }
  if (S.pontosTela) { viewPontos(); return; }
  if (S.sacolaTela || S.prodId) return;
  if (S.lojaId) { refreshLoja(); return; }
  const c = document.getElementById("content"); if (!c) return;
  const novos = S.pedidos.filter((p) => ABERTOS.includes(p.status)).length;
  const b = (k, nome) => `<button data-act="view" data-v="${k}" class="${S.view === k ? "on" : ""}">${ICON[k]}${nome}${k === "pedidos" && novos ? `<span class="badge">${novos}</span>` : ""}</button>`;
  document.getElementById("nav").innerHTML = b("inicio", "Início") + b("pedidos", "Pedidos") + b("perfil", "Perfil");
  if (S.view === "inicio") {
    if (tudo || !document.getElementById("lista")) { c.innerHTML = viewInicioBase(); S.bannerKey = ""; }
    pintaInicio();
  } else if (S.view === "pedidos") c.innerHTML = viewPedidos();
  else if (tudo || !document.getElementById("f-perfil")) c.innerHTML = viewPerfil();
}

// ---------- login / cadastro ----------
function viewAuth() {
  const cad = S.authMode === "cadastro", d = S.draft;
  app.innerHTML = `<div class="center">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">${LOGO(52)}<div><div class="brand" style="font-size:26px">Pede Já</div><div style="font-size:12px;color:var(--muted);font-weight:600">Tá com fome? Pede Já!</div></div></div>
    <div class="tabs2"><button class="chip ${cad ? "" : "on"}" data-act="modo" data-modo="entrar">Entrar</button><button class="chip ${cad ? "on" : ""}" data-act="modo" data-modo="cadastro">Criar conta</button></div>
    <form id="${cad ? "f-cadastro" : "f-entrar"}" autocomplete="on">
      ${cad ? `<label>Nome de usuário</label><input class="inp" name="usuario" required minlength="3" maxlength="20" value="${esc(d.usuario)}" placeholder="Como quer ser chamado?">` : ""}
      <label>E-mail</label><input class="inp" name="email" type="email" required autocomplete="email" value="${esc(d.email)}">
      <label>Senha</label><input class="inp" name="senha" type="password" required minlength="6" autocomplete="${cad ? "new-password" : "current-password"}" placeholder="Mínimo de 6 caracteres">
      ${cad ? blocoLocal() + blocoTelefone() : ""}
      ${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
      <button class="btn coral block big" style="margin-top:18px" type="submit">${cad ? "Criar minha conta" : "Entrar"}</button>
      ${cad ? "" : `<div style="text-align:center;margin-top:14px"><button type="button" class="link" data-act="esqueci">Esqueci minha senha</button></div>`}
    </form></div>`;
}
function blocoLocal() {
  return `<label>Sua localização</label>
    <button type="button" class="btn line block" data-act="gps">📍 Usar minha localização</button>
    <div id="locmsg" class="ok-msg">${esc(S.locMsg)}</div>
    <label style="margin-top:10px">Endereço ou bairro</label><input class="inp" name="endereco" maxlength="120" value="${esc(S.draft.endereco)}" placeholder="Ex.: Rua das Flores, 120 — Centro">`;
}
function blocoTelefone() {
  return `<label>Telefone / WhatsApp</label><input class="inp" name="telefone" type="tel" inputmode="tel" required maxlength="20" autocomplete="tel" value="${esc(S.draft.telefone)}" placeholder="(11) 91234-5678">`;
}
const telefoneOk = (t) => { const n = String(t || "").replace(/\D/g, ""); return n.length === 10 || n.length === 11; };
function viewVerificar() {
  app.innerHTML = `<div class="center" style="text-align:center">
    <div style="font-size:54px">✉️</div>
    <h1 class="brand" style="font-size:22px;margin-top:8px">Confirme seu e-mail</h1>
    <p class="sub" style="margin-top:10px;line-height:1.5">Enviamos uma mensagem para<br><b style="color:var(--navy)">${esc(S.user.email)}</b><br>Abra o e-mail, toque no link de confirmação e volte aqui.</p>
    <p class="sub">Não achou? Olhe também a caixa de spam.</p>
    ${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
    <button class="btn coral block big" data-act="ja-confirmei" style="margin-top:14px">Já confirmei</button>
    <button class="btn line block" data-act="reenviar" style="margin-top:10px">Reenviar e-mail</button>
    <button class="link" data-act="sair" style="margin-top:16px">Sair</button></div>`;
}
function viewCompletar() {
  app.innerHTML = `<div class="center"><h1 class="brand" style="font-size:22px">Falta pouco</h1><p class="sub">Complete seu cadastro para pedir.</p>
    <form id="f-completar"><label>Nome de usuário</label><input class="inp" name="usuario" required minlength="3" maxlength="20" value="${esc(S.draft.usuario)}">
    ${blocoLocal()}${blocoTelefone()}${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
    <button class="btn coral block big" style="margin-top:18px" type="submit">Salvar</button></form>
    <button class="btn line block" data-act="sair" style="margin-top:12px">Sair</button></div>`;
}

// ---------- início (igual ao layout + novidades) ----------
function viewInicioBase() {
  const n = S.cart.itens.length ? qtdTotal() : 0;
  return `<div class="topo"><div class="col"><span>Entregar em</span><span>${esc(S.perfil.endereco || (hasLoc(S.perfil) ? "Localização salva" : "Defina no Perfil"))}</span></div>
    <button class="sacola-ic" data-act="ver-sacola" aria-label="Abrir sacola">${ICON.bag}${n ? `<span class="badge">${n}</span>` : ""}</button></div>
  <div class="hero-t">Tá com fome?<br>Pede <span>Já</span>!</div>
  <div class="busca">${ICON.search}<input id="busca" type="search" placeholder="Buscar restaurante ou prato" value="${esc(S.busca)}" autocomplete="off"></div>
  <div class="hero-win"><div class="hero-trk" id="htrk" style="transform:translateX(-${S.hslide * 100}%)">${FOTOS.map((f) => `<div class="hs" style="background:${esc(f.bg || "#FF4438")}">${f.art ? `<span class="hart">${f.art.startsWith("<") ? f.art : USE(f.art)}</span>` : `<span class="hart">${SVG_PRATO}</span>`}${f.src ? `<img src="${esc(f.src)}" alt="" data-fb="1">` : ""}<div class="hov"><b>${esc(f.t)}</b>${f.s ? `<span>${esc(f.s)}</span>` : ""}</div></div>`).join("")}</div></div>
  <div class="dots" id="hdots">${FOTOS.map((_, i) => `<i class="${i === S.hslide ? "on" : ""}" data-act="hslide" data-i="${i}"></i>`).join("")}</div>
  <div id="banner"></div>
  <button class="sacola" data-act="sacola">${SVG_BAG}<span>Sacola Pronta</span></button>
  <div class="filtros" id="filtros"></div>
  <div id="promos"></div>
  <div class="sec-t">O que dá vontade hoje?</div>
  <div class="cats" id="cats"></div>
  <div class="sec-t" id="lojas-t"></div><div class="lojas" id="lista"></div>`;
}
function ultimasLojas() {
  const vistos = [], out = [];
  S.pedidos.forEach((p) => { if (!vistos.includes(p.restaurantId)) { vistos.push(p.restaurantId); const l = lojaPorId(p.restaurantId); if (l) out.push(l); } });
  return out.slice(0, 3);
}
const ntxt = (s) => norm(String(s || ""));
function pintaInicio() {
  // faixa do motoboy com as últimas lojas
  const ult = ultimasLojas();
  const abertas = S.lojas.filter((l) => l.aberto).slice(0, 2);
  const usar = ult.length ? ult : abertas;
  const chave = (ult.length ? "u:" : "a:") + usar.map((l) => l.id).join(",");
  const ban = document.getElementById("banner"); if (!ban) return;
  if (usar.length && chave !== S.bannerKey) {
    S.bannerKey = chave;
    ban.innerHTML = `<div class="road ${S.motoVisto ? "done" : ""}"><div class="moto">${SVG_MOTO}</div>
      <div class="ultimas"><small>${ult.length ? "Últimas lojas" : "Abertas agora"}</small>${usar.map((l) => `<button data-act="loja" data-id="${esc(l.id)}">🛵 ${esc(l.nome)}</button>`).join("")}</div></div>`;
    if (!S.motoVisto) setTimeout(() => { S.motoVisto = true; }, 3300);
  } else if (!usar.length) { S.bannerKey = ""; ban.innerHTML = ""; }
  // filtros marrons
  const f = (k, nome) => `<button class="fbtn ${S.filtro === k ? "on" : ""}" data-act="filtro" data-f="${k}">${nome}</button>`;
  document.getElementById("filtros").innerHTML = f("frete", "Frete grátis") + f("perto", "Perto de mim");
  // promoções de hoje (carrossel)
  const promos = S.lojas.filter((l) => l.promoHome === true && l.aberto).slice(0, 5);
  const pr = document.getElementById("promos");
  if (promos.length) {
    if (S.slide >= promos.length) S.slide = 0;
    pr.innerHTML = `<div class="sec-t">Promoções de hoje</div><div class="promo-win"><div class="promo-trk" id="trk" style="transform:translateX(-${S.slide * 100}%)">
      ${promos.map((l, i) => `<div class="slide s${i % 3}"><div class="tx"><span class="tg">Promoção de hoje</span><span class="nm">${esc(l.nome)}</span>
        <span class="hd">${esc(typeof l.promoHome === "string" ? l.promoHome : "Promoção hoje")}</span><button class="go" data-act="loja" data-id="${esc(l.id)}">Pedir já</button></div>${USE(ARTES[i % ARTES.length], "art")}</div>`).join("")}
    </div></div>${promos.length > 1 ? `<div class="dots" id="dots">${promos.map((_, i) => `<i class="${i === S.slide ? "on" : ""}" data-act="slide" data-i="${i}"></i>`).join("")}</div>` : ""}`;
    pr.dataset.n = promos.length;
  } else { pr.innerHTML = ""; pr.dataset.n = 0; }
  // categorias
  document.getElementById("cats").innerHTML = CATS.map((c) => `<button class="cat-b ${S.cat === c.k ? "on" : ""}" data-act="cat" data-k="${c.k}"><div class="ic" style="background:${c.bg}">${USE(c.art)}</div>${c.nome}</button>`).join("");
  // lista de lojas
  let lista = S.lojas.slice();
  const distOf = (l) => (hasLoc(S.perfil) && hasLoc(l) ? km({ lat: +S.perfil.lat, lng: +S.perfil.lng }, { lat: +l.lat, lng: +l.lng }) : null);
  let vazio = "Ainda não há lojas por aqui.<br>Volte daqui a pouco!";
  let titulo = "Restaurantes para você";
  if (S.cat) { const c = CATS.find((x) => x.k === S.cat); lista = lista.filter((l) => ntxt((l.tipo || "") + " " + (l.nome || "")).includes(c.k)); vazio = `Nenhuma loja de ${c.nome.toLowerCase()} por enquanto.`; titulo = c.nome; }
  if (S.busca.trim()) { const q = ntxt(S.busca.trim()); lista = lista.filter((l) => ntxt((l.nome || "") + " " + (l.tipo || "")).includes(q)); vazio = "Não encontramos nenhuma loja com esse nome."; titulo = "Resultado da busca"; }
  if (S.filtro === "frete") { lista = lista.filter(freteGratis); vazio = "Nenhuma loja com frete grátis hoje."; titulo = "Com frete grátis hoje"; }
  else if (S.filtro === "promo") { lista = lista.filter((l) => l.promoHome === true); vazio = "Nenhuma promoção no momento."; titulo = "Em promoção"; }
  else if (S.filtro === "perto") {
    lista = lista.map((l) => ({ ...l, _d: distOf(l) })).filter((l) => l._d !== null && l._d <= 15).sort((a, b) => a._d - b._d);
    vazio = hasLoc(S.perfil) ? "Nenhuma loja encontrada num raio de 15 km." : "Salve sua localização no Perfil para ver as lojas perto de você."; titulo = "Perto de você";
  } else lista.sort((a, b) => (b.aberto ? 1 : 0) - (a.aberto ? 1 : 0) || String(a.nome).localeCompare(String(b.nome), "pt-BR"));
  document.getElementById("lojas-t").textContent = titulo;
  document.getElementById("lista").innerHTML = lista.length ? lista.map((l) => cardLoja(l, l._d ?? distOf(l))).join("") : `<div class="empty">${vazio}</div>`;
}
function cardLoja(l, d) {
  const promo = "";
  const dist = d != null ? `<span class="tag km">${d < 1 ? "menos de 1 km" : d.toFixed(1).replace(".", ",") + " km"}</span>` : "";
  return `<button class="loja ${l.aberto ? "" : "fech"}" data-act="loja" data-id="${esc(l.id)}">
    <div class="loja-av">${l.logo && String(l.logo).startsWith("data:image/") ? `<img src="${esc(l.logo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:16px">` : esc(String(l.nome || "?").trim().charAt(0).toUpperCase())}</div>
    <div class="col"><span class="nome">${esc(l.nome)}</span>
      <span class="meta">${l.aberto ? "Aberta" : "Fechada agora"}${l.tipo ? " · " + esc(l.tipo) : ""}${l.tempoPreparo ? " · " + esc(l.tempoPreparo) : ""} · ${freteGratis(l) ? "Frete grátis" : money(l.taxaEntrega)}</span>
      ${promo}${freteGratis(l) ? `<span class="tag fg">Frete grátis</span>` : ""}${dist}</div></button>`;
}

// ---------- loja ----------
function abrirLoja(id, reorder) {
  fechaLoja(); S.lojaId = id; S.catLoja = ""; S.produtos = []; S.reorder = !!reorder;
  S.unsubLoja = onSnapshot(collection(db, "restaurants", id, "produtos"), (s) => {
    S.produtos = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (S.reorder) {
      S.reorder = false; refazPedido();
      if (S.cart.itens.length && S.cart.rid === id) { S.sacolaTela = true; render(); window.scrollTo(0, 0); return; }
    }
    refreshLoja();
  }, falha);
  S.unsubBrindes = onSnapshot(collection(db, "restaurants", id, "brindes"), (s) => {
    S.brindes = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((b) => b.ativo !== false).sort((a, b) => (Number(a.pontos) || 0) - (Number(b.pontos) || 0));
    if (S.pontosTela) viewPontos(); else if (S.lojaId && !S.prodId && !S.sacolaTela) refreshLoja();
  }, falha);
  render(); window.scrollTo(0, 0);
}
function fechaLoja() { if (S.unsubLoja) { try { S.unsubLoja(); } catch (e) {} } S.unsubLoja = null; if (S.unsubBrindes) { try { S.unsubBrindes(); } catch (e) {} } S.unsubBrindes = null; S.brindes = []; S.pontosTela = false; S.lojaId = null; S.prodId = null; S.sacolaTela = false; }
function viewLoja() {
  const l = lojaPorId(S.lojaId);
  if (!l) { fechaLoja(); return render(); }
  app.innerHTML = `<div id="loja-root">
    <div class="capa">${l.capa && String(l.capa).startsWith("data:image/") ? `<img src="${esc(l.capa)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : ""}<button class="voltar" data-act="voltar" aria-label="Voltar" style="z-index:2">${ICON.back}</button>${(() => {
      const lg = l.logo && String(l.logo).startsWith("data:image/") ? `<img src="${esc(l.logo)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc(String(l.nome || "?").trim().charAt(0).toUpperCase());
      return l.capa && String(l.capa).startsWith("data:image/")
        ? `<div style="position:absolute;left:20px;bottom:14px;z-index:2;width:78px;height:78px;border-radius:18px;overflow:hidden;border:3px solid #fff;background:var(--foto);display:flex;align-items:center;justify-content:center;font-size:30px;color:var(--coral-d)">${lg}</div>`
        : (l.logo && String(l.logo).startsWith("data:image/") ? `<div style="width:110px;height:110px;border-radius:24px;overflow:hidden">${lg}</div>` : lg);
    })()}</div>
    <div class="sheet-top"><div class="nome">${esc(l.nome)}</div>
      <div class="meta">${l.tipo ? esc(l.tipo) + " · " : ""}${l.endereco ? esc(l.endereco) : "Peça direto da loja"}</div>
      <div class="chips"><span class="chp ${l.aberto ? "dk" : ""}">${l.aberto ? "Aberta agora" : "Fechada agora"}</span>${l.tempoPreparo ? `<span class="chp">${esc(l.tempoPreparo)}</span>` : ""}<span class="chp ${freteGratis(l) ? "gr" : ""}">${freteGratis(l) ? "Frete grátis" : "Entrega " + money(l.taxaEntrega)}</span></div>
      <div id="pt-slot"></div><div id="content"></div></div></div><div id="cartbar"></div>`;
  refreshLoja();
}
const CATS_PADRAO = ["Hambúrgueres", "Porções", "Sobremesas", "Bebidas"];
function catsDaLoja(l, prods) {
  const ordem = Array.isArray(l.categorias) && l.categorias.length ? l.categorias : CATS_PADRAO;
  const pres = new Map();
  prods.filter((p) => !p.combo).forEach((p) => { const k = norm(p.categoria || "Outros"); if (!pres.has(k)) pres.set(k, p.categoria || "Outros"); });
  const out = [];
  ordem.forEach((n) => { const k = norm(n); if (pres.has(k)) { out.push(n); pres.delete(k); } });
  [...pres.values()].sort((a, b) => a.localeCompare(b, "pt-BR")).forEach((n) => out.push(n));
  return out;
}
// destaca a aba da categoria que está na tela
function pintaAbas() {
  const bar = document.getElementById("abas"); if (!bar) return;
  const secs = [...document.querySelectorAll("[id^=cat-]")]; if (!secs.length) return;
  let atual = 0;
  secs.forEach((el, i) => { if (el.getBoundingClientRect().top <= 110) atual = i; });
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && window.scrollY > 50) atual = secs.length - 1;
  if (S._forca !== undefined && S._forca !== null) atual = S._forca;
  [...bar.children].forEach((b, i) => {
    const on = i === atual;
    b.style.background = on ? "var(--navy)" : "#fff"; b.style.color = on ? "#fff" : "var(--navy)"; b.style.borderColor = on ? "var(--navy)" : "var(--line)";
    if (on && S._abaAtual !== i && (S._forca === undefined || S._forca === null)) { S._abaAtual = i; try { b.scrollIntoView({ block: "nearest", inline: "center" }); } catch (e) {} }
  });
}
["touchstart", "wheel"].forEach((ev) => window.addEventListener(ev, () => { if (S._forca !== undefined && S._forca !== null) { S._forca = null; } }, { passive: true }));
window.addEventListener("scroll", () => { if (S.lojaId && !S.prodId && !S.sacolaTela) pintaAbas(); }, { passive: true });
function refreshLoja() {
  const l = lojaPorId(S.lojaId); const c = document.getElementById("content"); if (!c || !l) return;
  const combos = S.produtos.filter((p) => p.combo && p.disponivel !== false);
  const cats = catsDaLoja(l, S.produtos);
  const bannerCombos = combos.map((p) => `<button class="promo-box" data-act="prod" data-id="${esc(p.id)}" style="width:100%;text-align:left;margin-bottom:8px">
      <span style="font-size:12px;font-weight:700;letter-spacing:.04em">🔥 COMBO EM PROMOÇÃO</span>
      <span style="font-size:16px;font-weight:700">${esc(p.nome)}</span>
      <span style="font-size:13px;font-weight:500">${Number(p.precoNormal) > Number(p.preco) ? `<s style="opacity:.7">${money(p.precoNormal)}</s> ` : ""}por <b>${money(p.preco)}</b> · toque para ver o que vem</span></button>`).join("");
  const abas = cats.length ? `<div id="abas" style="position:sticky;top:0;z-index:6;background:var(--bg);margin:0 -20px;padding:calc(10px + env(safe-area-inset-top)) 20px 10px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--line)">${cats.map((k, i) => `<button data-act="catloja" data-i="${i}" style="flex:none;padding:10px 16px;border-radius:999px;font-weight:600;font-size:14px;white-space:nowrap;border:1.5px solid var(--line);background:#fff;color:var(--navy)">${esc(k)}</button>`).join("")}</div>` : "";
  const secoes = cats.map((k, i) => {
    const itens = S.produtos.filter((p) => !p.combo && norm(p.categoria || "Outros") === norm(k)).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    return `<div class="cat" id="cat-${i}" style="margin-top:18px;scroll-margin-top:80px">${esc(k)}</div>${itens.map((p) => cardProd(p)).join("")}`;
  }).join("");
  c.innerHTML = bannerCombos + (l.aberto ? "" : `<div class="card sand"><div class="col"><b>Loja fechada agora</b><span style="font-size:13px;color:var(--muted)">Você pode ver o cardápio, mas só consegue pedir quando ela abrir.</span></div></div>`)
    + abas + secoes + (cats.length ? `<div style="height:70vh" aria-hidden="true"></div>` : "")
    + (cats.length || combos.length ? "" : `<div class="empty">Esta loja ainda não tem itens no cardápio.</div>`);
  pintaAbas();
  const slot = document.getElementById("pt-slot");
  if (slot) {
    const pt = pontosDaLoja(l);
    slot.innerHTML = (l.pontosAtivo === true && !l.pontosEncerrado) || pt.saldo > 0
      ? `<button data-act="pontos" style="display:inline-flex;align-items:center;gap:8px;background:#7B4B2A;color:#fff;font-weight:600;font-size:14px;padding:10px 16px;border-radius:999px;margin:2px 0 6px">${ICON.selo}<span>Meus pontos · ${pt.saldo} pts</span></button>` : "";
  }
  const n = S.cart.rid === l.id ? qtdTotal() : 0;
  document.getElementById("cartbar").innerHTML = n ? `<button class="barra-sac" data-act="ver-sacola"><span>Ver sacola · ${n}</span><b>${money(subtotal())}</b></button>` : "";
}
const fotoProd = (p, tam) => (typeof p.foto === "string" && p.foto.startsWith("data:image/") ? `<img src="${esc(p.foto)}" alt="" style="width:${tam}px;height:${tam}px;object-fit:cover;display:block">` : "🍽️");
function cardProd(p) {
  const off = p.disponivel === false;
  return `<button class="prod ${off ? "off" : ""}" data-act="prod" data-id="${esc(p.id)}"><div class="thumb">${fotoProd(p, 74)}</div>
    <div class="col"><span class="pn">${esc(p.nome)}</span>${p.descricao ? `<span class="pd">${esc(p.descricao)}</span>` : ""}${off ? `<span class="esg">Esgotado hoje</span>` : `<span class="pp">${money(p.preco)}</span>`}</div></button>`;
}

const pontosDaLoja = (l) => calcPontos(S.pedidos.filter((p) => p.restaurantId === l.id), S.resgates.filter((r) => r.rid === l.id), l);
function viewPontos() {
  const l = lojaPorId(S.lojaId);
  if (!l) { S.pontosTela = false; return render(); }
  const pt = pontosDaLoja(l);
  const meus = S.resgates.filter((r) => r.rid === l.id);
  const stRes = { pendente: "Aguardando a loja", entregue: "Entregue", recusado: "Recusado (pontos devolvidos)" };
  app.innerHTML = `<div class="cab"><button class="voltar line" data-act="voltar" aria-label="Voltar">${ICON.back}</button><span class="t">meus pontos</span></div>
  <div class="page">
    <div class="card" style="text-align:center;padding:22px 16px;background:#7B4B2A;color:#fff;border:0">
      <div style="font-size:13px;opacity:.85;font-weight:600">${esc(l.nome)}</div>
      <div style="font-family:'Unbounded',sans-serif;font-weight:700;font-size:44px;line-height:1.1;margin:6px 0">${pt.saldo}</div>
      <div style="font-size:14px;font-weight:600">pontos</div>
      ${pt.prox !== null ? `<div style="margin-top:10px;font-size:13px;background:rgba(255,255,255,.18);display:inline-block;padding:6px 12px;border-radius:999px">${pt.prox === 0 ? "Vencem hoje" : pt.prox === 1 ? "1 dia para expirar" : pt.prox + " dias para expirar"}</div>` : `<div style="margin-top:10px;font-size:13px;opacity:.85">Você ainda não tem pontos nesta loja</div>`}
    </div>
    <p style="font-size:13px;color:var(--muted);line-height:1.5;margin:12px 2px">Ganhe <b>1 ponto a cada R$ 1</b> em itens (sem a entrega), quando o pedido é entregue. Os pontos valem <b>só nesta loja</b> e expiram <b>90 dias</b> depois da data de cada pedido.${l.pontosEncerrado ? "<br><b>Esta loja encerrou o programa:</b> não gera pontos novos, mas você ainda pode trocar os que já tem até vencerem." : ""}</p>
    <div class="cat" style="margin-top:14px">Trocar por brindes</div>
    ${S.brindes.length ? S.brindes.map((b) => { const ok = pt.saldo >= (Number(b.pontos) || 0); return `<div class="card" style="display:flex;align-items:center;gap:12px;margin-top:8px"><div class="col" style="flex:1;min-width:0"><b>${esc(b.nome)}</b><span style="color:var(--muted);font-size:13px">${Number(b.pontos) || 0} pontos</span></div><button class="btn ${ok ? "coral" : "line"}" style="flex:none;padding:10px 16px" data-act="trocar" data-id="${esc(b.id)}" ${ok ? "" : "disabled"}>${ok ? "Trocar" : "Faltam " + ((Number(b.pontos) || 0) - pt.saldo)}</button></div>`; }).join("") : `<div class="empty">Esta loja ainda não cadastrou brindes.</div>`}
    ${meus.length ? `<div class="cat" style="margin-top:18px">Meus resgates</div>${meus.map((r) => `<div class="card" style="margin-top:8px"><div class="col"><b>${esc(r.nome)}</b><span style="color:var(--muted);font-size:13px">${Number(r.pontos) || 0} pontos · ${esc(stRes[r.status] || r.status)}</span></div></div>`).join("")}
    <p style="font-size:13px;color:var(--muted);margin:10px 2px">O brinde vai junto no seu próximo pedido nesta loja.</p>` : ""}
  </div>`;
}
// ---------- produto ----------
function viewProduto() {
  const l = lojaPorId(S.lojaId), p = S.produtos.find((x) => x.id === S.prodId);
  if (!l || !p) { S.prodId = null; return render(); }
  const ok = p.disponivel !== false && l.aberto;
  app.innerHTML = `<div class="foto-g"><button class="voltar" data-act="voltar" aria-label="Voltar">${ICON.back}</button>${typeof p.foto === "string" && p.foto.startsWith("data:image/") ? `<img src="${esc(p.foto)}" alt="">` : "🍽️"}</div>
    <div class="sheet-top prd"><div class="lin"><div class="pnome">${esc(p.nome)}</div><div class="ppreco">${money(p.preco)}</div></div>
      ${p.combo && Array.isArray(p.itens) && p.itens.length ? `<div class="pdesc"><b style="color:var(--navy)">🔥 O combo inclui:</b><br>${p.itens.map((i) => `${esc(i.qtd)}x ${esc(i.nome)}`).join("<br>")}${Number(p.precoNormal) > Number(p.preco) ? `<br><br>Separado: <s>${money(p.precoNormal)}</s> · No combo: <b style="color:var(--navy)">${money(p.preco)}</b>` : ""}</div>` : p.descricao ? `<div class="pdesc">${esc(p.descricao)}</div>` : ""}
      <div class="meta">${esc(l.nome)}</div>
      ${p.disponivel === false ? `<span class="esg">Esgotado hoje</span>` : !l.aberto ? `<span class="esg">Loja fechada agora</span>` : ""}</div>
    <div class="rodape"><div class="step"><button data-act="pmenos" aria-label="Menos">−</button><span id="qp">${S.qtdProd}</span><button data-act="pmais" aria-label="Mais">+</button></div>
      <button class="btn-add" data-act="padd" ${ok ? "" : "disabled"}><span>Adicionar</span><span id="qtot">${money((Number(p.preco) || 0) * S.qtdProd)}</span></button></div>`;
}
const pAtual = () => S.produtos.find((x) => x.id === S.prodId);
function attQtd() {
  const p = pAtual(); if (!p) return;
  document.getElementById("qp").textContent = S.qtdProd;
  document.getElementById("qtot").textContent = money((Number(p.preco) || 0) * S.qtdProd);
}

// ---------- sacola ----------
function addItem(p, l, n = 1) {
  if (S.cart.rid !== l.id) S.cart = { rid: l.id, nome: l.nome, itens: [] };
  const ex = S.cart.itens.find((i) => i.id === p.id);
  if (ex) ex.qtd += n; else S.cart.itens.push({ id: p.id, nome: p.nome, preco: Number(p.preco) || 0, qtd: n, foto: "" });
  salvaCart();
}
function refazPedido() {
  const ult = S.pedidos.find((p) => p.restaurantId === S.lojaId); const l = lojaPorId(S.lojaId);
  if (!ult || !l) return;
  S.cart = { rid: l.id, nome: l.nome, itens: [] };
  let faltou = 0;
  (ult.itens || []).forEach((i) => {
    const p = S.produtos.find((x) => (i.produtoId && x.id === i.produtoId) || x.nome === i.nome);
    if (p && p.disponivel !== false) addItem(p, l, Number(i.qtd) || 1); else faltou++;
  });
  salvaCart();
  if (faltou) toast(`${faltou} item(ns) do último pedido não estão disponíveis agora.`);
  if (!S.cart.itens.length) toast("Nenhum item do último pedido está disponível agora.");
}
function viewSacola() {
  const l = lojaPorId(S.cart.rid);
  if (!l || !S.cart.itens.length) {
    app.innerHTML = `<div class="cab"><button class="voltar line" data-act="voltar" aria-label="Voltar">${ICON.back}</button><span class="t">sua sacola</span></div>
      <div class="page"><div class="empty">Sua sacola está vazia.<br>Escolha uma loja e adicione itens.</div></div>`;
    return;
  }
  const pg = (v) => `<button type="button" class="pg ${S.pagto === v ? "on" : ""}" data-act="pagto" data-v="${v}">${v}</button>`;
  app.innerHTML = `<div class="cab"><button class="voltar line" data-act="voltar" aria-label="Voltar">${ICON.back}</button><span class="t">sua sacola</span></div>
    <div class="page"><p class="sub" style="margin-top:6px">${esc(l.nome)}</p>
      <div id="cart-itens">${linhasCarrinho()}</div>
      <form id="f-pedido">
        <div class="h3">Pagamento (na entrega)</div>
        <div class="pags">${pg("Dinheiro")}${pg("Pix na entrega")}${pg("Cartão na entrega")}</div>
        <input type="hidden" name="pagamento" id="pagto-in" value="${esc(S.pagto)}">
        <div class="h3">Endereço de entrega</div>
        <input class="inp" name="endereco" required maxlength="140" value="${esc(S.perfil.endereco)}" placeholder="Rua, número, bairro">
        <div class="h3">Seu telefone / WhatsApp</div>
        <input class="inp" name="telefone" type="tel" inputmode="tel" required maxlength="20" value="${esc(S.perfil.telefone)}">
        <div class="h3">Observação (opcional)</div>
        <textarea class="inp" name="obs" maxlength="200" placeholder="Ex.: sem cebola"></textarea>
      </form>
      <div class="card" id="cart-calc" style="margin-top:18px">${calcHtml(subtotal(), taxaDe(l))}</div>
      ${l.aberto ? "" : `<div class="err">A loja está fechada agora. Você só consegue pedir quando ela abrir.</div>`}</div>
    <div class="rodape"><button class="btn-add" type="submit" form="f-pedido" ${l.aberto ? "" : "disabled"}><span>${l.aberto ? "Fazer pedido" : "Loja fechada"}</span><span id="rod-tot">${money(subtotal() + taxaDe(l))}</span></button></div>`;
}
function linhasCarrinho() {
  return S.cart.itens.map((i) => {
    const p = S.produtos.find((x) => x.id === i.id);
    return `<div class="it"><div class="thumb">${p ? fotoProd(p, 64) : "🍽️"}</div><div class="col"><span class="n">${esc(i.nome)}</span><span class="o">${money(i.preco)} cada</span></div>
    <div class="dir"><span>${money(i.preco * i.qtd)}</span><div class="mini"><button data-act="menos" data-id="${esc(i.id)}">−</button><span>${i.qtd}</span><button data-act="mais" data-id="${esc(i.id)}">+</button></div></div></div>`;
  }).join("");
}
const calcHtml = (sub, taxa) => `<div class="tot-l"><span>Itens</span><span>${money(sub)}</span></div><div class="tot-l" style="margin-top:6px"><span>Entrega</span><span>${taxa ? money(taxa) : "Grátis"}</span></div><div class="tot-g" style="margin-top:10px"><span>Total</span><span>${money(sub + taxa)}</span></div>`;
function attSacola() {
  const l = lojaPorId(S.cart.rid);
  if (!l || !S.cart.itens.length) { S.sacolaTela = false; return render(); }
  document.getElementById("cart-itens").innerHTML = linhasCarrinho();
  document.getElementById("cart-calc").innerHTML = calcHtml(subtotal(), taxaDe(l));
  const r = document.getElementById("rod-tot"); if (r) r.textContent = money(subtotal() + taxaDe(l));
}

// ---------- pedidos ----------
function viewPedidos() {
  return `<div class="title">meus pedidos</div>
  ${S.pedidos.length ? S.pedidos.map(cardPedido).join("") : `<div class="empty">Você ainda não fez nenhum pedido.<br>Que tal escolher uma loja?</div>`}`;
}
function cardPedido(p) {
  const [nome, cor, passo] = STATUS[p.status] || [p.status, "", 0];
  const l = lojaPorId(p.restaurantId);
  const itens = (p.itens || []).map((i) => `${esc(i.qtd)}x ${esc(i.nome)}`).join("<br>");
  const barra = passo ? `<div class="steps">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= passo ? "on" : ""}"></i>`).join("")}</div>` : "";
  return `<button class="card ped ${p.status === "novo" ? "novo" : ""}" data-act="pedido" data-id="${esc(p.id)}"><div class="row"><b style="font-size:15px;font-weight:600">${esc(l ? l.nome : "Loja")}</b><span class="pill ${cor}">${nome}</span></div>
    <div class="itens">#${esc(p.id.slice(-5).toUpperCase())} · ${ago(millis(p.createdAt))}<br>${itens}</div>${barra}
    <div class="row" style="margin-top:8px"><span class="itens" style="margin:0">${esc(p.pagamento || "")}</span><b>${money(p.total)}</b></div></button>`;
}
// acompanhar pedido (igual ao layout)
function viewPedido(soAtualiza) {
  const p = S.pedidos.find((x) => x.id === S.pedidoId);
  if (!p) { if (soAtualiza) return; app.innerHTML = `<div class="cab"><button class="voltar line" data-act="voltar" aria-label="Voltar">${ICON.back}</button><span class="t">seu pedido</span></div><div class="page"><div class="empty">Enviando seu pedido…</div></div>`; return; }
  const l = lojaPorId(p.restaurantId);
  const rec = p.status === "recusado";
  const cur = { novo: 1, preparo: 2, pronto: 2, saiu: 3, entregue: 5 }[p.status] ?? 1;
  const etapas = [
    ["Pedido enviado", hora(millis(p.createdAt))],
    ["Pedido aceito", p.status === "novo" ? "Aguardando a loja aceitar" : "A loja aceitou o seu pedido"],
    [p.status === "pronto" ? "Pronto" : "Em preparo", p.status === "pronto" ? "Seu pedido está pronto, aguardando o entregador" : "Estamos preparando o seu pedido"],
    ["Saiu para entrega", p.status === "saiu" ? "O entregador está a caminho" : ""],
    ["Entregue", p.status === "entregue" ? "Bom apetite!" : ""],
  ];
  const tl = etapas.map(([t, sub], i) => {
    const est = i < cur ? "ok" : i === cur ? "now" : "fut";
    const ultimo = i === etapas.length - 1;
    return `<div class="p"><div class="l"><div class="dot ${est}">${est === "ok" ? ICON.check : ""}</div>${ultimo ? "" : `<div class="ln ${i < cur - 1 ? "ok" : ""}"></div>`}</div>
      <div class="tx ${est === "fut" ? "fut" : ""}"><b>${esc(t)}</b>${sub && est !== "fut" ? `<span>${esc(sub)}</span>` : ""}</div></div>`;
  }).join("");
  const zap = l && String(l.telefone || "").replace(/\D/g, "");
  const nomeSt = rec ? "pedido recusado" : (STATUS[p.status] ? (p.status === "novo" ? "aguardando a loja" : STATUS[p.status][0].toLowerCase()) : p.status);
  app.innerHTML = `<div class="cab"><button class="voltar line" data-act="voltar" aria-label="Voltar">${ICON.back}</button><span class="t">seu pedido</span></div>
    <div class="page"><div class="cartao-st ${rec ? "rec" : ""}"><span class="a">Pedido #${esc(p.id.slice(-5).toUpperCase())} · ${esc(l ? l.nome : "Loja")}</span><span class="b">${esc(nomeSt)}</span>
      <span class="c">${rec ? "A loja não pôde atender este pedido. Tente outra loja ou fale com ela." : p.status === "entregue" ? "Pedido entregue" : l && l.tempoPreparo ? "Previsão de entrega: " + esc(l.tempoPreparo) : "Total " + money(p.total)}</span>
      <svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="#FFF4E8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"><polyline points="36,38 56,60 36,82"/><polyline points="62,38 82,60 62,82"/></g></svg></div>
      ${rec ? "" : `<div class="tl">${tl}</div>`}
      <div class="card" style="margin-top:22px"><div class="itens" style="margin:0">${(p.itens || []).map((i) => `${esc(i.qtd)}x ${esc(i.nome)}`).join("<br>")}</div>
        <div class="row" style="margin-top:8px"><span class="itens" style="margin:0">${esc(p.pagamento || "")}</span><b>${money(p.total)}</b></div></div></div>
    ${zap ? `<div class="rodape"><a class="btn line block big" href="https://wa.me/55${zap.replace(/^55/, "")}" target="_blank" rel="noopener">Falar com a loja</a></div>` : ""}`;
}

// ---------- perfil ----------
function viewPerfil() {
  const p = S.perfil;
  return `<div class="title">meu perfil</div>
  <form id="f-perfil">
    <label>Nome de usuário</label><input class="inp" name="usuario" required minlength="3" maxlength="20" value="${esc(p.usuario)}">
    <label>Telefone / WhatsApp</label><input class="inp" name="telefone" type="tel" inputmode="tel" maxlength="20" value="${esc(p.telefone)}">
    <label>Endereço ou bairro</label><input class="inp" name="endereco" maxlength="140" value="${esc(p.endereco)}">
    <label>Localização</label><button type="button" class="btn line block" data-act="gps">📍 Atualizar minha localização</button>
    <div id="locmsg" class="ok-msg">${esc(S.locMsg || (hasLoc(p) ? "✓ Localização salva" : ""))}</div>
    ${S.erro ? `<div class="err">${esc(S.erro)}</div>` : ""}
    <button class="btn coral block big" style="margin-top:18px" type="submit">Salvar</button>
  </form>
  <button class="btn line block" style="margin-top:12px" data-act="sair">Sair da conta</button>
  <p class="sub" style="margin-top:18px;text-align:center">${esc(S.user.email)}</p>`;
}

// ---------- ações ----------
const erroMsg = (e) => ({
  "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/invalid-email": "E-mail inválido.",
  "auth/user-not-found": "E-mail ou senha incorretos.", "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/email-already-in-use": "Esse e-mail já tem cadastro. Toque em Entrar.", "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/network-request-failed": "Sem internet. Tente de novo.", "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
}[e && e.code] || "Algo deu errado. Tente de novo.");
const guardaDraft = () => {
  const f = document.querySelector("form"); if (!f) return;
  const d = Object.fromEntries(new FormData(f)); delete d.senha; S.draft = { ...S.draft, ...d };
};
const ações = {
  pular: () => fimIntro(),
  modo: (t) => { guardaDraft(); S.authMode = t.dataset.modo; S.erro = ""; viewAuth(); },
  view: (t) => { S.view = t.dataset.v; S.erro = ""; refresh(true); window.scrollTo(0, 0); },
  sair: () => { S.cart = { rid: "", nome: "", itens: [] }; salvaCart(); S.draft = {}; S.loc = null; S.locMsg = ""; signOut(auth); },
  esqueci: async () => {
    const email = (document.querySelector("#f-entrar [name=email]") || {}).value;
    if (!email) { S.erro = "Digite seu e-mail e toque em “Esqueci minha senha” de novo."; return viewAuth(); }
    try { await sendPasswordResetEmail(auth, email.trim()); toast("Enviamos um e-mail para trocar a senha."); } catch (e) { S.erro = erroMsg(e); viewAuth(); }
  },
  "ja-confirmei": async () => {
    S.erro = "";
    try { await auth.currentUser.reload(); S.user = auth.currentUser; } catch (e) { S.erro = "Não consegui verificar agora. Tente de novo."; return viewVerificar(); }
    if (S.user.emailVerified) { S.loading = false; render(); }
    else { S.erro = "Ainda não apareceu a confirmação. Toque no link do e-mail e depois em “Já confirmei”."; viewVerificar(); }
  },
  reenviar: async () => {
    try { await sendEmailVerification(auth.currentUser); toast("E-mail reenviado. Confira a caixa de entrada e o spam."); }
    catch (e) { toast(e && e.code === "auth/too-many-requests" ? "Muitas tentativas. Espere alguns minutos." : "Não consegui reenviar. Tente de novo."); }
  },
  gps: (t) => {
    const msg = document.getElementById("locmsg");
    if (!navigator.geolocation) { if (msg) { msg.style.color = "#9E1C12"; msg.textContent = "Seu aparelho não deixou pegar a localização. Digite o endereço abaixo."; } return; }
    t.disabled = true; if (msg) { msg.style.color = ""; msg.textContent = "Buscando sua localização…"; }
    navigator.geolocation.getCurrentPosition((pos) => {
      S.loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }; S.locMsg = "✓ Localização captada";
      t.disabled = false; const m = document.getElementById("locmsg"); if (m) { m.style.color = ""; m.textContent = S.locMsg; }
    }, () => {
      t.disabled = false; const m = document.getElementById("locmsg");
      if (m) { m.style.color = "#9E1C12"; m.textContent = "Não consegui pegar a localização. Permita o acesso ou digite o endereço abaixo."; }
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
  },
  filtro: (t) => { S.filtro = S.filtro === t.dataset.f ? "" : t.dataset.f; pintaInicio(); },
  cat: (t) => { S.cat = S.cat === t.dataset.k ? "" : t.dataset.k; pintaInicio(); },
  hslide: (t) => { S.hslide = Number(t.dataset.i) || 0; aplicaHero(); },
  slide: (t) => { S.slide = Number(t.dataset.i) || 0; aplicaSlide(); },
  loja: (t) => abrirLoja(t.dataset.id),
  voltar: () => {
    if (S.pedidoId) S.pedidoId = null;
    else if (S.pontosTela) S.pontosTela = false;
    else if (S.sacolaTela) S.sacolaTela = false;
    else if (S.prodId) S.prodId = null;
    else fechaLoja();
    render(); window.scrollTo(0, 0);
  },
  sacola: () => {
    const ult = S.pedidos[0];
    if (!ult) return toast("Faça seu primeiro pedido e depois é só tocar aqui para pedir de novo.");
    if (!lojaPorId(ult.restaurantId)) return toast("Essa loja não está disponível agora.");
    abrirLoja(ult.restaurantId, true);
  },
  "ver-sacola": () => {
    if (!S.cart.itens.length) return toast("Sua sacola está vazia. Escolha uma loja e adicione itens.");
    S.sacolaTela = true; render(); window.scrollTo(0, 0);
  },
  pontos: () => { S.pontosTela = true; render(); window.scrollTo(0, 0); },
  trocar: async (t) => {
    const l = lojaPorId(S.lojaId), b = S.brindes.find((x) => x.id === t.dataset.id); if (!l || !b) return;
    const pt = pontosDaLoja(l); if (pt.saldo < (Number(b.pontos) || 0)) return toast("Você não tem pontos suficientes.");
    if (!confirm(`Trocar ${Number(b.pontos) || 0} pontos por "${b.nome}"?`)) return;
    t.disabled = true;
    try {
      await addDoc(collection(db, "resgates"), { rid: l.id, clienteId: S.user.uid, clienteNome: S.perfil.usuario, clienteTelefone: S.perfil.telefone || "", brindeId: b.id, nome: b.nome, pontos: Number(b.pontos) || 0, status: "pendente", createdAt: serverTimestamp() });
      toast("Troca feita! O brinde vai junto no seu próximo pedido.");
    } catch (er) { console.error(er); t.disabled = false; toast("Não consegui trocar agora. Tente de novo."); }
  },
  catloja: (t) => {
    const el = document.getElementById("cat-" + t.dataset.i); if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 76;
    S._forca = +t.dataset.i; pintaAbas();
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  },
  prod: (t) => { S.prodId = t.dataset.id; S.qtdProd = 1; render(); window.scrollTo(0, 0); },
  pmais: () => { S.qtdProd = Math.min(99, S.qtdProd + 1); attQtd(); },
  pmenos: () => { S.qtdProd = Math.max(1, S.qtdProd - 1); attQtd(); },
  padd: () => {
    const l = lojaPorId(S.lojaId), p = pAtual(); if (!l || !p) return;
    if (S.cart.rid && S.cart.rid !== l.id && S.cart.itens.length && !confirm(`Sua sacola tem itens de ${S.cart.nome}. Esvaziar e começar uma nova com ${l.nome}?`)) return;
    addItem(p, l, S.qtdProd); S.prodId = null; render(); window.scrollTo(0, 0); toast("Adicionado à sacola.");
  },
  pagto: (t) => {
    S.pagto = t.dataset.v; const h = document.getElementById("pagto-in"); if (h) h.value = S.pagto;
    document.querySelectorAll(".pg").forEach((b) => b.classList.toggle("on", b.dataset.v === S.pagto));
  },
  pedido: (t) => { S.pedidoId = t.dataset.id; render(); window.scrollTo(0, 0); },
  mais: (t) => { const i = S.cart.itens.find((x) => x.id === t.dataset.id); if (i) { i.qtd++; salvaCart(); attSacola(); } },
  menos: (t) => {
    const i = S.cart.itens.find((x) => x.id === t.dataset.id); if (!i) return;
    i.qtd--; if (i.qtd <= 0) S.cart.itens = S.cart.itens.filter((x) => x !== i);
    salvaCart(); attSacola();
  },
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const f = ações[t.dataset.act]; if (f) f(t, e);
});
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "busca") { S.busca = e.target.value; pintaInicio(); }
});
function aplicaHero() {
  const trk = document.getElementById("htrk"); if (!trk) return;
  trk.style.transform = `translateX(-${S.hslide * 100}%)`;
  document.querySelectorAll("#hdots i").forEach((d, i) => d.classList.toggle("on", i === S.hslide));
}
function aplicaSlide() {
  const trk = document.getElementById("trk"); if (!trk) return;
  trk.style.transform = `translateX(-${S.slide * 100}%)`;
  document.querySelectorAll("#dots i").forEach((d, i) => d.classList.toggle("on", i === S.slide));
}

function dadosLocal(d) {
  const out = { endereco: (d.endereco || "").trim() };
  if (S.loc) { out.lat = S.loc.lat; out.lng = S.loc.lng; }
  return out;
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f));
  const btn = f.querySelector("button[type=submit]") || document.querySelector(`button[form="${f.id}"]`);
  const trava = (v) => { if (btn) btn.disabled = v; };
  if (f.id === "f-entrar") {
    trava(true); S.erro = ""; S.draft = { ...S.draft, email: d.email };
    try { await signInWithEmailAndPassword(auth, d.email.trim(), d.senha); }
    catch (er) { S.erro = erroMsg(er); viewAuth(); }
  } else if (f.id === "f-cadastro" || f.id === "f-completar") {
    S.draft = { ...S.draft, usuario: d.usuario, email: d.email, endereco: d.endereco, telefone: d.telefone };
    const usuario = (d.usuario || "").trim();
    if (usuario.length < 3) { S.erro = "O nome de usuário precisa ter pelo menos 3 letras."; return f.id === "f-cadastro" ? viewAuth() : viewCompletar(); }
    if (nomeProibido(usuario)) { S.erro = "Esse nome não é permitido. Escolha outro, sem palavrões, ofensas ou conteúdo impróprio."; return f.id === "f-cadastro" ? viewAuth() : viewCompletar(); }
    if (!S.loc && !(d.endereco || "").trim()) { S.erro = "Informe sua localização: toque em “Usar minha localização” ou digite seu endereço/bairro."; return f.id === "f-cadastro" ? viewAuth() : viewCompletar(); }
    if (!telefoneOk(d.telefone)) { S.erro = "Digite um telefone válido, com DDD. Ex.: (11) 91234-5678."; return f.id === "f-cadastro" ? viewAuth() : viewCompletar(); }
    trava(true); S.erro = "";
    const perfil = { usuario, telefone: d.telefone.trim(), telefoneConfirmado: false, ...dadosLocal(d) };
    if (f.id === "f-cadastro") {
      S.pendingPerfil = perfil;
      try {
        await createUserWithEmailAndPassword(auth, d.email.trim(), d.senha);
        try { await sendEmailVerification(auth.currentUser); } catch (e) { console.error(e); }
      } catch (er) { S.pendingPerfil = null; S.erro = erroMsg(er); viewAuth(); }
    } else {
      try {
        await setDoc(doc(db, "users", S.user.uid), { ...perfil, email: S.user.email || "", createdAt: serverTimestamp() });
        S.perfil = (await getDoc(doc(db, "users", S.user.uid))).data(); S.needPerfil = false; ligar(S.user.uid); render();
      } catch (er) { trava(false); S.erro = "Não consegui salvar. Tente de novo."; viewCompletar(); }
    }
  } else if (f.id === "f-perfil") {
    const usuario = (d.usuario || "").trim();
    if (usuario.length < 3 || nomeProibido(usuario)) { S.erro = usuario.length < 3 ? "O nome de usuário precisa ter pelo menos 3 letras." : "Esse nome não é permitido. Escolha outro."; return refresh(true); }
    if (d.telefone && !telefoneOk(d.telefone)) { S.erro = "Digite um telefone válido, com DDD."; return refresh(true); }
    trava(true); S.erro = "";
    const novo = { usuario, telefone: (d.telefone || "").trim(), ...dadosLocal(d) };
    try { await updateDoc(doc(db, "users", S.user.uid), novo); S.perfil = { ...S.perfil, ...novo }; S.locMsg = ""; toast("Perfil salvo."); refresh(true); }
    catch (er) { console.error(er); toast("Não consegui salvar."); trava(false); }
  } else if (f.id === "f-pedido") {
    const l = lojaPorId(S.cart.rid);
    if (!l || !l.aberto || !S.cart.itens.length) return toast("Essa loja não está recebendo pedidos agora.");
    if (!telefoneOk(d.telefone)) return toast("Digite um telefone válido, com DDD.");
    trava(true);
    const sub = subtotal(), taxa = taxaDe(l);
    const itens = S.cart.itens.map((i) => ({ produtoId: i.id, nome: i.nome, qtd: i.qtd, preco: i.preco }));
    try {
      const ref = await addDoc(collection(db, "orders"), {
        restaurantId: l.id, clienteId: S.user.uid, clienteNome: S.perfil.usuario, clienteTelefone: d.telefone.trim(),
        endereco: d.endereco.trim(), itens, subtotal: sub, taxaEntrega: taxa, total: sub + taxa,
        pagamento: d.pagamento, obs: (d.obs || "").trim(), status: "novo", createdAt: serverTimestamp(),
        brindes: S.resgates.filter((r) => r.rid === l.id && r.status === "pendente").map((r) => ({ resgateId: r.id, nome: r.nome })),
      });
      updateDoc(doc(db, "users", S.user.uid), { telefone: d.telefone.trim(), endereco: d.endereco.trim() }).then(() => { S.perfil.telefone = d.telefone.trim(); S.perfil.endereco = d.endereco.trim(); }).catch(() => {});
      S.cart = { rid: "", nome: "", itens: [] }; salvaCart(); fechaLoja(); S.view = "pedidos"; S.pedidoId = ref.id; render(); window.scrollTo(0, 0);
      toast("Pedido enviado! A loja já recebeu.");
    } catch (er) { console.error(er); trava(false); toast("Não consegui enviar o pedido. Tente de novo."); }
  }
});

setInterval(() => { if (S.fase === "app" && S.user && S.perfil && S.view === "pedidos" && !S.lojaId && !S.pedidoId) refresh(true); }, 30000);
setInterval(() => {
  const n = Number((document.getElementById("promos") || {}).dataset?.n || 0);
  if (S.fase === "app" && !S.lojaId && S.view === "inicio" && n > 1) { S.slide = (S.slide + 1) % n; aplicaSlide(); }
}, 4500);
setInterval(() => { if (S.fase === "app" && !S.lojaId && S.view === "inicio" && FOTOS.length > 1) { S.hslide = (S.hslide + 1) % FOTOS.length; aplicaHero(); } }, 3500);
render();
setTimeout(() => { if (S.fase === "intro" && !timers.length) abertura(); }, 0);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
