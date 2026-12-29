// HIHI 農場 採果預約。開放日期、每天幾組、每組幾人都由出貨幫手 functions/_farm-booking.js 決定，這裡只負責顯示。
const API = /^(localhost|127\.)/.test(location.hostname) ? "http://127.0.0.1:8799/farm" : "https://niyan-shipping-pages.pages.dev/farm";
const $ = id => document.getElementById(id), form = $("form"), WEEK = "日一二三四五六";
let days = {}, month = "", date = "", token = newToken();

function newToken() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join(""); }
async function call(body) {
  let r;
  try {
    r = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })).json();
  } catch (e) { throw new Error("不好意思，目前連線不順，請檢查網路後再試一次"); }
  if (!r.ok) throw Object.assign(new Error(r.error), { full: r.full });
  return r;
}
const showErr = (el, msg) => { el.textContent = msg || ""; el.hidden = !msg; };
const weekOf = d => new Date(d + "T00:00:00Z").getUTCDay();
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const people = b => `大人 ${b.adults} 位${b.kids ? `、小孩 ${b.kids} 位` : ""}`;

async function loadDays() {
  try {
    const r = await call({ action: "bk-days" });
    days = r.days;
    $("nWeek").textContent = r.weekday; $("nOff").textContent = r.holiday; $("nMax").textContent = r.people;
    for (const [name, from] of [["adults", 1], ["kids", 0]]) {
      const s = form.elements[name];
      if (!s.options.length) for (let i = from; i <= r.people; i++) s.add(new Option(i + " 位", i, i === 2 && from, i === 2 && !!from));
    }
    if (date && !days[date]?.left) date = "";
    render();
  } catch (e) {
    $("cal").innerHTML = `<p class="sh-err"></p><button type="button" class="btn btn-ghost sh-wide">再試一次</button>`;
    $("cal").firstChild.textContent = e.message;
    $("cal").lastChild.onclick = loadDays;
  }
}

function render() {
  const months = [...new Set(Object.keys(days).map(d => d.slice(0, 7)))];
  if (!months.length) { $("cal").innerHTML = `<p class="sh-note">今年的採果季已經結束，謝謝您的支持，我們明年見！</p>`; $("months").innerHTML = ""; $("submit").disabled = true; return; }
  if (!months.includes(month)) month = months[0];
  $("months").innerHTML = months.map(m => `<button type="button" data-m="${m}" aria-pressed="${m === month}">${Number(m.slice(5))} 月</button>`).join("");
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  let html = [...WEEK].map(w => `<span>${w}</span>`).join("") + `<span></span>`.repeat(weekOf(month + "-01"));
  for (let i = 1; i <= last; i++) {
    const d = `${month}-${String(i).padStart(2, "0")}`, x = days[d];
    const say = !x ? "" : x.left ? `剩 ${x.left} 組` : "額滿";
    html += `<button type="button" class="bk-day${x?.off ? " off" : ""}" data-d="${d}" aria-pressed="${d === date}" aria-label="${Number(month.slice(5))} 月 ${i} 日 星期${WEEK[weekOf(d)]} ${say}"${x?.left ? "" : " disabled"}><b>${i}</b><small>${say.replace(" 組", "<i> 組</i>")}</small></button>`;
  }
  $("cal").innerHTML = `<div class="bk-grid">${html}</div>`;
  $("picked").textContent = date ? `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8))} 日（${WEEK[weekOf(date)]}）` : "請先在上面選擇日期";
}
$("months").onclick = e => { const b = e.target.closest("[data-m]"); if (b) { month = b.dataset.m; render(); $("months").querySelector('[aria-pressed="true"]').focus(); } };
$("cal").onclick = e => { const b = e.target.closest("[data-d]"); if (b) { date = b.dataset.d; showErr($("err")); render(); $("cal").querySelector(`[data-d="${date}"]`).focus(); } };

form.onsubmit = async e => {
  e.preventDefault();
  const v = n => form.elements[n].value.trim(), btn = $("submit");
  const bad = !date ? "請先選擇採果日期" : !v("name") ? "請填寫您的姓名" : !v("phone") ? "請填寫您的電話" : !/^\S+@\S+\.\S+$/.test(v("email")) ? "請填寫您的電子信箱，我們會寄預約確認信給您" : "";
  showErr($("err"), bad);
  if (bad) { (!date ? $("months").firstChild : form.elements[!v("name") ? "name" : !v("phone") ? "phone" : "email"])?.focus(); return; }
  btn.disabled = true; btn.textContent = "預約送出中…";
  try {
    const { booking: b, mailed } = await call({ action: "bk-create", token, date, slot: v("slot"), adults: v("adults"), kids: v("kids"), name: v("name"), phone: v("phone"), email: v("email"), note: v("note"), website: v("website") });
    $("done").innerHTML = `<h2>預約完成，期待與您相見！</h2><div class="bk-item"><b>${b.day}${b.slot}</b><p>${people(b)}</p><p>預約編號 ${b.no}</p><p>果園位置：356 苗栗縣後龍鎮大山里東西七路　<a href="https://www.google.com/maps/search/?api=1&amp;query=HiHi%E8%BE%B2%E5%A0%B4-%E8%97%8D%E8%8E%93%E5%9C%92" target="_blank" rel="noopener">看地圖</a></p></div><p class="sh-note">${mailed ? `確認信已經寄到您的信箱（${esc(v("email"))}），沒看到的話請看一下垃圾郵件。` : "建議您截圖保存。"}之後想查詢或取消，在這一頁輸入電話就可以了。</p>`;
    $("done").hidden = false; form.hidden = true;
    $("find").elements.phone.value = v("phone");
    $("done").scrollIntoView({ block: "center" }); $("done").focus({ preventScroll: true });
  } catch (x) {
    showErr($("err"), x.message);
    if (x.full) loadDays();
  }
  btn.disabled = false; btn.textContent = "送出預約";
};

$("find").onsubmit = async e => {
  e.preventDefault();
  const phone = $("find").elements.phone.value;
  showErr($("findErr")); $("found").innerHTML = "";
  try {
    const { bookings } = await call({ action: "bk-find", phone });
    $("found").innerHTML = bookings.map(b => `<div class="bk-item"><b>${b.day}${b.slot}</b><p>${people(b)}</p><p>預約編號 ${b.no}　${b.status}</p>${b.canCancel ? `<button type="button" data-no="${b.no}" data-day="${b.day}${b.slot}">取消這筆預約</button>` : ""}</div>`).join("");
    $("found").querySelectorAll("button").forEach(btn => { btn.onclick = async () => {
      if (!confirm(`確定要取消 ${btn.dataset.day} 的預約嗎？`)) return;
      btn.disabled = true;
      try {
        await call({ action: "bk-cancel", no: btn.dataset.no, phone });
        $("find").requestSubmit();
        if (!$("done").hidden) { $("done").hidden = true; form.hidden = false; token = newToken(); }
        loadDays();
      } catch (x) { showErr($("findErr"), x.message); btn.disabled = false; }
    }; });
  } catch (x) { showErr($("findErr"), x.message); }
};
loadDays();
