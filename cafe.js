// 隱倉咖啡 線上點餐（2026-12-22）
// 菜單、今日蛋糕、收單都在出貨幫手那邊（niyan_shipping/functions/cafe.js，D1 cafe_*），後台在出貨幫手「隱倉咖啡」分頁改。
// 網址參數：?t=5 → 第 5 桌內用（桌上 QR 用）；?m=take 外帶；?m=pre 預訂取貨。都沒帶就預設預訂取貨（從網站逛進來的人多半不在店裡）。
//          ?staff=1 → 店員幫客人點餐（從隱倉後台「幫客人點餐」進來），上面多一條可以返回後台。
// 付款一律在櫃台，這頁不碰金流。

const CAFE_API = /^(localhost|127\.)/.test(location.hostname) ? "http://127.0.0.1:8799/cafe" : "https://niyan-shipping-pages.pages.dev/cafe";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => "$" + Number(n).toLocaleString("en-US");
const WEEK = "日一二三四五六";

const SUPPLY = ["cake", "pizza", "drink"];   // 店內供應由後台切 有／沒有／售完
const CATS = [
  { id: "cake", name: { shop: "今日蛋糕", pre: "蛋糕" }, en: "Cakes" },
  { id: "whole", name: { shop: "六吋蛋糕", pre: "六吋蛋糕" }, en: "Whole Cakes" },
  { id: "gift", name: { shop: "禮盒", pre: "禮盒" }, en: "Gift Box" },
  { id: "pizza", name: { shop: "披薩", pre: "披薩" }, en: "Pizza" },
  { id: "drink", name: { shop: "飲品", pre: "飲品" }, en: "Drinks" },
  { id: "snack", name: { shop: "伴手禮", pre: "伴手禮" }, en: "Souvenirs" },
  { id: "farm", name: { shop: "農產", pre: "農產" }, en: "Farm Produce" },
  { id: "care", name: { shop: "洗沐用品", pre: "洗沐用品" }, en: "Body Care" },
  { id: "craft", name: { shop: "公仔小物", pre: "公仔小物" }, en: "Crafts" },
  { id: "etc", name: { shop: "加購", pre: "加購" }, en: "Extras" },
];
const MODES = {
  dine: { name: "內用", pay: "送出後請到櫃台告知單號並結帳，結帳後開始為您製作。" },
  take: { name: "外帶", pay: "送出後請到櫃台告知單號並結帳，結帳後開始為您製作。" },
  pre: { name: "預訂取貨", pay: "取貨時再付款就可以。收到預訂後，店員會打電話跟您確認。" },
};

