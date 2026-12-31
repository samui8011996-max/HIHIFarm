// 購買頁 shop.html：商品、購物車、結帳、查訂單
// 訂單送到出貨幫手(niyan_shipping 的 functions/farm.js)，在「HIHI農場訂單」分頁處理。
// 改價錢、上下架：這裡的 PRODUCTS 和 farm.js 的 PRODUCTS 要一起改，後端會重算金額，對不起來不收單。
const API = /^(localhost|127\.)/.test(location.hostname) ? "http://127.0.0.1:8799/farm" : "https://niyan-shipping-pages.pages.dev/farm";
// 取貨資訊；farm.js 的 PICKUP(寄信用)內容要一起改
const PICKUP = `<div class="sh-bank sh-pick"><dl>
  <dt>地點</dt><dd>隱倉咖啡（後龍農會內）</dd>
  <dt>地址</dt><dd>苗栗縣後龍鎮田心路51號</dd>
  <dt>時間</dt><dd>週六、日 10:00–17:00<br>週一、二 12:00–17:00</dd>
  <dt>公休</dt><dd>週三、四、五</dd></dl>
  <p>商品備好後，我們會打電話通知您，再麻煩您過來取貨。</p></div>`;
const MAX_QTY = 50;
const COLD_FEE = 200, DRY_FEE = 80, CVS_FEE = 60;  // 運費（黑貓冷藏／黑貓常溫／超商），每張訂單加一次；farm.js 也有一份，兩邊一起改
const PAGE_TITLE = document.title;

