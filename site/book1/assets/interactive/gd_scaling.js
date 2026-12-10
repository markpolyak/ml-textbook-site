// Интерактивный рис. 4.2 «Траектория градиентного спуска: исходный и стандартизованный признак»
// (fig:gd-scaling). Как в book1/figures/gd_scaling.py: точки (1; 1), (2; 3), (3; 2), модель θ0 + θ1·x,
// Q = среднее квадратов остатков, шаг θ := θ − η·(2/3)·Fᵀ(Fθ − y).
import { chart, el, path, fmt, slider, html, button, lstsq, panelTitle, flash } from "./lib.js";

export const caption = "Траектория градиентного спуска на линиях уровня Q(θ₀, θ₁): а — исходный признак; " +
  "б — стандартизованный";
export const summary = "Сравните спуск для исходного и стандартизованного признака при одной и той же η; щелчок задаёт начальную точку.";

const XS = [1, 2, 3], YS = [1, 3, 2];
const mx = 2, sx = Math.sqrt(2 / 3);
const FEAT = { raw: XS, std: XS.map((v) => (v - mx) / sx) };
const START = { raw: [-0.5, 1.5], std: [0.5, 1.5] };

function model(kind) {
  const f = FEAT[kind];
  const F = f.map((v) => [1, v]);
  const opt = lstsq(F, YS);
  // Q(θ) = (θ − θ*)ᵀ H (θ − θ*) + Qmin, H = FᵀF/ℓ
  const H = [[1, f.reduce((s, v) => s + v, 0) / 3], [0, f.reduce((s, v) => s + v * v, 0) / 3]];
  H[1][0] = H[0][1];
  const Q = (t0, t1) => f.reduce((s, v, i) => s + (t0 + t1 * v - YS[i]) ** 2, 0) / 3;
  return { f, opt, H, Q, qmin: Q(opt[0], opt[1]) };
}

function ellipse(m, level) {
  const H = m.H, tr = H[0][0] + H[1][1], det = H[0][0] * H[1][1] - H[0][1] ** 2;
  const disc = Math.sqrt(tr * tr / 4 - det), ev = [tr / 2 + disc, tr / 2 - disc];
  let u = [H[0][1], ev[0] - H[0][0]];
  const n = Math.hypot(u[0], u[1]);
  u = n > 1e-12 ? [u[0] / n, u[1] / n] : [1, 0];
  const w = [-u[1], u[0]], q = level - m.qmin, pts = [];
  for (let i = 0; i <= 160; i++) {
    const a = Math.sqrt(q / ev[0]) * Math.cos(2 * Math.PI * i / 160), b = Math.sqrt(q / ev[1]) * Math.sin(2 * Math.PI * i / 160);
    pts.push([m.opt[0] + a * u[0] + b * w[0], m.opt[1] + a * u[1] + b * w[1]]);
  }
  return { pts, kappa: ev[0] / ev[1] };
}

const ETA0 = 0.15, STEPS0 = 25;          // значения из текста
const KINDS = [["raw", "а", "а) исходный признак"], ["std", "б", "б) стандартизованный признак"]];

