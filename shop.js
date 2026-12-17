// 購買頁 shop.html：商品、購物車、結帳、查訂單
// 訂單送到出貨幫手(niyan_shipping 的 functions/farm.js)，在「HIHI農場訂單」分頁處理。
// 改價錢、上下架：這裡的 PRODUCTS 和 farm.js 的 PRODUCTS 要一起改，後端會重算金額，對不起來不收單。
const API = /^(localhost|127\.)/.test(location.hostname) ? "http://127.0.0.1:8799/farm" : "https://niyan-shipping-pages.pages.dev/farm";
const PICKUP = "商品備好後會打電話通知你，再請到隱倉咖啡取貨：苗栗縣後龍鎮田心路51號（後龍農會內）。取貨時間：週六、日 10:00–17:00，週一、二 12:00–17:00（週三、四、五公休）。";
const MAX_QTY = 50;

const GROUPS = [
  { id: "tomato", name: "陽光小番茄", text: "每盒約 600 克，農場現採。", items: [
    { sku: "HH-TM-01", name: "陽光小番茄 1 盒", sub: "約 600 克", price: 250, img: "tomato-1", info: "tomato" },
    { sku: "HH-TM-02", name: "陽光小番茄 2 盒", sub: "共約 1.2 公斤", price: 400, img: "tomato-2", info: "tomato" },
    { sku: "HH-TM-04", name: "陽光小番茄 4 盒", sub: "共約 2.4 公斤", price: 750, img: "tomato-4", info: "tomato" },
    { sku: "HH-TM-20", name: "陽光小番茄 20 盒", sub: "團購組，共約 12 公斤", price: 3000, img: "tomato-20", info: "tomato" },
  ] },
  { id: "blueberry", name: "台灣藍莓", text: "樹上轉色熟成才採收，每盒 125 克。", items: [
    { sku: "HH-BB-01", name: "台灣藍莓鮮果", sub: "125g × 1 盒", price: 200, img: "blueberry", info: "blueberry" },
    { sku: "HH-BB-06", name: "台灣藍莓鮮果 禮盒組", sub: "125g × 6 盒", price: 1200, img: "gift", info: "blueberry" },
    { sku: "HH-BL-01", name: "台灣藍莓大果 18mm", sub: "125g × 1 盒", price: 240, img: "blueberry-l", info: "blueberry" },
    { sku: "HH-BL-06", name: "台灣藍莓大果 18mm 禮盒組", sub: "125g × 6 盒", price: 1440, img: "gift", info: "blueberry" },
  ] },
  { id: "goods", name: "藍莓好物", text: "", items: [
    { sku: "HH-POP-01", name: "藍莓爆薏仁", sub: "罐裝", price: 330, was: 350, img: "pop", info: "pop" },
  ] },
];
// 商品介紹：數字 = img/desc 圖串張數，文字 = 直接顯示
const INFO = {
  tomato: 6, blueberry: 7,
  pop: "把台灣藍莓的酸甜，裹進香脆的爆薏仁裡，一口接一口停不下來。\n\n．台灣藍莓製成\n．烘烤爆香，口感香脆\n．罐裝有蓋，方便保存\n\n保存方式\n請放在陰涼乾燥處，避免陽光直射。開封後請蓋緊，並儘快食用。",
};
const ALL = Object.fromEntries(GROUPS.flatMap(g => g.items).map(p => [p.sku, p]));

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => "$" + Number(n).toLocaleString("en-US");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

/* ---------- 購物車 ---------- */
let cart = {};
for (const [sku, n] of Object.entries(store.get("hihi-cart") || {}))
  if (Object.hasOwn(ALL, sku) && Number.isInteger(n) && n > 0) cart[sku] = Math.min(n, MAX_QTY);