const GROUPS = [
  { id: "tomato", name: "陽光小番茄", text: "農場現採的小番茄，每盒約 600 克。", items: [
    { sku: "HH-TM-01", opt: "1 盒", name: "陽光小番茄 1 盒", sub: "約 600 克", price: 250, img: "tomato-1", dry: true, info: "tomato" },
    { sku: "HH-TM-02", opt: "2 盒", name: "陽光小番茄 2 盒", sub: "共約 1.2 公斤", price: 400, img: "tomato-2", dry: true, info: "tomato" },
    { sku: "HH-TM-04", opt: "4 盒", name: "陽光小番茄 4 盒", sub: "共約 2.4 公斤", price: 750, img: "tomato-4", dry: true, info: "tomato" },
    { sku: "HH-TM-20", opt: "20 盒（團購組）", name: "陽光小番茄 20 盒", sub: "團購組，共約 12 公斤", price: 3000, img: "tomato-20", dry: true, info: "tomato" },
  ] },
  { id: "blueberry", name: "台灣藍莓", text: "等藍莓在樹上轉色熟成，我們才採收，每盒 125 克。", items: [
    { sku: "HH-BB-01", opt: "鮮果 1 盒", name: "台灣藍莓鮮果", sub: "125g × 1 盒", price: 200, img: "blueberry", info: "blueberry", pre: true },
    { sku: "HH-BB-06", opt: "鮮果禮盒 6 盒", name: "台灣藍莓鮮果 禮盒組", sub: "125g × 6 盒", price: 1200, img: "gift", info: "blueberry", pre: true },
    { sku: "HH-BL-01", opt: "大果 18mm 1 盒", name: "台灣藍莓大果 18mm", sub: "125g × 1 盒", price: 240, img: "blueberry-l", info: "blueberry", pre: true },
    { sku: "HH-BL-06", opt: "大果 18mm 禮盒 6 盒", name: "台灣藍莓大果 18mm 禮盒組", sub: "125g × 6 盒", price: 1440, img: "gift", info: "blueberry", pre: true },
  ] },
  { id: "goods", name: "藍莓好物", text: "", items: [
    { sku: "HH-POP-02", opt: "1 包", name: "藍莓爆薏仁", dry: true, cvs: true, sub: "24g × 1 包", price: 69, img: "pop", info: "pop" },
    { sku: "HH-POP-05", opt: "5 包", name: "藍莓爆薏仁 5 包", dry: true, cvs: true, sub: "24g × 5 包，平均一包 $60", price: 300, was: 345, img: "pop-5", info: "pop" },
  ] },
];
// 商品介紹：數字 = img/desc 圖串張數，文字 = 直接顯示
const INFO = {
  tomato: 6, blueberry: 7,
  pop: "把台灣藍莓的酸甜，裹進香脆的爆薏仁裡，一口接一口停不下來。\n\n．台灣藍莓製成\n．非油炸，口感香脆\n．奶素可食\n．每包 24 公克\n\n成分\n紅薏仁、砂糖、天然發酵奶油（牛奶、奶油、乳酸菌）、椰子油、糖蜜、藍莓粉（台灣藍莓、麥芽糊精）、桑椹粉、檸檬酸、碘鹽、香料\n\n過敏提醒\n含有紅薏仁、牛奶、椰子油及其製品，生產設備也有處理堅果，過敏體質的朋友請避免食用。\n\n保存方式\n未開封請放在陰涼處，可保存 1 年，有效日期標示在包裝上。開封後請冷藏，並在 14 天內食用完畢。",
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
const form = $("form");
let cart = {};
for (const [sku, n] of Object.entries(store.get("hihi-cart") || {}))
  if (Object.hasOwn(ALL, sku) && Number.isInteger(n) && n > 0) cart[sku] = Math.min(n, MAX_QTY);
const lines = () => Object.keys(ALL).filter(s => cart[s]).map(s => ({ ...ALL[s], qty: cart[s] }));
const picked = n => document.querySelector(`[name="${n}"]:checked`).value;
const isPickup = () => picked("ship") === "pickup";
// 取貨 + 付款 → 後端的代號(farm.js 的 PAYS)
const isCvs = () => picked("ship") === "cvs";  // 超商取貨：只有爆薏仁（cvs: true）能選、只能先轉帳
const payCode = () => isCvs() ? "cvs_transfer" : isPickup() ? (picked("pay") === "atm" ? "pickup_transfer" : "pickup") : (picked("pay") === "atm" ? "transfer" : "cod");

const goods = () => lines().reduce((s, p) => s + p.price * p.qty, 0);
const cold = () => lines().some(p => !p.dry);      // dry = 常溫商品（番茄、爆薏仁）；有藍莓就整箱走冷藏
const cvsOk = () => lines().every(p => p.cvs);
const PRE = "藍莓是預購商品，會依果實成熟狀況，按訂單順序出貨";   // pre: true = 預購；混買的其他商品等藍莓一起出
const preNote = () => lines().some(p => p.pre) ? `<p class="sh-note sh-prenote">${PRE}${lines().some(p => !p.pre) ? "。同一張訂單的其他商品，會等藍莓好了一起出貨" : ""}。</p>` : "";
const homeFee = () => cold() ? COLD_FEE : DRY_FEE, feeName = () => isCvs() ? "超商運費" : cold() ? "冷藏運費" : "常溫運費";
const fee = () => isPickup() || !lines().length ? 0 : isCvs() ? CVS_FEE : homeFee();
const total = () => goods() + fee();
const feeTag = p => p.dry ? "常溫運費另計" : "冷藏運費另計";
function setQty(sku, n) {
  if (n < 1) delete cart[sku]; else cart[sku] = Math.min(n, MAX_QTY);
  store.set("hihi-cart", cart);
  token = "";                       // 內容變了就是另一張單
  renderCart();
}
const stepper = (sku, n) => `<span class="sh-qty" data-sku="${sku}"><button type="button" data-d="-1" aria-label="減少">−</button><output>${n}</output><button type="button" data-d="1" aria-label="增加">+</button></span>`;

function renderCart() {
  const l = lines();
  $("cvsOpt").hidden = !cvsOk();
  if (!cvsOk() && isCvs()) { form.querySelector('[name="ship"][value="home"]').checked = true; onPay(); return; }   // 加了爆薏仁以外的商品就不能超商取貨
  document.querySelectorAll(".cartN").forEach(b => b.textContent = l.reduce((s, p) => s + p.qty, 0));
  $("cartItems").innerHTML = l.map(p => `<div class="sh-line"><img src="img/shop/${p.img}.webp?v=10" alt=""><div class="n">${p.name}</div><button type="button" class="sh-del" data-del="${p.sku}" aria-label="刪除 ${p.name}">刪除</button>${stepper(p.sku, p.qty)}<div class="p">${money(p.price * p.qty)}</div></div>`).join("")
    || '<p class="sh-empty">購物車還是空的，慢慢挑，喜歡的再加進來喔</p>';
  $("cartSum").innerHTML = `<div class="sh-row t"><span>商品金額</span><span>${money(goods())}</span></div>${l.length ? `<p class="sh-note">黑貓${cold() ? "冷藏" : "常溫"}宅配，每張訂單運費 ${money(homeFee())}。<br>${cvsOk() ? `7-11、全家取貨，運費 ${money(CVS_FEE)}。<br>` : ""}現場取貨免運費，結帳時可以選。</p>` : ""}${preNote()}`;
  $("goCheckout").disabled = !l.length;

  $("coItems").innerHTML = l.map(p => `<div class="sh-row i"><span>${p.name} × ${p.qty}</span><span>${money(p.price * p.qty)}</span></div>`).join("");
  $("coSum").innerHTML = `<div class="sh-row"><span>取貨方式</span><span>${isPickup() ? "現場取貨" : isCvs() ? form.elements.cvs.value + " 取貨" : "黑貓宅配"}</span></div>
    <div class="sh-row"><span>${fee() ? feeName() : "運費"}</span><span>${fee() ? money(fee()) : "免運費"}</span></div>
    <div class="sh-row t"><span>總金額</span><span>${money(total())}</span></div>${preNote()}`;
  $("homeText").textContent = `${cold() ? "冷藏" : "常溫"}直接寄到您家，運費 ${money(homeFee())}`;
  $("cvsText").textContent = `7-11 或全家，運費 ${money(CVS_FEE)}，需先轉帳`;
  $("submit").disabled = !l.length;
}

/* ---------- 商品列表 ---------- */
$("products").innerHTML = GROUPS.map(g => `<section id="${g.id}" class="sh-group"><h2>${g.name}</h2>${g.text ? `<p>${g.text}</p>` : ""}<div class="sh-grid">${g.items.map(p => `
  <article class="sh-card">
    <a class="sh-pic" href="#item/${p.sku}" tabindex="-1" aria-hidden="true">${p.pre ? `<span class="sh-tape">預購中</span>` : ""}<img src="img/shop/${p.img}.webp?v=10" alt="" width="800" height="800" loading="lazy"></a>
    <div class="sh-info"><h3><a href="#item/${p.sku}">${p.name}</a></h3><small>${p.sub}</small>
      <a class="sh-more" href="#item/${p.sku}" aria-label="${p.name} 的商品介紹">商品介紹</a>
      <div class="sh-price">${money(p.price)}${p.was ? `<s>${money(p.was)}</s>` : ""}<i>${feeTag(p)}</i></div>
      <div class="sh-buy">${stepper("", 1)}<button type="button" class="sh-add" data-add="${p.sku}">加入購物車</button></div>
    </div>
  </article>`).join("")}</div></section>`).join("");

/* ---------- 商品頁 ---------- */
function showItem(p) {
  const g = GROUPS.find(g => g.items.includes(p)), d = INFO[p.info];
  const price = `<div class="sh-price">${money(p.price)}${p.was ? `<s>${money(p.was)}</s>` : ""}<i>${feeTag(p)}</i></div>`;
  const buy = `<div class="sh-buy">${stepper("", 1)}<button type="button" class="sh-add" data-add="${p.sku}">加入購物車</button></div>`;
  $("item").innerHTML = `<div class="sh-item">
    <div class="sh-bigbox">${p.pre ? `<span class="sh-tape">預購中</span>` : ""}<img class="sh-big" src="img/shop/${p.img}.webp?v=10" alt="${p.name}" width="800" height="800"></div>
    <div class="sh-itext">
      <h1>${p.pre ? `<span class="sh-pre">預購</span>` : ""}${p.name}</h1>
      <p class="sub">${p.sub}</p>
      ${price}
      ${g.items.length > 1 ? `<h2>選擇規格</h2><div class="sh-opts">${g.items.map(x => `<a href="#item/${x.sku}"${x === p ? ' aria-current="true"' : ""}><b>${x.opt}</b>${money(x.price)}</a>`).join("")}</div>` : ""}
      ${buy}
      <dl class="sh-how">
        ${p.pre ? `<dt>出貨</dt><dd>預購商品，會依果實成熟狀況，按訂單順序出貨；跟其他商品一起買，會等藍莓好了一起出貨</dd>` : ""}
        <dt>運費</dt><dd>${p.dry ? `黑貓常溫宅配 ${money(DRY_FEE)}${p.cvs ? `、超商取貨 ${money(CVS_FEE)}` : ""}，每張訂單只算一次；跟藍莓一起買，只收冷藏運費 ${money(COLD_FEE)}；現場取貨免運費` : `黑貓冷藏宅配，每張訂單 ${money(COLD_FEE)}，買多盒也只算一次；現場取貨免運費`}</dd>
        <dt>取貨</dt><dd>黑貓宅配到府${p.cvs ? "、7-11 或全家取貨" : ""}，或到後龍「隱倉咖啡」取貨</dd>
        <dt>付款</dt><dd>ATM 轉帳、貨到付款，現場取貨也可以現場付款</dd>
      </dl>
    </div></div>
  <section class="sh-desc"><h2>商品介紹</h2>${typeof d === "number"
    ? `<div class="pics">${Array.from({ length: d }, (_, i) => `<img src="img/desc/${p.info}-${i + 1}.jpg?v=3" alt=""${i ? ' loading="lazy"' : ""}>`).join("")}</div>`
    : `<div class="words">${d}</div>`}
    <div class="sh-again"><div><b>${p.name}</b>${price}</div>${buy}</div></section>`;
}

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
    document.querySelectorAll(".cartN").forEach(n => n.animate([{ scale: 1.5 }, { scale: 1 }], 220));
    clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = "加入購物車"; b.classList.remove("ok"); }, 500);
  } else if (b.dataset.del) setQty(b.dataset.del, 0);
  else if ("cart" in b.dataset) $("cart").showModal();
  else if ("close" in b.dataset) b.closest("dialog").close();
});
document.querySelectorAll(".shop dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));
$("goCheckout").onclick = () => { $("cart").close(); location.hash = "checkout"; };

/* ---------- 換頁：# 商品、#item/貨號 商品頁、#checkout 結帳、#order 查訂單 ---------- */
let view = "", listY = 0;           // 從商品頁回來時，回到原本看的位置
document.addEventListener("click", e => { if (view === "list" && e.target.closest('a[href^="#item/"]')) listY = scrollY; }, true);
function route() {
  const sku = location.hash.startsWith("#item/") && location.hash.slice(6), item = sku && Object.hasOwn(ALL, sku) ? ALL[sku] : null;
  let v = item ? "item" : location.hash === "#checkout" ? "checkout" : location.hash === "#order" ? "order" : "list";
  const from = view;
  view = v;
  if (v === "checkout" && !lines().length) v = "list";
  for (const k of ["list", "item", "checkout", "order"]) $("v-" + k).hidden = k !== v;
  document.title = item ? `${item.name}｜HIHI 農場` : PAGE_TITLE;
  if (item) showItem(item); else $("item").innerHTML = "";
  if (v === "order") {
    const last = store.get("hihi-last");
    const f = $("findForm"), no = new URLSearchParams(location.search).get("no");   // 信裡的連結會帶 ?no=
    if (no && !f.no.value) f.no.value = no;
    if (last && !f.contact.value) f.contact.value = last.contact;
  } else { $("orderCard").innerHTML = ""; $("findForm").hidden = false; }
  const g = v === "list" && location.hash.length > 1 && $(location.hash.slice(1));
  if (g) g.scrollIntoView();
  else if (from === "item" && v === "item" && scrollY < 700) return;   // 換規格時畫面不要跳
  else scrollTo({ top: from === "item" && v === "list" ? listY : 0, behavior: "instant" });
}
addEventListener("hashchange", route);

/* ---------- 結帳 ---------- */
async function call(body) {
  let r;
  try {
    r = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })).json();
  } catch (e) { throw new Error("不好意思，目前連線不順，請檢查網路後再試一次"); }
  if (!r.ok) throw new Error(r.error);
  if (r.orders) return r.orders;
  return Object.assign(r.order, { mailed: r.mailed });
}
const showErr = (el, msg) => { el.textContent = msg || ""; el.hidden = !msg; };

