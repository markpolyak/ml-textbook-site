// Интерактивный рис. 5.2 «Смещение и разброс» (fig:bias-variance).
// Как в book1/figures/bias_variance.py: φ(x) = sin 2πx, 15 равноотстоящих точек на [0; 1], шум σ = 0,3,
// многочлены строятся МНК в базисе Лежандра от 2x − 1. Каждая «новая выборка» — новый шум в тех же точках;
// при смене степени все накопленные выборки переобучаются, поэтому степени сравниваются на одних данных.
// Точки x одни и те же, поэтому прогноз МНК линеен по ответам: g = K·y, K строится раз на степень.
// Отсюда смещение и разброс по выборкам считаются через среднее ȳ и ковариацию Σ ответов (15 × 15):
// смещение² = среднее (Kȳ − φ)², разброс = след(KᵀK·Σ)/G; точные значения — те же формулы при ȳ = φ(x), Σ = σ²I.
import { chart, el, path, fmt, slider, html, button, lstsq, legendre, randn, panelButtons } from "./lib.js";

export const caption = "Многочлены выбранной степени, обученные на разных выборках с разным шумом; штриховая линия — " +
  "средняя модель; а — большое смещение (степень 1); б — большой разброс (степень 11)";
export const summary = "Добавляйте выборки и меняйте степень многочлена; рядом пересчитываются квадрат смещения и разброс.";

const phi = (x) => Math.sin(2 * Math.PI * x);
const L = 15, SIGMA = 0.3, MAXN = 4000, SHOW = 50;   // считаем по всем выборкам (до 4000, как в тексте), рисуем последние 50
const X = Array.from({ length: L }, (_, i) => i / (L - 1));
const XS = Array.from({ length: 201 }, (_, i) => i / 200);      // сетка для рисования
const XF = Array.from({ length: 2001 }, (_, i) => i / 2000);    // сетка для усреднения по отрезку

export default function mount(box) {
  let samples = [];
  const ctl = html("div", { class: "widget-controls" }, box);
  const PANELS = { "а": 1, "б": 11 };
  const mark = panelButtons(ctl, [["а", "а) степень 1"], ["б", "б) степень 11"]], (k) => { deg.set(PANELS[k]); draw(); });
  const deg = slider(ctl, { label: "степень d", min: 0, max: L - 1, step: 1, value: 3, fmt: (v) => String(v) }, draw);
  button(ctl, "Новая выборка", () => { add(1); draw(); });
  button(ctl, "Ещё 100 выборок", () => { add(100); draw(); });
  button(ctl, "До 4000 выборок", () => { add(MAXN); draw(); });
  button(ctl, "Сбросить", () => { clear(); add(20); deg.set(3); draw(); });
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
    "Каждая новая выборка — те же 15 точек x с новым шумом; кружки — последняя выборка. На графике — модели, " +
    "обученные на последних 50 выборках. Квадрат смещения и разброс над графиком усреднены по отрезку [0; 1] и оценены по всем " +
    "накопленным выборкам; «в пределе» — значение при бесконечном числе выборок, как в таблице из текста.");

  let sumY, sumYY;                     // суммы ответов и их попарных произведений по всем выборкам
  function clear() { samples = []; sumY = new Float64Array(L); sumYY = new Float64Array(L * L); }
  function add(k) {
    for (let i = 0; i < k && samples.length < MAXN; i++) {
      const y = X.map((x) => phi(x) + SIGMA * randn());
      samples.push(y);
      for (let a = 0; a < L; a++) { sumY[a] += y[a]; for (let b = 0; b < L; b++) sumYY[a * L + b] += y[a] * y[b]; }
    }
  }

  let K = null, KF = null, M = null, Kd = -1;
  function kernel(d, grid) {           // K[i][j] — вклад ответа в точке X[j] в прогноз в точке grid[i]
    const V = X.map((x) => legendre(2 * x - 1, d));
    const cols = X.map((_, j) => lstsq(V, X.map((_, k) => (k === j ? 1 : 0))));
    return grid.map((x) => { const r = legendre(2 * x - 1, d); return cols.map((th) => r.reduce((s, v, k) => s + v * th[k], 0)); });
  }
  function setDegree(d) {
    K = kernel(d, XS); KF = kernel(d, XF); Kd = d;
    M = new Float64Array(L * L);       // KᵀK / G по мелкой сетке
    for (const row of KF) for (let a = 0; a < L; a++) for (let b = 0; b < L; b++) M[a * L + b] += row[a] * row[b] / XF.length;
  }
  const bias2Of = (ybar) => KF.reduce((s, row, i) => s + (row.reduce((t, v, j) => t + v * ybar[j], 0) - phi(XF[i])) ** 2, 0) / XF.length;
  const varOf = (cov) => { let t = 0; for (let k = 0; k < L * L; k++) t += M[k] * cov[k]; return t; };
  const predict = (y) => K.map((row) => row.reduce((s, v, j) => s + v * y[j], 0));

  function draw() {
    const d = deg.value, n = samples.length;
    mark(Object.keys(PANELS).find((k) => PANELS[k] === d) || null);
    if (Kd !== d) setDegree(d);
    const ybar = Array.from(sumY, (v) => v / n);
    const avg = predict(ybar);
    models.replaceChildren();
    for (const y of samples.slice(-SHOW)) {
      const p = predict(y);
      el("path", { d: path(c, XS.map((x, i) => [x, p[i]])), class: "wg-curve wg-s0 wg-faint" }, models);
    }
    meanP.setAttribute("d", n > 1 ? path(c, XS.map((x, i) => [x, avg[i]])) : "");
    dots.replaceChildren();
    const last = samples[n - 1];
    X.forEach((x, i) => el("circle", { cx: c.X(x), cy: c.Y(last[i]), r: 3.2, class: "wg-dot wg-st" }, dots));
    const cov = new Float64Array(L * L);
    if (n > 1) for (let a = 0; a < L; a++) for (let b = 0; b < L; b++) cov[a * L + b] = (sumYY[a * L + b] - n * ybar[a] * ybar[b]) / (n - 1);
    const bias2 = bias2Of(ybar), vari = n > 1 ? varOf(cov) : NaN;
    const exact = Array.from({ length: L * L }, (_, k) => (k % (L + 1) === 0 ? SIGMA ** 2 : 0));
    const b2x = bias2Of(X.map(phi)), vx = varOf(exact);
    const notes = [n >= MAXN ? "больше не добавить" : "", n > SHOW ? `на графике последние ${SHOW}` : ""].filter(Boolean);
    readout.textContent = `выборок: ${n}` + (notes.length ? ` (${notes.join(", ")})` : "") +
      (n > 1 ? `; квадрат смещения ${fmt(bias2, 3)} (в пределе ${fmt(b2x, 3)}), разброс ${fmt(vari, 3)} (в пределе ${fmt(vx, 3)})` :
        "; добавьте выборки, чтобы оценить смещение и разброс") + `, шум σ² = ${fmt(SIGMA ** 2, 2)}`;
  }
  clear();
  add(20);
  draw();
  return { show: (k) => { if (k in PANELS) { deg.set(PANELS[k]); draw(); } } };
}