const lines = () => Object.keys(ALL).filter(s => cart[s]).map(s => ({ ...ALL[s], qty: cart[s] }));
const picked = n => document.querySelector(`[name="${n}"]:checked`).value;
const isPickup = () => picked("ship") === "pickup";
// 取貨 + 付款 → 後端的代號(farm.js 的 PAYS)
const payCode = () => isPickup() ? (picked("pay") === "atm" ? "pickup_transfer" : "pickup") : (picked("pay") === "atm" ? "transfer" : "cod");

const total = () => lines().reduce((s, p) => s + p.price * p.qty, 0);   // 標價都已含運費
function setQty(sku, n) {
  if (n < 1) delete cart[sku]; else cart[sku] = Math.min(n, MAX_QTY);
  store.set("hihi-cart", cart);
  token = "";                       // 內容變了就是另一張單
  renderCart();
}
const stepper = (sku, n) => `<span class="sh-qty" data-sku="${sku}"><button type="button" data-d="-1" aria-label="減少">−</button><output>${n}</output><button type="button" data-d="1" aria-label="增加">+</button></span>`;

function renderCart() {
  const l = lines();
  $("cartN").textContent = l.reduce((s, p) => s + p.qty, 0);
  $("cartItems").innerHTML = l.map(p => `<div class="sh-line"><img src="img/shop/${p.img}.webp" alt=""><div class="n">${p.name}</div>${stepper(p.sku, p.qty)}<div class="p">${money(p.price * p.qty)}</div></div>`).join("")
    || '<p class="sh-empty">購物車還是空的</p>';
  $("cartSum").innerHTML = `<div class="sh-row t"><span>總金額（含運費）</span><span>${money(total())}</span></div>`;
  $("goCheckout").disabled = !l.length;

  $("coItems").innerHTML = l.map(p => `<div class="sh-row i"><span>${p.name} × ${p.qty}</span><span>${money(p.price * p.qty)}</span></div>`).join("");
  $("coSum").innerHTML = `<div class="sh-row"><span>取貨方式</span><span>${isPickup() ? "現場取貨" : "黑貓宅配，已含運費"}</span></div>
    <div class="sh-row t"><span>總金額</span><span>${money(total())}</span></div>`;
  $("submit").disabled = !l.length;
}

