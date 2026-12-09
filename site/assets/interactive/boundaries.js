// Интерактивный рис. 7.2 «Разделяющие поверхности» (fig:boundaries).
// Логистическая регрессия на плоскости: признаки x₁, x₂ (граница — прямая, рис. а) или x₁², x₂²
// (граница — окружность или эллипс, рис. б). Функционал — сумма логистических потерь + ‖w‖²/(2C),
// свободный член не штрафуется (как LogisticRegression в scikit-learn); минимизируется методом Ньютона.
import { chart, el, path, fmt, slider, radios, html, button, pointer, sigma } from "./lib.js";

export const caption = "Логистическая регрессия на плоскости: разделяющая поверхность и вероятность класса +1 " +
  "(цвет фона); признаки x₁, x₂ дают прямую, признаки x₁², x₂² — окружность или эллипс";
export const summary = "Добавляйте и перетаскивайте объекты двух классов, переключайте признаки и меняйте коэффициент C.";

const LIM = 3;
const PRESETS = {
  clouds: [[1, 1, 1], [1.5, 0.3, 1], [0.5, 1.8, 1], [2, 1.5, 1], [0.2, 0.6, 1], [1.2, 2.2, 1],
    [-1, -1, -1], [-1.6, -0.2, -1], [-0.4, -1.7, -1], [-2, -1.3, -1], [0.3, -0.6, -1], [-1.1, 0.4, -1]],
  ring: [...Array.from({ length: 9 }, (_, i) => [2.2 * Math.cos(i * 0.7 + 0.3), 2.2 * Math.sin(i * 0.7 + 0.3), 1]),
    ...Array.from({ length: 6 }, (_, i) => [0.8 * Math.cos(i * 1.05), 0.8 * Math.sin(i * 1.05), -1])],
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
function contour(h, n) {
  const xs = Array.from({ length: n + 1 }, (_, i) => -LIM + 2 * LIM * i / n);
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
  let pts = PRESETS.clouds.map((p) => p.slice()), kind = "lin", cls = 1;
  const ctl = html("div", { class: "widget-controls" }, box);
  radios(ctl, [["lin", "признаки x₁, x₂"], ["sq", "признаки x₁², x₂²"]], kind, (v) => { kind = v; draw(); });
  const C = slider(ctl, { label: "C", min: -2, max: 3, step: 0.1, value: 0, fmt: (v) => fmt(10 ** v, v < 0 ? 2 : 0) }, draw);
  const row = html("div", { class: "widget-row" }, ctl);
  radios(row, [["1", "щелчок добавляет класс +1"], ["-1", "класс −1"]], "1", (v) => { cls = +v; });
  button(row, "Два облака", () => { pts = PRESETS.clouds.map((p) => p.slice()); draw(); });
  button(row, "Кольцо", () => { pts = PRESETS.ring.map((p) => p.slice()); draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);

  const c = chart(box, { w: 420, h: 420, x: [-LIM, LIM], y: [-LIM, LIM], xt: [-3, -2, -1, 0, 1, 2, 3], yt: [-3, -2, -1, 0, 1, 2, 3],
    xlabel: "x₁", ylabel: "x₂", m: [34, 10, 10, 30], label: "Объекты двух классов и разделяющая поверхность" });
  c.svg.classList.add("wg-square-chart", "wg-click");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 60;
  const img = el("image", { x: c.X(-LIM), y: c.Y(LIM), width: c.X(LIM) - c.X(-LIM), height: c.Y(-LIM) - c.Y(LIM),
    preserveAspectRatio: "none", class: "wg-heat" }, c.plot);
  c.plot.insertBefore(img, c.plot.firstChild);
  const bound = el("path", { class: "wg-curve wg-st wg-thick" }, c.plot);
  const dots = el("g", {}, c.plot);
  html("p", { class: "widget-hint" }, box,
    "Щелчок по пустому месту добавляет объект выбранного класса, точки можно перетаскивать, перетаскивание " +
    "за границу рамки координат удаляет точку. Синий фон — модель уверена в классе +1, оранжевый — в классе −1. C — обратный " +
    "коэффициент регуляризации, как в LogisticRegression: при большом C и разделимых классах веса растут, " +
    "переход от одного класса к другому становится резким. Для кольца нужны признаки x₁², x₂².");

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
    draw();
  });
  c.svg.addEventListener("pointerup", (ev) => {
    if (drag >= 0) {
      const [x, y] = pts[drag];
      if (Math.abs(x) > LIM || Math.abs(y) > LIM) pts.splice(drag, 1);
      drag = -1; draw(); return;
    }
    const [x, y] = pointer(c, ev);
    if (Math.abs(x) <= LIM && Math.abs(y) <= LIM) { pts.push([x, y, cls]); draw(); }
  });

  function draw() {
    const both = pts.some((p) => p[2] > 0) && pts.some((p) => p[2] < 0);
    const t = both ? fit(pts, kind, 10 ** C.value) : null;
    const h = (x1, x2) => { const f = feats(kind, x1, x2); return t[0] * f[0] + t[1] * f[1] + t[2] * f[2]; };
    const ctx = canvas.getContext("2d"), im = ctx.createImageData(60, 60);
    for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i++) {
      const x1 = -LIM + 2 * LIM * (i + 0.5) / 60, x2 = LIM - 2 * LIM * (j + 0.5) / 60;
      const p = t ? sigma(h(x1, x2)) : 0.5, k = 4 * (j * 60 + i);
      const blue = [27, 79, 156], orange = [213, 94, 0], col = p >= 0.5 ? blue : orange;
      im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2];
      im.data[k + 3] = Math.round(150 * Math.abs(p - 0.5) * 2);
    }
    ctx.putImageData(im, 0, 0);
    img.setAttribute("href", canvas.toDataURL());
    bound.setAttribute("d", t ? contour(h, 80).map((s) => path(c, s)).join("") : "");
    dots.replaceChildren();
    for (const p of pts) el("circle", { cx: c.X(p[0]), cy: c.Y(p[1]), r: 6, class: p[2] > 0 ? "wg-fill0 wg-handle-f" : "wg-dot wg-s1 wg-handle-o" }, dots);
    if (!t) { readout.textContent = "нужны объекты обоих классов"; return; }
    const errors = pts.filter((p) => p[2] * h(p[0], p[1]) <= 0).length;
    const ll = pts.reduce((s, p) => s + Math.log1p(Math.exp(-p[2] * h(p[0], p[1]))), 0) / pts.length;
    const names = kind === "lin" ? ["x₁", "x₂"] : ["x₁²", "x₂²"];
    readout.innerHTML = `h = ${fmt(t[0])} ${t[1] < 0 ? "−" : "+"} ${fmt(Math.abs(t[1]))}${names[0]} ${t[2] < 0 ? "−" : "+"} ` +
      `${fmt(Math.abs(t[2]))}${names[1]}; ошибок ${errors} из ${pts.length}; средняя логистическая потеря ${fmt(ll, 3)}; ` +
      `длина вектора весов ${fmt(Math.hypot(t[1], t[2]))}`;
  }
  draw();
}
