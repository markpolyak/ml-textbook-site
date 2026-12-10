// Интерактивный рис. 7.2 «Разделяющие поверхности» (fig:boundaries). Кнопки а, б — объекты, признаки и C панелей PDF.
// Логистическая регрессия на плоскости: признаки x₁, x₂ (граница — прямая, рис. а) или x₁², x₂²
// (граница — окружность или эллипс, рис. б). Функционал — сумма логистических потерь + ‖w‖²/(2C),
// свободный член не штрафуется (как LogisticRegression в scikit-learn); минимизируется методом Ньютона.
import { chart, el, path, fmt, slider, radios, html, pointer, sigma, panelButtons } from "./lib.js";

export const caption = "Разделяющие поверхности логистической регрессии: а — прямая (признаки x₁, x₂); " +
  "б — окружность (признаки x₁², x₂²). Цвет фона — вероятность класса +1";
export const summary = "Добавляйте и перетаскивайте объекты двух классов, переключайте признаки и меняйте коэффициент C.";

// Панели PDF (book1/figures/boundaries.py, rng = default_rng(7)): объекты, размеченные по h = −3 + x₁ + x₂
// и по h = −1 + x₁² + x₂²; признаки, C и границы осей. При C = 1 обученная прямая — почти x₁ + x₂ = 3,
// при C = 10 обученная граница — почти окружность x₁² + x₂² = 1.
const PANELS = {
  "а": { kind: "lin", logC: 0, rule: [[-1, 4], [4, -1]], lim: [-0.2, 3.7], ticks: [0, 1, 2, 3], pts: [[2.71, 0.79, 1], [1.05, 3.06, 1], [2.79, 1.64, 1], [1.06, 0.97, -1], [0.89, 1.56, -1], [1.77, 1.94, 1], [3.48, 2.77, 1], [2.18, 3.46, 1], [2.14, 0.15, -1], [0.12, 1.80, -1], [2.20, 1.80, 1], [1.74, 0.87, -1], [1.29, 0.01, -1], [2.91, 0.54, 1], [0.94, 3.08, 1], [1.78, 2.97, 1], [2.24, 2.60, 1], [0.32, 1.89, -1], [1.78, 3.05, 1], [1.26, 2.09, 1], [0.21, 1.36, -1], [1.13, 0.53, -1], [2.86, 1.33, 1], [3.43, 2.06, 1], [2.12, 2.23, 1], [1.54, 0.84, -1], [1.41, 0.34, -1], [3.39, 0.75, 1], [2.35, 1.05, 1], [3.06, 2.32, 1], [0.46, 2.96, 1], [3.31, 3.16, 1], [1.99, 0.51, -1]] },
  "б": { kind: "sq", logC: 1, rule: Array.from({ length: 121 }, (_, i) => [Math.cos(i * Math.PI / 60), Math.sin(i * Math.PI / 60)]), lim: [-1.9, 1.9], ticks: [-1, 0, 1], pts: [[-1.11, 1.54, 1], [0.19, -1.15, 1], [1.38, 0.51, 1], [0.25, -0.45, -1], [-1.66, 1.35, 1], [-0.12, 0.17, -1], [-0.64, 0.90, 1], [-1.71, -0.46, 1], [-1.69, -1.36, 1], [1.68, 0.57, 1], [-0.26, 0.09, -1], [1.34, -0.56, 1], [0.33, 0.66, -1], [-0.52, 0.07, -1], [0.95, 1.47, 1], [-1.26, 1.56, 1], [-1.78, 0.91, 1], [1.12, -1.31, 1], [-0.29, 1.13, 1], [-1.75, 0.46, 1], [0.81, -0.98, 1], [-1.09, -0.49, 1], [-1.15, -0.55, 1], [1.61, 0.26, 1], [1.63, -0.20, 1], [1.73, 0.06, 1], [-1.55, -0.25, 1], [-0.90, 1.10, 1], [-0.60, -0.37, -1], [-1.07, -1.62, 1], [-1.03, 1.50, 1], [1.22, -1.40, 1], [0.37, -0.07, -1], [0.34, 0.57, -1], [-0.12, 0.46, -1], [0.49, -1.14, 1], [-1.58, -0.32, 1], [0.95, 1.13, 1], [0.83, -1.39, 1], [1.49, 1.09, 1], [1.36, 0.08, 1], [1.50, -1.63, 1], [-1.69, -1.73, 1], [-0.89, -0.91, 1], [-1.12, 0.24, 1], [-1.66, 0.33, 1], [-1.20, 0.64, 1], [-1.72, -0.68, 1], [1.58, 0.14, 1], [1.12, 0.57, 1], [0.40, -1.11, 1], [0.27, -1.66, 1], [1.09, 1.66, 1], [1.27, -1.62, 1], [-0.58, -0.66, -1], [-1.39, 0.46, 1], [1.07, -0.67, 1], [1.31, 1.07, 1], [-1.34, 0.96, 1]] },
};