const qs = new URLSearchParams(location.search);
const STAFF = qs.has("staff");
const BACK = CAFE_API.replace(/\/cafe$/, "/yincang.html");
const CART = STAFF ? "cafeCartStaff" : "cafeCart";
// 後台帶過來的當日通行碼：店員送單不受「同一個網路 10 分鐘 8 張」限制。放在 # 後面不會送到伺服器，讀完就從網址拿掉
let staffPass = "";
if (STAFF) {
  try { const h = /^#s=(\w+)$/.exec(location.hash); if (h) sessionStorage.setItem("cafeStaff", h[1]); staffPass = sessionStorage.getItem("cafeStaff") || ""; } catch (e) {}
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  document.body.classList.add("staff");
  document.title = "點餐／購物｜隱倉咖啡";
  document.querySelector("main").insertAdjacentHTML("beforebegin", `<header class="cf-staff"><a href="${BACK}">← 返回後台</a><b>點餐／購物</b></header>`);
}
const TABLE = STAFF ? "" : (qs.get("t") || "").replace(/[^\w\-]/g, "").slice(0, 10);   // 桌上 QR 帶的桌號，帶了就鎖住
let mode = TABLE ? "dine" : (["dine", "take", "pre"].includes(qs.get("m")) ? qs.get("m") : STAFF ? "dine" : "pre");
let menu = null, menuAt = 0;
let cart = [];
try { const c = JSON.parse(sessionStorage.getItem(CART) || "null"); if (c && c.mode === mode) cart = c.lines || []; } catch (e) {}

async function call(body) {
  const r = await fetch(CAFE_API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "系統忙碌中，請稍後再試");
  return d;
}
const photoUrl = p => !p ? "" : p.startsWith("p:") ? `${CAFE_API}?photo=${p.slice(2)}` : p;
const shopMode = () => mode !== "pre";
const byId = id => menu.items.find(i => i.id === id);

// 這個模式看得到的品項；今日蛋糕只在店內模式限制
function visible(it) {
  if (shopMode() ? it.where === "pre" : it.where === "shop") return false;
  if (shopMode() && SUPPLY.includes(it.cat)) return menu.today.ids.includes(it.id);   // 店內供應:後台關掉的就不顯示
  return true;
}
const soldOut = it => shopMode() && SUPPLY.includes(it.cat) && menu.today.sold.includes(it.id);

async function loadMenu() {
  try {
    menu = await call({ action: "menu", ...(staffPass && { staff: staffPass }) });   // 店員模式多看得到「只給店員」的架上商品
    menuAt = Date.now();
    // 菜單變了（下架、今天賣完）就把購物車裡點不到的拿掉
    const before = cart.length;
    cart = cart.filter(l => { const it = byId(l.id); return it && visible(it) && !soldOut(it); });
    if (before !== cart.length) saveCart();
    render();
  } catch (e) {
    $("cfMenu").innerHTML = `<p class="cf-empty">菜單載入失敗：${esc(e.message)}<br><button type="button" class="cf-retry" onclick="loadMenu()">再試一次</button></p>`;
  }
}

// ---------- 畫面 ----------

function render() {
  document.querySelectorAll(".cf-modes button").forEach(b => {
    b.setAttribute("aria-selected", b.dataset.mode === mode);
    b.hidden = TABLE && b.dataset.mode !== "dine";   // 掃桌上 QR 進來就只給內用
  });
  if (TABLE) document.querySelector(".cf-modes").style.gridTemplateColumns = "1fr";
  $("cfModeNote").innerHTML = TABLE ? `您在 <b>第 ${esc(TABLE)} 桌</b>，點好後送出，再到櫃台結帳就可以了。`
    : STAFF ? (mode === "pre" ? "幫客人預訂，指定日期時間到店取貨。" : "幫客人點好送出，單子會直接進後台。")
    : mode === "pre" ? "事先預訂，指定日期時間到店取貨。<b>飲品請到店內點</b>。"
    : "點好送出後，請到櫃台結帳。";
  if (!menu) return;

  const sections = [];
  for (const c of CATS) {
    const list = menu.items.filter(i => i.cat === c.id && visible(i));
    let body = "";
    if (c.id === "cake" && shopMode()) {
      if (!menu.today.set) body = `<div class="cf-notice"><b>今日蛋糕準備中</b>請看櫃台展示櫃，或直接詢問店員喔</div>`;
      else if (!list.length) body = `<div class="cf-notice"><b>今天沒有供應蛋糕</b>歡迎改點披薩或飲品，也可以切到「預訂取貨」預訂其他天的蛋糕</div>`;
    }
    if (!body && !list.length) continue;
    const name = c.name[shopMode() ? "shop" : "pre"];
    const hint = c.id === "cake" && shopMode() && list.length ? "以櫃台展示櫃為準" : "";
    sections.push(`<section class="cf-sec" id="cat-${c.id}">
      <div class="cf-sec-h"><h2>${name}</h2><em>${c.en}</em>${hint ? `<small>${hint}</small>` : ""}</div>
      ${body || `<div class="cf-grid">${list.map(card).join("")}</div>`}
    </section>`);
  }
  $("cfMenu").innerHTML = sections.join("") || `<p class="cf-empty">目前沒有可以點的餐點</p>`;
  $("cfCats").querySelector(".cf-cats-in").innerHTML = CATS.filter(c => $(`cat-${c.id}`))
    .map(c => `<a href="#cat-${c.id}" data-cat="${c.id}">${c.name[shopMode() ? "shop" : "pre"]}</a>`).join("");
  watchCats();
  renderBar();
}

function card(it) {
  const n = cart.filter(l => l.id === it.id).reduce((s, l) => s + l.qty, 0);
  const sold = soldOut(it);
  const ph = photoUrl(it.photo);
  const from = it.sizes.length > 1 ? " 起" : "";
  return `<button type="button" class="cf-card${sold ? " sold" : ""}" data-item="${it.id}" data-cat="${it.cat}" ${sold ? 'aria-disabled="true"' : ""}>
    ${n ? `<span class="cnt">${n}</span>` : ""}
    <div class="ph${ph ? "" : " none"}">${ph ? `<img src="${esc(ph)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('none');this.remove()">` : ""}
      ${it.tags.length ? `<div class="cf-tags">${it.tags.map(t => `<span class="cf-tag${t === "人氣推薦" || t === "季節限定" ? " hot" : ""}">${esc(t)}</span>`).join("")}</div>` : ""}</div>
    <div class="tx"><h3>${esc(it.name)}</h3>${it.en ? `<span class="en">${esc(it.en)}</span>` : ""}${setHtml(it, "set")}
      <div class="row"><span class="pr">${money(it.price)}${from}</span><span class="add">${sold ? "今日售完" : "+"}</span></div></div>
  </button>`;
}

function renderBar() {
  const n = cart.reduce((s, l) => s + l.qty, 0);
  $("cfBar").hidden = !n;
  $("cfBarN").textContent = n;
  $("cfBarTotal").textContent = money(total());
}
// 組合的內容（六吋禮盒）：品項說明「六吋綜合乳酪蛋糕：A×2、B×2」冒號後面那段，一行一個
const setHtml = (it, cls) => it?.cat === "gift" && /[：:]/.test(it.desc) ? `<span class="${cls}">${it.desc.replace(/^[^：:]*[：:]/, "").split("、").map(s => esc(s.trim())).join("<br>")}</span>` : "";
const linePrice = l => { const it = byId(l.id); if (!it) return 0; const s = it.sizes.find(x => x.n === l.size); return s ? s.p : it.price; };
const total = () => cart.reduce((s, l) => s + linePrice(l) * l.qty, 0);
const saveCart = () => { try { sessionStorage.setItem(CART, JSON.stringify({ mode, lines: cart })); } catch (e) {} };

// 分類列：捲到哪一區就亮哪一顆
let catObs;
function watchCats() {
  catObs?.disconnect();
  const links = [...document.querySelectorAll(".cf-cats a")];
  if (!links.length) return;
  catObs = new IntersectionObserver(es => {
    const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!vis) return;
    links.forEach(a => a.classList.toggle("on", a.dataset.cat === vis.target.id.slice(4)));
  }, { rootMargin: "-70px 0px -55% 0px" });
  document.querySelectorAll(".cf-sec").forEach(s => catObs.observe(s));
  links[0].classList.add("on");
}

