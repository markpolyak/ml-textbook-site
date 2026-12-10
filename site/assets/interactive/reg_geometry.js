// Интерактивный рис. «Решение МНК с ограничением» (гл. 6, fig:reg-geometry).
// Сумма квадратов остатков — та же квадратичная функция, что в book1/figures/reg_geometry.py:
//   Q(θ) = (θ − c)ᵀ A (θ − c),  c = (2; 1),  A = [[1,4; 0,5]; [0,5; 1]].
// Штраф: L2 — λ‖θ‖², L1 — λ‖θ‖₁, эластичная сеть — λ(½‖θ‖₁ + ½‖θ‖²).
// Плоский вид: линии уровня Q и области штрафа, касание в минимуме Q + λR, путь минимума по λ.
// Объёмный вид: чаша Q и тело над допустимой областью {R ≤ R(θ*)} (жёсткое ограничение радиуса t,
// как в PDF): цилиндр для L2, призма с ромбом в основании для L1; решение — самая низкая точка чаши
// внутри тела: эллипс касания на чаше и граница области на боковой поверхности тела на одной высоте Q(θ*)
// касаются в этой точке. Минимум суммы Q + λR — над той же точкой θ*, на высоте Q(θ*) + λR(θ*). Поверхность штрафа λR (пирамида для L1)
// и сумма Q + λR — по флажкам; высоту поверхности штрафа с высотой чаши не сравнивают.
// Панели PDF (ограничение t = 1): а) круг θ₁² + θ₂² ≤ 1 — L2 при λ = 2,125, касание в (0,87; 0,50);
// б) ромб |θ₁| + |θ₂| ≤ 1 — L1 при λ = 3,8, касание в вершине (1; 0). Рисунок открывается в состоянии а.

export const caption = "Регуляризация как ограничение: линии уровня суммы квадратов остатков " +
  "и допустимая область радиуса t касаются в точке решения; а — L2, область — круг (гребневая регрессия); " +
  "б — L1, область — ромб (LASSO). На объёмном рисунке — чаша суммы квадратов остатков и цилиндр (L2) " +
  "или призма (L1) над допустимой областью; решение — самая низкая точка чаши внутри них";
export const summary = "Меняйте λ и вид штрафа (L2, L1, эластичная сеть) и поворачивайте объёмный рисунок.";

const PLOTLY = "https://cdn.jsdelivr.net/npm/plotly.js-gl3d-dist-min@2.35.2/plotly-gl3d.min.js";
const C = [2, 1];
const A = [[1.4, 0.5], [0.5, 1.0]];
const AC = [A[0][0] * C[0] + A[0][1] * C[1], A[1][0] * C[0] + A[1][1] * C[1]];
const LO = -3.2, HI = 4.8;                 // плоский вид: помещаются ромб при λ = 0 и эллипсы при больших λ
const LO3 = -3, HI3 = 4.5, ZMAX = 12;      // объёмный вид: поверхности обрезаны сверху на ZMAX
const LMAX = 8, LSTEP = 0.005, LDEF = 2.125;
const PANELS = { "а": ["l2", 2.125], "б": ["l1", 3.8] };     // состояния панелей рисунка из PDF
const BLUE = "#1b4f9c", ORANGE = "#d55e00";

const KINDS = {
  l2: { name: "L2 (гребневая)" },
  l1: { name: "L1 (LASSO)" },
  en: { name: "эластичная сеть" },
};
// доля L1 в штрафе эластичной сети (как l1_ratio в scikit-learn): λ₁ = rλ, λ₂ = (1 − r)λ
let ratio = 0.5;
function weights(kind) {
  return kind === "l2" ? { l1: 0, l2: 1 } : kind === "l1" ? { l1: 1, l2: 0 } : { l1: ratio, l2: 1 - ratio };
}

function Q(t1, t2) {
  const d1 = t1 - C[0], d2 = t2 - C[1];
  return A[0][0] * d1 * d1 + 2 * A[0][1] * d1 * d2 + A[1][1] * d2 * d2;
}

