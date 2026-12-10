// Интерактивный рис. 3.1 «МНК на трёх точках» (fig:ols-example).
// Начальные точки (1; 1), (2; 3), (3; 2) — как в гл. 3. Точки перетаскиваются, щелчок по пустому месту
// добавляет точку, перетаскивание за границу рамки координат удаляет её. Остаток каждой точки изображён квадратом.
// Панели — как в book1/figures/ols_example.py: а) прямая и остатки; б) линии уровня Q(θ0, θ1) в тех же осях
// (θ0 от −1 до 3, θ1 от −0,5 до 1,5) с уровнями Qmin + 0,1; 0,7; 1,5; 2,5; 4 (для исходных точек Qmin = 0,5,
// и это уровни 0,6; 1,2; 2; 3; 4,5 из PDF). Точка θ на рисунке б перетаскивается: это прямая θ0 + θ1·x
// на рисунке а с квадратами её остатков; линия уровня через θ выделена. Пока θ не трогали, θ = θ* (прямая МНК).
import { chart, el, path, fmt, html, button, pointer } from "./lib.js";

export const caption = "Метод наименьших квадратов: а — прямая и её остатки, изображённые квадратами; " +
  "б — линии уровня эмпирического риска Q(θ₀, θ₁), то есть средней площади квадратов. Каждая точка θ " +
  "рисунка б — прямая на рисунке а; минимум Q, точка θ*, — прямая МНК";
export const summary = "Перетаскивайте точку θ на линиях уровня и смотрите, как меняются прямая и квадраты остатков; " +
  "перетаскивайте, добавляйте и удаляйте точки выборки.";

const INIT = [[1, 1], [2, 3], [3, 2]];
const R = 6;
const VX = [-1, 3], VY = [-0.5, 1.5];          // окно рисунка б, как в PDF
const LEVELS = [0.1, 0.7, 1.5, 2.5, 4];        // уровни Q над минимумом

function fit(pts) {
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (sxx < 1e-9) return null;
  const t1 = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  return [my - t1 * mx, t1];
}

const risk = (pts, t) => pts.reduce((s, [x, y]) => s + (t[0] + t[1] * x - y) ** 2, 0) / pts.length;
const line2 = (t) => `g(x) = ${fmt(t[0])} ${t[1] < 0 ? "−" : "+"} ${fmt(Math.abs(t[1]))}x`;