// ---------- 選規格 ----------

let picking = null;   // { it, size, opts, qty }
function openPick(it) {
  const size = it.sizes[0]?.n || "";
  picking = { it, size, opts: {}, qty: 1 };
  for (const o of it.opts) if (o.c.length === 1) picking.opts[o.n] = o.c[0];
  drawPick();
  $("cfPick").showModal();
}
function drawPick() {
  const { it, size, opts, qty } = picking;
  const forced = it.sizes.find(s => s.n === size)?.f || [];
  for (const o of it.opts) {   // 規格鎖住的選項（例：一壺只有熱的）
    const f = forced.find(c => o.c.includes(c));
    if (f) opts[o.n] = f;
  }
  const ph = photoUrl(it.photo);
  const unit = it.sizes.find(s => s.n === size)?.p ?? it.price;
  const ready = it.opts.every(o => o.c.includes(opts[o.n]));
  $("cfPickBody").innerHTML = `<div class="cf-pick">
    ${ph ? `<div class="cf-pick-ph${it.cat === "drink" ? " drink" : ""}"><img src="${esc(ph)}" alt="" onerror="this.parentNode.remove()"></div>` : ""}
    <h2 id="cfPickName">${esc(it.name)}</h2>${it.en ? `<div class="en">${esc(it.en)}</div>` : ""}
    ${it.desc ? `<p class="desc">${esc(it.desc)}</p>` : ""}
    ${it.sizes.length ? `<fieldset class="cf-opt"><legend>規格</legend><div class="cf-chips">${it.sizes.map(s =>
      `<label><input type="radio" name="size" value="${esc(s.n)}" ${s.n === size ? "checked" : ""}><span>${esc(s.n)} <i>${money(s.p)}</i></span></label>`).join("")}</div></fieldset>` : ""}
    ${it.opts.map(o => `<fieldset class="cf-opt"><legend>${esc(o.n)}</legend><div class="cf-chips">${o.c.map(c => {
      const lock = forced.some(f => o.c.includes(f)) && !forced.includes(c);
      return `<label><input type="radio" name="o:${esc(o.n)}" value="${esc(c)}" ${opts[o.n] === c ? "checked" : ""} ${lock ? "disabled" : ""}><span>${esc(c)}</span></label>`;
    }).join("")}</div></fieldset>`).join("")}
    <div class="cf-pick-foot">
      <div class="cf-step"><button type="button" data-q="-1" aria-label="少一份">−</button><output>${qty}</output><button type="button" data-q="1" aria-label="多一份">+</button></div>
      <button type="button" class="cf-addbtn" data-add ${ready ? "" : "disabled"}>${ready ? `加入 ${money(unit * qty)}` : "請選" + it.opts.filter(o => !o.c.includes(opts[o.n])).map(o => o.n).join("、")}</button>
    </div></div>`;
}
$("cfPickBody").addEventListener("change", e => {
  const t = e.target;
  if (t.name === "size") picking.size = t.value;
  else if (t.name.startsWith("o:")) picking.opts[t.name.slice(2)] = t.value;
  drawPick();
});
$("cfPickBody").addEventListener("click", e => {
  const q = e.target.closest("[data-q]");
  if (q) { picking.qty = Math.min(20, Math.max(1, picking.qty + Number(q.dataset.q))); drawPick(); return; }
  if (e.target.closest("[data-add]")) {
    const { it, size, qty } = picking;
    const opts = it.opts.map(o => picking.opts[o.n]);
    const key = [it.id, size, ...opts].join("|");
    const had = cart.find(l => l.key === key);
    if (had) had.qty = Math.min(20, had.qty + qty);
    else cart.push({ key, id: it.id, size, opts: Object.fromEntries(it.opts.map(o => [o.n, picking.opts[o.n]])), qty });
    saveCart();
    $("cfPick").close();
    render();
  }
});

