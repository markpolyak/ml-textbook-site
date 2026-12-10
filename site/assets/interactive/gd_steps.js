// Интерактивный рис. 4.1 «Градиентный спуск по одному параметру» (fig:gd-steps).
// Как в book1/figures/gd_steps.py: точки (1; 1), (2; 2), (3; 3), модель g(x) = θ1·x,
// Q(θ1) = (14/3)(θ1 − 1)², Q′(θ1) = (28/3)(θ1 − 1). Расстояние до минимума на каждом шаге
// умножается на 1 − 28η/3 (разд. 4.2).
import { chart, el, path, fmt, slider, html, panelButtons } from "./lib.js";

export const caption = "Градиентный спуск по одному параметру: точки 0, 1, 2, … — значения θ₁ после " +
  "каждого шага. В тексте разобраны четыре шага из точки θ₁ = 0 со скоростью обучения " +
  "η = 0,05 (а), 0,2 (б) и 0,25 (в)";

// панели PDF: четыре шага из θ₁ = 0 при трёх скоростях обучения
const PANELS = { "а": 0.05, "б": 0.2, "в": 0.25 };
export const summary = "Меняйте скорость обучения η, число шагов и начальную точку и смотрите, когда спуск сходится, а когда расходится.";

const Q = (t) => 14 / 3 * (t - 1) ** 2;
const dQ = (t) => 28 / 3 * (t - 1);

export default function mount(box) {
  const ctl = html("div", { class: "widget-controls" }, box);
  const mark = panelButtons(ctl, [["а", "а) η = 0,05"], ["б", "б) η = 0,2"], ["в", "в) η = 0,25"]], show);
  const eta = slider(ctl, { label: "η", min: 0.005, max: 0.3, step: 0.005, value: 0.05, fmt: (v) => fmt(v, 3) }, draw);
  const steps = slider(ctl, { label: "шагов", min: 1, max: 30, step: 1, value: 4, fmt: (v) => String(v) }, draw);
  const start = slider(ctl, { label: "начальное θ₁", min: -1, max: 3, step: 0.1, value: 0, fmt: (v) => fmt(v, 1) }, draw);
  const readout = html("p", { class: "widget-readout" }, ctl);

  const c = chart(box, { w: 560, h: 260, x: [-1.5, 3.5], y: [0, 22], xt: [-1, 0, 1, 2, 3], yt: [0, 5, 10, 15, 20],
    xlabel: "θ₁", ylabel: "Q(θ₁)", label: "Функция Q и шаги градиентного спуска" });
  const pts = [];
  for (let t = -1.5; t <= 3.5; t += 0.02) pts.push([t, Q(t)]);
  el("path", { d: path(c, pts), class: "wg-curve wg-sm" }, c.plot);
  const trail = el("path", { class: "wg-trail wg-s1" }, c.plot);
  const dots = el("g", {}, c.plot);
  html("p", { class: "widget-hint" }, box,
    "Каждый шаг умножает разность θ₁ − 1 на 1 − 28η/3 (минимум Q — в точке θ₁ = 1). Если множитель " +
    "положителен, точка подходит к минимуму с одной стороны. Если множитель отрицателен, но больше −1, точка " +
    "перескакивает через минимум и всё же приближается к нему; если он меньше −1, точка удаляется от минимума, " +
    "и спуск расходится.");

  function show(letter) {
    if (!(letter in PANELS)) return;
    eta.set(PANELS[letter]); steps.set(4); start.set(0);
    draw();
  }

  function draw() {
    const e = eta.value, n = steps.value;
    mark(n === 4 && start.value === 0 ? Object.keys(PANELS).find((k) => Math.abs(PANELS[k] - e) < 1e-9) : null);
    const t = [start.value];
    for (let k = 0; k < n; k++) t.push(t[k] - e * dQ(t[k]));
    trail.setAttribute("d", path(c, t.map((v) => [v, Q(v)])));
    dots.replaceChildren();
    t.forEach((v, k) => {
      if (!isFinite(v) || Math.abs(v) > 50) return;
      el("circle", { cx: c.X(v), cy: c.Y(Q(v)), r: 3.5, class: "wg-dot wg-s1" }, dots);
      if (k < 3) el("text", { x: c.X(v) + 5, y: c.Y(Q(v)) - 5, class: "wg-small" }, dots).textContent = String(k);
    });
    const m = 1 - 28 * e / 3;
    const mode = m >= 0 ? "сходится, не перескакивая через минимум" : m > -1 ? "сходится, перескакивая через минимум"
      : m === -1 ? "колеблется на одном расстоянии от минимума" : "расходится";
    readout.innerHTML = `множитель 1 − 28η/3 = ${fmt(m)}: спуск <b>${mode}</b>; ` +
      `после ${n} шагов θ₁ = ${Math.abs(t[n]) < 1e6 ? fmt(t[n], 3) : "…"}, Q = ${Q(t[n]) < 1e6 ? fmt(Q(t[n]), 3) : "очень велико"}`;
  }
  show("а");
  return { show };
}