function onPay() {
  const pick = isPickup(), cvs = isCvs();
  $("cashOpt").hidden = cvs;
  if (cvs) form.querySelector('[name="pay"][value="atm"]').checked = true;
  $("cvsRow").hidden = !cvs;
  $("cvsMap").href = CVS_MAP[form.elements.cvs.value]; $("cvsMap").textContent = `查 ${form.elements.cvs.value} 門市和店號 ↗`;
  $("nameTip").hidden = !cvs;
  $("cashName").textContent = pick ? "現場付款" : "貨到付款";
  $("cashText").textContent = pick ? "取貨時再付現金就可以" : "收到商品時，再付現金給黑貓就可以";
  $("addrRow").hidden = pick || cvs;
  $("whoTitle").textContent = pick || cvs ? "取貨人資料" : "收件資料";
  $("pickupInfo").innerHTML = PICKUP; $("pickupInfo").hidden = !pick;
  token = "";
  renderCart();
}
const CVS_MAP = { "7-11": "https://emap.pcsc.com.tw/", "全家": "https://www.family.com.tw/Marketing/zh/Map" };
let token = "";                     // 每張單一個，連按兩次或斷線重送都只會成立一張
form.querySelectorAll('[name="ship"], [name="pay"], [name="cvs"]').forEach(r => r.onchange = onPay);