function penalty(kind, t1, t2) {
  const k = weights(kind);
  return k.l1 * (Math.abs(t1) + Math.abs(t2)) + k.l2 * (t1 * t1 + t2 * t2);
}

// минимум Q + λR: покоординатный спуск (для L2 сходится к решению (A + λI)θ = Ac)
function solve(kind, lam) {
  const w = weights(kind), a = w.l1 * lam, b = w.l2 * lam;
  const t = [0, 0];
  for (let it = 0; it < 400; it++) {
    for (let j = 0; j < 2; j++) {
      const k = 1 - j;
      const r = AC[j] - A[j][k] * t[k];
      t[j] = Math.sign(r) * Math.max(Math.abs(r) - a / 2, 0) / (A[j][j] + b);
    }
  }
  return t;
}

// линия уровня Q = q — эллипс вокруг c по собственным векторам A
function ellipse(q, n = 160) {
  const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const disc = Math.sqrt(tr * tr / 4 - det);
  const ev = [tr / 2 + disc, tr / 2 - disc];
  const v1 = [A[0][1], ev[0] - A[0][0]];
  const m = Math.hypot(v1[0], v1[1]);
  const u = [v1[0] / m, v1[1] / m], w = [-u[1], u[0]];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = 2 * Math.PI * i / n;
    const a = Math.sqrt(q / ev[0]) * Math.cos(f), b = Math.sqrt(q / ev[1]) * Math.sin(f);
    pts.push([C[0] + a * u[0] + b * w[0], C[1] + a * u[1] + b * w[1]]);
  }
  return pts;
}

// граница области R(θ) ≤ s: по лучам из нуля решаем α·r·(|cos|+|sin|) + β·r² = s
function region(kind, s, n = 240) {
  const k = weights(kind), pts = [];
  for (let i = 0; i <= n; i++) {
    const f = 2 * Math.PI * i / n;
    const p = k.l1 * (Math.abs(Math.cos(f)) + Math.abs(Math.sin(f)));
    const r = k.l2 > 0 ? (-p + Math.sqrt(p * p + 4 * k.l2 * s)) / (2 * k.l2) : s / p;
    pts.push([r * Math.cos(f), r * Math.sin(f)]);
  }
  return pts;
}

function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function fmt(x) {
  return (Math.abs(x) < 5e-4 ? 0 : x).toFixed(2).replace(".", ",").replace("-", "−");
}

function loadPlotly() {
  if (window.Plotly) return Promise.resolve(window.Plotly);
  return new Promise(function (ok, fail) {
    const s = document.createElement("script");
    s.src = PLOTLY;
    s.onload = function () { ok(window.Plotly); };
    s.onerror = fail;
    document.head.appendChild(s);
  });
}

