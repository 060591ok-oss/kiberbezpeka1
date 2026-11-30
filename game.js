"use strict";
const $ = s => document.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const sh = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SEC = ["Фортеця персональних даних", "Територія кіберзагроз", "Лабіринт інформації", "Місто цифрової етики", "Центр цифрового майбутнього"];
const MOD = ["DataShield", "CyberGuard", "TruthDetector", "DigitalEthics", "FutureTech"];
const COL = ["#dc2626", "#2563eb", "#16a34a", "#eab308", "#ea580c", "#9333ea"];
const TITLES = ["Кіберновачок", "Кіберновачок", "Цифровий розвідник", "Кібераналітик", "Кіберексперт", "Архітектор цифрової безпеки"];
// Типи клітинок: 1/2/3 — рівень завдання, e — кіберподія, b — бонус, h — підказка, c — контрольна, f — фінальна місія
const T = [null, "1", "1", "2", "e", "c", "1", "2", "b", "3", "c", "1", "2", "e", "3", "c", "1", "2", "h", "3", "c", "1", "2", "e", "3", "f"];
const ICON = { 1: "🟢", 2: "🟡", 3: "🔴", e: "⚡", b: "🎁", h: "💡", c: "🛡️", f: "🏁" };
const PTS = { 1: 1, 2: 2, 3: 3 }, TIME = { 1: 30, 2: 60, 3: 90 };
const STOPS = [5, 10, 15, 20, 25];

let P = [], cur = 0, finalRound = false, busy = false, cells = [];
const used = new Set();

// ---------- Налаштування ----------
function setup() {
  const n = +$("#np").value;
  $("#names").innerHTML = Array.from({ length: n }, (_, i) =>
    `<label><span class="pawn" style="background:${COL[i]}"></span><input value="Агент ${i + 1}" maxlength="24"></label>`).join("");
}
$("#np").onchange = setup; setup();

$("#start").onclick = () => {
  const h = +$("#grade").value;
  P = [...document.querySelectorAll("#names input")].map((el, i) => ({
    name: el.value.trim() || `Агент ${i + 1}`, color: COL[i], pos: 0, pts: 0, pen: 0, bonus: 0,
    mods: [0, 0, 0, 0, 0], hints: h, used: 0, ok: [0, 0, 0], tot: [0, 0, 0], fin: 0, retry: false, finished: false
  }));
  cur = 0; finalRound = false; used.clear();
  $("#setup").hidden = true; $("#game").hidden = false;
  buildBoard(); startTurn();
};

// ---------- Поле ----------
function place(n) {
  if (n === 0) return [1, 1];
  if (n <= 5) return [1, n + 1];
  if (n === 6) return [2, 6];
  if (n <= 12) return [3, 13 - n];
  if (n === 13) return [4, 1];
  if (n <= 19) return [5, n - 13];
  if (n === 20) return [6, 6];
  if (n <= 25) return [7, 27 - n];
  return [7, 1];
}

function buildBoard() {
  const b = $("#board"); b.innerHTML = ""; cells = [];
  for (let i = 0; i <= 26; i++) {
    const d = document.createElement("div"), [r, c] = place(i);
    const t = i === 0 ? "0" : i === 26 ? "26" : T[i];
    d.className = `cell t${t}` + (i > 0 && i < 26 ? ` s${Math.floor((i - 1) / 5)}` : "");
    d.style.gridArea = `${r} / ${c}`;
    if (i > 0 && i < 26) d.title = SEC[Math.floor((i - 1) / 5)];
    d.innerHTML = i === 0 ? "<b>СТАРТ ▶</b>" : i === 26 ? "<b>🏁 ФІНІШ</b>" : `<b>${i}</b><i>${ICON[T[i]]}</i>`;
    d.insertAdjacentHTML("beforeend", '<div class="pw"></div>');
    b.appendChild(d); cells.push(d);
  }
  pawns();
}

function pawns() {
  cells.forEach(c => c.querySelector(".pw").innerHTML = "");
  P.forEach(p => cells[p.pos].querySelector(".pw").insertAdjacentHTML("beforeend", `<span class="pawn" style="background:${p.color}" title="${p.name}"></span>`));
}

