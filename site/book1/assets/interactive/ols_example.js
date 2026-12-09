// Интерактивный рис. 3.1 «МНК на трёх точках» (fig:ols-example).
// Начальные точки (1; 1), (2; 3), (3; 2) — как в гл. 3. Точки перетаскиваются, щелчок по пустому месту
// добавляет точку, перетаскивание за границу рамки координат удаляет её. Остаток каждой точки изображён квадратом:
// МНК выбирает прямую с наименьшей суммарной площадью квадратов.
import { chart, el, path, fmt, html, button, pointer } from "./lib.js";

export const caption = "Метод наименьших квадратов: остатки изображены квадратами; прямая МНК — та, " +
  "у которой суммарная площадь квадратов наименьшая";
export const summary = "Перетаскивайте, добавляйте и удаляйте точки: прямая МНК и квадраты остатков пересчитываются.";

const INIT = [[1, 1], [2, 3], [3, 2]];
const R = 6;

function fit(pts) {
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (sxx < 1e-9) return null;
  const t1 = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  return [my - t1 * mx, t1];
}

export default function mount(box) {
  let pts = INIT.map((p) => p.slice());
  const ctl = html("div", { class: "widget-controls" }, box);
  button(ctl, "Исходные три точки", () => { pts = INIT.map((p) => p.slice()); draw(); });
  button(ctl, "Добавить выброс", () => { pts.push([5, 0.4]); draw(); });
  const readout = html("p", { class: "widget-readout" }, ctl);
  const c = chart(box, { w: 420, h: 420, x: [0, R], y: [0, R], xt: [0, 1, 2, 3, 4, 5, 6], yt: [0, 1, 2, 3, 4, 5, 6],
    xlabel: "x", ylabel: "y", m: [34, 10, 10, 30], label: "Точки, прямая МНК и квадраты остатков" });
  c.svg.classList.add("wg-square-chart", "wg-click");
  const squares = el("g", {}, c.plot), line = el("path", { class: "wg-curve wg-s0 wg-thick" }, c.plot);
  const dots = el("g", {}, c.plot);
  html("p", { class: "widget-hint" }, box,
    "Остаток — разность между прогнозом g(xᵢ) и ответом yᵢ; по модулю он равен расстоянию по вертикали от точки " +
    "до прямой. Сторона квадрата равна модулю остатка, площадь — квадрату остатка. Перетащите одну точку подальше от остальных или добавьте выброс: площадь его квадрата растёт как " +
    "квадрат расстояния от выброса до прямой, и прямая заметно поворачивается к нему. Щелчок по пустому месту " +
    "добавляет точку, перетаскивание за границу рамки координат удаляет её.");

  let drag = -1, moved = false;
  c.svg.addEventListener("pointerdown", (ev) => {
    const [x, y] = pointer(c, ev);
    const k = pts.findIndex((p) => Math.hypot(c.X(p[0]) - c.X(x), c.Y(p[1]) - c.Y(y)) < 12);
    if (k >= 0) { drag = k; moved = false; c.svg.setPointerCapture(ev.pointerId); ev.preventDefault(); }
  });
  c.svg.addEventListener("pointermove", (ev) => {
    if (drag < 0) return;
    pts[drag] = pointer(c, ev);
    moved = true;
    draw();
  });
  c.svg.addEventListener("pointerup", (ev) => {
    if (drag >= 0) {
      const [x, y] = pts[drag];
      if (x < 0 || x > R || y < 0 || y > R) pts.splice(drag, 1);
      drag = -1;
      draw();
      return;
    }
    const [x, y] = pointer(c, ev);
    if (x >= 0 && x <= R && y >= 0 && y <= R) { pts.push([x, y]); draw(); }
  });

  function draw() {
    const th = fit(pts);
    squares.replaceChildren(); dots.replaceChildren();
    let sum = 0;
    if (th) {
      line.setAttribute("d", path(c, [[0, th[0]], [R, th[0] + th[1] * R]]));
      for (const [x, y] of pts) {
        const yh = th[0] + th[1] * x, r = y - yh;
        sum += r * r;
        // квадрат со стороной |r|: вертикальная сторона — от точки до прямой, квадрат — в сторону от прямой
        const side = Math.abs(r), dir = th[1] * r >= 0 ? -1 : 1;
        const x0 = dir > 0 ? x : x - side;
        el("rect", { x: c.X(x0), y: c.Y(Math.max(y, yh)), width: c.X(side) - c.X(0), height: c.Y(Math.min(y, yh)) - c.Y(Math.max(y, yh)),
          class: "wg-square" }, squares);
      }
    } else {
      line.setAttribute("d", "");
    }
    for (const [x, y] of pts) el("circle", { cx: c.X(x), cy: c.Y(y), r: 6, class: "wg-handle" }, dots);
    readout.textContent = th
      ? `прямая МНК: g(x) = ${fmt(th[0])} ${th[1] < 0 ? "−" : "+"} ${fmt(Math.abs(th[1]))}x; точек ${pts.length}; ` +
        `сумма площадей квадратов ${fmt(sum)}, эмпирический риск Q = ${fmt(sum / pts.length)}`
      : "нужны хотя бы две точки с разными x";
  }
  draw();
}