const SVG = "http://www.w3.org/2000/svg";
function el(tag, attrs, parent) {
  const e = document.createElementNS(SVG, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

export default async function mount(box) {
  box.classList.add("widget-reg");
  box.innerHTML = `
    <div class="widget-controls">
      <div class="widget-panel-btns widget-row">как на рисунке из PDF:
        <button type="button" class="widget-btn" data-panel="а">а) L2, круг, t = 1</button>
        <button type="button" class="widget-btn" data-panel="б">б) L1, ромб, t = 1</button>
      </div>
      <fieldset class="widget-kind">
        ${Object.keys(KINDS).map((k, i) => `<label><input type="radio" name="reg-kind" value="${k}"${i ? "" : " checked"}> ${KINDS[k].name}</label>`).join("")}
      </fieldset>
      <label class="widget-slider">λ = <output></output>
        <input type="range" min="0" max="${LMAX}" step="${LSTEP}" value="${LDEF}">
      </label>
      <label class="widget-slider widget-ratio" hidden>доля L1: r = <output></output>
        <input type="range" min="0" max="1" step="0.05" value="${ratio}">
      </label>
      <p class="widget-formula"></p>
      <p class="widget-readout"></p>
    </div>
    <div class="widget-panels">
      <div class="widget-plane"></div>
      <div class="widget-hint">
        <p>Эллипсы — линии уровня суммы квадратов остатков с центром в решении МНК (синяя точка). Закрашена допустимая
        область радиуса t (жёсткое ограничение) — круг для L2, ромб для L1; отрезок t — от начала координат
        до границы области. Оранжевая точка — решение, в ней эллипс касается границы области. Радиус t подобран по выбранному λ так, что решения задач с жёстким
        и мягким ограничением совпадают. Пунктир — путь решения от решения МНК, пока λ растёт от 0
        до выбранного значения, а t уменьшается.</p>
      </div>
      <div class="widget-3dwrap">
        <div class="widget-3d" aria-label="Чаша суммы квадратов остатков и цилиндр или призма над допустимой областью"></div>
        <fieldset class="widget-show">
          <label><input type="checkbox" value="q" checked> <span class="sw" style="background:${BLUE}"></span>сумма квадратов остатков</label>
          <label><input type="checkbox" value="c" checked> <span class="sw" style="background:${ORANGE};opacity:.45"></span>допустимая область (жёсткое ограничение)</label>
          <label><input type="checkbox" value="r"> <span class="sw" style="background:${ORANGE}"></span>штраф (мягкое ограничение)</label>
          <label><input type="checkbox" value="s"> <span class="sw sw-sum"></span>сумма квадратов остатков и штрафа</label>
        </fieldset>
        <p class="widget-hint">Чаша — сумма квадратов остатков. Над допустимой областью стоит цилиндр (для L2)
        или призма с ромбом в основании (для L1). Решение задачи с жёстким ограничением — самая низкая точка
        чаши внутри цилиндра или призмы, и на этой высоте эллипс на чаше касается их боковой поверхности.
        Флажками можно включить поверхность штрафа (для L1 — пирамида) и поверхность суммы квадратов остатков
        и штрафа, то есть функционала мягкого ограничения. Самая низкая точка этой поверхности лежит над тем же
        решением, но выше точки на чаше: к сумме квадратов остатков добавлен штраф. Пунктир соединяет обе точки.
        Рисунок поворачивается мышью.</p>
      </div>
    </div>`;

  const slider = box.querySelector(".widget-slider:not(.widget-ratio) input");
  const out = box.querySelector(".widget-slider:not(.widget-ratio) output");
  const ratioBox = box.querySelector(".widget-ratio");
  const ratioIn = ratioBox.querySelector("input"), ratioOut = ratioBox.querySelector("output");
  const formula = box.querySelector(".widget-formula");
  const readout = box.querySelector(".widget-readout");
  const plane = box.querySelector(".widget-plane");
  const surf = box.querySelector(".widget-3d");
  const show = { q: true, c: true, r: false, s: false };
  let kind = "l2";

  // ── плоский вид (SVG)
  const W = 340, M = 28, S = (W - 2 * M) / (HI - LO);
  const X = (t) => M + (t - LO) * S, Y = (t) => W - M - (t - LO) * S;
  const d = (pts, close) => pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join("") + (close ? "Z" : "");
  const svg = el("svg", { viewBox: `0 0 ${W} ${W}`, role: "img", "aria-label": "Линии уровня и область штрафа" }, plane);
  const clip = el("clipPath", { id: "reg-clip" }, el("defs", {}, svg));
  el("rect", { x: M, y: M, width: W - 2 * M, height: W - 2 * M }, clip);
  const g = el("g", { "clip-path": "url(#reg-clip)" }, svg);
  const gLevels = el("g", { fill: "none", "stroke-width": 1 }, g);
  const area = el("path", { "stroke-width": 1.2 }, g);
  const axes = el("g", { "stroke-width": 0.8 }, g);
  el("line", { x1: X(LO), y1: Y(0), x2: X(HI), y2: Y(0) }, axes);
  el("line", { x1: X(0), y1: Y(LO), x2: X(0), y2: Y(HI) }, axes);
  const touch = el("path", { fill: "none", "stroke-width": 1.6 }, g);
  const trail = el("path", { fill: "none", "stroke-width": 1.4, "stroke-dasharray": "4 3" }, g);
  const ols = el("circle", { cx: X(C[0]), cy: Y(C[1]), r: 3.5 }, g);
  const opt = el("circle", { r: 5 }, g);
  // радиус допустимой области t: отрезок от начала координат вниз по оси θ₂ до границы
  // (для L2 — радиус круга, для L1 — расстояние до вершины ромба)
  const rad = el("g", {}, g);
  const radLine = el("line", { "stroke-width": 2.2 }, rad);
  const radTick = el("line", { "stroke-width": 2.2 }, rad);
  const radLab = el("text", { "font-size": 13, "font-style": "italic", "paint-order": "stroke", "stroke-width": 3 }, rad);
  const frame = el("rect", { x: M, y: M, width: W - 2 * M, height: W - 2 * M, fill: "none" }, svg);
  const labels = el("g", { "font-size": 12, "text-anchor": "middle" }, svg);
  for (let v = -3; v <= 4; v++) {
    el("text", { x: X(v), y: W - M + 14 }, labels).textContent = String(v).replace("-", "−");
    el("text", { x: M - 10, y: Y(v) + 4 }, labels).textContent = String(v).replace("-", "−");
  }
  el("text", { x: W - M - 8, y: Y(0) - 6, "font-style": "italic" }, labels).textContent = "θ₁";
  el("text", { x: X(0) + 14, y: M + 14, "font-style": "italic" }, labels).textContent = "θ₂";
  el("text", { x: X(C[0]) + 8, y: Y(C[1]) - 8, "text-anchor": "start" }, labels).textContent = "МНК";

  let Plotly = null;

  function draw() {
    const lam = +slider.value;
    out.textContent = lam.toFixed(3).replace(/\.?0+$/, "").replace(".", ",");
    ratioOut.textContent = fmt(ratio);
    ratioBox.hidden = kind !== "en";
    formula.innerHTML = kind === "l2" ? "штраф λ‖θ‖₂², где ‖θ‖₂² — квадрат длины вектора весов"
      : kind === "l1" ? "штраф λ‖θ‖₁ = λ(|θ₁| + |θ₂|)"
      : `штраф λ₁‖θ‖₁ + λ₂‖θ‖₂², где λ₁ = rλ = ${fmt(ratio * lam)}, λ₂ = (1 − r)λ = ${fmt((1 - ratio) * lam)}; ` +
        "при r = 1 — LASSO, при r = 0 — гребневая регрессия";
    box.querySelectorAll("[data-panel]").forEach(function (b) {
      const p = PANELS[b.dataset.panel];
      b.classList.toggle("on", p[0] === kind && Math.abs(p[1] - lam) < 1e-9);
    });
    const t = solve(kind, lam);
    const q = Q(t[0], t[1]), s = penalty(kind, t[0], t[1]);
    const text = css("--text"), muted = css("--muted"), line = css("--line"), accent = css("--accent");

    gLevels.replaceChildren();
    for (const lv of [0.25, 1, 2.25, 4, 6.25, 9, 12.25]) el("path", { d: d(ellipse(lv), true), stroke: line }, gLevels);
    touch.setAttribute("d", q > 1e-9 ? d(ellipse(q), true) : "");
    touch.setAttribute("stroke", accent);
    area.setAttribute("d", s > 1e-9 && lam > 0 ? d(region(kind, s), true) : "");
    area.setAttribute("fill", css("--accent-soft"));
    area.setAttribute("stroke", ORANGE);
    axes.setAttribute("stroke", muted);
    frame.setAttribute("stroke", muted);
    labels.setAttribute("fill", text);
    ols.setAttribute("fill", accent);
    opt.setAttribute("fill", ORANGE);
    opt.setAttribute("cx", X(t[0]));
    opt.setAttribute("cy", Y(t[1]));
    const pts = [];
    for (let l = 0; l < lam; l += 0.05) pts.push(solve(kind, l));
    pts.push(t);
    trail.setAttribute("d", d(pts));
    trail.setAttribute("stroke", ORANGE);

    const zero = weights(kind).l1 > 0 && lam > 0 ? [0, 1].filter((j) => Math.abs(t[j]) < 5e-4) : [];
    const tr = kind === "l2" ? Math.hypot(t[0], t[1]) : kind === "l1" ? Math.abs(t[0]) + Math.abs(t[1]) : null;
    rad.setAttribute("display", tr !== null && lam > 0 && tr > 0.05 ? "inline" : "none");
    if (tr !== null) {
      radLine.setAttribute("x1", X(0)); radLine.setAttribute("y1", Y(0));
      radLine.setAttribute("x2", X(0)); radLine.setAttribute("y2", Y(-tr));
      radTick.setAttribute("x1", X(0) - 5); radTick.setAttribute("x2", X(0) + 5);
      radTick.setAttribute("y1", Y(-tr)); radTick.setAttribute("y2", Y(-tr));
      for (const e of [radLine, radTick]) e.setAttribute("stroke", text);
      radLab.setAttribute("x", X(0) + 7); radLab.setAttribute("y", Y(-tr / 2) + 5);
      radLab.setAttribute("fill", text); radLab.setAttribute("stroke", css("--bg-soft"));
      radLab.textContent = "t";
    }
    readout.innerHTML = `решение: θ₁ = ${fmt(t[0])}, θ₂ = ${fmt(t[1])}; ` +
      (tr !== null && lam > 0 ? `радиус допустимой области t = ${fmt(tr)}; ` : "") +
      `сумма квадратов остатков больше, чем у МНК, на ${fmt(q)}` +
      (zero.length ? `; <b>${zero.length === 2 ? "оба веса обнулены" : "вес θ" + (zero[0] ? "₂" : "₁") + " обнулён"}</b>` : "");

    if (Plotly) draw3d(t, lam, q, s);
  }

  function draw3d(t, lam, q, s) {
    const n = 121, xs = [];
    for (let i = 0; i < n; i++) xs.push(LO3 + (HI3 - LO3) * i / (n - 1));
    const text = css("--text"), line = css("--line"), accent = css("--accent");
    const inside = (pts) => pts.filter((p) => p[0] >= LO3 && p[0] <= HI3 && p[1] >= LO3 && p[1] <= HI3);
    const lines = (pts, z, color, width) => ({
      type: "scatter3d", mode: "lines", x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), z: pts.map(() => z),
      line: { color, width }, hoverinfo: "skip",
    });
    const surface = (z, colors, levels, opacity) => ({
      type: "surface", x: xs, y: xs, z, showscale: false, opacity, colorscale: colors, cmin: 0, cmax: ZMAX,
      contours: { z: Object.assign({ show: true, usecolormap: true, width: 1, project: { z: true } }, levels) },
      hoverinfo: "skip",
    });
    // параметрические поверхности: строки — линии уровня, поэтому верхний край ровный
    const param = (levels, curve, height) => {
      const X = [], Y = [], Z = [];
      for (const v of levels) {
        const pts = curve(v);
        X.push(pts.map((p) => p[0])); Y.push(pts.map((p) => p[1])); Z.push(pts.map(() => height(v)));
      }
      return { x: X, y: Y, z: Z };
    };
    const range = (a, b, k) => Array.from({ length: k + 1 }, (_, i) => a + (b - a) * (i / k) ** 2);
    const psurf = (xyz, colors, levels, opacity) => Object.assign(surface(xyz.z, colors, levels, opacity), { x: xyz.x, y: xyz.y });
    const data = [];
    if (show.q) {
      // верхний край — самый высокий эллипс, который целиком помещается в пределы осей
      let qmax = ZMAX;
      while (inside(ellipse(qmax, 120)).length < 121) qmax -= 0.1;
      data.push(psurf(param(range(0, qmax, 40), (v) => ellipse(Math.max(v, 1e-6), 120), (v) => v),
        [[0, BLUE], [0.6, "#9ab8e0"], [1, "#eef2f8"]], { start: 0.25, end: ZMAX, size: 1.5 }, 0.75));
    }
    if (show.r && lam > 0) {
      const step = Math.max(lam * s / 2, 0.5);
      const smax = Math.min(ZMAX / lam, penalty(kind, 3, 0));   // не выходить за пределы осей
      data.push(psurf(param(range(0, smax, 40), (v) => region(kind, Math.max(v, 1e-6), 240), (v) => lam * v),
        [[0, "#7a3300"], [0.5, ORANGE], [1, "#f6c9a4"]], { start: step, end: ZMAX, size: step }, 0.75));
      if (weights(kind).l1 > 0) {      // рёбра пирамиды — над осями
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const pts = [];
          for (let r = 0; ; r += 0.05) {
            const z = lam * penalty(kind, a * r, b * r);
            if (z > lam * smax + 1e-9) break;
            pts.push([a * r, b * r, z]);
          }
          data.push({ type: "scatter3d", mode: "lines", x: pts.map((p) => p[0]), y: pts.map((p) => p[1]),
            z: pts.map((p) => p[2]), line: { color: "#5a2600", width: 3 }, hoverinfo: "skip" });
        }
      }
    }
    if (show.s) {
      // линии уровня суммы — по лучам из её минимума t: вдоль луча выпуклая функция растёт,
      // точку нужного уровня находим делением пополам; верхний край — самый высокий уровень,
      // который целиком помещается в пределы осей
      const F = (x, y) => Q(x, y) + lam * penalty(kind, x, y);
      const f0 = F(t[0], t[1]), K = 180;
      const dirs = Array.from({ length: K + 1 }, (_, i) => [Math.cos(2 * Math.PI * i / K), Math.sin(2 * Math.PI * i / K)]);
      const rbox = dirs.map(([u, v]) => Math.min(
        u > 0 ? (HI3 - t[0]) / u : u < 0 ? (LO3 - t[0]) / u : Infinity,
        v > 0 ? (HI3 - t[1]) / v : v < 0 ? (LO3 - t[1]) / v : Infinity));
      const fmax = Math.min(ZMAX, ...dirs.map(([u, v], i) => F(t[0] + rbox[i] * u, t[1] + rbox[i] * v)));
      const ring = (level) => dirs.map(([u, v], i) => {
        let lo = 0, hi = rbox[i];
        for (let it = 0; it < 40; it++) {
          const mid = (lo + hi) / 2;
          if (F(t[0] + mid * u, t[1] + mid * v) < level) lo = mid; else hi = mid;
        }
        return [t[0] + lo * u, t[1] + lo * v];
      });
      data.push(psurf(param(range(f0, fmax, 40), ring, (v) => v), [[0, "#555555"], [1, "#dddddd"]],
        { start: f0 + 0.75, end: ZMAX, size: 1.5 }, 0.55));
    }
    // боковая поверхность тела над допустимой областью {R ≤ R(θ*)}: решение — самая низкая точка чаши внутри
    const clamp = (p) => [Math.min(HI3, Math.max(LO3, p[0])), Math.min(HI3, Math.max(LO3, p[1]))];
    const hc = Math.min(ZMAX, q + 4);
    if (show.c && s > 1e-6 && lam > 0) {
      const b = region(kind, s, 240).map(clamp);
      data.push({ type: "surface", x: [b.map((p) => p[0]), b.map((p) => p[0])], y: [b.map((p) => p[1]), b.map((p) => p[1])],
        z: [b.map(() => 0), b.map(() => hc)], surfacecolor: [b.map(() => 0), b.map(() => 0)],
        colorscale: [[0, ORANGE], [1, ORANGE]], showscale: false, opacity: 0.28, hoverinfo: "skip" });
      data.push(lines(b, hc, ORANGE, 2));
    }
    // касающиеся эллипс и граница области: на плоскости весов; эллипс — на чаше, граница — на боковой
    // поверхности тела на той же высоте (там они касаются) и, если включена, на поверхности штрафа
    const e = inside(ellipse(q)), r = inside(region(kind, s));
    if (q > 1e-6) {
      data.push(lines(e, 0, accent, 5));
      if (show.q && q <= ZMAX) data.push(lines(e, q, accent, 5));
    }
    if (s > 1e-6 && lam > 0) {
      data.push(lines(r, 0, ORANGE, 5));
      if (show.c && q <= ZMAX) data.push(lines(r, q, ORANGE, 5));
      if (show.r && lam * s <= ZMAX) data.push(lines(r, lam * s, ORANGE, 3));
    }
    if ((show.q || show.c) && q <= ZMAX) {
      data.push({ type: "scatter3d", mode: "markers", x: [t[0]], y: [t[1]], z: [q],
        marker: { size: 6, color: ORANGE }, hoverinfo: "skip" });
    }
    if (show.s && q + lam * s <= ZMAX) {         // минимум суммы — над той же точкой, но выше
      data.push({ type: "scatter3d", mode: "markers", x: [t[0]], y: [t[1]], z: [q + lam * s],
        marker: { size: 6, color: "#555555" }, hoverinfo: "skip" });
    }
    const top = Math.min(ZMAX, Math.max(show.q || show.c ? q : 0, show.r ? lam * s : 0, show.s ? q + lam * s : 0));
    data.push({ type: "scatter3d", mode: "lines", x: [t[0], t[0]], y: [t[1], t[1]], z: [0, top],
      line: { color: text, width: 3, dash: "dash" }, hoverinfo: "skip" });
    data.push({ type: "scatter3d", mode: "markers", x: [t[0], C[0]], y: [t[1], C[1]], z: [0, 0],
      marker: { size: [6, 4], color: [ORANGE, accent] }, hoverinfo: "skip" });

    const axis = (title, range) => ({
      title: { text: title, font: { color: text, size: 13 } }, color: text, gridcolor: line, zerolinecolor: line,
      showbackground: false, range, dtick: 2, tickfont: { size: 10 },
    });
    Plotly.react(surf, data, {
      margin: { l: 0, r: 0, t: 0, b: 0 }, paper_bgcolor: "rgba(0,0,0,0)", showlegend: false,
      scene: {
        xaxis: axis("θ₁", [LO3, HI3]), yaxis: axis("θ₂", [LO3, HI3]), zaxis: Object.assign(axis("", [0, ZMAX]), { showticklabels: false, dtick: 3 }),
        camera: surf._camera || { eye: { x: 0.45, y: -1.3, z: 0.6 }, center: { x: 0.05, y: 0, z: -0.18 } },
        aspectmode: "manual", aspectratio: { x: 1, y: 1, z: 0.65 },
      },
    }, { displayModeBar: false, responsive: true });
    if (!surf._hooked) {
      surf._hooked = true;
      surf.on("plotly_relayout", function (ev) { if (ev["scene.camera"]) surf._camera = ev["scene.camera"]; });
    }
  }

  slider.addEventListener("input", draw);
  ratioIn.addEventListener("input", function () { ratio = +ratioIn.value; draw(); });
  box.querySelectorAll("input[name=reg-kind]").forEach(function (r) {
    r.addEventListener("change", function () { kind = r.value; draw(); });
  });
  box.querySelectorAll(".widget-show input").forEach(function (c) {
    c.addEventListener("change", function () { show[c.value] = c.checked; draw(); });
  });
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);

  // состояние панели рисунка из PDF: вид штрафа и λ
  function showPanel(letter) {
    const p = PANELS[letter];
    if (!p) return;
    kind = p[0];
    slider.value = p[1];
    box.querySelectorAll("input[name=reg-kind]").forEach(function (r) { r.checked = r.value === kind; });
    draw();
  }

  box.querySelectorAll("[data-panel]").forEach(function (b) {
    b.addEventListener("click", function () { showPanel(b.dataset.panel); });
  });

  draw();
  try {
    Plotly = await loadPlotly();
    draw();
  } catch (e) {
    surf.textContent = "Объёмный рисунок не загрузился (нет доступа к cdn.jsdelivr.net).";
  }
  return { show: showPanel };
}