function panel() {
  $("#players").innerHTML = P.map((p, i) => `<div class="pl ${i === cur ? "on" : ""} ${p.finished ? "fin" : ""}">
    <div><span class="pawn" style="background:${p.color}"></span> <b>${p.name}</b></div>
    <div>Кібербали: <b>${p.pts}</b> · 💡 ${p.hints}</div>
    <div class="mods">${MOD.map((m, k) => `<span class="${p.mods[k] ? "y" : ""}" title="${m}">${m[0]}</span>`).join("")}</div></div>`).join("");
}

function log(t) { const d = document.createElement("div"); d.textContent = t; $("#log").prepend(d); }

// ---------- Колоди ----------
function draw(l, s) {
  let p = CARDS.filter(c => c.l === l && !used.has(c));
  const ps = p.filter(c => c.s === s);
  if (ps.length) p = ps;
  if (!p.length) { CARDS.filter(c => c.l === l).forEach(c => used.delete(c)); p = CARDS.filter(c => c.l === l && c.s === s); }
  const c = p[rnd(p.length)]; used.add(c); return c;
}

// ---------- Вікно завдання ----------
function quiz(c, o) {
  return new Promise(res => {
    const p = P[cur], m = $("#modal");
    let h = 0, t = o.time, done = 0;
    const op = sh(c.o.map((x, i) => ({ x, r: !i })));
    m.hidden = false;
    m.innerHTML = `<div class="card"><div class="ch"><span>${o.head}</span><b id="tm">⏱ ${t} с</b></div><h3>${c.q}</h3>
      <div class="opts">${op.map((x, i) => `<button>${x.x}</button>`).join("")}</div>
      ${o.nohint ? "" : '<div class="hb"><button id="h1">💡 50/50</button><button id="h2">⏱ +30 с</button><span id="hl"></span></div>'}
      <div id="fb"></div></div>`;
    const B = [...m.querySelectorAll(".opts button")];
    const upd = () => { const e = $("#hl"); if (e) e.textContent = `Підказок: ${p.hints} (кожна −1 бал)`; };
    upd();
    const use = f => { if (done || p.hints < 1) return false; p.hints--; p.used++; h++; f(); upd(); panel(); return true; };
    const iv = setInterval(() => { t--; $("#tm").textContent = `⏱ ${Math.max(t, 0)} с`; if (t <= 0) ans(-1); }, 1000);
    if (!o.nohint) {
      $("#h1").onclick = e => { if (use(() => sh(B.filter((b, i) => !op[i].r && !b.disabled)).slice(0, 2).forEach(b => b.disabled = true))) e.target.disabled = true; };
      $("#h2").onclick = () => use(() => t += 30);
    }
    const ans = i => {
      if (done) return; done = 1; clearInterval(iv);
      B.forEach((b, k) => { b.disabled = true; if (op[k].r) b.classList.add("ok"); else if (k === i) b.classList.add("bad"); });
      const ok = i >= 0 && op[i].r, g = ok ? Math.max(0, (o.pts || 0) - h) : 0;
      $("#fb").innerHTML = `<p class="${ok ? "g" : "r"}">${i < 0 ? "⏰ Час вийшов. " : ok ? "✅ Правильно! " : "❌ Неправильно. "}${ok && o.pts ? `+${g} кібербал(ів)` : ""}</p><p>💬 ${c.e}</p><button class="big" id="nx">Далі</button>`;
      $("#nx").onclick = () => { m.hidden = true; res({ ok, h, g }); };
    };
    B.forEach((b, k) => b.onclick = () => ans(k));
  });
}

function note(html) {
  return new Promise(res => {
    const m = $("#modal"); m.hidden = false;
    m.innerHTML = `<div class="card"><p style="font-size:1.2rem">${html}</p><button class="big" id="ok">Гаразд</button></div>`;
    $("#ok").onclick = () => { m.hidden = true; res(); };
  });
}

// ---------- Хід ----------
async function task(p, l, s, pre) {
  const r = await quiz(draw(l, s), { head: `${pre}${"⭐".repeat(l)} Рівень ${l} · ${SEC[s]}`, pts: PTS[l], time: TIME[l] });
  p.tot[l - 1]++;
  if (r.ok) { p.ok[l - 1]++; p.pts += r.g; }
  log(`${p.name}: ${r.ok ? "✅ +" + r.g : "❌ без балів"} (рівень ${l})`);
  return r.ok;
}