/* ---------- 商品列表 ---------- */
$("products").innerHTML = GROUPS.map(g => `<section id="${g.id}" class="sh-group"><h2>${g.name}</h2>${g.text ? `<p>${g.text}</p>` : ""}<div class="sh-grid">${g.items.map(p => `
  <article class="sh-card">
    <button type="button" class="sh-pic" data-info="${p.sku}" aria-label="看 ${p.name} 的介紹"><img src="img/shop/${p.img}.webp" alt="${p.name}" width="800" height="800" loading="lazy"></button>
    <div class="sh-info"><h3>${p.name}</h3><small>${p.sub}</small>
      <button type="button" class="sh-more" data-info="${p.sku}">商品介紹</button>
      <div class="sh-price">${money(p.price)}${p.was ? `<s>${money(p.was)}</s>` : ""}<i>含運費</i></div>
      <div class="sh-buy">${stepper("", 1)}<button type="button" class="sh-add" data-add="${p.sku}">加入購物車</button></div>
    </div>
  </article>`).join("")}</div></section>`).join("");

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.d) {
    const box = b.parentElement, out = box.querySelector("output"), n = +out.textContent + +b.dataset.d;
    if (box.dataset.sku) setQty(box.dataset.sku, n);
    else out.textContent = Math.max(1, Math.min(n, MAX_QTY));
  } else if (b.dataset.add) {
    const out = b.parentElement.querySelector("output");
    setQty(b.dataset.add, (cart[b.dataset.add] || 0) + +out.textContent);
    out.textContent = 1;
    b.textContent = "已加入 ✓"; b.classList.add("ok");
    $("cartN").animate([{ scale: 1.5 }, { scale: 1 }], 220);
    clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = "加入購物車"; b.classList.remove("ok"); }, 500);
  } else if (b.dataset.info) {
    const p = ALL[b.dataset.info], d = INFO[p.info];
    $("dName").textContent = p.name;
    $("dBody").innerHTML = typeof d === "number"
      ? Array.from({ length: d }, (_, i) => `<img src="img/desc/${p.info}-${i + 1}.jpg" alt="">`).join("")
      : `<div>${d}</div>`;
    $("detail").showModal(); $("dBody").scrollTop = 0;
  } else if ("close" in b.dataset) b.closest("dialog").close();
});
document.querySelectorAll(".shop dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));
$("cartBtn").onclick = () => $("cart").showModal();
$("goCheckout").onclick = () => { $("cart").close(); location.hash = "checkout"; };

/* ---------- 換頁：# 商品、#checkout 結帳、#order 查訂單 ---------- */
function route() {
  let v = location.hash === "#checkout" ? "checkout" : location.hash === "#order" ? "order" : "list";
  if (v === "checkout" && !lines().length) v = "list";
  for (const k of ["list", "checkout", "order"]) $("v-" + k).hidden = k !== v;
  $("cartBtn").hidden = v !== "list";
  if (v === "order") {
    const last = store.get("hihi-last");
    const f = $("findForm"), no = new URLSearchParams(location.search).get("no");   // 信裡的連結會帶 ?no=
    if (no && !f.no.value) f.no.value = no;
    if (last && !f.contact.value) f.contact.value = last.contact;
  } else { $("orderCard").innerHTML = ""; $("findForm").hidden = false; }
  const g = v === "list" && location.hash.length > 1 && $(location.hash.slice(1));
  if (g) g.scrollIntoView(); else scrollTo({ top: 0, behavior: "instant" });
}
addEventListener("hashchange", route);

/* ---------- 結帳 ---------- */
async function call(body) {
  let r;
  try {
    r = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })).json();
  } catch (e) { throw new Error("連線失敗，請檢查網路後再試一次"); }
  if (!r.ok) throw new Error(r.error);
  if (r.orders) return r.orders;
  return Object.assign(r.order, { mailed: r.mailed });
}
const showErr = (el, msg) => { el.textContent = msg || ""; el.hidden = !msg; };

function onPay() {
  const pick = isPickup();
  $("cashName").textContent = pick ? "現場付款" : "貨到付款";
  $("cashText").textContent = pick ? "取貨時再付現金" : "收到貨再付現金給黑貓";
  $("addrRow").hidden = pick;
  $("whoTitle").textContent = pick ? "取貨人資料" : "收件資料";
  $("pickupInfo").textContent = PICKUP; $("pickupInfo").hidden = !pick;
  token = "";
  renderCart();
}
let token = "";                     // 每張單一個，連按兩次或斷線重送都只會成立一張
const form = $("form");
form.querySelectorAll('[name="ship"], [name="pay"]').forEach(r => r.onchange = onPay);

form.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form)), err = $("formErr");
  const phone = f.phone.replace(/\D/g, "").replace(/^886/, "0");
  const bad = !f.name.trim() ? ["name", "請填寫姓名"]
    : !/^0\d{8,9}$/.test(phone) ? ["phone", "電話號碼不正確，請再確認一次"]
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? ["email", "信箱格式不正確，請再確認一次"]
    : !isPickup() && (f.addr.trim().length < 8 || !/[縣市]/.test(f.addr)) ? ["addr", "請填寫完整地址（含縣市）"] : null;
  showErr(err);
  if (bad) {                        // 訊息直接跳在沒填好的那一格旁邊
    const el = form.elements[bad[0]];
    el.setCustomValidity(bad[1]); el.reportValidity();
    el.oninput = () => el.setCustomValidity("");
    return;
  }
  token ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  $("submit").disabled = true; $("submit").textContent = "送出中…";
  try {
    const o = await call({ action: "create", token, ...f, pay: payCode(), phone, items: lines().map(p => ({ sku: p.sku, qty: p.qty })), total: total() });
    cart = {}; token = ""; store.set("hihi-cart", cart); store.set("hihi-last", { no: o.no, contact: phone });
    form.elements.note.value = "";
    location.hash = "order";
    showOrder(o, phone, true);
  } catch (x) { showErr(err, x.message); }
  $("submit").textContent = "送出訂單";
  renderCart();
};

