// =====================================================================
// HIHI 農場 前台
// 購物、結帳、金流都在 Shopstore。之後商店綁好網域（例如 shop.hihifarmhoulong.com），
// 只要改下面這一行，全站的「選購／預約」連結就會一起換。
// =====================================================================
const SHOP_URL = "https://www.hihifarmhoulong.com";

// 有 data-shop 的連結 → 接到商店對應頁面，同一頁開啟
document.querySelectorAll("[data-shop]").forEach(a => {
  a.href = SHOP_URL + a.dataset.shop;
  a.rel = "noopener";
});

document.getElementById("year").textContent = new Date().getFullYear();

// 開場動畫：量好藍莓位置，算出「掉到地面」和「往左滾」的距離，圖載好才開始
const intro = document.querySelector(".intro");
if (intro) {
  const fall = intro.querySelector(".intro-fall");
  const place = () => {
    const box = intro.getBoundingClientRect();
    const r = fall.getBoundingClientRect();
    const st = getComputedStyle(fall).transform; // 量的時候要扣掉動畫中的位移
    const ty = st && st !== "none" ? new DOMMatrixReadOnly(st).m42 : 0;
    const d = r.width, top = r.top - ty - box.top, left = r.left - box.left;
    const mob = innerWidth <= 520;
    const floor = box.height * (mob ? .9 : .76); // 地面高度：電腦版跟標語同一區，手機在下方
    const fy = floor - (top + d);
    // 停下來時要剛好轉整圈，蒂頭才會在上方：電腦版往左滾一圈，手機版地方小，往左滾一點再晃回原位
    const C = Math.PI * d;
    const rx = mob ? 0 : -C * .8, rot = mob ? 0 : -360;
    const ox = -C * (mob ? .12 : .05); // 滾過頭再晃回來的量
    intro.style.setProperty("--fy", fy + "px");
    intro.style.setProperty("--bh", d * .22 + "px");
    intro.style.setProperty("--rx", rx + "px");
    intro.style.setProperty("--rot", rot + "deg");
    intro.style.setProperty("--ox", ox + "px");
    intro.style.setProperty("--od", ox / C * 360 + "deg");
    intro.style.setProperty("--sx", left + "px");
    intro.style.setProperty("--sy", floor + "px");
    intro.style.setProperty("--sw", d + "px");
  };
  const imgs = [...intro.querySelectorAll("img")];
  Promise.all(imgs.map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; })))
    .then(() => { place(); intro.classList.add("go"); });
  addEventListener("resize", place);
}

// 主視覺圓框照片輪播（4 秒換一張，淡入淡出）
document.querySelectorAll(".hero-photo, .shop-photo, .about-slides").forEach(frame => {
  const imgs = frame.querySelectorAll("img");
  if (imgs.length < 2) return;
  let cur = 0;
  setInterval(() => {
    imgs[cur].classList.remove("on");
    cur = (cur + 1) % imgs.length;
    imgs[cur].classList.add("on");
  }, 4000);
});