const feats = (kind, x1, x2) => (kind === "lin" ? [1, x1, x2] : [1, x1 * x1, x2 * x2]);

function solve3(A, b) {           // метод Гаусса с выбором главного элемента
  const M = A.map((r, i) => [...r, b[i]]), n = b.length;
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    [M[k], M[p]] = [M[p], M[k]];
    if (Math.abs(M[k][k]) < 1e-14) return null;
    for (let i = k + 1; i < n; i++) {
      const f = M[i][k] / M[k][k];
      for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let k = n - 1; k >= 0; k--) {
    let r = M[k][n];
    for (let j = k + 1; j < n; j++) r -= M[k][j] * x[j];
    x[k] = r / M[k][k];
  }
  return x;
}

function fit(pts, kind, C) {
  const F = pts.map((p) => feats(kind, p[0], p[1])), y = pts.map((p) => p[2]);
  const obj = (t) => F.reduce((s, f, i) => s + Math.log1p(Math.exp(-y[i] * (f[0] * t[0] + f[1] * t[1] + f[2] * t[2]))), 0) +
    (t[1] * t[1] + t[2] * t[2]) / (2 * C);
  let t = [0, 0, 0];
  for (let it = 0; it < 100; it++) {
    const g = [0, t[1] / C, t[2] / C], H = [[1e-9, 0, 0], [0, 1 / C, 0], [0, 0, 1 / C]];
    F.forEach((f, i) => {
      const M = y[i] * (f[0] * t[0] + f[1] * t[1] + f[2] * t[2]), s = sigma(-M), w = sigma(M) * s;
      for (let a = 0; a < 3; a++) {
        g[a] -= y[i] * s * f[a];
        for (let b = 0; b < 3; b++) H[a][b] += w * f[a] * f[b];
      }
    });
    const step = solve3(H, g);
    if (!step) break;
    let lr = 1;
    const o0 = obj(t);
    while (lr > 1e-6 && obj(t.map((v, k) => v - lr * step[k])) > o0) lr /= 2;
    t = t.map((v, k) => v - lr * step[k]);
    if (Math.hypot(...step) * lr < 1e-8) break;
  }
  return t;
}

// линия уровня h = 0 по сетке (marching squares): отрезки [[x, y], [x, y]]
function contour(h, n, lo, hi) {
  const xs = Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n);
  const v = xs.map((y) => xs.map((x) => h(x, y)));
  const segs = [];
  const lerp = (a, b, va, vb) => a + (b - a) * va / (va - vb);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = [[xs[i], xs[j], v[j][i]], [xs[i + 1], xs[j], v[j][i + 1]], [xs[i + 1], xs[j + 1], v[j + 1][i + 1]], [xs[i], xs[j + 1], v[j + 1][i]]];
    const cross = [];
    for (let k = 0; k < 4; k++) {
      const a = c[k], b = c[(k + 1) % 4];
      if ((a[2] > 0) !== (b[2] > 0)) cross.push([lerp(a[0], b[0], a[2], b[2]), lerp(a[1], b[1], a[2], b[2])]);
    }
    if (cross.length === 2) segs.push(cross);
    if (cross.length === 4) segs.push([cross[0], cross[1]], [cross[2], cross[3]]);
  }
  return segs;
}