/* ---------- 訂單完成／查訂單 ---------- */
// 同一支電話有好幾張單：先列出來，點了看那一張
function showList(orders, contact) {
  $("orderCard").innerHTML = `<div class="sh-box sh-orow">
    <h1 class="sh-h">共 ${orders.length} 張訂單</h1>
    <p class="sh-note">點訂單可以看明細、補填匯款後五碼或取消。</p>
    <div class="sh-ol">${orders.map((o, i) => `<button type="button" class="sh-oc" data-i="${i}">
      <span class="t"><b>${esc(o.no)}</b><span class="sh-state">${esc(o.status)}</span></span>
      <span class="i">${o.items.map(x => `${esc(x.name)} × ${x.qty}`).join("<br>")}</span>
      <span class="t"><span>${esc(o.time.slice(0, 10).replace(/-/g, "/"))}</span><b>${money(o.total)}</b></span></button>`).join("")}</div>
    <button type="button" class="sh-copy" id="findAgain">查別的電話</button></div>`;
  $("findForm").hidden = true;
  $("orderCard").querySelectorAll(".sh-oc").forEach(b => b.onclick = () => showOrder(orders[b.dataset.i], contact, false, true));
  $("findAgain").onclick = () => { $("orderCard").innerHTML = ""; $("findForm").hidden = false; $("findForm").contact.focus(); };
  scrollTo({ top: 0, behavior: "instant" });
}
// 查電話或信箱；只有一張就直接打開
async function findOrders(no, contact) {
  const r = await call({ action: "lookup", no, contact });
  const list = [].concat(r);
  if (list.length > 1) showList(list, contact); else showOrder(list[0], contact);
}