export default function mount(box) {
  const ctl = html("div", { class: "widget-controls" }, box);
  const eta = slider(ctl, { label: "η", min: 0.01, max: 0.8, step: 0.01, value: ETA0 }, draw);
  const steps = slider(ctl, { label: "шагов", min: 1, max: 100, step: 1, value: STEPS0, fmt: (v) => String(v) }, draw);
  const reset = button(ctl, "Сбросить", () => {
    eta.set(ETA0); steps.set(STEPS0);
    for (const P of panes) P.start = START[P.kind].slice();
    draw();
  });
  const readout = html("div", { class: "widget-readout" }, ctl);
  const row = html("div", { class: "widget-panels widget-2col" }, box);

  // панель линий уровня: модель, график, траектория; щелчок задаёт начальную точку
  const panes = KINDS.map(([kind, letter, title]) => {
    const div = html("div", {}, row);
    panelTitle(div, title);
    const m = model(kind);
    const c = chart(div, { w: 300, h: 230, x: [m.opt[0] - 2, m.opt[0] + 2], y: [m.opt[1] - 1.2, m.opt[1] + 1.2],
      xt: [-1, 0, 1, 2, 3, 4].filter((v) => Math.abs(v - m.opt[0]) < 2), yt: [-1, 0, 1, 2].filter((v) => Math.abs(v - m.opt[1]) < 1.2),
      xlabel: "θ₀", ylabel: "θ₁", label: "Линии уровня Q и траектория спуска: " + title.slice(3) });
    for (const lv of [0.55, 0.8, 1.3, 2, 3, 4.5]) {
      const e = ellipse(m, lv);
      m.kappa = e.kappa;
      el("path", { d: path(c, e.pts, true), class: "wg-level" }, c.plot);
    }
    const P = { kind, letter, div, m, c, start: START[kind].slice(),
      trail: el("path", { class: "wg-trail wg-s1" }, c.plot), dots: el("g", {}, c.plot) };
    el("text", { x: c.X(m.opt[0]), y: c.Y(m.opt[1]) + 5, "text-anchor": "middle", class: "wg-star" }, c.plot).textContent = "★";
    c.svg.classList.add("wg-click");
    c.svg.addEventListener("click", (ev) => {
      const r = c.svg.getBoundingClientRect();
      P.start = [c.x2v((ev.clientX - r.left) / r.width * c.W), c.y2v((ev.clientY - r.top) / r.height * c.H)];
      draw();
    });
    return P;
  });

  html("p", { class: "widget-hint" }, box,
    "Щелчок по панели задаёт на ней начальную точку. Для исходного признака линии уровня — вытянутые эллипсы: " +
    "спуск быстро скатывается в «овраг» и медленно идёт вдоль него. После стандартизации линии уровня — " +
    "окружности, и при той же η спуск идёт прямо в минимум. При слишком большой η спуск расходится, " +
    "для исходного признака — раньше.");
  function run(P, e, n) {
    const f = P.m.f, th = [P.start.slice()];
    for (let k = 0; k < n; k++) {
      const [a, b] = th[k];
      let g0 = 0, g1 = 0;
      f.forEach((v, i) => { const r = a + b * v - YS[i]; g0 += r; g1 += r * v; });
      th.push([a - e * 2 / 3 * g0, b - e * 2 / 3 * g1]);
    }
    return th;
  }

  const sup = (k) => String(k).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  const sci = (v) => { const k = Math.floor(Math.log10(v)); return v >= 0.01 ? fmt(v, 3) : `${fmt(v / 10 ** k, 1)}·10${sup(k)}`; };

  function draw() {
    const e = eta.value, n = steps.value;
    const lines = [];
    panes.forEach((P) => {
      const { m, c } = P, th = run(P, e, n);
      const ok = th.filter((p) => Math.abs(p[0]) < 1e3 && Math.abs(p[1]) < 1e3);
      P.trail.setAttribute("d", path(c, ok));
      P.dots.replaceChildren();
      ok.forEach((p) => el("circle", { cx: c.X(p[0]), cy: c.Y(p[1]), r: 2.2, class: "wg-dot " + "wg-s1" }, P.dots));
      const last = th[n], dist = Math.hypot(last[0] - m.opt[0], last[1] - m.opt[1]);
      const d0 = Math.hypot(P.start[0] - m.opt[0], P.start[1] - m.opt[1]);
      const H = m.H, emax = 1 / ((H[0][0] + H[1][1]) / 2 + Math.sqrt(((H[0][0] - H[1][1]) / 2) ** 2 + H[0][1] ** 2));
      const fin = isFinite(dist) && dist < 1e6;
      lines.push(`<b>${P.letter})</b> расстояние до минимума ${!fin ? "очень велико" : dist < 1e-12 ? "0" : sci(dist)} ` +
        `(в начале ${fmt(d0, 2)}, осталось ${fin ? (dist / d0 < 0.01 ? "меньше 1" : fmt(100 * dist / d0, 0)) : "…"} %); ` +
        `κ = ${fmt(m.kappa, 1)}; спуск сходится при η < ${fmt(emax, 3).replace(/,?0+$/, "")}`);
    });
    readout.innerHTML = `после ${n} шагов:<br>` + lines.join("<br>");
  }
  draw();
  return { show: (k) => { const P = panes.find((q) => q.letter === k); if (P) flash(P.div); } };
}