// 藍莓寶寶的一生：捲到畫面才開始長，點畫面跳下一階段，播完可以重播
const life2 = document.querySelector(".life2");
if (life2) {
  const STAGES = [0, 6.24, 12.87, 18.33, 24.57], END = 28; // 秒，跟 style.css 時間軸對齊
  let timer, start = 0;
  const finishIn = (sec) => { clearTimeout(timer); timer = setTimeout(() => life2.classList.add("done"), sec * 1000); };
  const berries = [...life2.querySelectorAll(".lf-bb")];
  let drag = null, cheer;
  const resetPick = () => {
    clearTimeout(cheer); drag = null;
    berries.forEach((g) => {
      g.getAnimations().forEach((an) => { if (!(an instanceof CSSAnimation)) an.cancel(); });
      g.style.transform = g.style.pointerEvents = g.style.visibility = ""; g.classList.remove("dragging");
      for (let s = g.previousElementSibling, n = 0; s && n < 2; s = s.previousElementSibling, n++) s.style.visibility = "";
    });
    pile.innerHTML = "";
    life2.classList.remove("done", "harvest");
  };
  const play = () => {
    resetPick();
    life2.classList.remove("play"); void life2.offsetWidth;
    life2.classList.add("play"); start = performance.now(); finishIn(END);
  };
  const seek = (t) => {
    life2.getAnimations({ subtree: true }).forEach((an) => { an.currentTime = t * 1000; });
    start = performance.now() - t * 1000; finishIn(END - t);
  };
  new IntersectionObserver((es, ob) => {
    if (es[0].isIntersecting) { play(); ob.disconnect(); }
  }, { threshold: .45 }).observe(life2);
  life2.querySelector(".lf-replay").addEventListener("click", (e) => { e.stopPropagation(); play(); });
  life2.querySelectorAll(".lf-dots span").forEach((d, i) => d.addEventListener("click", (e) => {
    e.stopPropagation(); if (life2.classList.contains("play")) { resetPick(); seek(STAGES[i] + .01); }
  }));
  // 成熟期：藍莓可以拖進籃子；點一下或放在別處就掉到地上，地上的也能再撿起來
  const svg = life2.querySelector(".lf-svg");
  const pile = life2.querySelector(".lf-pile"), basketImg = life2.querySelector(".lf-basket img");
  // 藍莓在籃子裡的中心點（%），由籃底往上堆；超出籃緣的部分由前籃圖層蓋住
  const SLOTS = [[39, 77.5], [57.5, 75.5], [76, 71], [28, 66], [47, 62.5], [66.5, 58.5], [80, 56], [22, 44], [40, 43], [58.5, 40.5], [75.5, 39.5], [50, 32], [67.5, 30]];
  const geo = () => {
    const sr = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    return { ppu: (sr.width / vb.width) * 1.45 * 0.97504, ground: sr.top + sr.height * ((1446 - vb.y) / vb.height) };
  };
  // 目前位移（掉落動畫播到一半也量得到）
  const offset = (g) => {
    const t = getComputedStyle(g).transform;
    if (!t || t === "none") return { x: 0, y: 0 };
    const m = new DOMMatrixReadOnly(t); return { x: m.m41, y: m.m42 };
  };
  const stopFall = (g) => g.getAnimations().forEach((an) => { if (!(an instanceof CSSAnimation)) an.cancel(); });
  const fall = (g, p) => {
    const { ppu, ground } = geo(), r = g.getBoundingClientRect();
    const card = svg.getBoundingClientRect(), bk = basketImg.getBoundingClientRect(), half = r.width / 2;
    // 落點留在畫面內，也不要掉到籃子後面看不到
    const cx = r.left + half, edge = bk.left - half * .8;
    const tx = Math.max(card.left + half, cx > edge ? edge - Math.random() * r.width * 1.6 : cx);
    // 空中放手就落到地面；放在土上就留在原地（不超出畫面底）
    const land = r.bottom < ground ? ground : Math.min(r.bottom, card.bottom - 6);
    const to = { x: p.x + (tx - cx) / ppu, y: p.y + (land - r.bottom) / ppu };
    const at = (dy = 0) => `translate(${to.x}px, ${to.y + dy}px)`;
    const drop = to.y - p.y > 5;
    g.style.transform = at();
    g.animate(drop ? [
      { transform: `translate(${p.x}px, ${p.y}px)`, easing: "cubic-bezier(.55, 0, 1, .45)" },
      { transform: at(), offset: .72, easing: "ease-out" },
      { transform: at(-14), offset: .84, easing: "ease-in" },
      { transform: at() },
    ] : [{ transform: `translate(${p.x}px, ${p.y}px)` }, { transform: at() }], { duration: drop ? 900 : 250 });
  };
  const intoBasket = (g) => {
    g.style.visibility = "hidden"; g.style.pointerEvents = "none";
    const n = pile.children.length, [x, y] = SLOTS[n % SLOTS.length];
    const im = document.createElement("img");
    im.src = g.querySelector("image").getAttribute("href"); im.alt = "";
    im.style.left = (x - 11.3) + "%"; im.style.top = (y - 11.9) + "%";
    pile.appendChild(im);
    if (pile.children.length === berries.length) cheer = setTimeout(() => life2.classList.add("harvest"), 800);
  };
  // 放在籃子上、或在籃子正上方放手，都算收進籃子
  const inBasket = (x, y) => {
    const b = basketImg.getBoundingClientRect(), m = b.width * .12, top = svg.getBoundingClientRect().top;
    return (x > b.left - m && x < b.right + m && y > b.top - m && y < b.bottom + m) || (x > b.left && x < b.right && y > top && y < b.top);
  };
  // 成熟期藍莓一出來就能摘（不用等整段播完）
  const canPick = () => life2.classList.contains("done") || (life2.classList.contains("play") && (performance.now() - start) / 1000 > 25.4);
  berries.forEach((g) => {
    const sib = [g.previousElementSibling, g.previousElementSibling.previousElementSibling]; // 同位置的紅果、綠果
    g.addEventListener("touchstart", (e) => { if (canPick()) e.preventDefault(); }, { passive: false });
    g.addEventListener("pointerdown", (e) => {
      if (!canPick() || drag) return;
      e.preventDefault(); e.stopPropagation();
      g.setPointerCapture(e.pointerId);
      sib.forEach((x) => (x.style.visibility = "hidden"));
      const base = offset(g); stopFall(g);
      g.style.transform = `translate(${base.x}px, ${base.y}px)`;
      drag = { g, base, p: base, x0: e.clientX, y0: e.clientY, moved: false, ppu: geo().ppu };
      g.classList.add("dragging");
    });
    g.addEventListener("pointermove", (e) => {
      if (!drag || drag.g !== g) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      drag.p = { x: drag.base.x + dx / drag.ppu, y: drag.base.y + dy / drag.ppu };
      g.style.transform = `translate(${drag.p.x}px, ${drag.p.y}px)`;
    });
    const end = (e) => {
      if (!drag || drag.g !== g) return;
      const { p, moved } = drag; drag = null;
      g.classList.remove("dragging");
      if (moved && e.type === "pointerup" && inBasket(e.clientX, e.clientY)) intoBasket(g);
      else fall(g, p);
    };
    g.addEventListener("pointerup", end);
    g.addEventListener("pointercancel", end);
    g.addEventListener("click", (e) => e.stopPropagation());
  });
  life2.querySelector(".lf-card").addEventListener("click", () => {
    if (!life2.classList.contains("play") || life2.classList.contains("done")) return;
    const now = (performance.now() - start) / 1000;
    const next = STAGES.find((t) => t > now + .3);
    seek(next === undefined ? END : next + .01);
  });
}