document.addEventListener("click", e => {
  const c = e.target.closest(".cf-card");
  if (c && !c.classList.contains("sold")) openPick(byId(Number(c.dataset.item)));
  const m = e.target.closest(".cf-modes button");
  if (m && m.dataset.mode !== mode) switchMode(m.dataset.mode);
  if (e.target.closest("[data-open-cart]")) openCart();
  if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
});
// 點視窗外面（灰色背景）關掉
document.querySelectorAll(".cf-sheet").forEach(d => d.addEventListener("click", e => { if (e.target === d && d.id !== "cfDone") d.close(); }));

function switchMode(m) {
  mode = m;
  const before = cart.length;
  cart = cart.filter(l => { const it = byId(l.id); return it && visible(it) && !soldOut(it); });
  saveCart();
  render();
  if (before > cart.length) toast(`有 ${before - cart.length} 項在「${MODES[m].name}」不能點，已經從購物車拿掉`);
  history.replaceState(null, "", STAFF ? `${location.pathname}?staff=1&m=${m}` : m === "pre" ? location.pathname : `${location.pathname}?m=${m}`);
}

let toastT;
function toast(msg) {
  let t = document.querySelector(".cf-toast");
  if (!t) { t = document.createElement("div"); t.className = "cf-toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200);
}

// ---------- 購物車、送單 ----------

function openCart() {
  drawLines();
  $("cfFields").innerHTML = fields();
  $("cfPay").textContent = STAFF ? (mode === "pre" ? "取貨時收款。" : "送出後回後台，按「收現金」或「收全支付」。") : MODES[mode].pay;
  $("cfErr").hidden = true;
  $("cfSubmit").textContent = mode === "pre" ? "送出預訂" : "送出訂單";
  if (mode === "pre") fillTimes();
  $("cfCart").showModal();
}
const specOf = l => [l.size, ...Object.values(l.opts || {})].filter(Boolean).join("・");
function drawLines() {
  $("cfLines").innerHTML = cart.map((l, i) => `<div class="cf-line">
      <span class="nm">${esc(byId(l.id)?.name)}</span>${specOf(l) ? `<span class="sp">${esc(specOf(l))}</span>` : ""}${setHtml(byId(l.id), "sp")}
      <div class="rt"><div class="cf-step"><button type="button" data-l="${i}" data-d="-1" aria-label="少一份">−</button><output>${l.qty}</output><button type="button" data-l="${i}" data-d="1" aria-label="多一份">+</button></div>
      <span class="pr">${money(linePrice(l) * l.qty)}</span></div></div>`).join("")
    + `<div class="cf-sum"><span>合計（${MODES[mode].name}）</span><b>${money(total())}</b></div>`;
}
$("cfLines").addEventListener("click", e => {
  const b = e.target.closest("[data-l]");
  if (!b) return;
  const l = cart[Number(b.dataset.l)];
  l.qty = Math.min(20, l.qty + Number(b.dataset.d));
  if (l.qty < 1) cart.splice(cart.indexOf(l), 1);
  saveCart(); render();
  if (!cart.length) { $("cfCart").close(); return; }
  drawLines();
});

// 預訂：可以選的日期（有營業的日子）
function preDays() {
  const today = menu.now.slice(0, 10);
  const out = [];
  for (let i = menu.pre.min; i <= menu.pre.max; i++) {
    const d = new Date(Date.parse(today + "T00:00:00Z") + i * 86400000);
    if (!menu.hours[d.getUTCDay()]) continue;
    const v = d.toISOString().slice(0, 10);
    out.push({ v, label: `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK[d.getUTCDay()]}）` });
  }
  return out;
}
function slots(date) {
  const h = menu.hours[new Date(date + "T00:00:00Z").getUTCDay()];
  if (!h) return [];
  const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const out = [];
  for (let m = toMin(h[0]); m <= toMin(h[1]) - menu.pre.slot; m += menu.pre.slot) out.push(`${String(m / 60 | 0).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}
function fillTimes() {
  const f = $("cfForm");
  const keep = f.time.value;
  const s = slots(f.date.value);
  f.time.innerHTML = s.map(t => `<option ${t === keep ? "selected" : ""}>${t}</option>`).join("");
}

function fields() {
  const saved = STAFF ? {} : (() => { try { return JSON.parse(localStorage.getItem("cafeMe") || "{}"); } catch (e) { return {}; } })();
  if (mode === "dine") return (TABLE
    ? `<div class="cf-fixed"><span>內用桌號</span><b>第 ${esc(TABLE)} 桌</b></div><input type="hidden" name="table" value="${esc(TABLE)}">`
    : `<label class="cf-field"><span>內用桌號<small>桌上立牌的號碼</small></span><input name="table" inputmode="numeric" maxlength="10" required></label>`)
    + `<label class="cf-field"><span>內用人數</span><select name="people">${Array.from({ length: 12 }, (_, i) => `<option ${i === 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>`;
  if (mode === "take") return `<label class="cf-field"><span>手機後三碼<small>取餐時核對用</small></span><input name="tail" inputmode="numeric" pattern="\\d{3}" maxlength="3" autocomplete="off" required></label>`;
  const days = preDays();
  return `<div class="cf-two">
      <label class="cf-field"><span>取貨人姓名</span><input name="name" maxlength="20" autocomplete="name" value="${esc(saved.name || "")}" required></label>
      <label class="cf-field"><span>手機</span><input name="phone" type="tel" inputmode="tel" maxlength="12" autocomplete="tel" value="${esc(saved.phone || "")}" required></label>
    </div><div class="cf-two">
      <label class="cf-field"><span>取貨日期</span><select name="date" onchange="fillTimes()">${days.map(d => `<option value="${d.v}">${d.label}</option>`).join("")}</select></label>
      <label class="cf-field"><span>取貨時間</span><select name="time"></select></label>
    </div>`;
}

$("cfForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, err = $("cfErr");
  const v = n => (f[n]?.value || "").trim();
  const body = { action: "create", kind: mode, note: v("note"), items: cart.map(l => ({ id: l.id, size: l.size, opts: l.opts, qty: l.qty })) };
  if (staffPass) body.staff = staffPass;
  if (mode === "dine") Object.assign(body, { table: v("table"), people: v("people") });
  if (mode === "take") Object.assign(body, { tail: v("tail") });
  if (mode === "pre") Object.assign(body, { name: v("name"), phone: v("phone"), date: v("date"), time: v("time") });
  // 先在這裡擋常見的漏填，少跑一趟
  const miss = mode === "dine" && !body.table ? "請填桌號" : mode === "take" && !/^\d{3}$/.test(body.tail) ? "請填手機後三碼（3 個數字）"
    : mode === "pre" && !body.name ? "請填取貨人姓名" : mode === "pre" && !/^09\d{8}$/.test(body.phone.replace(/\D/g, "")) ? "請填正確的手機號碼（09 開頭共 10 碼）" : "";
  if (miss) { err.textContent = miss; err.hidden = false; return; }
  err.hidden = true;
  const btn = $("cfSubmit");
  btn.disabled = true; btn.textContent = "送出中…";
  try {
    const { order } = await call(body);
    if (mode === "pre" && !STAFF) try { localStorage.setItem("cafeMe", JSON.stringify({ name: body.name, phone: body.phone })); } catch (e) {}
    if (!STAFF) remember(order);
    cart = []; saveCart(); f.reset();
    $("cfCart").close();
    render();
    showDone(order);
  } catch (ex) {
    err.textContent = ex.message; err.hidden = false;
    if (/今天|賣完|沒有供應|重新整理/.test(ex.message)) loadMenu();
  } finally {
    btn.disabled = false; btn.textContent = mode === "pre" ? "送出預訂" : "送出訂單";
  }
});

// ---------- 送出後 ----------

const MINE = "cafeMine";
const mineList = () => { try { return JSON.parse(localStorage.getItem(MINE) || "[]"); } catch (e) { return []; } };
function remember(o) {
  const list = [o, ...mineList().filter(x => x.id !== o.id)].slice(0, 10);
  try { localStorage.setItem(MINE, JSON.stringify(list)); } catch (e) {}
}
const SAY = {
  "待結帳": ["請到櫃台告知單號並結帳", "結帳後我們就開始為您製作"],
  "製作中": ["已結帳，正在為您製作", "好了會為您送上／叫號，請稍候"],
  "已出餐": ["餐點已經好囉", "祝您用餐愉快！"],
  "待確認": ["預訂已送出", "店員會打電話跟您確認，取貨時再付款"],
  "已確認": ["預訂已確認", "請在約定時間到店取貨，取貨時付款"],
  "已取貨": ["已取貨，謝謝您！", ""],
  "已取消": ["這張單已經取消", "有問題請洽櫃台"],
};
let doneOrder = null, doneT;
function showDone(o) {
  doneOrder = o;
  drawDone();
  if (!$("cfDone").open) $("cfDone").showModal();
  clearInterval(doneT);
  if (o.kind !== "pre" && !STAFF) doneT = setInterval(pollDone, 15000);   // 店內單看得到「製作中／已出餐」
}
function drawDone() {
  const o = doneOrder;
  const [say, sub] = STAFF ? ["訂單已送出", o.kind === "pre" ? "已經跟客人確認過的話，回後台按「已打電話確認」" : "請告訴客人單號，收款後回後台按「收現金」或「收全支付」"] : SAY[o.status] || [o.status, ""];
  const pk = o.pickup ? (() => { const d = new Date(o.pickup.slice(0, 10) + "T00:00:00Z"); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK[d.getUTCDay()]}）${o.pickup.slice(11)} 取貨`; })() : "";
  $("cfDoneBody").innerHTML = `<p class="lb">${o.kind === "pre" ? "Pre-order No." : "Order No."}</p>
    <div class="no">${esc(o.no)}</div><span class="st">${esc(o.status)}</span>
    <p class="say">${esc(say)}</p><p class="sub">${esc(sub)}${pk ? `<br><b>${pk}</b>` : ""}</p>
    <div class="cf-lines">${o.items.map(l => `<div class="cf-line"><span class="nm">${esc(l.name)} × ${l.qty}</span>${[l.size, ...l.opts].filter(Boolean).length ? `<span class="sp">${esc([l.size, ...l.opts].filter(Boolean).join("・"))}</span>` : ""}${setHtml(byId(l.id), "sp")}<div class="rt"><span class="pr">${money(l.price * l.qty)}</span></div></div>`).join("")}
    <div class="cf-sum"><span>合計</span><b>${money(o.total)}</b></div></div>
    ${STAFF ? `<a class="cf-back" href="${BACK}">返回後台</a>` : ""}
    <button type="button" class="again" data-again>${STAFF ? "再點一張" : o.kind === "pre" ? "完成" : "關閉"}</button>`;
}
async function pollDone() {
  if (!$("cfDone").open || document.hidden) return;
  try {
    const { orders } = await call({ action: "mine", orders: [{ id: doneOrder.id, no: doneOrder.no }] });
    const now = orders[0], s = now?.status;
    // 店員可能幫忙改過品項（刪掉不要的），內容和金額一起更新
    if (s && (s !== doneOrder.status || now.total !== doneOrder.total || JSON.stringify(now.items) !== JSON.stringify(doneOrder.items))) { Object.assign(doneOrder, now); remember(doneOrder); drawDone(); }
    if (["已出餐", "已取消"].includes(s)) clearInterval(doneT);
  } catch (e) {}
}
$("cfDone").addEventListener("click", e => { if (e.target.closest("[data-again]")) { $("cfDone").close(); clearInterval(doneT); showRecent(); } });
$("cfDone").addEventListener("cancel", () => { clearInterval(doneT); showRecent(); });

// 3 小時內點過、還沒結束的店內單，在上面留一條可以點回去看
function showRecent() {
  if (STAFF) return;
  const cut = Date.now() - 3 * 3600000;
  const o = mineList().find(x => x.kind !== "pre" && Date.parse(x.at.replace(" ", "T") + "+08:00") > cut && !["已出餐", "已取消"].includes(x.status));
  let el = document.querySelector(".cf-recent");
  if (!o) { el?.remove(); return; }
  if (!el) { el = document.createElement("button"); el.type = "button"; el.className = "cf-recent"; $("cfModeNote").after(el); }
  el.innerHTML = `<span class="cf-recent-t"><small>剛剛的訂單</small><b>No.${esc(o.no)}</b></span><span class="cf-recent-s">${esc(o.status)}</span><span class="cf-recent-go">查看訂單 →</span>`;
  el.onclick = () => showDone(o);
}

// 回到這一頁超過 2 分鐘就重抓菜單（今天的蛋糕可能賣完了）
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - menuAt > 120000) loadMenu(); });

$("year").textContent = new Date().getFullYear();
render();
showRecent();
loadMenu();