export default function mount(box) {
  let pts = INIT.map((p) => p.slice());
  let cur = null, follow = true;                 // текущая прямая θ; follow — θ совпадает с θ*
  const ctl = html("div", { class: "widget-controls" }, box);
  button(ctl, "Исходные три точки", () => { pts = INIT.map((p) => p.slice()); follow = true; draw(); });
  button(ctl, "Добавить выброс", () => { pts.push([5, 0.4]); draw(); });
  const toMin = button(ctl, "Прямая МНК: θ = θ*", () => { follow = true; draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);
  const panels = html("div", { class: "widget-panels widget-2col" }, box);
  const pa = html("div", {}, panels), pb = html("div", {}, panels);
  html("p", { class: "widget-panel-title" }, pa, "а) прямая и остатки");
  html("p", { class: "widget-panel-title" }, pb, "б) линии уровня Q(θ₀, θ₁)");

  // ── а) точки, прямая θ и квадраты её остатков; прямая МНК — пунктиром, если θ ≠ θ*
  const c = chart(pa, { w: 420, h: 420, x: [0, R], y: [0, R], xt: [0, 1, 2, 3, 4, 5, 6], yt: [0, 1, 2, 3, 4, 5, 6],
    xlabel: "x", ylabel: "y", m: [34, 10, 10, 30], label: "Точки, прямая и квадраты остатков" });
  c.svg.classList.add("wg-square-chart", "wg-click");
  const squares = el("g", {}, c.plot);
  const olsLine = el("path", { class: "wg-cursor" }, c.plot);
  const line = el("path", { class: "wg-curve wg-s1 wg-thick" }, c.plot);
  const dots = el("g", {}, c.plot);

  // ── б) линии уровня: Q(θ) = Qmin + (θ − θ*)ᵀ M (θ − θ*), M = (1/n)·Σ [1 x; x x²]
  const cb = chart(pb, { w: 420, h: 420, x: VX, y: VY, xt: [-1, 0, 1, 2, 3], yt: [-0.5, 0, 0.5, 1, 1.5],
    xlabel: "θ₀", ylabel: "θ₁", m: [34, 10, 10, 30], label: "Линии уровня эмпирического риска, его минимум и точка θ" });
  cb.svg.classList.add("wg-square-chart");
  cb.svg.style.touchAction = "none";
  const gLev = el("g", {}, cb.plot), curLev = el("path", { class: "wg-curve wg-s1" }, cb.plot);
  const gLab = el("g", {}, cb.plot), gMin = el("g", {}, cb.plot), gCur = el("g", {}, cb.plot);

  const hint = html("div", { class: "widget-hint" }, box);
  for (const t of [
    "Остаток — разность между прогнозом g(xᵢ) и ответом yᵢ; по модулю он равен расстоянию по вертикали " +
    "от точки до прямой. Сторона квадрата равна модулю остатка, площадь — квадрату остатка, а эмпирический " +
    "риск Q — средняя площадь квадратов.",
    "Каждая точка рисунка б — пара параметров (θ₀; θ₁), то есть прямая на рисунке а. Перетащите точку θ " +
    "на рисунке б: прямая на рисунке а и квадраты её остатков меняются. Если вести точку вдоль выделенной " +
    "линии уровня, прямая заметно поворачивается, а средняя площадь квадратов остаётся прежней. Наименьшая Q — " +
    "в общем центре эллипсов, в точке θ*; это прямая МНК.",
    "Точки выборки на рисунке а тоже можно перетаскивать. Щелчок по пустому месту добавляет точку, " +
    "перетаскивание за границу рамки координат удаляет её. Если добавить выброс, прямая МНК поворачивается " +
    "к нему, и минимум θ* смещается. Если сблизить точки по x, эллипсы вытягиваются: прямые с сильно разным " +
    "наклоном дают почти одинаковую Q, и наклон по таким точкам определяется плохо.",
  ]) html("p", {}, hint, t);

  // эллипс Q = Qmin + d вокруг th (собственные векторы M)
  function ellipse(th, d, m01, m11) {
    const tr = 1 + m11, det = m11 - m01 * m01, disc = Math.sqrt(Math.max(tr * tr / 4 - det, 0));
    const ev = [tr / 2 + disc, tr / 2 - disc];
    let u = Math.abs(m01) > 1e-12 ? [m01, ev[0] - 1] : (m11 > 1 ? [0, 1] : [1, 0]);
    const nu = Math.hypot(u[0], u[1]); u = [u[0] / nu, u[1] / nu];
    if (u[1] < 0) u = [-u[0], -u[1]];
    const w = [-u[1], u[0]], a = Math.sqrt(d / ev[0]), b = Math.sqrt(d / ev[1]), ring = [];
    for (let i = 0; i <= 240; i++) {
      const f = 2 * Math.PI * i / 240, p = a * Math.cos(f), q = b * Math.sin(f);
      ring.push([th[0] + p * u[0] + q * w[0], th[1] + p * u[1] + q * w[1]]);
    }
    return { ring, label: [th[0] + a * u[0], th[1] + a * u[1]] };   // подпись — на конце малой полуоси
  }
  const inView = ([x, y], k = 0.04) => x > VX[0] + k * 4 && x < VX[1] - k * 4 && y > VY[0] + k * 2 && y < VY[1] - k * 2;

  // ── перетаскивание: точки выборки на а, точка θ на б
  let drag = -1;
  c.svg.addEventListener("pointerdown", (ev) => {
    const [x, y] = pointer(c, ev);
    const k = pts.findIndex((p) => Math.hypot(c.X(p[0]) - c.X(x), c.Y(p[1]) - c.Y(y)) < 12);
    if (k >= 0) { drag = k; c.svg.setPointerCapture(ev.pointerId); ev.preventDefault(); }
  });
  c.svg.addEventListener("pointermove", (ev) => {
    if (drag < 0) return;
    pts[drag] = pointer(c, ev);
    draw();
  });
  c.svg.addEventListener("pointerup", (ev) => {
    if (drag >= 0) {
      const [x, y] = pts[drag];
      if (x < 0 || x > R || y < 0 || y > R) pts.splice(drag, 1);
      drag = -1;
      draw();
      return;
    }
    const [x, y] = pointer(c, ev);
    if (x >= 0 && x <= R && y >= 0 && y <= R) { pts.push([x, y]); draw(); }
  });

  let dragT = false;
  const clampV = ([x, y]) => [Math.min(VX[1], Math.max(VX[0], x)), Math.min(VY[1], Math.max(VY[0], y))];
  cb.svg.addEventListener("pointerdown", (ev) => {
    if (!cur) return;
    const [x, y] = pointer(cb, ev);
    if (Math.hypot(cb.X(cur[0]) - cb.X(x), cb.Y(cur[1]) - cb.Y(y)) < 14) {
      dragT = true; cb.svg.setPointerCapture(ev.pointerId); ev.preventDefault();
    }
  });
  cb.svg.addEventListener("pointermove", (ev) => {
    if (!dragT) return;
    cur = clampV(pointer(cb, ev));
    follow = false;
    draw();
  });
  cb.svg.addEventListener("pointerup", () => {
    if (!dragT) return;
    dragT = false;
    const th = fit(pts);                         // отпустили рядом с θ* — снова прямая МНК
    if (th && Math.hypot(cb.X(cur[0]) - cb.X(th[0]), cb.Y(cur[1]) - cb.Y(th[1])) < 8) follow = true;
    draw();
  });

  function draw() {
    const th = fit(pts), n = pts.length;
    if (follow) cur = th ? th.slice() : cur || [1, 0.5];
    squares.replaceChildren(); dots.replaceChildren();
    gLev.replaceChildren(); gLab.replaceChildren(); gMin.replaceChildren(); gCur.replaceChildren();
    toMin.classList.toggle("on", follow && !!th);

    // а) прямая θ и квадраты её остатков
    line.setAttribute("d", path(c, [[0, cur[0]], [R, cur[0] + cur[1] * R]]));
    olsLine.setAttribute("d", th && !follow ? path(c, [[0, th[0]], [R, th[0] + th[1] * R]]) : "");
    for (const [x, y] of pts) {
      const yh = cur[0] + cur[1] * x, r = y - yh;
      // квадрат со стороной |r|: вертикальная сторона — от точки до прямой, квадрат — в сторону от прямой
      const side = Math.abs(r), dir = cur[1] * r >= 0 ? -1 : 1;
      const x0 = dir > 0 ? x : x - side;
      el("rect", { x: c.X(x0), y: c.Y(Math.max(y, yh)), width: c.X(side) - c.X(0), height: c.Y(Math.min(y, yh)) - c.Y(Math.max(y, yh)),
        class: "wg-square" }, squares);
    }
    for (const [x, y] of pts) el("circle", { cx: c.X(x), cy: c.Y(y), r: 6, class: "wg-handle" }, dots);

    // б) линии уровня вокруг θ*, линия уровня через θ, сами θ* и θ
    let q = n ? risk(pts, cur) : NaN, qmin = NaN;
    if (th) {
      const m01 = pts.reduce((s, p) => s + p[0], 0) / n, m11 = pts.reduce((s, p) => s + p[0] * p[0], 0) / n;
      qmin = risk(pts, th);
      for (const d of LEVELS) {
        const e = ellipse(th, d, m01, m11);
        el("path", { d: path(cb, e.ring), class: "wg-curve wg-s0" }, gLev);
        if (inView(e.label)) {
          el("text", { x: cb.X(e.label[0]), y: cb.Y(e.label[1]) + 3.5, "text-anchor": "middle", class: "wg-small wg-lab-bg" }, gLab)
            .textContent = fmt(qmin + d, 1).replace(/,0$/, "");
        }
      }
      curLev.setAttribute("d", !follow && q - qmin > 1e-9 ? path(cb, ellipse(th, q - qmin, m01, m11).ring) : "");
      if (inView(th, 0)) {
        el("circle", { cx: cb.X(th[0]), cy: cb.Y(th[1]), r: 4, class: "wg-fill0" }, gMin);
        el("text", { x: cb.X(th[0]) - 8, y: cb.Y(th[1]) - 8, "text-anchor": "end", class: "wg-star wg-lab-bg" }, gMin).textContent = "θ*";
      }
    } else {
      curLev.setAttribute("d", "");
    }
    el("circle", { cx: cb.X(cur[0]), cy: cb.Y(cur[1]), r: 7, class: "wg-handle wg-s1" }, gCur);
    el("text", { x: cb.X(cur[0]) + 10, y: cb.Y(cur[1]) + 16, class: "wg-star wg-lab-bg" }, gCur).textContent = "θ";

    // строка с числами
    if (!th) {
      readout.textContent = `прямая θ: ${line2(cur)}; Q = ${n ? fmt(q) : "—"}. Для прямой МНК нужны хотя бы две точки с разными x`;
    } else if (follow) {
      readout.textContent = `прямая МНК (θ = θ*): ${line2(th)}; точек ${n}; эмпирический риск Q = ${fmt(qmin)}`;
    } else {
      readout.textContent = `прямая θ: ${line2(cur)}, Q = ${fmt(q)}; прямая МНК (пунктир): ${line2(th)}, ` +
        `Q = ${fmt(qmin)}` + (inView(th, 0) ? "" : "; θ* за пределами рисунка б");
    }
  }
  draw();
}