form.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form)), err = $("formErr");
  const phone = f.phone.replace(/\D/g, "").replace(/^886/, "0");
  const bad = !f.name.trim() ? ["name", "請填寫您的姓名"]
    : !/^0\d{8,9}$/.test(phone) ? ["phone", "電話號碼好像不太對，麻煩您再確認一次"]
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? ["email", "信箱格式好像不太對，麻煩您再確認一次"]
    
    : isCvs() && !/^09\d{8}$/.test(phone) ? ["phone", "超商到貨會傳簡訊通知，麻煩您填寫手機號碼"]
    : isCvs() && f.store.trim().length < 2 ? ["store", "麻煩您填寫取貨的門市名稱"]
    : isCvs() && f.storeNo.trim().length < 4 ? ["storeNo", "麻煩您填寫門市的店號或地址，我們才不會寄錯門市"]
    : !isPickup() && !isCvs() && (f.addr.trim().length < 8 || !/[縣市]/.test(f.addr)) ? ["addr", "麻煩您填寫完整地址（含縣市），我們才能順利寄達"] : null;
  showErr(err);
  if (bad) {                        // 訊息直接跳在沒填好的那一格旁邊
    const el = form.elements[bad[0]];
    el.setCustomValidity(bad[1]); el.reportValidity();
    el.oninput = () => el.setCustomValidity("");
    return;
  }
  token ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  $("submit").disabled = true; $("submit").textContent = "正在為您送出…";
  try {
    const o = await call({ action: "create", token, ...f, pay: payCode(), phone, items: lines().map(p => ({ sku: p.sku, qty: p.qty })), total: total() });
    cart = {}; token = ""; store.set("hihi-cart", cart); store.set("hihi-last", { no: o.no, contact: phone });
    for (const k of ["note", "store", "storeNo"]) form.elements[k].value = "";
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
    <h1 class="sh-h">您有 ${orders.length} 張訂單</h1>
    <p class="sh-note">點選訂單，就能看明細、補填匯款後五碼或取消訂單。</p>
    <div class="sh-ol">${orders.map((o, i) => `<button type="button" class="sh-oc" data-i="${i}">
      <span class="t"><b>${esc(o.no)}</b><span class="sh-state">${esc(o.status)}</span></span>
      <span class="i">${o.items.map(x => `${esc(x.name)} × ${x.qty}`).join("<br>")}</span>
      <span class="t"><span>${esc(o.time.slice(0, 10).replace(/-/g, "/"))}</span><b>${money(o.total)}</b></span></button>`).join("")}</div>
    <button type="button" class="sh-copy" id="findAgain">用其他電話查詢</button></div>`;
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

const CVS_TRACK = { "7-11": "https://eservice.7-11.com.tw/e-tracking/search.aspx", "全家": "https://fmec.famiport.com.tw/FP_Entrance/QueryBox" };
// many = 從清單點進來的，上面放「看全部訂單」
function showOrder(o, contact, fresh, many) {
  // [重點, 補充說明]
  const next = o.ship === "pickup" ? "就會為您備貨" : o.ship === "cvs" ? "就會儘快為您寄到超商" : "就會儘快為您出貨";
  const [lead, more] = {
    "待付款": ["謝謝您的訂購！", "麻煩您完成下面的步驟。"],
    "待對帳": ["謝謝您，我們已經收到後五碼了！", `確認款項後，${next}。`],
    "待出貨": o.pay === "cod" ? ["謝謝您的訂購！", "我們會儘快為您出貨，收到商品時再付款就可以。"] : ["謝謝您，款項已經收到了！", "我們正在為您準備出貨。"],
    "待取貨": [o.atm ? "謝謝您，款項已經收到了！" : "謝謝您的訂購！", o.atm ? "" : "取貨時再付現金就可以。"],
    "待退款": ["訂單已經為您取消。", "我們會再與您聯絡退款事宜。"],
    "已出貨": o.ship === "cvs" ? [`商品正在前往您指定的 ${o.cvs} 門市！`, "到店後超商會傳簡訊通知您，請帶身分證件去領取，取貨時不用再付款。"] : ["商品正在前往您家的路上！", "已經交給黑貓宅配，再請您留意配送電話。"],
    "已送達": ["商品已經送達，謝謝您的支持！", "鮮果請儘快冷藏，保持最好的風味。\n若有損壞或短少，請拍照並儘快告訴我們，我們會協助您處理。"],
    "已取貨": ["謝謝您的支持，祝您吃得開心！", ""],
    "已取消": ["這張訂單已經取消了。", "期待下次再為您服務。"],
  }[o.status];
  const step = n => o.last5 ? "" : `<i class="sh-step">${n}</i>`;   // 還沒回報後五碼才標步驟
  $("orderCard").innerHTML = `${many ? '<button type="button" class="sh-copy sh-all" id="allBtn">← 看全部訂單</button>' : ""}<div class="sh-box sh-orow">
    <h1 class="sh-h">${fresh ? "訂單收到了，謝謝您！" : "訂單內容"}</h1>
    <p class="sh-no">訂單編號 <b>${esc(o.no)}</b></p>
    <span class="sh-state">${esc(o.status)}</span>
    <p class="sh-say"><b>${esc(lead)}</b>${esc(more)}${fresh && o.mailed ? "\n確認信已經寄到您的信箱，若沒看到，麻煩您找一下垃圾郵件。" : ""}</p>
    ${o.status === "待取貨" ? PICKUP : ""}
    ${o.track ? `<div class="sh-bank"><dl><dt>${o.ship === "cvs" ? `${esc(o.cvs)} 寄件代碼` : "黑貓託運單號"}</dt><dd class="big">${esc(o.track)}</dd>${o.trace ? `<dt>配送進度</dt><dd>${esc(o.trace)} <span style="white-space:nowrap">${esc(o.traceTime.slice(5))}</span></dd>` : ""}</dl>
      <a class="sh-copy sh-track" href="${CVS_TRACK[o.cvs] || `https://www.t-cat.com.tw/Inquire/TraceDetail.aspx?BillID=${encodeURIComponent(o.track)}&ReturnUrl=Trace.aspx`}" target="_blank" rel="noopener">查配送進度 ↗</a></div>` : ""}
    ${o.bank ? `<div class="sh-bank"><h2>${step(1)}${o.last5 ? "匯款帳號" : "請匯款到這個帳號"}</h2><dl>
      <dt>銀行</dt><dd>${esc(o.bank.bank)}（${esc(o.bank.code)}）</dd>
      <dt>帳號</dt><dd class="big">${esc(o.bank.account)}</dd>
      <dt>戶名</dt><dd>${esc(o.bank.holder)}</dd>
      <dt>金額</dt><dd class="big">${money(o.total)}</dd></dl>
      <button type="button" class="sh-copy" id="copyAcc">複製帳號</button></div>
    <form class="sh-last5" id="last5Form" novalidate><label for="last5">${step(2)}${o.last5 ? "後五碼要更正嗎？重新填寫就可以" : "匯款後，填寫您的帳號後五碼"}</label>
      <div class="r"><input id="last5" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="12345" value="${esc(o.last5)}"><button class="btn btn-main">送出</button></div>
      <p id="last5Err" class="sh-err" role="alert" hidden></p></form>
      ${o.last5 ? "" : `<p class="sh-then">${step(3)}<span>我們確認款項後，${next}。</span></p>
      <div class="sh-later"><b>還沒匯款嗎？沒關係</b>可以先關掉這個視窗，等您方便時再回來：<br>線上商店 → 查訂單 → 輸入電話或信箱</div>`}` : ""}
    <div class="sh-oi"><div class="sh-row"><span>取貨方式</span><span>${esc(o.shipName)}</span></div><div class="sh-row"><span>付款方式</span><span>${esc(o.payName)}</span></div>${o.items.map(i => `<div class="sh-row"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join("")}
      ${o.ship !== "pickup" ? `<div class="sh-row"><span>${!o.fee ? "運費" : o.ship === "cvs" ? "超商運費" : o.fee === COLD_FEE ? "冷藏運費" : "常溫運費"}</span><span>${o.fee ? money(o.fee) : "已含運費"}</span></div>` : ""}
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
    const tip = !o.atm ? "" : o.status === "待付款" ? "\n\n如果您已經匯款，麻煩先填寫後五碼再取消，我們才能為您退款。" : "\n\n取消後，我們會與您聯絡退款事宜。";
    if (!confirm(`確定要取消訂單 ${o.no} 嗎？提醒您，取消後就無法恢復了。${tip}`)) return;
    e.target.disabled = true;
    try { showOrder(await call({ action: "cancel", no: o.no, contact }), contact, false, many); }
    catch (x) { showErr($("cancelErr"), x.message); e.target.disabled = false; }
  };
  if (!o.bank) return;
  $("copyAcc").onclick = e => navigator.clipboard.writeText(o.bank.account).then(() => { e.target.textContent = "已複製 ✓"; }, () => { e.target.textContent = "請長按帳號複製"; });
  $("last5Form").onsubmit = async e => {
    e.preventDefault();
    const v = $("last5").value.trim(), btn = e.target.querySelector("button");
    if (!/^\d{5}$/.test(v)) return showErr($("last5Err"), "麻煩您填寫 5 位數字");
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