export default function mount(box) {
  let P = PANELS["а"], pts = [], kind = "lin", cls = 1, c, img, bound, dots;
  const ctl = html("div", { class: "widget-controls" }, box);
  const markBtn = panelButtons(ctl, [["а", "а) прямая"], ["б", "б) окружность"]], (k) => showPanel(k));
  const kindRadios = radios(ctl, [["lin", "признаки x₁, x₂"], ["sq", "признаки x₁², x₂²"]], kind, (v) => { kind = v; mark(); draw(); });
  const C = slider(ctl, { label: "C", min: -2, max: 3, step: 0.1, value: 0, fmt: (v) => fmt(10 ** v, v < 0 ? 2 : 0) }, () => { mark(); draw(); });
  const row = html("div", { class: "widget-row" }, ctl);
  radios(row, [["1", "щелчок добавляет класс +1"], ["-1", "класс −1"]], "1", (v) => { cls = +v; });
  const readout = html("p", { class: "widget-readout" }, ctl);
  const plane = html("div", {}, box);
  html("p", { class: "widget-hint" }, box,
    "Пунктир — граница из текста (x₁ + x₂ = 3 в примере а, x₁² + x₂² = 1 в примере б), по ней размечены " +
    "исходные объекты; сплошная линия — граница, которую модель нашла по объектам. Объект, добавленный " +
    "по другую сторону пунктира, — ошибка разметки, и видно, как она сдвигает найденную границу. " +
    "В примере а признаки x₁², x₂² тоже разделяют классы: граница — дуга эллипса, " +
    "близкая к прямой. В примере б прямая не может отделить объекты внутри круга, и модель относит все объекты " +
    "к классу +1, которого больше. " +
    "Щелчок по пустому месту добавляет объект выбранного класса, точки можно перетаскивать, перетаскивание " +
    "за границу рамки координат удаляет точку. Синий фон — модель уверена в классе +1, оранжевый — в классе −1. C — обратный " +
    "коэффициент регуляризации, как в LogisticRegression: при большом C и разделимых классах веса растут, " +
    "переход от одного класса к другому становится резким. При очень малом C штраф прижимает веса к нулю: " +
    "вероятность почти везде близка к 0,5, а граница уходит в сторону и может ошибаться даже на разделимых классах.");

  // кнопка панели подсвечена, пока объекты, признаки и C совпадают с панелью
  const mark = (letter) => markBtn(letter || null);

  function build() {
    const [lo, hi] = P.lim;
    plane.replaceChildren();
    c = chart(plane, { w: 420, h: 420, x: P.lim, y: P.lim, xt: P.ticks, yt: P.ticks,
      xlabel: "x₁", ylabel: "x₂", m: [34, 10, 10, 30], label: "Объекты двух классов и разделяющая поверхность" });
    c.svg.classList.add("wg-square-chart", "wg-click");
    img = el("image", { x: c.X(lo), y: c.Y(hi), width: c.X(hi) - c.X(lo), height: c.Y(lo) - c.Y(hi),
      preserveAspectRatio: "none", class: "wg-heat" }, c.plot);
    // пунктир — граница из текста (одной линией: на отрезках сетки штрих не виден), по которой размечены исходные объекты (x₁ + x₂ = 3 или x₁² + x₂² = 1)
    el("path", { d: path(c, P.rule), class: "wg-cursor", style: "stroke-width: 2; stroke-dasharray: 7 5" }, c.plot);
    bound = el("path", { class: "wg-curve wg-st wg-thick" }, c.plot);
    dots = el("g", {}, c.plot);
    const inside = (x, y) => x >= lo && x <= hi && y >= lo && y <= hi;
    let drag = -1;
    c.svg.addEventListener("pointerdown", (ev) => {
      const [x, y] = pointer(c, ev);
      const k = pts.findIndex((p) => Math.hypot(c.X(p[0]) - c.X(x), c.Y(p[1]) - c.Y(y)) < 10);
      if (k >= 0) { drag = k; c.svg.setPointerCapture(ev.pointerId); ev.preventDefault(); }
    });
    c.svg.addEventListener("pointermove", (ev) => {
      if (drag < 0) return;
      const [x, y] = pointer(c, ev);
      pts[drag][0] = x; pts[drag][1] = y;
      mark(); draw();
    });
    c.svg.addEventListener("pointerup", (ev) => {
      if (drag >= 0) {
        const [x, y] = pts[drag];
        if (!inside(x, y)) pts.splice(drag, 1);
        drag = -1; draw(); return;
      }
      const [x, y] = pointer(c, ev);
      if (inside(x, y)) { pts.push([x, y, cls]); mark(); draw(); }
    });
  }

  function showPanel(letter) {
    if (!PANELS[letter]) return;
    P = PANELS[letter];
    pts = P.pts.map((p) => p.slice());
    kind = P.kind;
    kindRadios.querySelectorAll("input").forEach((r) => { r.checked = r.value === kind; });
    C.set(P.logC);
    build(); mark(letter); draw();
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 60;
  function draw() {
    const [lo, hi] = P.lim;
    const both = pts.some((p) => p[2] > 0) && pts.some((p) => p[2] < 0);
    const t = both ? fit(pts, kind, 10 ** C.value) : null;
    const h = (x1, x2) => { const f = feats(kind, x1, x2); return t[0] * f[0] + t[1] * f[1] + t[2] * f[2]; };
    const ctx = canvas.getContext("2d"), im = ctx.createImageData(60, 60);
    for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i++) {
      const x1 = lo + (hi - lo) * (i + 0.5) / 60, x2 = hi - (hi - lo) * (j + 0.5) / 60;
      const p = t ? sigma(h(x1, x2)) : 0.5, k = 4 * (j * 60 + i);
      const blue = [27, 79, 156], orange = [213, 94, 0], col = p >= 0.5 ? blue : orange;
      im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2];
      im.data[k + 3] = Math.round(150 * Math.abs(p - 0.5) * 2);
    }
    ctx.putImageData(im, 0, 0);
    img.setAttribute("href", canvas.toDataURL());
    const segs = t ? contour(h, 80, lo, hi) : [];
    bound.setAttribute("d", segs.map((s) => path(c, s)).join(""));
    dots.replaceChildren();
    for (const p of pts) el("circle", { cx: c.X(p[0]), cy: c.Y(p[1]), r: 5, class: p[2] > 0 ? "wg-fill0 wg-handle-f" : "wg-dot wg-s1 wg-handle-o" }, dots);
    if (!t) { readout.textContent = "нужны объекты обоих классов"; return; }
    const errors = pts.filter((p) => p[2] * h(p[0], p[1]) <= 0).length;
    const ll = pts.reduce((s, p) => s + Math.log1p(Math.exp(-p[2] * h(p[0], p[1]))), 0) / pts.length;
    const names = kind === "lin" ? ["x₁", "x₂"] : ["x₁²", "x₂²"];
    readout.innerHTML = `h = ${fmt(t[0])} ${t[1] < 0 ? "−" : "+"} ${fmt(Math.abs(t[1]))}${names[0]} ${t[2] < 0 ? "−" : "+"} ` +
      `${fmt(Math.abs(t[2]))}${names[1]}; ошибок ${errors} из ${pts.length}; средняя логистическая потеря ${fmt(ll, 3)}; ` +
      `длина вектора весов ${fmt(Math.hypot(t[1], t[2]))}`;
    if (!segs.length) {
      readout.innerHTML += `. Граница h = 0 лежит за пределами рисунка: модель относит все объекты к классу ` +
        `${h((lo + hi) / 2, (lo + hi) / 2) > 0 ? "+1" : "−1"}`;
    }
  }
  showPanel("а");
  return { show: showPanel };
}