// many = 從清單點進來的，上面放「看全部訂單」
function showOrder(o, contact, fresh, many) {
  const next = o.ship === "pickup" ? "就可以取貨" : "就會安排出貨";
  const msg = { "待付款": `請匯款後回報帳號後五碼，對帳完成${next}。`, "待對帳": `已收到後五碼，對帳完成${next}。`, "待出貨": o.pay === "cod" ? "我們會儘快安排出貨，收到貨時再付款。" : "已收到款項，準備出貨中。",
    "待取貨": (o.atm ? "已收到款項。" : "") + PICKUP, "待退款": "訂單已取消，我們會與你聯絡退款。", "已出貨": "商品已經由黑貓宅配寄出，請留意配送電話。", "已送達": "商品已經送達，謝謝你的購買。鮮果請儘快冷藏，若有損壞或短少，請拍照儘快聯絡我們。", "已取貨": "謝謝你的購買。", "已取消": "這張訂單已取消。" }[o.status];
  $("orderCard").innerHTML = `${many ? '<button type="button" class="sh-copy sh-all" id="allBtn">← 看全部訂單</button>' : ""}<div class="sh-box sh-orow">
    <h1 class="sh-h">${fresh ? "訂單已送出，謝謝你！" : "訂單內容"}</h1>
    <p class="sh-no">訂單編號 <b>${esc(o.no)}</b></p>
    <span class="sh-state">${esc(o.status)}</span>
    <p class="sh-note">${esc(msg)}${fresh && o.mailed ? "確認信已寄到你的信箱，沒看到請找一下垃圾郵件。" : ""}</p>
    ${o.track ? `<div class="sh-bank"><dl><dt>黑貓託運單號</dt><dd class="big">${esc(o.track)}</dd>${o.trace ? `<dt>配送進度</dt><dd>${esc(o.trace)} <span style="white-space:nowrap">${esc(o.traceTime.slice(5))}</span></dd>` : ""}</dl>
      <a class="sh-copy sh-track" href="https://www.t-cat.com.tw/Inquire/TraceDetail.aspx?BillID=${encodeURIComponent(o.track)}&ReturnUrl=Trace.aspx" target="_blank" rel="noopener">查配送進度 ↗</a></div>` : ""}
    ${o.bank ? `<div class="sh-bank"><dl>
      <dt>銀行</dt><dd>${esc(o.bank.bank)}（${esc(o.bank.code)}）</dd>
      <dt>帳號</dt><dd class="big">${esc(o.bank.account)}</dd>
      <dt>戶名</dt><dd>${esc(o.bank.holder)}</dd>
      <dt>金額</dt><dd class="big">${money(o.total)}</dd></dl>
      <button type="button" class="sh-copy" id="copyAcc">複製帳號</button></div>
    <form class="sh-last5" id="last5Form" novalidate><label for="last5">${o.last5 ? "後五碼已回報，要更正可重新填寫" : "匯款後，填寫你的帳號後五碼"}</label>
      <div class="r"><input id="last5" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="12345" value="${esc(o.last5)}"><button class="btn btn-main">送出</button></div>
      <p id="last5Err" class="sh-err" role="alert" hidden></p></form>
      ${o.last5 ? "" : `<div class="sh-later"><b>還沒匯款？可以先關掉這個視窗</b>之後回到「線上商店」點「查訂單」，輸入電話（或信箱）就能再看到匯款帳號、補填後五碼。</div>`}` : ""}
    <div class="sh-oi"><div class="sh-row"><span>取貨方式</span><span>${esc(o.shipName)}</span></div><div class="sh-row"><span>付款方式</span><span>${esc(o.payName)}</span></div>${o.items.map(i => `<div class="sh-row"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join("")}
      <div class="sh-row t"><span>總金額</span><span>${money(o.total)}</span></div></div>
    ${o.canCancel ? '<button type="button" class="sh-cancel" id="cancelBtn">取消這張訂單</button><p id="cancelErr" class="sh-err" role="alert" hidden></p>' : ""}
  </div>`;
  $("findForm").hidden = true;
  scrollTo({ top: 0, behavior: "instant" });
  if (many) $("allBtn").onclick = async e => {
    e.target.disabled = true;
    try { await findOrders("", contact); } catch (x) { e.target.textContent = x.message; e.target.disabled = false; }
  };
  if (o.canCancel) $("cancelBtn").onclick = async e => {
    const tip = !o.atm ? "" : o.status === "待付款" ? "\n\n如果你已經匯款，請先填寫後五碼再取消，我們才知道要退款給你。" : "\n\n取消後我們會與你聯絡退款。";
    if (!confirm(`確定要取消訂單 ${o.no} 嗎？取消後不能恢復。${tip}`)) return;
    e.target.disabled = true;
    try { showOrder(await call({ action: "cancel", no: o.no, contact }), contact, false, many); }
    catch (x) { showErr($("cancelErr"), x.message); e.target.disabled = false; }
  };
  if (!o.bank) return;
  $("copyAcc").onclick = e => navigator.clipboard.writeText(o.bank.account).then(() => { e.target.textContent = "已複製 ✓"; }, () => { e.target.textContent = "請長按帳號複製"; });
  $("last5Form").onsubmit = async e => {
    e.preventDefault();
    const v = $("last5").value.trim(), btn = e.target.querySelector("button");
    if (!/^\d{5}$/.test(v)) return showErr($("last5Err"), "請填寫 5 位數字");
    btn.disabled = true;
    try { showOrder(await call({ action: "paid", no: o.no, contact, last5: v }), contact, false, many); }
    catch (x) { showErr($("last5Err"), x.message); btn.disabled = false; }
  };
}
$("findForm").onsubmit = async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector("button");
  btn.disabled = true; showErr($("findErr"));
  try { await findOrders(f.no.value.trim(), f.contact.value); }
  catch (x) { showErr($("findErr"), x.message); }
  btn.disabled = false;
};

onPay();
route();
