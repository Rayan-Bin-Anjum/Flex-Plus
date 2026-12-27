(() => {
  const root = document.documentElement;
  const api = (globalThis.browser || globalThis.chrome)?.storage?.local;
  const store = {
    async get() { try { return api ? await api.get(null) : {}; } catch { return {}; } },
    set(o) { try { api?.set(o); } catch {} },
  };
  const saved = store.get();
  saved.then((s) => {
    root.classList.toggle("fx", !s.off);
    root.classList.toggle("fx-dark", !s.off && !!s.dark);
  });

  const el = (tag, cls, ...kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...kids);
    return n;
  };
  const text = (e) => (e ? e.textContent.trim() : "");
  const headers = (t) => [...t.querySelectorAll("th")].map(text);
  const POINTS = { "A+": 4, A: 4, "A-": 3.67, "B+": 3.33, B: 3, "B-": 2.67, "C+": 2.33, C: 2, "C-": 1.67, "D+": 1.33, D: 1, F: 0 };
  let MIN_ATT = 80;
  const num = (el) => {
    const n = el ? parseFloat(el.textContent.trim()) : NaN;
    return Number.isFinite(n) ? n : null;
  };

  function section(table, drop = null) {
    const rows = [...table.querySelectorAll("tr.calculationrow")].map((r) => ({
      w: num(r.querySelector(".weightage")) || 0,
      got: num(r.querySelector(".ObtMarks")),
      max: num(r.querySelector(".GrandTotal")),
      avg: num(r.querySelector(".AverageMarks")),
      el: r,
    }));
    const marked = rows.filter((r) => r.got !== null && r.w > 0 && r.max > 0);
    if (!marked.length) return null;
    const foot = table.querySelector('[class*="totalColumn_"]');
    const sum = (list) => list.reduce((s, r) => s + r.w, 0);
    const value = (list) => list.reduce((s, r) => s + (r.got / r.max) * r.w, 0);
    const markedW = sum(marked);
    const footW = foot && num(foot.querySelector(".totalColweightage"));
    // Best-of: the section counts for less than its marked items add up to.
    const worst = [...marked].sort((a, b) => a.got / a.max - b.got / b.max);
    let auto = 0, gone = 0;
    while (footW && auto < worst.length - 1 && gone + worst[auto].w <= markedW - footW + 0.01) gone += worst[auto++].w;

    let weight = footW ? Math.min(footW, markedW) : markedW;
    let got = foot && num(foot.querySelector(".totalColObtMarks"));
    if (got === null) got = value(marked);
    if (drop !== null && drop !== auto) {
      const kept = worst.slice(drop);
      got = (value(kept) / sum(kept)) * weight;
    }
    const withAvg = marked.filter((r) => r.avg !== null);
    const avgW = withAvg.reduce((s, r) => s + r.w, 0);
    const avg = avgW
      ? (withAvg.reduce((s, r) => s + (r.avg / r.max) * r.w, 0) / avgW) * weight
      : null;

    return { got, weight, avg, auto, dropped: worst.slice(0, drop ?? auto).map((r) => r.el), count: marked.length, blank: rows.some((r) => r.got === null && r.w > 0 && r.avg > 0) };
  }


  const parts = {}, views = {}, info = {};

  const pctOf = (a, b) => (b ? ((a / b) * 100).toFixed(1) + "%" : "-");
  const grid = (head, rows) => el("table", "fx-table",
    el("thead", "", el("tr", "", ...head.map((h) => el("th", "", h)))),
    el("tbody", "", ...rows.map((r) => el("tr", "", ...r.map((c) => el("td", "", c))))));

  const gridTable = grid;

  function marks(doc = document) {
    const out = {};
    doc.querySelectorAll(".tab-pane[id]").forEach((pane) => {
      const tables = [...pane.querySelectorAll("table.sum_table")].filter((x) => x.querySelector("tr.calculationrow"));
      if (!tables.length) return;
      const cards = tables.map((x) => [text(x.closest(".card")?.querySelector("button")) || "Section", x]);
      views[pane.id] = { ...views[pane.id], marks: cards.map(([n, x]) => [n, x.cloneNode(true)]) };

      const drops = {};
      const work = () => {
        const list = cards.map(([name, x], i) => ({ name, i, s: section(x, drops[i] ?? null) })).filter((c) => c.s);
        const total = { got: 0, weight: 0, avg: 0, hasAvg: true };
        list.forEach(({ s }) => {
          total.got += s.got; total.weight += s.weight;
          if (s.avg === null) total.hasAvg = false; else total.avg += s.avg;
        });
        return { list, total };
      };

      const { list, total } = work();
      const heading = [...pane.querySelectorAll("h3, h4, h5")].map(text).find((h) => h.startsWith(pane.id + "-"));
      info[pane.id] = {
        name: heading ? heading.slice(pane.id.length + 1).replace(/\s*\([^()]*\)\s*$/, "") : "",
        avg: total.weight && total.hasAvg ? `${total.avg.toFixed(2)} / ${total.weight.toFixed(2)} (${pctOf(total.avg, total.weight)})` : "-",
        cats: list.map(({ name, s }) => [name, s.got, s.weight, s.avg]),
      };
      parts[pane.id] = list.map(({ name, s }) => [s.auto ? `${name} (dropped ${s.auto})` : name, `${+s.got.toFixed(2)} / ${+s.weight.toFixed(2)}`]);
      if (total.weight) out[pane.id] = `${total.got.toFixed(2)} / ${total.weight.toFixed(2)} (${pctOf(total.got, total.weight)})`;

      const box = el("div", "fx-box"), head = el("strong");
      const bars = cards.map(([, x]) => {
        const bar = el("div", "fx-section");
        const header = x.closest(".card")?.querySelector(".card-header");
        if (header) header.after(bar); else x.before(bar);
        return bar;
      });
      const draw = () => {
        const now = work();
        const changed = now.list.some(({ i, s }) => drops[i] !== undefined && drops[i] !== s.auto);
        head.textContent = `${changed ? "What-if" : "Your"} total: ${now.total.got.toFixed(2)} / ${now.total.weight.toFixed(2)} (${pctOf(now.total.got, now.total.weight)})`;
        now.list.forEach(({ i, s }) => {
          const pick = el("select", "", ...[...Array(s.count).keys()].map((n) => el("option", "", String(n))));
          pick.value = String(drops[i] ?? s.auto);
          pick.onchange = () => { drops[i] = +pick.value; draw(); };
          bars[i].replaceChildren(
            el("span", "", `You: ${s.got.toFixed(2)} / ${+s.weight.toFixed(2)} (${pctOf(s.got, s.weight)})`),
            el("span", "", "Class average: " + (s.avg === null ? "-" : `${s.avg.toFixed(2)} (${pctOf(s.avg, s.weight)})`)),
            ...(s.count > 1 ? [el("label", "", "Lowest dropped: ", pick, s.auto ? ` (portal drops ${s.auto})` : "")] : []));
          cards[i][1].querySelectorAll("tr.calculationrow").forEach((r) => r.classList.toggle("fx-dropped", s.dropped.includes(r)));
        });
      };
      if (!total.weight) box.append("No marks entered yet.");
      else {
        draw();
        box.append(head);
        if (list.some(({ s }) => s.blank)) box.append(el("small", "", "Some items with a class average have no mark for you and are not counted."));
      }
      pane.prepend(box);
    });
    return out;
  }

  function attendance(doc = document) {
    const out = {};
    doc.querySelectorAll("table").forEach((t) => {
      if (!headers(t).includes("Presence")) return;
      let held = 0, missed = 0, last = 1;
      t.querySelectorAll("tbody tr").forEach((r) => {
        const c = r.cells;
        if (c.length < 4) return;
        const h = parseFloat(text(c[2])) || 0;
        held += h; last = h || last;
        if (text(c[3]) === "A") missed += h;
      });
      if (!held) return;
      const pct = (100 * (held - missed)) / held;
      const spare = Math.floor(((held - missed) * 100 / MIN_ATT - held) / last + 1e-9);
      let extra = 0;
      while (pct < MIN_ATT && (100 * (held - missed + extra * last)) / (held + extra * last) < MIN_ATT) extra++;
      const msg = pct >= MIN_ATT
        ? `You can miss ${spare} more class(es) in a row and stay at ${MIN_ATT}%.`
        : `Below ${MIN_ATT}%. Attend the next ${extra} class(es) to get back.`;
      const pane = t.closest(".tab-pane") || t.parentElement;
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 36 36");
      [100, pct].forEach((length) => {
        const circle = document.createElementNS(NS, "circle");
        const attrs = { cx: 18, cy: 18, r: 15.5, pathLength: 100, "stroke-dasharray": `${length} 100` };
        Object.entries(attrs).forEach(([k, v]) => circle.setAttribute(k, v));
        svg.append(circle);
      });
      const ring = el("span", "fx-ring", svg, el("b", "", Math.round(pct) + "%"));
      pane.prepend(el("div", "fx-box fx-att" + (pct < MIN_ATT ? " fx-warn" : ""), ring, el("span", "", msg)));
      const title = [...pane.querySelectorAll("h5")].map(text).find((s) => /^[A-Z]{2}\d{4}/.test(s));
      const code = title ? title.split("-")[0].trim() : pane.id;
      out[code] = pct.toFixed(1) + "%";
      views[code] = { ...views[code], att: t.cloneNode(true) };
    });
    return out;
  }

  const LETTERS = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D"];
  // NUCES grading policy, Spring 2020.
  function grade(pct, mca, absolute) {
    const m = Math.round(pct);
    let starts = [90, 86, 82, 78, 74, 70, 66, 62, 58, 54, 50];
    if (!absolute) {
      const mid = Math.round(mca);
      const at = LETTERS.indexOf(mid < 50 ? "C+" : mid < 65 ? "B-" : "B");
      starts = LETTERS.map((_, i) => Math.max(30, mid - 2 + (at - i) * 5));
      starts[1] = Math.min(90, Math.max(65, starts[1]));
      starts[0] = starts[1] + 5;
    }
    let i = starts.findIndex((v) => m >= v);
    if (!absolute && m >= 90 && (i < 0 || i > 1)) i = 1;
    if (!absolute && m >= 50 && i < 0) i = LETTERS.length - 1;
    return i < 0 ? "F" : LETTERS[i];
  }

  function transcript(s = {}) {
    const tables = [...document.querySelectorAll("table")].filter((t) => headers(t).includes("CrdHrs"));
    if (!tables.length) return null;
    const done = new Map(), now = [], trend = [];
    let cgpa = null;
    tables.forEach((t) => {
      t.querySelectorAll("tbody tr").forEach((r) => {
        const c = [...r.cells].map(text);
        const course = { code: c[0], name: c[1], cr: parseFloat(c[3]) || 0 };
        if (c[4] === "I") now.push(course);
        else if (c[4] in POINTS) done.set(c[0], { ...course, p: POINTS[c[4]] });
      });
      const head = text(t.parentElement);
      const s = head.match(/SGPA:\s*([\d.]+)/), g = head.match(/CGPA:\s*([\d.]+)/);
      if (s && +s[1] > 0) {
        trend.push([text(t.parentElement.querySelector("h5")), +s[1]]);
        if (g) cgpa = +g[1];
      }
    });

    const box = el("div", "fx-box", el("strong", "", cgpa === null ? "GPA" : `CGPA ${cgpa.toFixed(2)}`));
    trend.forEach(([name, v]) => {
      const bar = el("i", "fx-bar");
      bar.style.width = v * 20 + "%";
      box.append(el("div", "fx-row", el("span", "", name), bar, el("b", "", v.toFixed(2))));
    });

    if (now.length) {
      const result = el("div", "fx-gpa");
      const saved = s.picks || {};
      const field = (value, label) => Object.assign(el("input"), { type: "number", min: 0, max: 100, value, ariaLabel: label });
      const picks = now.map((course) => {
        const old = saved[course.code] || {};
        const mine = s.marks?.[course.code]?.split("(")[1], cls = s.info?.[course.code]?.avg?.split("(")[1];
        const pct = field(old.pct ?? (parseFloat(mine) || ""), "Your marks %");
        const mca = field(old.mca ?? (parseFloat(cls) || ""), "MCA");
        const scheme = el("select", "", el("option", "", "Relative"), el("option", "", "Absolute"));
        scheme.value = old.scheme || (/\bLab\b/i.test(course.name) ? "Absolute" : "Relative");
        const sel = el("select", "", ...["Auto", ...Object.keys(POINTS)].map((g) => el("option", "", g)));
        sel.value = old.grade || "Auto";
        const first = { pct: parseFloat(mine) || "", mca: parseFloat(cls) || "", scheme: /\bLab\b/i.test(course.name) ? "Absolute" : "Relative" };
        return { ...course, pct, mca, scheme, sel, first, out: el("b") };
      });
      const calc = () => {
        const all = new Map(done), keep = {};
        let q = 0, h = 0;
        picks.forEach((x) => {
          const absolute = x.scheme.value === "Absolute";
          x.mca.disabled = absolute;
          let g = x.sel.value;
          if (g === "Auto") g = x.pct.value && (absolute || x.mca.value) ? grade(+x.pct.value, +x.mca.value, absolute) : null;
          x.out.textContent = g ? `${g} (${POINTS[g].toFixed(2)})` : "-";
          // Only typed values are saved, so fresh marks keep flowing in.
          keep[x.code] = { scheme: x.scheme.value, grade: x.sel.value };
          if (x.pct.dataset.typed) keep[x.code].pct = x.pct.value; else if (saved[x.code]?.pct) keep[x.code].pct = saved[x.code].pct;
          if (x.mca.dataset.typed) keep[x.code].mca = x.mca.value; else if (saved[x.code]?.mca) keep[x.code].mca = saved[x.code].mca;
          if (!g) return;
          q += POINTS[g] * x.cr; h += x.cr;
          all.set(x.code, { cr: x.cr, p: POINTS[g] });
        });
        let tq = 0, th = 0;
        all.forEach((x) => { tq += x.p * x.cr; th += x.cr; });
        result.textContent = h ? `SGPA ${(q / h).toFixed(2)}   ·   CGPA ${(tq / th).toFixed(2)}   ·   ${h} credits` : "Enter marks or pick grades.";
        return keep;
      };
      const save = (e) => { if (e.target.type === "number") e.target.dataset.typed = "1"; s.picks = calc(); store.set({ picks: s.picks }); };
      const reset = el("button", "fx-open", "Reset to my current marks");
      reset.type = "button";
      reset.onclick = () => {
        picks.forEach((x) => {
          delete saved[x.code];
          delete x.pct.dataset.typed; delete x.mca.dataset.typed;
          x.pct.value = x.first.pct; x.mca.value = x.first.mca;
          x.scheme.value = x.first.scheme; x.sel.value = "Auto";
        });
        calc(); store.set({ picks: {} });
      };
      const table = grid(["Course", "Credits", "Scheme", "Your %", "MCA %", "Grade", "Result"],
        picks.map((x) => [x.name, String(x.cr), x.scheme, x.pct, x.mca, x.sel, x.out]));
      table.oninput = save;
      calc();
      box.append(el("h5", "", "Grade calculator"), result, el("div", "fx-scroll", table), reset,
        el("small", "", " MCA starts as an estimated class average. Replace it with the MCA shown on Flex."));
      const goal = el("input"), need = el("span");
      Object.assign(goal, { type: "number", step: "0.05", min: 0, max: 4, value: 3.5 });
      const plan = () => {
        let q = 0, h = 0;
        const again = new Set(now.map((x) => x.code));
        done.forEach((x, code) => { if (!again.has(code)) { q += x.p * x.cr; h += x.cr; } });
        const cr = now.reduce((s, x) => s + x.cr, 0);
        const n = (goal.value * (h + cr) - q) / cr;
        need.textContent = n > 4 ? " Not reachable this semester." : n <= 0 ? " Already secured." : ` You need an SGPA of ${n.toFixed(2)}.`;
      };
      goal.oninput = plan; plan();
      box.append(el("div", "", "Target CGPA: ", goal, need));
    }
    const csv = [["Code", "Course", "Section", "Credits", "Grade", "Points"],
      ...tables.flatMap((t) => [...t.querySelectorAll("tbody tr")].map((r) => [...r.cells].slice(0, 6).map(text)))]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = el("a", "fx-link", "Download transcript (CSV)");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "transcript.csv";
    box.append(el("div", "", link));
    tables[0].closest(".m-portlet__body, .m-content")?.prepend(box);
    return cgpa;
  }

  function quickView(code) {
    const close = el("button", "fx-x", "×");
    close.type = "button";
    close.ariaLabel = "Close";
    const panel = el("dialog", "fx-dialog fx-wide", el("div", "fx-head", el("h3", "", info[code]?.name || code), close));
    const show = (title, saved) => {
      const table = typeof saved === "string" ? new DOMParser().parseFromString(saved, "text/html").querySelector("table") : saved;
      panel.append(el("h5", "", title), el("div", "fx-scroll", document.importNode(table, true)));
    };
    (views[code].marks || []).forEach(([name, table]) => {
      const cat = info[code]?.cats.find((c) => c[0] === name);
      show(name + (cat ? ` · You ${pctOf(cat[1], cat[2])} · Class ${cat[3] === null ? "-" : pctOf(cat[3], cat[2])}` : ""), table);
    });
    if (views[code].att) show("Attendance", views[code].att);
    close.onclick = () => panel.close();
    panel.onclose = () => panel.remove();
    document.body.append(panel);
    panel.showModal();
  }

  function dashboard(s) {
    if (!/Personal Information/.test(document.body.textContent)) return;
    const host = document.querySelector(".m-content");
    if (!host) return;
    const box = el("div", "fx-box fx-overview", el("strong", "", "Overview"));
    if (s.cgpa != null) box.append(el("div", "", `CGPA: ${s.cgpa.toFixed(2)}`));
    const codes = [...new Set([...Object.keys(s.marks || {}), ...Object.keys(s.att || {})])];
    const grid = el("div", "fx-grid");
    codes.forEach((c) => {
      const att = parseFloat(s.att?.[c]);
      const card = el("div", "fx-card" + (att < MIN_ATT ? " fx-warn" : ""), el("b", "", s.info?.[c]?.name || c), el("small", "", " " + c),
        el("div", "fx-sum", el("span", "", (s.marks?.[c]?.split(" (")[0] || "-")),
          el("span", "", "Class " + (s.info?.[c]?.avg?.split("(")[1]?.replace(")", "") || "-"))));
      const list = el("div", "fx-parts");
      (s.parts?.[c] || []).forEach(([name, value]) => list.append(el("div", "fx-part", el("span", "", name), el("span", "", value))));
      card.append(list);
      const me = parseFloat(s.marks?.[c]?.split("(")[1]), cls = parseFloat(s.info?.[c]?.avg?.split("(")[1]);
      if (me >= 0) {
        const meter = el("div", "fx-meter", el("i"), el("u"));
        meter.style.setProperty("--me", Math.min(me, 100) + "%");
        meter.style.setProperty("--cls", Math.min(cls || 0, 100) + "%");
        meter.title = "Bar: you. Line: class average.";
        const score = el("div", "fx-score", me.toFixed(0) + "%");
        score.dataset.code = c;
        card.children[1].after(score, meter);
      }
      card.append(el("div", "fx-attline", "Attendance " + (s.att?.[c] || "-")));
      if (views[c]) {
        const open = el("button", "fx-open", "Quick view");
        open.type = "button";
        open.onclick = () => quickView(c);
        const foot = el("div", "fx-foot", card.querySelector(".fx-attline"), open);
        card.append(foot);
      }
      grid.append(card);
    });
    box.append(grid);
    const types = [["Quizzes", /quiz/i], ["Assignments", /assign/i], ["Mids", /sessional|mid/i], ["Finals", /final/i], ["Labs", /lab/i], ["Projects", /project/i]];
    const all = Object.values(s.info || {}).flatMap((x) => x.cats || []);
    const rows = types.map(([label, re]) => {
      const c = all.filter((x) => re.test(x[0]));
      const add = (list, i) => list.reduce((n, x) => n + x[i], 0);
      const rated = c.filter((x) => x[3] !== null);
      return c.length ? [label, pctOf(add(c, 1), add(c, 2)), pctOf(add(rated, 3), add(rated, 2))] : null;
    }).filter(Boolean);
    if (rows.length) box.append(el("details", "", el("summary", "", "Averages by type, all courses"), gridTable(["Type", "You", "Class"], rows)));
    if (s.cgpa == null && !codes.length) box.append(el("div", "", "Open Marks, Attendance and Transcript once to fill this in."));
    else box.append(el("small", "", s.stamp ? "Updated " + new Date(s.stamp).toLocaleString() : ""));
    host.prepend(box);
  }

  const PAGES = [["Home", "/"], ["Marks", "/Student/StudentMarks"], ["Attendance", "/Student/StudentAttendance"],
    ["Transcript", "/Student/Transcript"], ["Registration", "/Student/CourseRegistration"], ["Challan", "/Student/Challan"],
    ["Fee details", "FeeReport"], ["Feedback", "/Student/CourseFeedback"], ["Admit card", "/Student/PrintAdmitCard"],
    ["Study plan", "/Student/TentativeStudyPlan"], ["Grade report", "/Student/GradeReport"],
    ["PLO report", "/Student/StudentPloRpt"], ["Retake", "/Student/RetakeRequest"],
    ["Withdraw", "/Student/CourseWithdraw"], ["Grade change", "/Student/GradeChangeRequest"]];

  // Use the portal's own menu links, which carry any query values it needs.
  const link = ([name, path]) => {
    const real = [...document.querySelectorAll(".m-menu__nav a[href]")].find((x) =>
      path === "/" ? text(x) === name : x.getAttribute("href").includes(path));
    return real ? Object.assign(el("a", "", name), { href: real.href }) : null;
  };

  function extras(s) {
    const list = el("div"), search = el("input"), jump = el("dialog", "fx-dialog", search, list);
    search.placeholder = "Go to page";
    const fill = () => list.replaceChildren(...PAGES.filter((p) => p[0].toLowerCase().includes(search.value.toLowerCase())).map(link).filter(Boolean));
    search.oninput = fill;
    search.onkeydown = (e) => { if (e.key === "Enter") list.querySelector("a")?.click(); };
    const open = () => { search.value = ""; fill(); jump.showModal(); };

    const accent = el("select", "", ...["teal", "blue", "violet", "rose"].map((c) => el("option", "", c)));
    accent.value = s.accent || "teal";
    accent.onchange = () => { root.dataset.fxAccent = accent.value; store.set({ accent: accent.value }); };
    const min = el("input");
    Object.assign(min, { type: "number", min: 50, max: 100, value: MIN_ATT });
    min.onchange = () => store.set({ min: +min.value });
    const close = el("button", "", "Close");
    const settings = el("dialog", "fx-dialog", el("label", "", "Accent colour ", accent),
      el("label", "", "Minimum attendance % (applies on the next page) ", min), close);
    close.onclick = () => settings.close();
    jump.onclick = (e) => { if (e.target === jump) jump.close(); };
    document.body.append(jump, settings);

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!jump.open) open(); }
    });
    const btn = (label, fn) => Object.assign(el("button", "", label), { type: "button", onclick: fn });
    const reload = btn("Refresh data", async () => {
      reload.disabled = true; reload.textContent = "Refreshing…";
      reload.textContent = (await refresh(s, true)) ? "Updated" : "Could not refresh";
      reload.disabled = false;
    });
    document.querySelector(".fx-switch").prepend(reload, btn("Settings", () => settings.showModal()));

    const nav = el("nav", "fx-nav", ...PAGES.slice(0, 4).map(link).filter(Boolean));
    if (nav.childElementCount) document.body.append(nav);
  }

  // On Home, read Marks and Attendance quietly. Transcript is left out: its link carries a session value.
  const HOUR = 3600000;

  // Local copies: page content only, with scripts and inline handlers removed.
  const COPIES = { StudentMarks: "page_marks", StudentAttendance: "page_att", Transcript: "page_tr" };
  function keep(s, doc, path) {
    const content = doc.querySelector(".m-content")?.cloneNode(true);
    if (!content) return;
    content.querySelectorAll("script, iframe, object, embed, .fx-box, .fx-section").forEach((x) => x.remove());
    content.querySelectorAll("*").forEach((x) => [...x.attributes].forEach((a) => {
      if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) x.removeAttribute(a.name);
    }));
    const copy = { html: content.outerHTML, at: Date.now() };
    s[COPIES[path]] = copy;
    store.set({ [COPIES[path]]: copy });
  }

  // Only the current semester is saved, so an older one can't overwrite it.
  const isCurrent = (doc, s) => {
    const pick = doc.querySelector("select#SemId");
    return !pick || pick.value === (s.sem || pick.options[0]?.value);
  };
  function semesterNote(copy) {
    const pick = document.querySelector(".m-content select#SemId");
    if (!pick) return;
    pick.after(el("small", "fx-note", "Changing semester loads it live from Flex. Saved copies and Home keep the current semester."));
    // The copy has no inline handlers, so submit the portal's own form.
    if (copy) pick.onchange = () => pick.form?.submit();
  }

  // Shows a copy inside the current page, so no address or menu link changes.
  function localPages(s) {
    const live = document.querySelector(".m-content");
    if (!live) return;
    let original = null;
    const mark = (path) => document.querySelectorAll(".rx-top nav a").forEach((a) => a.classList.toggle("on", a.pathname === path));
    const show = (path, href) => {
      const copy = s[COPIES[path.split("/").pop()]];
      const node = new DOMParser().parseFromString(copy.html, "text/html").querySelector(".m-content");
      original ||= [...live.childNodes];
      const link = el("a", "fx-live", "Open the live page");
      link.href = href;
      live.replaceChildren(...[...node.childNodes].map((x) => document.importNode(x, true)),
        el("div", "fx-box", `Saved copy from ${new Date(copy.at).toLocaleString()}. `, link));
      if (path.endsWith("StudentMarks")) marks();
      else if (path.endsWith("StudentAttendance")) attendance();
      else transcript(s);
      semesterNote(true);
      mark(path);
      scrollTo(0, 0);
    };
    let shown = null;
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || a.classList.contains("fx-live") || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.getAttribute("href").startsWith("#")) {
        // A course tab inside a copy. Stop it changing the address; Flex still switches the tab.
        if (shown) e.preventDefault();
        return;
      }
      const name = a.pathname.split("/").pop();
      if (a.origin !== location.origin || !s[COPIES[name]] || !a.pathname.includes("/Student/")) return;
      e.preventDefault();
      e.stopPropagation();
      a.closest("dialog")?.close();
      shown = [a.pathname, a.href];
      history.pushState({ fx: shown }, "");
      show(...shown);
    }, true);
    addEventListener("popstate", (e) => {
      if (!e.state && !shown) return;
      shown = e.state?.fx || null;
      if (shown) show(...shown);
      else if (original) { live.replaceChildren(...original); mark(location.pathname); }
    });
    return () => shown && show(...shown);
  }
  let redraw;
  const html = (x) => (typeof x === "string" ? x : x.outerHTML);
  const saveViews = () => store.set({ views: Object.fromEntries(Object.entries(views).map(([code, v]) => [code, {
    marks: v.marks?.map(([name, table]) => [name, html(table)]), att: v.att && html(v.att),
  }])) });

  // Saved data is reused for an hour. "Refresh data" skips the wait.
  async function refresh(s, force) {
    if (!force && s.views && s.page_marks && s.page_att && Date.now() - s.stamp < HOUR) return true;
    const status = document.querySelector(".fx-overview > strong");
    if (status) status.textContent = "Overview (updating…)";
    const results = await Promise.all([["StudentMarks", marks, "marks"], ["StudentAttendance", attendance, "att"]].map(async ([path, read, key]) => {
      const a = document.querySelector(`.m-menu__nav a[href$="/Student/${path}"]`);
      if (!a) return false;
      try {
        const res = await fetch(a.href, { cache: "no-store" });
        if (!res.ok || !res.url.includes(path)) return false;
        const doc = new DOMParser().parseFromString(await res.text(), "text/html");
        const pick = doc.querySelector("select#SemId");
        if (pick) { s.sem = pick.value; store.set({ sem: s.sem }); }
        if (doc.querySelector(key === "marks" ? "table.sum_table" : "table")) keep(s, doc, path);
        const data = read(doc);
        if (!Object.keys(data).length) return false;
        s[key] = data; store.set({ [key]: data });
        if (key === "marks") { s.parts = parts; s.info = info; store.set({ parts, info }); }
        return true;
      } catch { return false; }
    }));
    const ok = results.every(Boolean);
    if (ok) { s.stamp = Date.now(); store.set({ stamp: s.stamp }); saveViews(); }
    document.querySelector(".fx-overview")?.remove();
    dashboard(s);
    redraw?.();
    return ok;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const s = await saved;
    // Reloading a page whose address holds a session value logs you out, so change things in place.
    const button = (label, act) => {
      const b = el("button", "", label);
      b.type = "button";
      b.onclick = () => act(b);
      return b;
    };
    const themeButton = (b) => {
      s.dark = !s.dark;
      root.classList.toggle("fx-dark", s.dark);
      b.textContent = s.dark ? "Light mode" : "Dark mode";
      store.set({ dark: s.dark });
    };
    const lookButton = (b) => {
      s.off = !s.off;
      store.set({ off: s.off });
      b.textContent = s.off ? "Applies on the next page you open" : "Original look";
    };
    const bar = el("div", "fx-switch", button(s.off ? "Turn on Flex Plus" : "Original look", lookButton));
    if (!s.off) bar.prepend(button(s.dark ? "Light mode" : "Dark mode", themeButton));
    document.body.append(bar);
    if (s.off) return;
    MIN_ATT = s.min || 80;
    root.dataset.fxAccent = s.accent || "teal";
    extras(s);

    // Save this page's copy before the tools add anything to it.
    const here = location.pathname.split("/").pop();
    const current = isCurrent(document, s);
    if (current && COPIES[here] && document.querySelector(".m-content table")) keep(s, document, here);
    redraw = localPages(s);
    Object.assign(views, s.views); Object.assign(parts, s.parts); Object.assign(info, s.info);
    const m = marks(), a = attendance(), g = transcript(s);
    if (current && (Object.keys(m).length || Object.keys(a).length)) saveViews();
    semesterNote(false);
    if (current && Object.keys(m).length) {
      Object.entries(m).forEach(([id, line]) => {
        const old = s.marks?.[id];
        if (old && old !== line) document.getElementById(id).querySelector(".fx-box").append(el("div", "fx-new", "Changed since your last visit. Before: " + old));
      });
      store.set({ marks: m, parts, info });
    }
    if (current && Object.keys(a).length) store.set({ att: a });
    if (g !== null) store.set({ cgpa: g });
    dashboard(s);
    if (document.querySelector(".fx-overview")) refresh(s);
  });
})();
