// Интерактивный рис. 5.2 «Смещение и разброс» (fig:bias-variance).
// Как в book1/figures/bias_variance.py: φ(x) = sin 2πx, 15 равноотстоящих точек на [0; 1], шум σ = 0,3,
// многочлены строятся МНК в базисе Лежандра от 2x − 1. Каждая «новая выборка» — новый шум в тех же точках;
// при смене степени все накопленные выборки переобучаются, поэтому степени сравниваются на одних данных.
import { chart, el, path, fmt, slider, html, button, lstsq, legendre, randn } from "./lib.js";

export const caption = "Смещение и разброс: многочлены выбранной степени, обученные на разных выборках, " +
  "полученных из одной зависимости с шумом; штриховая линия — средняя модель";
export const summary = "Добавляйте выборки и меняйте степень многочлена; рядом пересчитываются квадрат смещения и разброс.";

const phi = (x) => Math.sin(2 * Math.PI * x);
const L = 15, SIGMA = 0.3, MAXN = 50;
const X = Array.from({ length: L }, (_, i) => i / (L - 1));
const XS = Array.from({ length: 201 }, (_, i) => i / 200);

export default function mount(box) {
  let samples = [];
  const ctl = html("div", { class: "widget-controls" }, box);
  const deg = slider(ctl, { label: "степень d", min: 1, max: 11, step: 1, value: 3, fmt: (v) => String(v) }, draw);
  button(ctl, "Новая выборка", () => { add(1); draw(); });
  button(ctl, "Ещё 10", () => { add(10); draw(); });
  button(ctl, "Сбросить", () => { samples = []; add(1); draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);
  const c = chart(box, { w: 600, h: 300, x: [0, 1], y: [-2, 2], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [-2, -1, 0, 1, 2],
    xlabel: "x", m: [34, 10, 10, 30], label: "Модели, обученные на разных выборках" });
  const models = el("g", {}, c.plot), meanP = el("path", { class: "wg-curve wg-s1 wg-dash wg-thick" }, c.plot);
  el("path", { d: path(c, XS.map((x) => [x, phi(x)])), class: "wg-curve wg-st wg-thick" }, c.plot);
  const dots = el("g", {}, c.plot);
  const legend = html("p", { class: "widget-legend" }, box);
  legend.innerHTML = '<span class="sw sw-text"></span>φ(x) — истинная зависимость &nbsp; <span class="sw sw0"></span>модели ' +
    '&nbsp; <span class="sw sw1"></span>средняя модель &nbsp; ○ последняя выборка';
  html("p", { class: "widget-hint" }, box,
    "Смещение — насколько средняя модель отличается от истинной зависимости, разброс — насколько модели " +
    "отличаются от средней. При малой степени все модели похожи, но систематически ошибаются; при большой " +
    "в среднем близки к φ(x), но сильно зависят от шума конкретной выборки. Значения над графиком — средние по отрезку [0; 1].");

  function add(k) {
    for (let i = 0; i < k && samples.length < MAXN; i++) samples.push(X.map((x) => phi(x) + SIGMA * randn()));
  }

  function draw() {
    const d = deg.value;
    const V = X.map((x) => legendre(2 * x - 1, d)), VS = XS.map((x) => legendre(2 * x - 1, d));
    const preds = samples.map((y) => {
      const th = lstsq(V, y);
      return VS.map((row) => row.reduce((s, v, k) => s + v * th[k], 0));
    });
    models.replaceChildren();
    for (const p of preds) el("path", { d: path(c, XS.map((x, i) => [x, p[i]])), class: "wg-curve wg-s0 wg-faint" }, models);
    const avg = XS.map((_, i) => preds.reduce((s, p) => s + p[i], 0) / preds.length);
    meanP.setAttribute("d", preds.length > 1 ? path(c, XS.map((x, i) => [x, avg[i]])) : "");
    dots.replaceChildren();
    const last = samples[samples.length - 1];
    X.forEach((x, i) => el("circle", { cx: c.X(x), cy: c.Y(last[i]), r: 3.2, class: "wg-dot wg-st" }, dots));
    const bias2 = XS.reduce((s, x, i) => s + (avg[i] - phi(x)) ** 2, 0) / XS.length;
    const vari = preds.length > 1 ? XS.reduce((s, _, i) => s + preds.reduce((t, p) => t + (p[i] - avg[i]) ** 2, 0) / (preds.length - 1), 0) / XS.length : NaN;
    readout.textContent = `выборок: ${samples.length}` + (samples.length >= MAXN ? " (больше не добавляется)" : "") +
      (preds.length > 1 ? `; квадрат смещения ${fmt(bias2, 3)}, разброс ${fmt(vari, 3)}, шум σ² = ${fmt(SIGMA ** 2, 2)}` : "; добавьте выборки, чтобы оценить смещение и разброс");
  }
  add(20);
  draw();
}
