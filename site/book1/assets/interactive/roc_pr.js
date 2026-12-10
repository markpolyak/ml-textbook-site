// Интерактивный рис. 8.1 «ROC-кривая и кривая точность–полнота» (fig:roc-pr).
// Данные — табл. 8.2 (как в book1/figures/roc_pr.py): оценки p̂ десяти модулей и истинные классы.
// Класс +1 назначается при p̂ ≥ порога (как в гл. 8).
import { chart, el, path, fmt, slider, html, button, panelTitle, flash } from "./lib.js";

export const caption = "Кривые для десяти модулей из табл. 8.2: а — ROC-кривая; б — кривая точность–полнота. " +
  "Точки на кривых и матрица ошибок соответствуют выбранному порогу";
export const summary = "Двигайте порог: меняются точки на ROC-кривой и кривой точность–полнота, матрица ошибок и метрики.";

const P = [0.95, 0.85, 0.70, 0.60, 0.45, 0.40, 0.30, 0.20, 0.15, 0.05];
const Y = [1, 1, 0, 1, 0, 1, 0, 0, 0, 0];
// p̂ — формулой KaTeX, как в тексте главы: символ с комбинируемой крышкой многие шрифты ставят рядом с буквой.
// KaTeX подключён с defer и может загрузиться позже модуля, поэтому формула строится при каждой отрисовке.
const phat = () => (window.katex ? window.katex.renderToString("\\hat{p}") : "p̂");
const POS = Y.reduce((s, v) => s + v, 0), NEG = Y.length - POS;

function counts(t) {
  let tp = 0, fp = 0;
  P.forEach((p, i) => { if (p >= t) { if (Y[i]) tp++; else fp++; } });
  return { tp, fp, fn: POS - tp, tn: NEG - fp };
}

