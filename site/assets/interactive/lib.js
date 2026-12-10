// Общие функции интерактивных рисунков: графики на SVG, числа, МНК.
// Цвета — через классы и переменные CSS (style.css, раздел «Интерактивные рисунки»),
// поэтому при смене темы перерисовывать не нужно.

export const BLUE = "var(--accent)";
export const ORANGE = "#d55e00";
export const YELLOW = "#e69f00";
const NS = "http://www.w3.org/2000/svg";

export function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

export function html(tag, attrs, parent, text) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

// число по-русски: запятая, настоящий минус; digits — знаков после запятой
export function fmt(x, digits = 2) {
  if (!isFinite(x)) return x > 0 ? "∞" : "−∞";
  const v = Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x;
  return v.toFixed(digits).replace(".", ",").replace("-", "−");
}

// подпись деления: без лишних нулей
export function tick(v) {
  return String(+v.toFixed(6)).replace(".", ",").replace("-", "−");
}

// Координатная плоскость: { svg, X, Y, plot (слой с обрезкой), x2v, y2v }.
// o: { w, h, x: [min, max], y: [min, max], xt: [деления], yt, xlabel, ylabel, m: [left, right, top, bottom] }
let clipId = 0;
export function chart(parent, o) {
  const [ml, mr, mt, mb] = o.m || [38, 10, 10, 30];
  const W = o.w, H = o.h;
  const X = (v) => ml + (v - o.x[0]) / (o.x[1] - o.x[0]) * (W - ml - mr);
  const Y = (v) => H - mb - (v - o.y[0]) / (o.y[1] - o.y[0]) * (H - mt - mb);
  const x2v = (px) => o.x[0] + (px - ml) / (W - ml - mr) * (o.x[1] - o.x[0]);
  const y2v = (py) => o.y[0] + (H - mb - py) / (H - mt - mb) * (o.y[1] - o.y[0]);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "wg-chart", role: "img" }, parent);
  if (o.label) svg.setAttribute("aria-label", o.label);
  const id = "wg-clip-" + (++clipId);
  el("rect", { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb }, el("clipPath", { id }, el("defs", {}, svg)));
  const grid = el("g", { class: "wg-grid" }, svg);
  for (const v of o.xt || []) el("line", { x1: X(v), x2: X(v), y1: mt, y2: H - mb }, grid);
  for (const v of o.yt || []) el("line", { y1: Y(v), y2: Y(v), x1: ml, x2: W - mr }, grid);
  const plot = el("g", { "clip-path": `url(#${id})` }, svg);
  el("rect", { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb, class: "wg-frame" }, svg);
  const lab = el("g", { class: "wg-text" }, svg);
  for (const v of o.xt || []) el("text", { x: X(v), y: H - mb + 13, "text-anchor": "middle" }, lab).textContent = (o.xf || tick)(v);
  for (const v of o.yt || []) el("text", { x: ml - 5, y: Y(v) + 4, "text-anchor": "end" }, lab).textContent = (o.yf || tick)(v);
  if (o.xlabel) el("text", { x: (ml + W - mr) / 2, y: H - 3, "text-anchor": "middle", class: "wg-label" }, lab).textContent = o.xlabel;
  if (o.ylabel) {
    el("text", { x: 11, y: (mt + H - mb) / 2, "text-anchor": "middle", class: "wg-label",
      transform: `rotate(-90 11 ${(mt + H - mb) / 2})` }, lab).textContent = o.ylabel;
  }
  return { svg, X, Y, x2v, y2v, plot, lab, W, H, ml, mr, mt, mb };
}

// путь по точкам [[x, y], …] в координатах графика c
export function path(c, pts, close) {
  let d = "", pen = false;
  for (const p of pts) {
    if (p === null || !isFinite(p[1])) { pen = false; continue; }
    d += (pen ? "L" : "M") + c.X(p[0]).toFixed(1) + " " + c.Y(p[1]).toFixed(1);
    pen = true;
  }
  return d + (close ? "Z" : "");
}

// координаты указателя в системе графика
export function pointer(c, ev) {
  const r = c.svg.getBoundingClientRect();
  const px = (ev.clientX - r.left) / r.width * c.W, py = (ev.clientY - r.top) / r.height * c.H;
  return [c.x2v(px), c.y2v(py)];
}