async function finalMission(p) {
  await note("🏁 <b>Фінальна місія: «Безпечне місто»</b><br>П’ять інцидентів. Для активації КІБЕРЩИТА потрібно щонайменше 4 правильні рішення з 5. Підказки недоступні.");
  let sc = 0;
  for (let i = 0; i < FINAL.length; i++) {
    const f = FINAL[i];
    const r = await quiz(f, { head: `Інцидент ${i + 1}/5 · ${f.t}`, pts: 0, time: 60, nohint: 1 });
    if (r.ok) sc++;
  }
  p.fin = Math.max(p.fin, sc);
  if (sc >= 4) {
    p.pts += sc; p.mods[4] = 1; p.pos = 26; p.finished = true; p.retry = false; finalRound = true;
    log(`🏆 ${p.name} активував КІБЕРЩИТ (${sc}/5)!`);
    await note(`🛡️ КІБЕРЩИТ активовано! Результат: <b>${sc}/5</b>. Модуль <b>FutureTech</b> відновлено. Решта гравців завершують поточне коло.`);
  } else {
    p.retry = true; log(`${p.name}: фінальна місія ${sc}/5 — повтор наступного ходу`);
    await note(`Результат: <b>${sc}/5</b>. Потрібно щонайменше 4. Спробуєш знову наступного ходу.`);
  }
}

async function land(p) {
  const n = p.pos, t = T[n], s = Math.floor((n - 1) / 5);
  if (t === "1" || t === "2" || t === "3") await task(p, +t, s, "");
  else if (t === "c") {
    if (await task(p, 3, s, "Контрольне завдання · ")) {
      p.mods[s] = 1; p.retry = false; log(`🛡️ ${p.name} отримує модуль ${MOD[s]}`);
      await note(`🛡️ Модуль <b>${MOD[s]}</b> відновлено!`);
    } else { p.retry = true; await note("Модуль не отримано. Наступного ходу буде нове контрольне завдання."); }
  } else if (t === "e") {
    const e = EVENTS[rnd(EVENTS.length)];
    if (e[2] < 0) { const l = Math.min(p.pts, -e[2]); p.pts -= l; p.pen += l; } else p.pts += e[2];
    p.hints += e[3]; log(`${p.name}: ⚡ ${e[0]}`);
    await note(`⚡ <b>${e[0]}</b><br>${e[1]}`);
  } else if (t === "b") { p.pts += 2; p.bonus += 2; log(`${p.name}: 🎁 +2`); await note("🎁 Безпечне з’єднання! +2 кібербали."); }
  else if (t === "h") { p.hints++; log(`${p.name}: 💡 жетон підказки`); await note("💡 Команда підтримки дала жетон підказки!"); }
  else if (t === "f") await finalMission(p);
}

async function rollDie() {
  for (let i = 0; i < 10; i++) { $("#die").textContent = "⚀⚁⚂⚃⚄⚅"[rnd(6)]; await sleep(70); }
  const r = 1 + rnd(6); $("#die").textContent = "⚀⚁⚂⚃⚄⚅"[r - 1]; return r;
}

async function move(p, r) {
  let target = Math.min(p.pos + r, 25);
  const stop = STOPS.find(s => p.pos < s && p.pos + r >= s);
  if (stop) target = stop;
  log(`${p.name}: випало ${r}${stop && p.pos + r > stop ? " (обов’язкова зупинка)" : ""}`);
  while (p.pos < target) { p.pos++; pawns(); await sleep(260); }
}

$("#roll").onclick = async () => {
  if (busy) return; busy = true; $("#roll").disabled = true;
  const p = P[cur];
  if (p.retry) await land(p);
  else { const r = await rollDie(); await move(p, r); await land(p); }
  pawns(); panel(); busy = false; endTurn();
};

$("#end").onclick = () => { if (!busy && confirm("Завершити гру й показати результати?")) results(); };

function startTurn() {
  const p = P[cur]; panel(); pawns();
  $("#turn").textContent = `Хід: ${p.name}`;
  $("#roll").textContent = p.retry ? (p.pos === 25 ? "🏁 Повторити фінальну місію" : "🛡️ Нове контрольне завдання") : "🎲 Кинути кубик";
  $("#roll").disabled = false;
}

