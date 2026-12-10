// Дополнительный интерактивный рисунок гл. 7 (только на сайте, без рисунка в PDF), к примеру в разд. 7.5
// «Максимум правдоподобия»: блок ::: {.web-widget name="logreg_three"} в book1/src/07_logreg.md.
// Три объекта с одним признаком: x = 1, 2, 3, метки −1, +1, +1; модель h = θ0 + θ1·x.
// Слева — вероятность класса +1, σ(h), и вероятность правильного ответа σ(M) для каждого объекта;
// справа — логистическая потеря ln(1 + e^(−M)) (разд. 7.3) как функция отступа.
import { chart, el, path, fmt, slider, html, button, sigma } from "./lib.js";

export const caption = "Логистическая регрессия на трёх объектах (x = 1, 2, 3, метки −1, +1, +1): вероятность класса +1, " +
  "равная σ(θ₀ + θ₁x), отступы объектов и их логистические потери";
export const summary = "Меняйте θ₀ и θ₁; пересчитываются вероятности, отступы и логистические потери трёх объектов.";

const XS = [1, 2, 3], YS = [-1, 1, 1];
const loss = (M) => Math.log(1 + Math.exp(-M));

export default function mount(box) {
  const ctl = html("div", { class: "widget-controls" }, box);
  const t0 = slider(ctl, { label: "θ₀", min: -10, max: 6, step: 0.1, value: -3, fmt: (v) => fmt(v, 1) }, draw);
  const t1 = slider(ctl, { label: "θ₁", min: -3, max: 6, step: 0.1, value: 2, fmt: (v) => fmt(v, 1) }, draw);
  button(ctl, "Сбросить", () => { t0.set(-3); t1.set(2); draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);
  const panels = html("div", { class: "widget-panels widget-2col" }, box);
  const a = chart(html("div", {}, panels), { w: 300, h: 230, x: [0, 4], y: [-0.05, 1.05], xt: [0, 1, 2, 3, 4], yt: [0, 0.5, 1],
    xlabel: "x", ylabel: "P(y = +1 | x)", m: [44, 10, 10, 30], label: "Сигмоида и объекты" });
  const b = chart(html("div", {}, panels), { w: 300, h: 230, x: [-4, 6], y: [0, 4], xt: [-4, -2, 0, 2, 4, 6], yt: [0, 1, 2, 3, 4],
    xlabel: "отступ M", ylabel: "ln(1 + e⁻ᴹ)", m: [44, 10, 10, 30], label: "Логистическая потеря" });
  el("line", { x1: a.X(0), x2: a.X(4), y1: a.Y(0.5), y2: a.Y(0.5), class: "wg-cursor" }, a.plot);
  const curve = el("path", { class: "wg-curve wg-s0" }, a.plot);
  const thr = el("line", { class: "wg-cursor wg-s1" }, a.plot);
  const objs = el("g", {}, a.plot);
  const Ms = [];
  for (let m = -4; m <= 6; m += 0.05) Ms.push([m, loss(m)]);
  el("path", { d: path(b, Ms), class: "wg-curve wg-sm" }, b.plot);
  el("line", { x1: b.X(0), x2: b.X(0), y1: b.Y(0), y2: b.Y(4), class: "wg-cursor" }, b.plot);
  const marks = el("g", {}, b.plot);
  const table = html("table", { class: "widget-table" }, box);
  html("p", { class: "widget-hint" }, box,
    "Закрашенные кружки — объекты класса +1, светлые — класса −1. Длина вертикального отрезка от объекта " +
    "до сигмоиды — вероятность неправильного ответа 1 − σ(M). Серый пунктир — уровень 0,5, оранжевый пунктир " +
    "отмечает точку, в которой h = 0. Положительный отступ означает правильный ответ, и чем он больше, тем меньше потеря.");

  function draw() {
    const a0 = t0.value, a1 = t1.value;
    const pts = [];
    for (let x = 0; x <= 4; x += 0.02) pts.push([x, sigma(a0 + a1 * x)]);
    curve.setAttribute("d", path(a, pts));
    const xb = Math.abs(a1) > 1e-9 ? -a0 / a1 : NaN;
    thr.setAttribute("visibility", xb >= 0 && xb <= 4 ? "visible" : "hidden");
    if (isFinite(xb)) { thr.setAttribute("x1", a.X(xb)); thr.setAttribute("x2", a.X(xb)); thr.setAttribute("y1", a.Y(-0.05)); thr.setAttribute("y2", a.Y(1.05)); }
    objs.replaceChildren(); marks.replaceChildren();
    let total = 0;
    const rows = XS.map((x, i) => {
      const h = a0 + a1 * x, M = YS[i] * h, p = sigma(h), pc = sigma(M), l = loss(M);
      total += l;
      const yl = YS[i] > 0 ? 1 : 0;
      el("line", { x1: a.X(x), x2: a.X(x), y1: a.Y(yl), y2: a.Y(p), class: "wg-seg " + (YS[i] > 0 ? "wg-s0" : "wg-s1") }, objs);
      el("circle", { cx: a.X(x), cy: a.Y(yl), r: 4.5, class: YS[i] > 0 ? "wg-fill0" : "wg-dot wg-s1" }, objs);
      el("circle", { cx: b.X(Math.max(-4, Math.min(6, M))), cy: b.Y(Math.min(4, l)), r: 4.5, class: YS[i] > 0 ? "wg-fill0" : "wg-dot wg-s1" }, marks);
      // подписи совпадающих точек не налезают: каждая следующая — ниже
      el("text", { x: b.X(Math.max(-4, Math.min(6, M))) + 7, y: b.Y(Math.min(4, l)) - 8 + 12 * i, class: "wg-small" }, marks).textContent = "x = " + x;
      return `<tr><td>${x}</td><td>${YS[i] > 0 ? "+1" : "−1"}</td><td>${fmt(h)}</td><td>${fmt(M)}</td><td>${fmt(pc, 3)}</td><td>${fmt(l, 3)}</td></tr>`;
    });
    table.innerHTML = "<tr><th>x</th><th>y</th><th>h</th><th>отступ M = yh</th><th>σ(M)</th><th>потеря</th></tr>" + rows.join("") +
      `<tr><td colspan="5">сумма потерь</td><td>${fmt(total, 3)}</td></tr>`;
    const errors = XS.filter((x, i) => YS[i] * (a0 + a1 * x) <= 0).length;
    readout.textContent = (isFinite(xb) ? `разделяющая точка x = ${fmt(xb)}; ` : "") + `ошибок ${errors} из ${XS.length}; сумма потерь ${fmt(total, 3)}`;
  }
  draw();
}