// ползунок с подписью: { label, min, max, step, value, fmt } → { input, set(v) }
export function slider(parent, o, onInput) {
  const lab = html("label", { class: "widget-slider" }, parent);
  lab.append(o.label + " = ");
  const out = html("output", {}, lab);
  const inp = html("input", { type: "range", min: o.min, max: o.max, step: o.step, value: o.value }, lab);
  const show = () => { out.textContent = (o.fmt || ((v) => fmt(v)))(+inp.value); };
  inp.addEventListener("input", () => { show(); onInput(+inp.value); });
  show();
  return { input: inp, label: lab, get value() { return +inp.value; }, set(v) { inp.value = v; show(); } };
}

// переключатель: options — [[значение, подпись], …]
let radioId = 0;
export function radios(parent, options, value, onChange) {
  const fs = html("fieldset", { class: "widget-kind" }, parent);
  const name = "wg-r" + (++radioId);
  for (const [v, text] of options) {
    const l = html("label", {}, fs);
    const r = html("input", { type: "radio", name, value: v }, l);
    if (v === value) r.checked = true;
    r.addEventListener("change", () => onChange(v));
    l.append(" " + text);
  }
  return fs;
}

export function button(parent, text, onClick) {
  const b = html("button", { type: "button", class: "widget-btn" }, parent, text);
  b.addEventListener("click", onClick);
  return b;
}

// ── линейная алгебра: МНК через отражения Хаусхолдера (устойчиво и при плохой обусловленности)
export function lstsq(A, y) {
  const m = A.length, n = A[0].length;
  const R = A.map((r) => r.slice()), b = y.slice();
  for (let k = 0; k < n; k++) {
    let norm = 0;
    for (let i = k; i < m; i++) norm += R[i][k] ** 2;
    norm = Math.sqrt(norm);
    if (norm === 0) continue;
    const alpha = R[k][k] > 0 ? -norm : norm;
    const v = [];
    for (let i = k; i < m; i++) v.push(R[i][k]);
    v[0] -= alpha;
    const vv = v.reduce((s, x) => s + x * x, 0);
    if (vv === 0) continue;
    for (let j = k; j < n; j++) {
      let s = 0;
      for (let i = k; i < m; i++) s += v[i - k] * R[i][j];
      s = 2 * s / vv;
      for (let i = k; i < m; i++) R[i][j] -= s * v[i - k];
    }
    let s = 0;
    for (let i = k; i < m; i++) s += v[i - k] * b[i];
    s = 2 * s / vv;
    for (let i = k; i < m; i++) b[i] -= s * v[i - k];
  }
  const x = new Array(n).fill(0);
  for (let k = n - 1; k >= 0; k--) {
    let s = b[k];
    for (let j = k + 1; j < n; j++) s -= R[k][j] * x[j];
    x[k] = Math.abs(R[k][k]) > 1e-12 ? s / R[k][k] : 0;
  }
  return x;
}

// многочлены Лежандра P0…Pd в точке t ∈ [−1; 1] (базис, как в скриптах рисунков)
export function legendre(t, d) {
  const p = [1, t];
  for (let k = 1; k < d; k++) p.push(((2 * k + 1) * t * p[k] - k * p[k - 1]) / (k + 1));
  return p.slice(0, d + 1);
}

export const sigma = (z) => 1 / (1 + Math.exp(-z));

// нормальная случайная величина (Бокс — Мюллер)
export function randn() {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

export function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }

// Кнопки «примеры из текста» (панели а, б, … рисунка): items — [[буква, подпись], …]; onShow(буква) переводит рисунок
// в состояние панели. Возвращает mark(буква | null): подсветить кнопку текущей панели.
export function panelButtons(parent, items, onShow, label = "примеры из текста:") {
  const row = html("div", { class: "widget-panel-btns widget-row" }, parent, label);
  const btns = {};
  for (const [k, text] of items) btns[k] = button(row, text, () => onShow(k));
  return (cur) => { for (const k in btns) btns[k].classList.toggle("on", k === cur); };
}

// Заголовок панели «а) …» над графиком; flash(div) — кратко подсветить панель (переход по ссылке «рис. N, а»)
export function panelTitle(parent, text) {
  return html("p", { class: "widget-panel-title" }, parent, text);
}
export function flash(node) {
  node.classList.remove("widget-flash");
  void node.offsetWidth;
  node.classList.add("widget-flash");
}