function endTurn() {
  if (P.every(x => x.finished)) return results();
  do {
    cur++;
    if (cur >= P.length) { cur = 0; if (finalRound) return results(); }
  } while (P[cur].finished);
  startTurn();
}

// ---------- Результати та сертифікат ----------
const nm = p => p.mods.filter(Boolean).length;
const grade = p => {
  const tot = p.tot.reduce((a, b) => a + b, 0), ok = p.ok.reduce((a, b) => a + b, 0);
  return Math.min(12, Math.max(1, Math.round(1 + 11 * (0.6 * (tot ? ok / tot : 0) + 0.4 * nm(p) / 5))));
};

function cert(p) {
  const tot = p.tot.reduce((a, b) => a + b, 0), ok = p.ok.reduce((a, b) => a + b, 0);
  return `<div class="cert" id="cert"><p>CYBERCITY • DIGITAL SECURITY ACADEMY</p><h1>СЕРТИФІКАТ ЦИФРОВОГО АГЕНТА</h1>
  <p>Нагороджується</p><div class="nm">${p.name}</div>
  <p>За участь у навчальній місії «КІБЕРЩИТ» та розвиток навичок цифрової грамотності, критичного мислення і кібербезпеки.</p>
  <table><tr><th>Показник</th><th>Результат</th></tr>
  <tr><td>Кібербали</td><td><b>${p.pts}</b> (штрафи: ${p.pen}, бонуси: ${p.bonus})</td></tr>
  <tr><td>Модулі КІБЕРЩИТА</td><td>${nm(p)} із 5: ${MOD.filter((m, i) => p.mods[i]).join(", ") || "—"}</td></tr>
  <tr><td>Завдання I рівня</td><td>${p.ok[0]} із ${p.tot[0]}</td></tr>
  <tr><td>Завдання II рівня</td><td>${p.ok[1]} із ${p.tot[1]}</td></tr>
  <tr><td>Завдання III рівня</td><td>${p.ok[2]} із ${p.tot[2]}</td></tr>
  <tr><td>Фінальна місія</td><td>${p.finished || p.fin ? p.fin + " із 5" : "не проходив(ла)"}</td></tr>
  <tr><td>Точність відповідей</td><td>${tot ? Math.round(100 * ok / tot) : 0}%</td></tr>
  <tr><td>Використано підказок</td><td>${p.used}</td></tr></table>
  <p class="grade">Оцінка: ${grade(p)} / 12</p><h2>${TITLES[nm(p)]}${p.rank === 1 && p.finished ? " · Головний захисник CyberCity" : ""}</h2>
  <p><i>«Думай критично. Дій безпечно. Захищай цифрове майбутнє!»</i></p>
  <p style="font-size:.8rem">${new Date().toLocaleDateString("uk-UA")} · оцінка орієнтовна, її може скоригувати вчитель</p></div>`;
}

function results() {
  const R = [...P].sort((a, b) => b.finished - a.finished || nm(b) - nm(a) || b.pts - a.pts || b.ok[2] - a.ok[2]);
  R.forEach((p, i) => p.rank = i + 1);
  $("#game").hidden = true; $("#modal").hidden = true; $("#result").hidden = false;
  $("#result").innerHTML = `<div class="box"><h2>🏆 Підсумки місії</h2>
    <table><tr><th>#</th><th>Агент</th><th>Бали</th><th>Модулі</th><th>Звання</th><th>Оцінка</th></tr>
    ${R.map(p => `<tr><td>${p.rank}</td><td><span class="pawn" style="background:${p.color}"></span> ${p.name}</td><td>${p.pts}</td><td>${nm(p)}/5</td><td>${TITLES[nm(p)]}</td><td>${grade(p)}/12</td></tr>`).join("")}</table>
    <div class="tabs" id="tabs">${R.map((p, i) => `<button data-i="${i}" class="${i ? "" : "on"}">${p.name}</button>`).join("")}</div>
    <div id="cbox">${cert(R[0])}</div>
    <p><button class="big" onclick="window.print()">🖨️ Друкувати сертифікат</button> <button onclick="location.reload()">Нова гра</button></p></div>`;
  $("#tabs").onclick = e => {
    if (e.target.dataset.i == null) return;
    [...$("#tabs").children].forEach(b => b.classList.toggle("on", b === e.target));
    $("#cbox").innerHTML = cert(R[+e.target.dataset.i]);
  };
}