export default function mount(box) {
  const ctl = html("div", { class: "widget-controls" }, box);
  const thr = slider(ctl, { label: "порог", min: 0, max: 1, step: 0.01, value: 0.5 }, draw);
  button(ctl, "Сбросить", () => { thr.set(0.5); draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);

  // шкала оценок: модули на отрезке [0; 1], порог — вертикаль
  const s = chart(box, { w: 600, h: 78, x: [0, 1], y: [0, 1], xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [], m: [20, 20, 8, 30],
    label: "Оценки модулей и порог" });
  // подпись оси — HTML внутри SVG, чтобы формула p̂ отрисовалась KaTeX
  const fo = el("foreignObject", { x: 0, y: s.H - 17, width: s.W, height: 17 }, s.svg);
  const xl = document.createElement("div");
  xl.className = "wg-fo-label";
  fo.appendChild(xl);
  if (!window.katex) document.addEventListener("DOMContentLoaded", () => draw(), { once: true });
  P.forEach((p, i) => {
    const cy = i % 2 ? 0.35 : 0.65;
    el("circle", { cx: s.X(p), cy: s.Y(cy), r: 7, class: Y[i] ? "wg-fill0" : "wg-dot wg-s0" }, s.plot);
    el("text", { x: s.X(p), y: s.Y(cy) + 3.5, "text-anchor": "middle", class: "wg-tiny" + (Y[i] ? " wg-inv" : "") }, s.plot).textContent = String(i + 1);
  });
  const sline = el("line", { class: "wg-cursor wg-s1 wg-thick" }, s.plot);
  const zone = el("rect", { class: "wg-zone" });
  s.plot.insertBefore(zone, s.plot.firstChild);      // заливка — под кружками модулей

  const panels = html("div", { class: "widget-panels widget-3col" }, box);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const LIM = { x: [-0.02, 1.02], y: [-0.02, 1.05] };   // поля, чтобы кривые на краях 0 и 1 не срезались рамкой
  const pa = html("div", {}, panels), pb = html("div", {}, panels);
  panelTitle(pa, "а) ROC-кривая");
  panelTitle(pb, "б) точность–полнота");
  const a = chart(pa, { w: 220, h: 220, x: LIM.x, y: LIM.y, xt: ticks, yt: ticks,
    xlabel: "FPR", ylabel: "TPR (полнота)", m: [40, 8, 8, 30], label: "ROC-кривая" });
  const b = chart(pb, { w: 220, h: 220, x: LIM.x, y: LIM.y, xt: ticks, yt: ticks,
    xlabel: "полнота", ylabel: "точность", m: [40, 8, 8, 30], label: "Кривая точность–полнота" });
  const cm = html("div", { class: "widget-cm" }, panels);

  // кривые — порог проходит по оценкам сверху вниз (как в скрипте рисунка)
  const roc = [[0, 0]], pr = [];
  for (let k = 1; k <= P.length; k++) {
    const c = counts(P[k - 1]);
    roc.push([c.fp / NEG, c.tp / POS]);
    pr.push([c.tp / POS, c.tp / (c.tp + c.fp)]);
  }
  const stepPts = [];
  roc.forEach((p, i) => { if (i) stepPts.push([p[0], roc[i - 1][1]]); stepPts.push(p); });
  el("path", { d: path(a, stepPts.concat([[1, 0]]), true), class: "wg-area" }, a.plot);
  el("path", { d: path(a, stepPts), class: "wg-curve wg-s0" }, a.plot);
  el("path", { d: path(a, [[0, 0], [1, 1]]), class: "wg-cursor" }, a.plot);
  el("text", { x: a.X(0.62), y: a.Y(0.3), "text-anchor": "middle", class: "wg-small" }, a.plot).textContent = "AUC = 0,875";
  el("path", { d: path(b, pr), class: "wg-curve wg-s0" }, b.plot);
  pr.forEach((p) => el("circle", { cx: b.X(p[0]), cy: b.Y(p[1]), r: 2.5, class: "wg-dot wg-s0" }, b.plot));
  el("path", { d: path(b, [[0, POS / P.length], [1, POS / P.length]]), class: "wg-cursor" }, b.plot);
  const ra = el("circle", { r: 5.5, class: "wg-fill1" }, a.svg), rb = el("circle", { r: 5.5, class: "wg-fill1" }, b.svg);   // поверх рамки: точка на краю не обрезается
  html("p", { class: "widget-hint" }, box,
    "При пороге выше всех оценок модель не называет дефектным ни один модуль: точка ROC-кривой — (0; 0), " +
    "точность не определена. При понижении порога в список попадают модули со всё меньшими оценками; " +
    "каждый дефектный модуль сдвигает точку ROC-кривой вверх, каждый исправный — вправо.");

  function draw() {
    const t = thr.value, c = counts(t);
    sline.setAttribute("x1", s.X(t)); sline.setAttribute("x2", s.X(t));
    sline.setAttribute("y1", s.Y(0)); sline.setAttribute("y2", s.Y(1));
    zone.setAttribute("x", s.X(t)); zone.setAttribute("width", Math.max(0, s.X(1) - s.X(t)));
    zone.setAttribute("y", s.Y(1)); zone.setAttribute("height", s.Y(0) - s.Y(1));
    const tpr = c.tp / POS, fpr = c.fp / NEG, prec = c.tp + c.fp ? c.tp / (c.tp + c.fp) : NaN;
    ra.setAttribute("cx", a.X(fpr)); ra.setAttribute("cy", a.Y(tpr));
    rb.setAttribute("visibility", isFinite(prec) ? "visible" : "hidden");
    if (isFinite(prec)) { rb.setAttribute("cx", b.X(tpr)); rb.setAttribute("cy", b.Y(prec)); }
    const f1 = isFinite(prec) && prec + tpr > 0 ? 2 * prec * tpr / (prec + tpr) : NaN;
    cm.innerHTML = `<table class="widget-table"><caption>матрица ошибок</caption>
      <tr><th></th><th>прогноз +1</th><th>прогноз −1</th></tr>
      <tr><th>класс +1</th><td class="ok">TP = ${c.tp}</td><td class="bad">FN = ${c.fn}</td></tr>
      <tr><th>класс −1</th><td class="bad">FP = ${c.fp}</td><td class="ok">TN = ${c.tn}</td></tr></table>
      <table class="widget-metrics">${[["доля правильных ответов", fmt((c.tp + c.tn) / P.length)],
        ["точность", isFinite(prec) ? fmt(prec) : "—"], ["полнота (TPR)", fmt(tpr)], ["FPR", fmt(fpr)],
        ["F₁", isFinite(f1) ? fmt(f1) : "—"]].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>`;
    xl.innerHTML = `оценка модели ${phat()} (закрашенные — дефектные модули)`;
    readout.innerHTML = `к классу +1 отнесены модули с ${phat()} ≥ ${fmt(t)}: ` +
      (c.tp + c.fp ? P.map((p, i) => (p >= t ? i + 1 : null)).filter((v) => v).join(", ") : "ни одного");
  }
  draw();
  return { show: (k) => { const n = { "а": pa, "б": pb }[k]; if (n) flash(n); } };
}
