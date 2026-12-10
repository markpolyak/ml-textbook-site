// Интерактивный рис. 5.1 «Пример Рунге» (fig:runge). Как в book1/figures/runge.py:
// f(x) = 1/(1 + 25x²) на [−2; 2], ℓ = 15 равноотстоящих точек, контроль — середины между ними,
// многочлены строятся МНК в базисе Лежандра от x/2.
import { chart, el, path, fmt, slider, html, lstsq, legendre, panelButtons, panelTitle, flash } from "./lib.js";

export const caption = "Пример Рунге: а — многочлен выбранной степени, построенный МНК по 15 точкам; " +
  "б — среднеквадратичная ошибка на обучающей и контрольной выборках в зависимости от степени";
export const summary = "Меняйте степень многочлена от 0 до 14 и сравнивайте ошибки на обучающей и контрольной выборках.";

const f = (x) => 1 / (1 + 25 * x * x);
const L = 15;
const X = Array.from({ length: L }, (_, i) => -2 + 4 * i / (L - 1));
const XT = X.slice(0, -1).map((v, i) => (v + X[i + 1]) / 2);

const fits = [];
for (let d = 0; d < L; d++) {
  const c = lstsq(X.map((x) => legendre(x / 2, d)), X.map(f));
  const p = (x) => legendre(x / 2, d).reduce((s, v, k) => s + v * c[k], 0);
  const mse = (xs) => xs.reduce((s, x) => s + (p(x) - f(x)) ** 2, 0) / xs.length;
  fits.push({ p, tr: mse(X), te: mse(XT) });
}

export default function mount(box) {
  const ctl = html("div", { class: "widget-controls" }, box);
  const deg = slider(ctl, { label: "степень d", min: 0, max: L - 1, step: 1, value: 8, fmt: (v) => String(v) }, draw);
  const mark = panelButtons(ctl, [[2, "2"], [8, "8"], [14, "14"]], (d) => { deg.set(d); draw(); },
    "степени из текста:");
  const readout = html("p", { class: "widget-readout" }, ctl);
  const panels = html("div", { class: "widget-panels widget-2col" }, box);
  const pa = html("div", {}, panels), pb = html("div", {}, panels);
  panelTitle(pa, "а) аппроксимация");
  panelTitle(pb, "б) ошибка от степени");
  const a = chart(pa, { w: 300, h: 240, x: [-2, 2], y: [-0.6, 1.6], xt: [-2, -1, 0, 1, 2], yt: [-0.5, 0, 0.5, 1, 1.5],
    xlabel: "x", label: "Функция, выборки и многочлен" });
  const lg = (v) => Math.log10(Math.max(v, 10 ** -3.4));   // ноль ошибки — у нижнего края
  const b = chart(pb, { w: 300, h: 240, x: [-0.5, 14.5], y: [-3.5, 2.5], xt: [0, 2, 4, 6, 8, 10, 12, 14], yt: [-3, -2, -1, 0, 1, 2],
    yf: (v) => String(+(10 ** v).toPrecision(1)).replace(".", ","), xlabel: "степень многочлена d", ylabel: "Q", m: [44, 10, 10, 30],
    label: "Ошибка на обучении и контроле" });

  const xs = Array.from({ length: 401 }, (_, i) => -2 + 4 * i / 400);
  el("path", { d: path(a, xs.map((x) => [x, f(x)])), class: "wg-curve wg-sm wg-thick" }, a.plot);
  const poly = el("path", { class: "wg-curve wg-s2" }, a.plot);
  for (const x of X) el("circle", { cx: a.X(x), cy: a.Y(f(x)), r: 3.2, class: "wg-dot wg-st" }, a.plot);
  for (const x of XT) el("path", { d: `M${a.X(x) - 3} ${a.Y(f(x)) - 3}l6 6m0 -6l-6 6`, class: "wg-cross wg-st" }, a.plot);

  el("path", { d: path(b, fits.map((v, d) => [d, lg(v.te)])), class: "wg-curve wg-s1" }, b.plot);
  el("path", { d: path(b, fits.map((v, d) => [d, lg(v.tr)])), class: "wg-curve wg-s0" }, b.plot);
  const cur = el("line", { class: "wg-cursor" }, b.plot);
  const pTr = el("circle", { r: 4, class: "wg-fill0" }, b.plot), pTe = el("circle", { r: 4, class: "wg-fill1" }, b.plot);
  const legend = html("p", { class: "widget-legend" }, box);
  legend.innerHTML = '<span class="sw sw-muted"></span>f(x) &nbsp; <span class="sw sw2"></span>многочлен &nbsp; ' +
    '<span class="sw sw0"></span>ошибка на обучении &nbsp; <span class="sw sw1"></span>ошибка на контроле &nbsp; ○ обучающая выборка &nbsp; × контрольная выборка';
  html("p", { class: "widget-hint" }, box,
    "Обучающая выборка — 15 равноотстоящих точек отрезка [−2; 2], контрольная — середины между ними. " +
    "Пунктир на рисунке б отмечает выбранную степень, точки на нём — ошибки многочлена с рисунка а. " +
    "При d = 14 ошибка на обучении равна нулю; на логарифмической шкале ноль не изобразить, и точка стоит у нижнего края.");

  function draw() {
    const d = deg.value, F = fits[d];
    mark(String(d));
    poly.setAttribute("d", path(a, xs.map((x) => [x, F.p(x)])));
    cur.setAttribute("x1", b.X(d)); cur.setAttribute("x2", b.X(d));
    cur.setAttribute("y1", b.Y(-3.5)); cur.setAttribute("y2", b.Y(2.5));
    pTr.setAttribute("cx", b.X(d)); pTr.setAttribute("cy", b.Y(lg(F.tr)));
    pTe.setAttribute("cx", b.X(d)); pTe.setAttribute("cy", b.Y(lg(F.te)));
    const q = (v) => fmt(v, v < 1 ? 4 : 1);
    readout.textContent = `ошибка на обучении ${q(F.tr)}, на контроле ${q(F.te)}`;
  }
  draw();
  return { show: (k) => { const n = { "а": pa, "б": pb }[k]; if (n) flash(n); } };
}
