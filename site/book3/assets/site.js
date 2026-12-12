// Поведение страниц сайта: тема, оглавление на узком экране, поиск, текущий раздел.
(function () {
  const root = document.documentElement;
  const body = document.body;

  // Тема: светлая / тёмная, выбор запоминается; по умолчанию — как в системе
  const themeBtn = document.querySelector(".theme-btn");
  function systemDark() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : systemDark();
      const next = dark ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  }

  // Оглавление на узком экране
  const menuBtn = document.querySelector(".menu-btn");
  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      const open = body.classList.toggle("nav-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.querySelectorAll(".sidebar a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("nav-open"); });
    });
  }

  // Поиск (Pagefind): панель открывается кнопкой или клавишей «/»
  const panel = document.querySelector(".search-panel");
  const searchBtn = document.querySelector(".search-btn");
  let searchReady = false;
  function openSearch() {
    if (!panel) return;
    panel.hidden = !panel.hidden;
    if (panel.hidden) return;
    if (!searchReady && window.PagefindUI) {
      new window.PagefindUI({
        element: "#search", showSubResults: true, showImages: false,
        translations: {
          placeholder: "Поиск по книге",
          zero_results: "Ничего не найдено по запросу «[SEARCH_TERM]»",
          clear_search: "Очистить",
          load_more: "Показать ещё",
        },
      });
      searchReady = true;
    }
    const input = panel.querySelector("input");
    if (input) input.focus();
  }
  if (searchBtn) searchBtn.addEventListener("click", openSearch);
  document.addEventListener("keydown", function (e) {
    const tag = (e.target.tagName || "").toLowerCase();
    if (e.key === "/" && tag !== "input" && tag !== "textarea") { e.preventDefault(); openSearch(); }
    if (e.key === "Escape" && panel && !panel.hidden) panel.hidden = true;
  });

  // Кнопка «Копировать» у листингов
  document.querySelectorAll("div.sourceCode").forEach(function (box) {
    const code = box.querySelector("code");
    if (!code || !navigator.clipboard) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "copy-btn"; btn.textContent = "Копировать";
    btn.addEventListener("click", function () {
      navigator.clipboard.writeText(code.innerText).then(function () {
        btn.textContent = "Скопировано";
        setTimeout(function () { btn.textContent = "Копировать"; }, 1500);
      });
    });
    box.appendChild(btn);
  });

  // «Как цитировать»: адрес книги (каталог текущей страницы) и сегодняшняя дата обращения
  const now = new Date();
  const pad = function (n) { return String(n).padStart(2, "0"); };
  const bookUrl = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
  const dateRu = pad(now.getDate()) + "." + pad(now.getMonth() + 1) + "." + now.getFullYear();
  const dateIso = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
  document.querySelectorAll(".cite-url").forEach(function (el) { el.textContent = bookUrl; });
  document.querySelectorAll(".cite-date").forEach(function (el) { el.textContent = dateRu; });
  document.querySelectorAll("pre.cite-bib code").forEach(function (el) {
    el.textContent = el.textContent.replace("{URL}", "{" + bookUrl + "}").replace("{DATE}", "{" + dateIso + "}");
  });
  document.querySelectorAll(".cite-box, pre.cite-bib").forEach(function (box) {
    if (!navigator.clipboard) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "copy-btn"; btn.textContent = "Копировать";
    btn.addEventListener("click", function () {
      const src = box.querySelector("code") || box.querySelector("p") || box;
      navigator.clipboard.writeText(src.innerText.trim()).then(function () {
        btn.textContent = "Скопировано";
        setTimeout(function () { btn.textContent = "Копировать"; }, 1500);
      });
    });
    box.appendChild(btn);
  });

  // «Сообщить об ошибке»: новая задача на GitHub с главой, адресом и выделенным фрагментом.
  // Выделение запоминаем до нажатия: на некоторых устройствах нажатие его снимает.
  const report = document.querySelector(".report-link");
  if (report) {
    let quote = "";
    const remember = function () { quote = String(window.getSelection() || "").trim(); };
    document.addEventListener("selectionchange", function () {
      const s = String(window.getSelection() || "").trim();
      if (s) quote = s;
    });
    report.addEventListener("mousedown", remember);
    report.addEventListener("click", function () {
      const clean = function (s) { return s.replace(/\s+/g, " ").trim(); };
      const page = document.querySelector("article h1");
      let chapter = document.title;
      if (page) {
        const num = page.querySelector(".header-section-number");
        const h = page.cloneNode(true);
        h.querySelectorAll(".header-section-number").forEach(function (n) { n.remove(); });
        chapter = (num ? "гл. " + clean(num.textContent) + ". " : "") + clean(h.textContent);
      }
      const title = "Ошибка: " + chapter;
      const lines = ["**Книга:** " + clean(report.dataset.book), "**Страница:** " + location.href];
      if (quote) lines.push("", "**Фрагмент:**", "> " + quote.slice(0, 1500).replace(/\n+/g, "\n> "));
      lines.push("", "**Что не так и как должно быть:**", "");
      report.href = report.dataset.issues + "/new?title=" + encodeURIComponent(title) +
        "&body=" + encodeURIComponent(lines.join("\n"));
    });
  }

  // Текущий раздел главы — подсветка в оглавлении при прокрутке
  const links = Array.from(document.querySelectorAll(".sidebar li.current ol a"));
  const byId = new Map();
  links.forEach(function (a) {
    const id = decodeURIComponent((a.getAttribute("href").split("#")[1]) || "");
    const h = id && document.getElementById(id);
    if (h) byId.set(h, a);
  });
  if (byId.size && "IntersectionObserver" in window) {
    const heads = Array.from(byId.keys());
    let active = null;
    function update() {
      const top = window.innerHeight * 0.25;
      let cur = heads[0];
      for (const h of heads) { if (h.getBoundingClientRect().top <= top) cur = h; }
      if (cur !== active) {
        if (active) byId.get(active).classList.remove("active");
        byId.get(cur).classList.add("active");
        active = cur;
      }
    }
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  // интерактивные рисунки: <img data-widget="имя"> → модуль assets/interactive/имя.js.
  // Модуль экспортирует mount(box, img) и подпись caption; mount может вернуть { show(буква) } —
  // перевести рисунок в состояние панели «а», «б», … рисунка из PDF. Картинка из PDF уходит
  // в свёрнутый блок под подписью; если модуль не загрузился, она остаётся на месте.
  const base = document.currentScript ? document.currentScript.src : location.href;
  const NUM = /^\s*Рис\.\s*[\dА-Я]+\.\d+\.\s*/;
  document.querySelectorAll("img[data-widget]").forEach(function (img) {
    const fig = img.closest("figure");
    const box = document.createElement("div");
    box.className = "widget";
    img.parentNode.insertBefore(box, img);
    let mod;
    import(new URL("interactive/" + img.dataset.widget + ".js", base).href)
      .then(function (m) { mod = m; return m.default(box, img); })
      .then(function (ctl) {
        box.widget = ctl || {};
        const cap = fig && fig.querySelector("figcaption");
        const det = document.createElement("details");
        det.className = "widget-static";
        det.innerHTML = "<summary>Рисунок из печатной версии</summary>";
        det.appendChild(img);
        if (cap) {
          // подпись из PDF — в свёрнутый блок (без номера), на её место — подпись из модуля
          // копируем узлы, а не textContent: в формуле KaTeX есть скрытый исходный TeX и MathML
          const p = document.createElement("p");
          cap.childNodes.forEach(function (n) { p.appendChild(n.cloneNode(true)); });
          const first = p.firstChild;
          if (first && first.nodeType === 3) first.textContent = first.textContent.replace(NUM, "");
          det.appendChild(p);
          if (mod.caption) {
            const num = (cap.firstChild && cap.firstChild.nodeType === 3 ? cap.firstChild.textContent : "").match(NUM);
            cap.textContent = (num ? num[0] : "") + mod.caption;
            cap.removeAttribute("aria-hidden");
          }
        }
        (cap || box).after(det);
      })
      .catch(function (e) { console.error(e); box.remove(); });
  });

  // дополнительные интерактивные рисунки (только на сайте): <div data-widget-extra="имя"> внутри <figure>;
  // подпись — из модуля, без номера; если модуль не загрузился, рисунок убирается целиком
  document.querySelectorAll("[data-widget-extra]").forEach(function (slot) {
    const fig = slot.closest("figure");
    const box = document.createElement("div");
    box.className = "widget";
    slot.replaceWith(box);
    import(new URL("interactive/" + slot.dataset.widgetExtra + ".js", base).href)
      .then(function (m) {
        return Promise.resolve(m.default(box)).then(function (ctl) {
          box.widget = ctl || {};
          const cap = fig && fig.querySelector("figcaption");
          if (cap) cap.textContent = "Интерактивный рисунок. " + (m.caption || "");
        });
      })
      .catch(function (e) { console.error(e); (fig || box).remove(); });
  });

  // подразделы только для сайта (::: {.web-only}, например 8.7*): свёрнуты под заголовком со звёздочкой;
  // раскрываются по щелчку, по ссылке из оглавления и при переходе по адресу с якорем внутри
  // (pandoc превращает такой блок с заголовком в <section class="web-only" id="…">)
  // углублённые разделы (::: {.starred}, книга 3) сворачиваются так же, но с другой подписью
  document.querySelectorAll(".web-only, .starred").forEach(function (div) {
    const h = div.querySelector("h2, h3");
    if (!h) return;
    const det = document.createElement("details");
    det.className = div.classList.contains("starred") ? "web-only-box starred-box" : "web-only-box";
    const sum = document.createElement("summary");
    div.insertBefore(det, div.firstChild);
    sum.appendChild(h);
    det.appendChild(sum);
    while (det.nextSibling) det.appendChild(det.nextSibling);
    const id = h.id || div.id;
    if (id) {
      document.querySelectorAll('a[href$="#' + id + '"]').forEach(function (a) {
        a.classList.add("web-only-link");
        a.addEventListener("click", function () { det.open = true; });
      });
    }
  });
  function openTarget() {
    const id = decodeURIComponent(location.hash.slice(1));
    const t = id && document.getElementById(id);
    const det = t && t.closest("details.web-only-box");
    if (det) { det.open = true; t.scrollIntoView(); }
  }
  window.addEventListener("hashchange", openTarget);
  openTarget();

  // ссылка «рис. 4.1, б» → интерактивный рисунок переходит в состояние панели «б»
  document.addEventListener("click", function (ev) {
    const a = ev.target.closest && ev.target.closest('a[href^="#fig:"]');
    if (!a) return;
    const next = a.nextSibling;
    const m = next && next.nodeType === 3 && next.textContent.match(/^\s*,\s*([а-е])(?![а-яё])/);
    const fig = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    const box = fig && fig.querySelector(".widget");
    if (m && box && box.widget && box.widget.show) box.widget.show(m[1]);
  });
})();