// 手機選單
const toggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("nav");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
});
nav.addEventListener("click", e => {
  if (e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", false); }
});

// =====================================================================
// 藍莓小學堂：問答遊戲（玩法參考泥研「猜猜我是誰」）
// 題目、選項照藍莓展架原稿；解說照藍莓答案卡原稿。
// 答完才揭曉藍莓知識：插畫 img/card/*-top.webp（右上小圖）＋ *.webp（字下方主插圖），展架 .ai 只留插畫、透明底；字由 cards.js 用網頁文字排。
// 新增題目就在 BQ 加一筆；ans 是正確選項的位置（從 0 算）。
// =====================================================================
const BQ = [
  { id: "acid", q: "藍莓喜歡的土壤是？", o: ["酸性", "中性"], ans: 0,
    art: ["shovel", "soil"], d: "藍莓最喜歡住在酸酸的土裡，這樣才能長出亮晶晶的果實喔！" },
  { id: "roots", q: "藍莓喜歡的環境是？", o: ["通風", "乾燥", "潮濕"], ans: 0,
    art: ["bush-roots"], d: "藍莓的根很淺，最喜歡在溫暖通風的環境成長喔！" },
  { id: "bee", q: "蜜蜂來藍莓園最重要的工作是什麼？", o: ["吃葉子", "授粉", "幫忙澆水"], ans: 1,
    art: ["bee", "flower"], d: "蜜蜂是厲害的小幫手，會幫藍莓傳送花粉，讓果實更飽滿喔！" },
  { id: "pick", q: "哪一顆比較適合採？", o: ["顏色還偏紅偏綠", "顏色均勻成熟的藍色果"], ans: 1,
    art: ["berry-red", "berry-green", "berry"], d: "成熟的藍莓是漂亮的深藍色，這時候採下來吃才是最甜、最好吃的喔！" },
  { id: "prune", q: "冬天幫藍莓修剪，目的是？", o: ["讓植株更通風", "減少病害", "讓果實更整齊", "以上都是"], ans: 3,
    art: ["shears", "leaf"], d: "修剪就像剪頭髮，能讓藍莓更通風、不生病，長出漂亮的果實！" },
  // 連連看：把小蟲蟲和名字連起來（圖照藍莓答案卡的順序：蚜蟲、薊馬、介殼蟲、螞蟻）
  { id: "bugs", type: "match", q: "連連看！把藍莓園的小蟲蟲和牠們的名字連起來吧～",
    pairs: [["bug-aphid", "蚜蟲"], ["bug-thrips", "薊馬"], ["bug-scale", "介殼蟲"], ["bug-ant", "螞蟻"]],
    art: ["leaf"], d: "這些小害蟲都會吸乾植物的營養，是藍莓生長過程中的壞鄰居喔！" },
  { id: "taiwan", q: "你覺得藍莓最不喜歡哪一種環境？", o: ["悶熱", "積水", "不夠酸", "全部"], ans: 3,
    art: ["sun", "cloud"], d: "藍莓最怕熱、怕水多，還喜歡住在酸酸的土裡，所以這些他都不喜歡喔！" },
  { id: "trivia", q: "藍莓最怕的是什麼？", o: ["太熱", "太濕", "土不對", "以上皆是"], ans: 3,
    art: ["shiny", "shiny2"], d: "藍莓像挑剔的小公主要細心照顧，怕熱、怕濕又愛選土，所以全部都怕喔！" },
  { id: "sick", q: "環境太潮濕，藍莓生病了，應該怎麼幫它？", o: ["蓋毛毯", "聽音樂", "修剪、保持通風乾爽"], ans: 2,
    art: ["sick-leaf", "sick-berry"], d: "台灣氣候濕熱，藍莓容易生病。通風、修剪、環境乾爽、及早觀察，就是照顧它的好方法喔！" },
];

(function () {
  const box = document.getElementById("bq");
  if (!box) return; // 其他分頁沒有問答
  const $ = s => box.querySelector(s);
  const dots = $(".bq-dots"), card = $(".bq-card"), no = $(".bq-no"), art = $(".bq-art"), info = $(".bq-info"),
        bub = $(".bq-game .bq-bubble"), baby = $(".bq-game .bq-baby"), opts = $(".bq-opts"), next = $(".bq-next");
  const DONE_TITLE = "藍莓小學堂・成績單";
  const BABY = { wave: "img/baby/wave.svg", sad: "img/baby/sad.svg", cry: "img/baby/cry.svg" };
  let order, idx, score, locked;

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const say = (el, html) => { el.innerHTML = `<span class="bq-pop">${html}</span>`; };
  const setBaby = (el, k, hop) => { el.src = BABY[k]; el.classList.remove("hop", "shake"); void el.offsetWidth; if (hop) el.classList.add(hop); };
  const ABC = "ABCD";

  // 藍莓知識：插畫直接貼在大框裡，字用網頁文字排（cards.js 的 KCARDS），不歪、不放大糊掉
  const kcard = id => {
    const k = KCARDS[id]; if (!k) return "";
    const b = k.b || [];
    const gap = (k.y * 2650 / 2125 - 1.2 - 6.2 - 7.08).toFixed(2);   // 標題下緣到內文的距離（cqw），照原稿位置
    return `<div class="kcard${k.flush ? " flush" : ""}"><img class="kc-top" src="img/card/${id}-top.webp" alt="">
      <h4 class="kc-title" style="margin-left:${k.x}%">${k.title}</h4>
      <div class="kc-text" style="margin-left:${k.x}%;margin-top:${gap}cqw">${k.lines.map((l, i) =>
        `<span class="${i === 0 ? "kc-sub" : ""}${b.includes(i) ? " kc-b" : ""}">${l}</span>`).join("")}</div>
      <div class="kc-bot"><img src="img/card/${id}.webp" alt=""${k.big ? ` style="width:${k.big * 100}%"` : ""}>${
      k.tag ? `<span class="kc-tag" style="left:${k.tag.x}%;top:${k.tag.y}%">${k.tag.t}</span>` : ""}</div></div>`;
  };
  BQ.forEach(q => { new Image().src = `img/card/${q.id}-top.webp`; new Image().src = `img/card/${q.id}.webp`; });

  function start() {
    order = shuffle(BQ); idx = 0; score = 0;
    dots.innerHTML = order.map(() => "<i></i>").join("");
    box.classList.remove("done");
    $(".bq-end").hidden = true; $(".bq-game").hidden = false; dots.hidden = false;
    round();
  }

  function round() {
    const q = order[idx]; locked = false;
    card.classList.remove("show");
    info.innerHTML = "";
    art.innerHTML = q.art.map(a => `<img src="img/ill/${a}.webp" alt="">`).join("");
    art.dataset.n = q.art.length;
    no.textContent = `第 ${idx + 1} / ${order.length} 題`;
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
    setBaby(baby, "wave");
    say(bub, (idx === 0 ? "嗨！我是藍莓寶寶，來考考你認不認識我～<br>" : "") + `<b>${q.q}</b>`);
    opts.innerHTML = "";
    opts.classList.toggle("four", !!q.o && q.o.length === 4);   // 四個選項都很短，手機排兩欄
    next.hidden = true;
    if (q.type === "match") return matchRound(q);
    q.o.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.innerHTML = `<em>${ABC[i]}</em>${t}`;
      b.onclick = () => answer(b, i);
      opts.appendChild(b);
    });
    next.hidden = true;
  }

  function answer(btn, i) {
    if (locked) return; locked = true;
    const q = order[idx], right = i === q.ans;
    [...opts.children].forEach((b, j) => {
      b.disabled = true;
      if (j === q.ans) b.classList.add("ok"); else if (b !== btn) b.classList.add("dim");
    });
    if (!right) btn.classList.add("ng");
    reveal(right, right ? "" : `答案是 <b>${ABC[q.ans]}. ${q.o[q.ans]}</b>。<br>`);
  }

  // 答完（選擇題、連連看共用）：計分、換表情、說解答、翻出知識小卡
  function reveal(right, extra) {
    const q = order[idx];
    if (right) score++;
    dots.children[idx].classList.add(right ? "ok" : "ng");
    setBaby(baby, right ? "wave" : "sad", right ? "hop" : "shake");
    say(bub, (right ? "<b>答對了！</b>" : "<b>差一點點！</b>") + extra + `<span class="bq-d">${q.d}</span>`);
    info.innerHTML = kcard(q.id);
    next.textContent = idx === order.length - 1 ? "看結果 →" : "下一題 →";
    const show = () => { card.classList.add("show"); next.hidden = false; };
    // 手機會把選項換成知識小卡，先停一下讓人看到自己選對還是選錯
    if (!matchMedia("(max-width: 700px)").matches) return show();
    setTimeout(() => {
      show();
      const top = box.getBoundingClientRect().top;
      if (top < 60 || top > 130) box.scrollIntoView({ behavior: "smooth", block: "start" });
    }, q.type === "match" && !right ? 2600 : 1100);
  }

  // ---------- 連連看 ----------
  // 兩種玩法：①從小蟲拖曳拉線到名字（反過來也可以）②先點小蟲再點名字。連錯可以重新拉／點一次改掉，四條都連好自動對答案。
  function matchRound(q) {
    const names = shuffle(q.pairs.map(p => p[1]));
    opts.innerHTML = `<div class="bq-match">
      <svg class="bq-lines" aria-hidden="true"></svg>
      <div class="bq-mcol">${q.pairs.map((p, i) => `<button type="button" class="bq-bug" data-i="${i}" aria-label="第 ${i + 1} 隻小蟲"><img src="img/ill/${p[0]}.webp" alt=""></button>`).join("")}</div>
      <div class="bq-mcol">${names.map(n => `<button type="button" class="bq-name" data-n="${n}">${n}</button>`).join("")}</div>
    </div>`;
    const board = opts.querySelector(".bq-match"), svg = board.querySelector("svg");
    const bugs = [...board.querySelectorAll(".bq-bug")], tags = [...board.querySelectorAll(".bq-name")];
    const link = new Map();   // 小蟲 index → 名字
    let pick = null;          // 目前選起來、還沒配對的那一個（按鈕）

    const draw = (done) => {
      const r = board.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
      svg.innerHTML = [...link].map(([i, n]) => {
        const a = bugs[i].getBoundingClientRect(), b = tags.find(t => t.dataset.n === n).getBoundingClientRect();
        const cls = done ? (q.pairs[i][1] === n ? "ok" : "ng") : "";
        return `<line class="${cls}" x1="${a.right - r.left}" y1="${a.top + a.height / 2 - r.top}" x2="${b.left - r.left}" y2="${b.top + b.height / 2 - r.top}"/>`;
      }).join("");
      bugs.forEach((b, i) => b.classList.toggle("linked", link.has(i)));
      tags.forEach(t => t.classList.toggle("linked", [...link.values()].includes(t.dataset.n)));
    };
    const select = btn => { if (pick) pick.classList.remove("sel"); pick = btn; if (btn) btn.classList.add("sel"); };
    const connect = (i, n) => {
      for (const [k, v] of link) if (v === n) link.delete(k);   // 這個名字原本連別隻，先拆掉
      link.set(i, n); select(null); draw();
      if (link.size === q.pairs.length) check();
    };

    let drag = null, skipClick = null;   // 拖曳中的狀態；拖完放開那一下不要再當成「點」
    bugs.forEach((b, i) => b.onclick = () => {
      if (locked) return;
      if (skipClick) { skipClick = null; return; }
      if (pick && pick.classList.contains("bq-name")) return connect(i, pick.dataset.n);
      if (link.has(i)) { link.delete(i); draw(); }
      select(pick === b ? null : b);
    });
    tags.forEach(t => t.onclick = () => {
      if (locked) return;
      if (skipClick) { skipClick = null; return; }
      if (pick && pick.classList.contains("bq-bug")) return connect(+pick.dataset.i, t.dataset.n);
      for (const [k, v] of link) if (v === t.dataset.n) { link.delete(k); draw(); }
      select(pick === t ? null : t);
    });

    // ---- 拖曳拉線 ----
    const anchorOf = btn => {
      const r = board.getBoundingClientRect(), a = btn.getBoundingClientRect();
      return [(btn.classList.contains("bq-bug") ? a.right : a.left) - r.left, a.top + a.height / 2 - r.top];
    };
    [...bugs, ...tags].forEach(btn => {
      btn.addEventListener("pointerdown", e => {
        if (locked || e.button > 0) return;
        skipClick = null;
        drag = { btn, x: e.clientX, y: e.clientY, moved: false };
        btn.setPointerCapture(e.pointerId);
      });
      btn.addEventListener("pointermove", e => {
        if (!drag || drag.btn !== btn) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        drag.moved = true; select(btn); draw();
        const r = board.getBoundingClientRect(), [x1, y1] = anchorOf(btn);
        svg.insertAdjacentHTML("beforeend", `<line class="tmp" x1="${x1}" y1="${y1}" x2="${e.clientX - r.left}" y2="${e.clientY - r.top}"/>`);
      });
      btn.addEventListener("pointerup", e => {
        if (!drag || drag.btn !== btn) return;
        const moved = drag.moved; drag = null;
        if (!moved) return;                       // 沒移動 = 一般的點，交給 onclick
        skipClick = btn; setTimeout(() => { if (skipClick === btn) skipClick = null; }, 0);
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        const to = hit && hit.closest(".bq-bug, .bq-name");
        const fromBug = btn.classList.contains("bq-bug");
        if (to && board.contains(to) && to.classList.contains("bq-bug") !== fromBug) {
          fromBug ? connect(+btn.dataset.i, to.dataset.n) : connect(+to.dataset.i, btn.dataset.n);
        } else { select(null); draw(); }
      });
      btn.addEventListener("pointercancel", () => { drag = null; select(null); draw(); });
    });

    function check() {
      locked = true;
      const wrong = [...link].filter(([i, n]) => q.pairs[i][1] !== n).length;
      // 連錯的改成正確答案再畫一次，錯的那條留紅色虛線
      draw(true);
      if (wrong) {
        setTimeout(() => {
          q.pairs.forEach((p, i) => link.set(i, p[1]));
          draw(true);
          board.classList.add("fixed");
        }, 1100);
      }
      bugs.forEach((b, i) => b.disabled = true); tags.forEach(t => t.disabled = true);
      reveal(!wrong, wrong ? `連錯了 ${wrong} 條，正確答案是：蚜蟲、薊馬、介殼蟲、螞蟻。<br>` : "四隻都認出來了！");
    }
    const onResize = () => { if (document.body.contains(board)) draw(locked); else window.removeEventListener("resize", onResize); };
    window.addEventListener("resize", onResize);
  }

  next.onclick = () => {
    idx++;
    if (idx < order.length) round(); else end();
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $(".bq-again").onclick = () => { start(); box.scrollIntoView({ behavior: "smooth", block: "start" }); };

  function end() {
    const t = order.length;
    let msg, pose = "wave";
    if (score === t) msg = "全部答對！你就是<b>藍莓小博士</b>！";
    else if (score >= t - 2) msg = "好厲害，差一點就全對了！";
    else { msg = "沒關係，現在你更認識我了！"; pose = "sad"; }
    say($(".bq-endmsg"), `你答對了 <b>${score} / ${t}</b> 題。${msg}<br>想看看藍莓在樹上的樣子，就來農場找我玩吧！`);
    setBaby($(".bq-end-baby"), pose, pose === "wave" ? "hop" : "");
    $(".bq-grid").innerHTML = BQ.map(q =>
      `<button type="button" data-id="${q.id}" >${KCARDS[q.id].title}</button>`).join("");
    $(".bq-game").hidden = true; dots.hidden = true; $(".bq-end").hidden = false; no.textContent = DONE_TITLE;
    box.classList.add("done");
  }

  // 藍莓知識放大
  const zoom = document.querySelector(".bq-zoom");
  card.addEventListener("click", () => { if (card.classList.contains("show")) openZoom(order[idx].id); });
  $(".bq-grid").addEventListener("click", e => { const b = e.target.closest("button"); if (b) openZoom(b.dataset.id); });
  function openZoom(id) { zoom.querySelector(".bq-zoom-card").innerHTML = kcard(id); zoom.hidden = false; }
  zoom.addEventListener("click", () => { zoom.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") zoom.hidden = true; });

  start();
})();

/* 聯絡我們：一鍵複製信箱 */
document.querySelectorAll("[data-copy]").forEach((btn) => {
  const label = btn.textContent;
  let timer;
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.cssText = "position:fixed;opacity:0";
      document.body.append(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    btn.textContent = "已複製";
    btn.classList.add("done");
    clearTimeout(timer);
    timer = setTimeout(() => { btn.textContent = label; btn.classList.remove("done"); }, 2000);
  });
});
