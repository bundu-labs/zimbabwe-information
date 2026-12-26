// Runs on every page: fetches the figures and draws the cards, charts, tables and map.
const NOW_YEAR = new Date().getUTCFullYear();
const SERIES_VAR = {
  wb: "--series-1",
  imf: "--series-2",
  zimstat: "--series-3",
  other: "--series-4",
};
const css = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const dark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

// Each page holds only some sections. Code for a section that isn't on this page writes into
// a detached element instead, so nothing needs to know which page it is on.
const _getById = document.getElementById.bind(document);
const $id = (id) => _getById(id) || document.createElement("div");
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function svgEl(tag, attrs) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
}
const fmtNum = (v, d = 1) =>
  v.toLocaleString("en", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const bigNum = (v) => {
  const a = Math.abs(v);
  return a >= 1e9
    ? fmtNum(v / 1e9, 0) + "bn"
    : a >= 1e6
      ? fmtNum(v / 1e6, 0) + "m"
      : a >= 1e3
        ? fmtNum(v / 1e3, 0) + "k"
        : a >= 1
          ? fmtNum(v, 0)
          : String(+v.toPrecision(1));
};
// Monthly readings sit at year + (month - 0.5) / 12 on a chart's axis; this
// turns such a position back into "April 2024" for screen readers.
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
// "2026-12-24" as "24 December 2026".
const dayText = (d) =>
  `${Number(d.slice(8, 10))} ${MONTH_NAMES[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const yearText = (yr) => {
  const whole = Math.floor(yr);
  if (yr === whole) return String(yr);
  const mo = Math.min(12, Math.max(1, Math.round((yr - whole) * 12 + 0.5)));
  return MONTH_NAMES[mo - 1] + " " + whole;
};
const FMT = {
  pct: (v) => fmtNum(v, Math.abs(v) >= 100 ? 0 : 1) + "%",
  usd_bn: (v) => "US$" + fmtNum(v, 1) + "bn",
  usd_m: (v) => "US$" + fmtNum(v, 0) + "m",
  usd: (v) => "US$" + fmtNum(v, 0),
  count_m: (v) => fmtNum(v, 2) + "m",
  rate: (v) =>
    Math.abs(v) >= 100
      ? fmtNum(v, 0)
      : Math.abs(v) >= 1
        ? fmtNum(v, 2)
        : String(+v.toPrecision(3)),
};
const shortFmt = (format, v) => {
  if (format === "rate") return bigNum(v);
  // Hyperinflation runs to billions of per cent, too long to write out beside an axis.
  if (format === "pct" && Math.abs(v) >= 1e6) return bigNum(v) + "%";
  if (format === "usd_bn") return fmtNum(v, Math.abs(v) < 10 && v % 1 ? 1 : 0);
  if (format === "count_m") return fmtNum(v, v % 1 ? 1 : 0);
  if (format === "usd_m")
    return Math.abs(v) >= 1000 ? fmtNum(v / 1000, 1) + "bn" : fmtNum(v, 0);
  if (format === "usd") return bigNum(v);
  return (
    (Math.abs(v) >= 1000 ? fmtNum(v / 1000, 0) + "k" : fmtNum(v, 0)) +
    (format === "pct" ? "%" : "")
  );
};

/* ── Years shown, turning points, downloads ─────────────────── */
const PARAMS = new URLSearchParams(location.search);
let RANGE = Number(PARAMS.get("from")) || 1980;
let SHOW_EVENTS = PARAMS.get("events") !== "0";
const colorOf = (s) =>
  css(s.colorVar || SERIES_VAR[s.source] || SERIES_VAR.other);
function csvFor(chart) {
  const series = chart.series.filter((s) => s.ok && s.points.length);
  const years = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.year))),
  ].sort((a, b) => a - b);
  const q = (t) => (/[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t);
  const head = [
    "year",
    ...series.map((s) => q(s.name + (s.code ? " (" + s.code + ")" : ""))),
  ];
  const rows = years.map((y) => [
    y,
    ...series.map((s) => {
      const v = valueAt(s, y);
      return v == null ? "" : String(v);
    }),
  ]);
  const lines = [head.join(","), ...rows.map((r) => r.join(","))];
  lines.push(
    "",
    q(
      `# ${chart.title}, ${chart.unit}. Source: ${series.map((s) => s.name).join(", ")}. Downloaded from ${location.origin} on ${new Date().toISOString().slice(0, 10)}.`,
    ),
  );
  return lines.join("\n");
}
function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ── Agreement between sources ─────────────────────────────── */
function valueAt(s, y) {
  const p = s.points.find((q) => q.year === y);
  return p ? p.value : null;
}
function isForecast(s, y) {
  return s.forecastFrom != null && y >= s.forecastFrom;
}
function agreement(chart) {
  const series = chart.series.filter((s) => s.ok);
  if (series.length < 2) return null;
  const years = new Set();
  series.forEach((s) => s.points.forEach((p) => years.add(p.year)));
  const out = new Map();
  [...years].sort().forEach((y) => {
    const dirs = [];
    series.forEach((s) => {
      if (isForecast(s, y)) return;
      const a = valueAt(s, y - 1),
        b = valueAt(s, y);
      if (a == null || b == null) return;
      const d = b - a;
      dirs.push({ s, d: Math.abs(d) < 0.05 ? 0 : Math.sign(d) });
    });
    if (dirs.length < 2) return;
    const same = dirs.every((x) => x.d === dirs[0].d);
    out.set(y, { split: !same, dirs });
  });
  return out;
}
function describeDirs(info) {
  if (!info) return "";
  if (!info.split) {
    const d = info.dirs[0].d;
    return d > 0
      ? "All sources rose this year"
      : d < 0
        ? "All sources fell this year"
        : "All sources were flat";
  }
  return (
    "Sources moved apart: " +
    info.dirs
      .map((x) => x.s.name + (x.d > 0 ? " rose" : x.d < 0 ? " fell" : " flat"))
      .join(", ")
  );
}

/* ── Line chart with crosshair, legend and table ───────────────── */
function renderChart(card, chart) {
  card.textContent = "";
  card.dataset.chart = chart.id;
  const full = chart;
  // Show the years picked at the top of the page, unless the series starts later anyway.
  const allYears = chart.series
    .filter((s) => s.ok)
    .flatMap((s) => s.points.map((p) => p.year));
  const from = allYears.some((y) => y > RANGE) ? RANGE : -Infinity;
  chart = {
    ...chart,
    series: chart.series.map((s) => ({
      ...s,
      points: s.points.filter((p) => p.year >= from),
    })),
  };
  const top = el("div", "chart-top");
  const head = el("div");
  head.appendChild(el("h4", null, chart.title));
  head.appendChild(
    el(
      "div",
      "sub",
      chart.unit +
        (chart.scale === "symlog" || chart.scale === "log"
          ? " · log scale"
          : ""),
    ),
  );
  top.appendChild(head);
  if (!document.documentElement.classList.contains("embed")) {
    const acts = el("div", "chart-acts");
    const csv = el("button", "btn btn-sm", "CSV");
    csv.type = "button";
    csv.setAttribute(
      "aria-label",
      `Download ${chart.title} as CSV, every year`,
    );
    csv.addEventListener("click", () =>
      download(`zimbabwe-${full.id}.csv`, csvFor(full)),
    );
    const emb = el("button", "btn btn-sm", "Embed");
    emb.type = "button";
    emb.setAttribute("aria-expanded", "false");
    emb.setAttribute("aria-label", `Embed ${chart.title} on another site`);
    emb.addEventListener("click", () => {
      const open = card.querySelector(".embed-box");
      if (open) {
        open.remove();
        emb.setAttribute("aria-expanded", "false");
        return;
      }
      const box = el("div", "embed-box");
      const inp = el("input");
      inp.readOnly = true;
      inp.value = `<iframe src="${location.origin}/?embed=${encodeURIComponent(full.id)}&from=${RANGE}" title="${chart.title}, Zimbabwe" width="100%" height="460" style="border:0" loading="lazy"></iframe>`;
      inp.setAttribute("aria-label", "Embed code");
      const copy = el("button", "btn btn-sm", "Copy");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        inp.select();
        try {
          await navigator.clipboard.writeText(inp.value);
          copy.textContent = "Copied";
        } catch {
          document.execCommand && document.execCommand("copy");
          copy.textContent = "Copied";
        }
      });
      box.appendChild(inp);
      box.appendChild(copy);
      top.after(box);
      emb.setAttribute("aria-expanded", "true");
      inp.focus();
      inp.select();
    });
    acts.appendChild(csv);
    acts.appendChild(emb);
    top.appendChild(acts);
  }
  card.appendChild(top);

  const series = chart.series.filter((s) => s.ok && s.points.length);
  const failed = chart.series.filter((s) => !s.ok);
  const agree = chart.compare === false ? null : agreement(chart);

  const legend = el("div", "legend");
  series.forEach((s) => {
    const it = el("span");
    const key = el("i");
    key.style.color = colorOf(s);
    if (s.emphasis) key.style.borderTopWidth = "3px";
    it.appendChild(key);
    it.appendChild(document.createTextNode(s.name));
    legend.appendChild(it);
  });
  if (series.some((s) => s.forecastFrom)) {
    const it = el("span");
    const key = el("i", "dash");
    it.appendChild(key);
    it.appendChild(document.createTextNode("Forecast"));
    legend.appendChild(it);
  }
  if (
    SHOW_EVENTS &&
    DATA &&
    DATA.events &&
    DATA.events.some(
      (e) =>
        chart.series.some((s) => s.points.some((p) => p.year <= e.year)) &&
        chart.series.some((s) => s.points.some((p) => p.year >= e.year)),
    )
  ) {
    const it = el("span");
    it.appendChild(el("i", "ev"));
    it.appendChild(document.createTextNode("Turning point"));
    legend.appendChild(it);
  }
  if (agree && [...agree.values()].some((a) => a.split)) {
    const it = el("span");
    it.appendChild(el("i", "band"));
    it.appendChild(document.createTextNode("Sources moved apart"));
    legend.appendChild(it);
  }
  card.appendChild(legend);

  const plot = el("div", "plot");
  card.appendChild(plot);
  if (!series.length) {
    plot.appendChild(
      el("p", "agree", "No source answered just now. Try again shortly."),
    );
    return;
  }

  const all = series.flatMap((s) => s.points);
  const minYear = Math.min(...all.map((p) => p.year));
  const maxYear = Math.min(Math.max(...all.map((p) => p.year)), NOW_YEAR + 2);
  const isLog = chart.scale === "log";
  const tf =
    chart.scale === "symlog"
      ? (v) => Math.sign(v) * Math.log10(1 + Math.abs(v))
      : isLog
        ? (v) => Math.log10(Math.max(v, 1e-12))
        : (v) => v;
  const vals = all
    .filter((p) => p.year <= maxYear && (!isLog || p.value > 0))
    .map((p) => p.value);
  let lo = Math.min(0, ...vals),
    hi = Math.max(0, ...vals);
  let ticks;
  if (isLog) {
    const a = Math.floor(Math.log10(Math.min(...vals))),
      b = Math.ceil(Math.log10(Math.max(...vals)));
    const stepE = Math.max(1, Math.ceil((b - a) / 6));
    ticks = [];
    for (let e = a; e <= b; e += stepE) ticks.push(Math.pow(10, e));
    if (Math.log10(ticks[ticks.length - 1]) < b) ticks.push(Math.pow(10, b));
    lo = ticks[0];
    hi = ticks[ticks.length - 1];
  } else if (chart.scale === "symlog") {
    ticks = [-100, -10, 0, 10, 100, 1000, 10000].filter(
      (t) => (t >= lo - 1e-9 && t <= hi * 1.0001) || t === 0,
    );
    if (Math.max(...ticks) < hi)
      ticks.push(Math.pow(10, Math.ceil(Math.log10(hi))));
    lo = Math.min(lo, ...ticks);
    hi = Math.max(hi, ...ticks);
  } else {
    const span = hi - lo || 1;
    const raw = span / 4,
      mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    ticks = [];
    for (let t = lo; t <= hi + step / 2; t += step)
      ticks.push(Math.round(t * 1e6) / 1e6);
  }
  const W = Math.max(plot.clientWidth || card.clientWidth - 36, 280),
    H = 230;
  const m = { l: 44, r: 10, t: 8, b: 24 };
  const x = (yr) =>
    m.l + ((yr - minYear) / Math.max(1, maxYear - minYear)) * (W - m.l - m.r);
  const y = (v) =>
    m.t + (1 - (tf(v) - tf(lo)) / (tf(hi) - tf(lo) || 1)) * (H - m.t - m.b);
  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    height: H,
    role: "img",
    tabindex: "0",
    "aria-label": `${chart.title}, ${chart.unit}, ${yearText(minYear)} to ${yearText(maxYear)}, from ${series.map((s) => s.name).join(" and ")}. Use the arrow keys to read each year.`,
  });
  plot.appendChild(svg);
  const colW = (W - m.l - m.r) / Math.max(1, maxYear - minYear);

  // Years where sources split
  if (agree)
    agree.forEach((a, yr) => {
      if (!a.split || yr < minYear || yr > maxYear) return;
      svg.appendChild(
        svgEl("rect", {
          x: x(yr) - colW / 2,
          y: m.t,
          width: colW,
          height: H - m.t - m.b,
          fill: "var(--split-band)",
        }),
      );
    });
  // Grid and y axis
  const ax = svgEl("g", { class: "axis" });
  ticks.forEach((t) => {
    const yy = y(t);
    svg.appendChild(
      svgEl("line", {
        x1: m.l,
        x2: W - m.r,
        y1: yy,
        y2: yy,
        class: t === 0 ? "zero-line" : "grid-line",
      }),
    );
    const lab = svgEl("text", {
      x: m.l - 8,
      y: yy + 4,
      "text-anchor": "end",
    });
    lab.textContent = shortFmt(chart.format, t);
    ax.appendChild(lab);
  });
  const span = maxYear - minYear;
  const every =
    [1, 2, 5, 10, 20].find(
      (k) => span / k <= Math.max(3, Math.floor((W - m.l - m.r) / 52)),
    ) || 20;
  for (let yr = minYear; yr <= maxYear; yr++) {
    if (yr % every && yr !== maxYear) continue;
    if (yr !== maxYear && maxYear - yr < Math.max(2, every / 2)) continue;
    const lab = svgEl("text", {
      x: x(yr),
      y: H - 6,
      "text-anchor": "middle",
    });
    lab.textContent = String(yr);
    ax.appendChild(lab);
  }
  svg.appendChild(ax);

  // Turning points: a dotted line and a short label, explained under How we got here
  const evs =
    SHOW_EVENTS && DATA && DATA.events
      ? DATA.events.filter((e) => e.year >= minYear && e.year <= maxYear)
      : [];
  let lastLab = -1e9;
  evs.forEach((e) => {
    const ex = x(e.year);
    svg.appendChild(
      svgEl("line", {
        x1: ex,
        x2: ex,
        y1: m.t,
        y2: H - m.b,
        class: "ev-line",
      }),
    );
    if (ex - lastLab > 34) {
      const t = svgEl("text", { x: ex + 3, y: m.t + 9, class: "ev-lab" });
      t.textContent = e.short;
      svg.appendChild(t);
      lastLab = ex;
    }
  });

  // Lines: actual solid, forecast dashed, end dot on the latest actual value
  series.forEach((s) => {
    const color = colorOf(s);
    const pts = s.points.filter(
      (p) => p.year >= minYear && p.year <= maxYear && (!isLog || p.value > 0),
    );
    const act = pts.filter((p) => !isForecast(s, p.year));
    const fc = pts.filter((p) => isForecast(s, p.year));
    const path = (arr) =>
      arr
        .map((p) => `${x(p.year).toFixed(1)},${y(p.value).toFixed(1)}`)
        .join(" ");
    // Break the line where a year is missing, so gaps in the record stay visible.
    const runs = [];
    act.forEach((p, i) => {
      if (!i || p.year - act[i - 1].year > 1) runs.push([]);
      runs[runs.length - 1].push(p);
    });
    runs.forEach((run) => {
      if (run.length === 1)
        svg.appendChild(
          svgEl("circle", {
            cx: x(run[0].year),
            cy: y(run[0].value),
            r: 2.5,
            fill: color,
          }),
        );
    });
    runs
      .filter((r) => r.length > 1)
      .forEach((run) =>
        svg.appendChild(
          svgEl("polyline", {
            points: path(run),
            fill: "none",
            stroke: color,
            "stroke-width": s.emphasis ? 3 : 2,
            "stroke-linejoin": "round",
            "stroke-linecap": "round",
          }),
        ),
      );
    if (fc.length) {
      const join = act.length ? [act[act.length - 1], ...fc] : fc;
      svg.appendChild(
        svgEl("polyline", {
          points: path(join),
          fill: "none",
          stroke: color,
          "stroke-width": 2,
          "stroke-dasharray": "5 4",
          "stroke-linecap": "round",
        }),
      );
    }
    const last = act[act.length - 1];
    if (last)
      svg.appendChild(
        svgEl("circle", {
          cx: x(last.year),
          cy: y(last.value),
          r: 4,
          fill: color,
          stroke: "var(--card)",
          "stroke-width": 2,
        }),
      );
  });

  // Crosshair and tooltip
  const cross = svgEl("line", {
    y1: m.t,
    y2: H - m.b,
    stroke: "var(--muted-foreground)",
    "stroke-width": 1,
    opacity: 0,
  });
  svg.appendChild(cross);
  const dots = series.map((s) => {
    const c = svgEl("circle", {
      r: 4,
      fill: colorOf(s),
      stroke: "var(--card)",
      "stroke-width": 2,
      opacity: 0,
    });
    svg.appendChild(c);
    return c;
  });
  const tip = el("div", "tip");
  tip.setAttribute("role", "status");
  plot.appendChild(tip);
  let cur = null;
  function show(yr) {
    yr = Math.max(minYear, Math.min(maxYear, yr));
    cur = yr;
    const cx = x(yr);
    cross.setAttribute("x1", cx);
    cross.setAttribute("x2", cx);
    cross.setAttribute("opacity", 0.6);
    tip.textContent = "";
    tip.appendChild(el("div", "yr", String(yr)));
    series.forEach((s, i) => {
      const v = valueAt(s, yr);
      const row = el("div", "row");
      const key = el("i");
      key.style.borderColor = colorOf(s);
      if (isForecast(s, yr)) key.style.borderTopStyle = "dashed";
      row.appendChild(key);
      row.appendChild(
        el("b", null, v == null ? "No figure" : FMT[chart.format](v)),
      );
      row.appendChild(
        el(
          "span",
          null,
          s.name + (isForecast(s, yr) && v != null ? " forecast" : ""),
        ),
      );
      tip.appendChild(row);
      if (v == null) dots[i].setAttribute("opacity", 0);
      else {
        dots[i].setAttribute("cx", cx);
        dots[i].setAttribute("cy", y(v));
        dots[i].setAttribute("opacity", 1);
      }
    });
    const a = agree && agree.get(yr);
    if (a) tip.appendChild(el("div", "st", describeDirs(a)));
    const ev = evs.find((e) => e.year === yr);
    if (ev) tip.appendChild(el("div", "st", ev.date + ": " + ev.title));
    const tw = 190,
      left = cx + 14 + tw > W ? cx - tw - 14 : cx + 14;
    tip.style.left = Math.max(0, left) + "px";
    tip.classList.add("on");
  }
  function hide() {
    cur = null;
    tip.classList.remove("on");
    cross.setAttribute("opacity", 0);
    dots.forEach((d) => d.setAttribute("opacity", 0));
  }
  const hit = svgEl("rect", {
    x: m.l - colW / 2,
    y: 0,
    width: W - m.l - m.r + colW,
    height: H,
    fill: "transparent",
  });
  svg.appendChild(hit);
  hit.addEventListener("pointermove", (e) => {
    const r = svg.getBoundingClientRect();
    const px = (e.clientX - r.left) * (W / r.width);
    show(
      Math.round(
        minYear + ((px - m.l) / (W - m.l - m.r)) * (maxYear - minYear),
      ),
    );
  });
  hit.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () =>
    show(cur ?? Math.min(maxYear, NOW_YEAR - 1)),
  );
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      show((cur ?? maxYear) - 1);
      e.preventDefault();
    }
    if (e.key === "ArrowRight") {
      show((cur ?? minYear) + 1);
      e.preventDefault();
    }
    if (e.key === "Escape") hide();
  });

  // What the comparison says
  const sum = el("p", "agree");
  if (agree && agree.size) {
    const splits = [...agree.entries()]
      .filter(([, a]) => a.split)
      .map(([yr]) => yr);
    const n = agree.size;
    const b = el("b", null, `${n - splits.length} of ${n} years`);
    sum.appendChild(
      document.createTextNode("The sources moved the same way in "),
    );
    sum.appendChild(b);
    sum.appendChild(
      document.createTextNode(
        splits.length
          ? `. They moved apart in ${splits.join(", ")}.`
          : ", with no year where they split.",
      ),
    );
    let gap = null;
    for (let yr = minYear; yr <= Math.min(maxYear, NOW_YEAR - 1); yr++) {
      const vs = series
        .map((s) => ({ s, v: valueAt(s, yr) }))
        .filter((o) => o.v != null && !isForecast(o.s, yr));
      if (vs.length < 2) continue;
      const hiV = vs.reduce((a, o) => (o.v > a.v ? o : a)),
        loV = vs.reduce((a, o) => (o.v < a.v ? o : a));
      const g = hiV.v - loV.v;
      if (!gap || g > gap.g) gap = { yr, g, hiV, loV };
    }
    if (gap && gap.g > 0.5)
      sum.appendChild(
        document.createTextNode(
          ` The widest gap is ${gap.yr}: ${gap.hiV.s.name} ${FMT[chart.format](gap.hiV.v)} against ${gap.loV.s.name} ${FMT[chart.format](gap.loV.v)}.`,
        ),
      );
  } else if (chart.summary) {
    sum.textContent = chart.summary;
  } else if (series.length === 1) {
    sum.textContent = `Only ${series[0].name} publishes this series openly, so there's nothing to compare it with yet.`;
  } else if (chart.compare !== false) {
    sum.textContent =
      "The sources cover different years, so there are no shared years to compare yet.";
  }
  card.appendChild(sum);
  if (chart.note) card.appendChild(el("div", "note", chart.note));
  if (failed.length)
    card.appendChild(
      el(
        "div",
        "note",
        failed.map((s) => `${s.name} didn't answer just now.`).join(" "),
      ),
    );

  // Table view
  const det = el("details", "table");
  det.appendChild(el("summary", null, "Show table"));
  const wrap = el("div", "tbl-wrap");
  const t = el("table");
  const thead = el("thead"),
    tr = el("tr");
  tr.appendChild(el("th", null, "Year"));
  series.forEach((s) => tr.appendChild(el("th", null, s.name)));
  if (agree) tr.appendChild(el("th", null, "Direction"));
  thead.appendChild(tr);
  t.appendChild(thead);
  const tb = el("tbody");
  for (let yr = maxYear; yr >= minYear; yr--) {
    const row = el("tr");
    row.appendChild(el("td", null, String(yr)));
    series.forEach((s) => {
      const v = valueAt(s, yr);
      row.appendChild(
        el(
          "td",
          null,
          v == null
            ? "–"
            : FMT[chart.format](v) + (isForecast(s, yr) ? " (forecast)" : ""),
        ),
      );
    });
    if (agree) {
      const a = agree.get(yr);
      row.appendChild(
        el("td", null, a ? (a.split ? "Moved apart" : "Same way") : "–"),
      );
    }
    tb.appendChild(row);
  }
  t.appendChild(tb);
  wrap.appendChild(t);
  det.appendChild(wrap);
  card.appendChild(det);
}

/* ── Overview tiles, exchange rates, other perspectives, sources ─── */
function tile(label, sub, value, foot, extra) {
  const c = el("div", "card tile");
  c.appendChild(el("div", "label", label));
  if (sub) c.appendChild(el("div", "sub", sub));
  c.appendChild(el("div", "value", value));
  if (foot) c.appendChild(el("div", "foot", foot));
  if (extra) c.appendChild(extra);
  return c;
}
function latest(series, actualOnly = true) {
  const pts = series.points.filter(
    (p) => !actualOnly || !isForecast(series, p.year),
  );
  return pts[pts.length - 1] || null;
}
function link(href, text) {
  const a = el("a", null, text);
  a.href = href;
  return a;
}

let DATA = null;
let resizeTimer = null;
const GROUP_BOX = {
  compare: "charts",
  flows: "flowCharts",
  fxhist: "fxHist",
};
function renderCharts() {
  if (document.documentElement.classList.contains("embed"))
    return renderEmbed();
  Object.values(GROUP_BOX).forEach((id) => {
    $id(id).textContent = "";
  });
  DATA.charts.forEach((c) => {
    const box = $id(GROUP_BOX[c.group] || "charts");
    const card = el("div", "card chart-card");
    box.appendChild(card);
    renderChart(card, c);
  });
  renderRegion();
  renderTrade();
  renderTopics();
  Object.values(GROUP_BOX).forEach((id) => tabify(_getById(id)));
}

/* ── Tabs: a long run of charts becomes one chart at a time ────── */
const TAB_AT = 4;
const tabChoice = {};
function tabify(box) {
  if (!box) return;
  const prev = box.previousElementSibling;
  if (prev && prev.classList.contains("tabs")) prev.remove();
  const cards = [...box.children].filter((c) =>
    c.classList.contains("chart-card"),
  );
  if (cards.length <= TAB_AT) return;
  const list = el("div", "tabs");
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Charts");
  const pick = Math.min(tabChoice[box.id] || 0, cards.length - 1);
  const tabs = cards.map((card, i) => {
    const h = card.querySelector("h4");
    const t = el("button", null, h ? h.textContent : "Chart " + (i + 1));
    t.type = "button";
    t.id = `${box.id}-tab-${i}`;
    t.setAttribute("role", "tab");
    card.id = `${box.id}-panel-${i}`;
    card.setAttribute("role", "tabpanel");
    card.setAttribute("aria-labelledby", t.id);
    t.setAttribute("aria-controls", card.id);
    list.appendChild(t);
    return t;
  });
  const select = (i, focus) => {
    tabChoice[box.id] = i;
    tabs.forEach((t, j) => {
      t.setAttribute("aria-selected", String(i === j));
      t.tabIndex = i === j ? 0 : -1;
      cards[j].hidden = i !== j;
    });
    if (focus) tabs[i].focus();
    // A chart drawn while hidden has no width; draw the shown one again at its size.
    const chart = allCharts().find((c) => c.id === cards[i].dataset.chart);
    if (chart && cards[i].dataset.drawnHidden) {
      delete cards[i].dataset.drawnHidden;
      renderChart(cards[i], chart);
    }
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(i));
    t.addEventListener("keydown", (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) select((i + k + tabs.length) % tabs.length, true);
      else if (e.key === "Home") select(0, true);
      else if (e.key === "End") select(tabs.length - 1, true);
      else return;
      e.preventDefault();
    });
  });
  box.before(list);
  select(pick);
}

/* ── Topics: each series' latest value, then one chart at a time ── */
// How each kind of value is shown: divide by div for the chart, label with fmt.
const UNIT_FMT = {
  kg: { div: 1000, fmt: (v) => fmtNum(v, 1) + " t" },
  t: {
    div: 1000,
    fmt: (v) =>
      v >= 1000
        ? fmtNum(v / 1000, 2) + "m t"
        : fmtNum(v, v < 100 ? 1 : 0) + "k t",
  },
  kt: { div: 1000, fmt: (v) => fmtNum(v, 2) + "m t" },
  carats: { div: 1e6, fmt: (v) => fmtNum(v, 2) + "m ct" },
  pct: { div: 1, fmt: (v) => fmtNum(v, 1) + "%" },
  m: { div: 1, fmt: (v) => fmtNum(v, 2) + " m" },
  usd: { div: 1, fmt: (v) => "US$" + fmtNum(v, 2) },
  zwg: { div: 1, fmt: (v) => "ZiG " + fmtNum(v, 2) },
  zwgk: { div: 1e6, fmt: (v) => "ZiG " + fmtNum(v, 1) + "bn" },
  usd_bn: { div: 1, fmt: (v) => "US$" + fmtNum(v, 2) + "bn" },
  count_m: { div: 1, fmt: (v) => fmtNum(v, 2) + "m" },
  num: { div: 1, fmt: (v) => fmtNum(v, 2) },
};
const unitOf = (x) => UNIT_FMT[x.fmt] || UNIT_FMT.num;
const topicPick = {};
function renderTopics() {
  document.querySelectorAll("section[data-topic]").forEach(renderTopic);
}
function renderTopic(sec) {
  const id = sec.dataset.topic;
  const m = DATA && DATA.topics && DATA.topics[id];
  const part = (n) => sec.querySelector(`[data-part="${n}"]`);
  const tiles = part("tiles"),
    pills = part("pills"),
    box = part("chart"),
    note = part("note");
  [tiles, pills, box, note].forEach((e) => (e.textContent = ""));
  if (!m || !m.ok) {
    tiles.appendChild(
      el("p", "sub", "These figures haven't loaded yet. Try again shortly."),
    );
    return;
  }
  const srcName = (sid) =>
    (m.sources.find((s) => s.id === sid) || {}).name || sid;
  const series = m.series.filter((x) => x.points.length);
  const step = (x) => (x.frequency === "annual" ? "year" : "reading");
  series.forEach((x) => {
    const u = unitOf(x);
    const ch = x.latest.change_pct;
    tiles.appendChild(
      tile(
        x.title,
        x.latest.period,
        u.fmt(x.latest.value / u.div),
        (ch == null
          ? ""
          : `${ch >= 0 ? "Up" : "Down"} ${fmtNum(Math.abs(ch), 0)}% on the ${step(x)} before. `) +
          "Source: " +
          srcName(x.latest.source || x.points[x.points.length - 1].source) +
          ".",
      ),
    );
  });
  if (!topicPick[id] || !series.some((x) => x.id === topicPick[id]))
    topicPick[id] = series[0].id;
  series.forEach((x) => {
    const b = el("button", "pill", x.title);
    b.type = "button";
    b.setAttribute("aria-pressed", String(x.id === topicPick[id]));
    b.addEventListener("click", () => {
      topicPick[id] = x.id;
      renderTopic(sec);
    });
    pills.appendChild(b);
  });
  const x = series.find((s) => s.id === topicPick[id]);
  const u = unitOf(x);
  const last = x.latest;
  const card = el("div", "card chart-card");
  box.appendChild(card);
  // Monthly and daily values sit at their place within the year on the time axis.
  const when = (p) =>
    p.period.length === 4
      ? p.year
      : p.period.length === 7
        ? p.year + (Number(p.period.slice(5, 7)) - 0.5) / 12
        : p.year + (Date.parse(p.period) - Date.UTC(p.year, 0, 1)) / 31536e6;
  renderChart(card, {
    id: "topic-" + x.id,
    title: x.title,
    unit: x.unit + ", " + srcName(x.points[0].source).split(",")[0],
    format: x.fmt === "pct" ? "pct" : "rate",
    compare: false,
    summary: `${x.title}: ${u.fmt(last.value / u.div)} in ${last.period}${last.change_pct == null ? "" : `, ${last.change_pct >= 0 ? "up" : "down"} ${fmtNum(Math.abs(last.change_pct), 0)}% on the ${step(x)} before`}.`,
    series: [
      {
        source: x.points[0].source,
        name: x.title,
        ok: true,
        points: x.points.map((p) => ({
          year: when(p),
          value: p.value / u.div,
        })),
        // The IMF's figures for years to come are forecasts, drawn dashed.
        forecastFrom: (x.points.find((p) => p.forecast) || {}).year ?? null,
        colorVar: "--series-1",
        emphasis: true,
      },
    ],
    note: null,
  });
  note.appendChild(
    document.createTextNode(
      (m.note ? m.note + " " : "") +
        "Sources: " +
        m.sources.map((s) => s.name + " (" + s.licence + ")").join("; ") +
        ".",
    ),
  );
}

/* ── Trade partners: IMF International Trade in Goods by partner ── */
let tradeCode = null;
function renderTrade() {
  const t = DATA && DATA.trade;
  const top = $id("tradeTop");
  const pills = $id("tradePills");
  const box = $id("tradeChart");
  const note = $id("tradeNote");
  if (!top) return;
  top.textContent = "";
  pills.textContent = "";
  box.textContent = "";
  if (!t || !t.ok) {
    top.appendChild(
      el("p", "sub", "Trade figures haven't loaded yet. Try again shortly."),
    );
    return;
  }
  const bn = (v) => (v == null ? "n/a" : FMT.usd_bn(v / 1e9));
  const tbl = el("table");
  const cap = el(
    "caption",
    null,
    `Top ten partners in ${t.year}, by exports plus imports (US$)`,
  );
  tbl.appendChild(cap);
  const head = el("tr");
  ["", "Partner", "Exports to", "Imports from", "Balance"].forEach((h) => {
    const th = el("th", null, h);
    th.scope = "col";
    head.appendChild(th);
  });
  const thead = el("thead");
  thead.appendChild(head);
  tbl.appendChild(thead);
  const tb = el("tbody");
  t.top.forEach((r) => {
    const tr = el("tr");
    tr.appendChild(el("td", null, String(r.rank)));
    const name = el("th", null, r.partner_name);
    name.scope = "row";
    tr.appendChild(name);
    tr.appendChild(el("td", "num", bn(r.exports_usd)));
    tr.appendChild(el("td", "num", bn(r.imports_usd)));
    tr.appendChild(
      el(
        "td",
        "num",
        (r.balance_usd >= 0 ? "+" : "−") + bn(Math.abs(r.balance_usd)),
      ),
    );
    tb.appendChild(tr);
  });
  tbl.appendChild(tb);
  const wrap = el("div", "tbl-wrap");
  wrap.appendChild(tbl);
  top.appendChild(wrap);

  if (!tradeCode || !t.partners.some((p) => p.code === tradeCode))
    tradeCode = t.partners[0].code;
  t.partners.forEach((p) => {
    const b = el("button", "pill", p.name);
    b.type = "button";
    b.setAttribute("aria-pressed", String(p.code === tradeCode));
    b.addEventListener("click", () => {
      tradeCode = p.code;
      renderTrade();
    });
    pills.appendChild(b);
  });
  const p = t.partners.find((x) => x.code === tradeCode);
  const pts = (k) =>
    p.points
      .filter((x) => x[k] != null)
      .map((x) => ({ year: x.year, value: x[k] / 1e6 }));
  const last = p.points[p.points.length - 1];
  const card = el("div", "card chart-card");
  box.appendChild(card);
  renderChart(card, {
    id: "trade-" + p.code,
    title: `Zimbabwe's trade with ${p.name}`,
    unit: "US$ millions a year, IMF",
    format: "usd_m",
    compare: false,
    summary: last
      ? `In ${last.year} Zimbabwe sold ${FMT.usd_m((last.exports || 0) / 1e6)} of goods to ${p.name} and bought ${FMT.usd_m((last.imports || 0) / 1e6)}, ${last.balance >= 0 ? "a surplus" : "a deficit"} of ${FMT.usd_m(Math.abs(last.balance || 0) / 1e6)}.`
      : null,
    series: [
      {
        source: "exp",
        name: "Exports to " + p.name,
        ok: true,
        points: pts("exports"),
        colorVar: "--series-1",
        emphasis: true,
      },
      {
        source: "imp",
        name: "Imports from " + p.name,
        ok: true,
        points: pts("imports"),
        colorVar: "--series-2",
      },
      {
        source: "bal",
        name: "Balance",
        ok: true,
        points: pts("balance"),
        colorVar: "--series-3",
      },
    ],
    note: null,
  });
  note.textContent = "";
  note.appendChild(
    document.createTextNode(
      "Source: " +
        (t.source ? t.source.name : "IMF") +
        ". Exports are valued free on board and imports including freight and insurance. Many figures are worked out from what the partner country reported. As of " +
        (t.retrievedAt ? t.retrievedAt.slice(0, 10) : "today") +
        ". ",
    ),
  );
  if (t.source) note.appendChild(link(t.source.url, "Data and licence"));
}

/* ── Neighbours: one World Bank measure, five countries ─────────── */
const REGION_VARS = {
  ZWE: "--foreground",
  ZAF: "--series-1",
  ZMB: "--series-2",
  BWA: "--series-3",
  MOZ: "--series-4",
};
let regionId = "gdp_growth";
function regionChart(r) {
  const series = r.countries.map((c) => ({
    source: c.iso,
    name: c.name,
    ok: true,
    points: c.points,
    colorVar: REGION_VARS[c.iso],
    emphasis: c.iso === "ZWE",
    code: r.code,
  }));
  // Rank Zimbabwe in the latest year that every country has a figure for.
  let summary = null;
  const years = series.map((s) =>
    s.points.length ? s.points[s.points.length - 1].year : 0,
  );
  const yr = Math.min(...years);
  if (yr > 0) {
    const vals = series
      .map((s) => ({ s, v: valueAt(s, yr) }))
      .filter((o) => o.v != null)
      .sort((a, b) => b.v - a.v);
    const i = vals.findIndex((o) => o.s.source === "ZWE");
    if (i >= 0 && vals.length > 1)
      summary = `In ${yr}, the latest year with figures for all five, Zimbabwe's ${r.title.replace(/^(?!GDP)./, (c) => c.toLowerCase())} was ${FMT[r.format](vals[i].v)}, ${["the highest", "second highest", "third highest", "fourth highest", "the lowest"][i] || "ranked " + (i + 1)} of the five. ${vals[0].s.source === "ZWE" ? vals[1].s.name + " came next" : vals[0].s.name + " was highest"} at ${FMT[r.format](vals[i === 0 ? 1 : 0].v)}.`;
  }
  return {
    id: "region-" + r.id,
    title: r.title + ": Zimbabwe and neighbours",
    unit: r.unit + ", World Bank",
    format: r.format,
    scale: r.scale,
    compare: false,
    summary,
    series,
    note: r.ok
      ? null
      : "The World Bank didn't answer just now. Try again shortly.",
  };
}
function renderRegion() {
  const pills = $id("regionPills");
  const box = $id("regionChart");
  if (!DATA.region) return;
  pills.textContent = "";
  DATA.region.forEach((r) => {
    const b = el("button", "pill", r.title);
    b.type = "button";
    b.setAttribute("aria-pressed", String(r.id === regionId));
    b.addEventListener("click", () => {
      regionId = r.id;
      renderRegion();
    });
    pills.appendChild(b);
  });
  box.textContent = "";
  const r = DATA.region.find((x) => x.id === regionId) || DATA.region[0];
  const card = el("div", "card chart-card");
  box.appendChild(card);
  renderChart(card, regionChart(r));
}

/* ── One chart on its own, for other sites to embed ─────────────── */
function allCharts() {
  return [...DATA.charts, ...(DATA.region || []).map(regionChart)];
}
function renderEmbed() {
  const box = $id("embedBox");
  box.textContent = "";
  const c = allCharts().find((x) => x.id === PARAMS.get("embed"));
  const card = el("div", "card chart-card");
  box.appendChild(card);
  if (!c) {
    card.appendChild(el("p", "agree", "This chart isn't available."));
    return;
  }
  renderChart(card, c);
  const by = el("p", "agree");
  by.appendChild(document.createTextNode("Zim Economy: "));
  const a = link(
    location.origin +
      "/#" +
      (c.id.startsWith("region-") ? "region" : c.group || "compare"),
    location.host,
  );
  a.target = "_blank";
  a.rel = "noopener";
  by.appendChild(a);
  card.appendChild(by);
}

/* ── How we got here ──────────────────────────────────────── */
function renderEvents(events) {
  const ol = $id("events");
  ol.textContent = "";
  events.forEach((e) => {
    const li = el("li");
    li.appendChild(el("div", "yr", String(e.year)));
    const body = el("div");
    const p = el("p");
    const b = el("b", null, e.title + ". ");
    p.appendChild(b);
    p.appendChild(document.createTextNode(e.text));
    body.appendChild(p);
    const src = el("div", "src");
    src.appendChild(document.createTextNode(e.date + ". Source: "));
    src.appendChild(link(e.url, e.source));
    body.appendChild(src);
    li.appendChild(body);
    ol.appendChild(li);
  });
}

function renderData(d) {
  DATA = d;
  $id("fetched").textContent =
    "Figures fetched " +
    new Date(d.fetchedAt).toLocaleString() +
    ". Sources update at most daily.";
  const byId = Object.fromEntries(d.charts.map((c) => [c.id, c]));
  const pick = (id, src) =>
    byId[id] && byId[id].series.find((s) => s.source === src && s.ok);

  const tiles = $id("tiles");
  tiles.textContent = "";
  const z = d.zimstatCpi;
  tiles.appendChild(
    tile(
      "Inflation",
      `ZIMSTAT, ${z.month}, year on year`,
      fmtNum(z.zwg.yoy) + "%",
      `Prices in ZiG (ZWG). Prices in US dollars rose ${fmtNum(z.usd.yoy)}%.`,
    ),
  );
  const wbG = pick("gdp_growth", "wb"),
    imfG = pick("gdp_growth", "imf");
  if (wbG) {
    const l = latest(wbG);
    const i = imfG && valueAt(imfG, l.year);
    tiles.appendChild(
      tile(
        "GDP growth",
        `World Bank, ${l.year}`,
        FMT.pct(l.value),
        i != null ? `The IMF puts ${l.year} at ${FMT.pct(i)}.` : null,
      ),
    );
  }
  const wbY = pick("gdp_usd", "wb");
  if (wbY) {
    const l = latest(wbY);
    tiles.appendChild(
      tile(
        "Size of the economy",
        `World Bank, ${l.year}`,
        FMT.usd_bn(l.value),
        "GDP in current US dollars.",
      ),
    );
  }
  if (d.fx.ok)
    tiles.appendChild(
      tile(
        "ZiG per US dollar",
        "Reserve Bank official rate",
        fmtNum(d.fx.perUsd.ZWG, 2),
        "Rate for " + dayText(d.fx.date) + ".",
      ),
    );

  renderCharts();
  renderEvents(d.events || []);

  // Tourism and money flows: the latest figure of each, with its year
  const flowTiles = $id("flowTiles");
  flowTiles.textContent = "";
  const t = d.tourismLatest;
  if (t) {
    const tf = el("div", "foot");
    tf.appendChild(
      document.createTextNode(
        `${t.quarter} arrivals were up ${fmtNum(t.yoy)}% on a year earlier. `,
      ),
    );
    tf.appendChild(link(t.url, "ZIMSTAT release"));
    flowTiles.appendChild(
      tile(
        "Tourist arrivals",
        `ZIMSTAT, ${t.lastYear.year}`,
        fmtNum(t.lastYear.arrivals / 1e6, 2) + "m",
        `Up ${fmtNum(t.lastYear.yoy)}% on ${t.lastYear.year - 1}.`,
        tf,
      ),
    );
  }
  const rem = pick("remittances", "wb");
  if (rem) {
    const l = latest(rem);
    flowTiles.appendChild(
      tile(
        "Money sent home",
        `World Bank, ${l.year}`,
        FMT.usd_bn(l.value),
        "Personal remittances received from Zimbabweans abroad.",
      ),
    );
  }
  const fdi = pick("fdi", "wb");
  if (fdi) {
    const l = latest(fdi);
    const prev = valueAt(fdi, l.year - 1);
    flowTiles.appendChild(
      tile(
        "Foreign direct investment",
        `World Bank, ${l.year}`,
        FMT.usd_m(l.value),
        prev != null ? `Against ${FMT.usd_m(prev)} in ${l.year - 1}.` : null,
      ),
    );
  }

  const fx = $id("fxTiles");
  fx.textContent = "";
  if (d.fx.ok) {
    const when = "Reserve Bank rate for " + dayText(d.fx.date) + ".";
    [
      ["ZWG", "Zimbabwe Gold (ZWG)", "official rate, per US$1"],
      ["ZAR", "South African rand (ZAR)", "per US$1"],
      ["BWP", "Botswana pula (BWP)", "per US$1"],
      ["ZMW", "Zambian kwacha (ZMW)", "per US$1"],
      ["MZN", "Mozambican metical (MZN)", "per US$1"],
      ["CNY", "Chinese yuan (CNY)", "per US$1"],
      ["EUR", "Euro (EUR)", "per US$1"],
      ["GBP", "British pound (GBP)", "per US$1"],
    ].forEach(([code, name, sub]) => {
      const v = d.fx.perUsd[code];
      if (v != null)
        fx.appendChild(tile(name, sub, fmtNum(v, v < 2 ? 4 : 2), when));
    });
  } else
    fx.appendChild(
      el(
        "p",
        "agree",
        "Exchange rates couldn't be loaded just now. Try again shortly.",
      ),
    );

  const others = $id("others");
  others.textContent = "";
  const zUsd = el("div", "foot");
  zUsd.appendChild(
    document.createTextNode(
      `ZiG index ${fmtNum(z.zwg.index, 2)} (${z.zwg.base}), up ${fmtNum(z.zwg.mom)}% on the month. `,
    ),
  );
  zUsd.appendChild(link(z.zwg.url, "ZIMSTAT release"));
  const w = d.zimstatWatch || {};
  if (w.cpi && w.cpi.ok && w.cpi.newer) {
    zUsd.appendChild(document.createElement("br"));
    zUsd.appendChild(
      document.createTextNode(`ZIMSTAT has since published ${w.cpi.latest}: `),
    );
    zUsd.appendChild(link(w.cpi.url, "read the new release"));
    zUsd.appendChild(
      document.createTextNode(". The figures here will be updated."),
    );
  }
  others.appendChild(
    tile(
      "ZIMSTAT monthly inflation",
      `${z.month}, released ${new Date(z.released).toLocaleDateString()}`,
      `${fmtNum(z.zwg.yoy)}% · ${fmtNum(z.usd.yoy)}%`,
      "Year on year, for prices in ZiG and in US dollars.",
      zUsd,
    ),
  );
  const imfI = pick("inflation", "imf");
  if (imfI) {
    const f = valueAt(imfI, NOW_YEAR);
    if (f != null)
      others.appendChild(
        tile(
          "Does the IMF agree?",
          `IMF forecast for ${NOW_YEAR}`,
          FMT.pct(f),
          `ZIMSTAT's latest monthly figure is ${fmtNum(z.zwg.yoy)}%. The two measure differently: the IMF gives a yearly average, ZIMSTAT a single month against the same month last year.`,
        ),
      );
  }
  const cf = d.chinaFinance;
  const cfx = el("div", "foot");
  cfx.appendChild(
    document.createTextNode(`${cf.loanShare}% loans. Largest: ${cf.largest}. `),
  );
  cfx.appendChild(link(cf.url, cf.source));
  others.appendChild(
    tile(
      "Chinese development finance",
      `${cf.period}, ${cf.prices}`,
      `US$${fmtNum(cf.totalUsdBn)}bn`,
      `${cf.projects} projects. ${cf.lenders.map((l) => l.name + " " + l.amount).join(", ")}.`,
      cfx,
    ),
  );

  const list = $id("srcList");
  list.textContent = "";
  const add = (status, name, href, text) => {
    const li = el("li");
    const b = el("span", "badge st", status);
    if (status === "Unavailable") b.classList.add("badge-warning");
    li.appendChild(b);
    const body = el("div");
    const strong = el("b");
    strong.appendChild(href ? link(href, name) : document.createTextNode(name));
    body.appendChild(strong);
    body.appendChild(el("p", null, text));
    li.appendChild(body);
    list.appendChild(li);
  };
  const wbOk = d.charts.some((c) =>
    c.series.some((s) => s.source === "wb" && s.ok),
  );
  const imfOk = d.charts.some((c) =>
    c.series.some((s) => s.source === "imf" && s.ok),
  );
  add(
    wbOk ? "Live" : "Unavailable",
    "World Bank Open Data",
    d.sources.wb.url,
    "Annual World Development Indicators, read live and cached for six hours. The 2017 jump in its GDP series comes from how that year is recorded.",
  );
  add(
    imfOk ? "Live" : "Unavailable",
    "IMF DataMapper",
    d.sources.imf.url,
    "World Economic Outlook series, read live. Years from " +
      NOW_YEAR +
      " on are forecasts and are drawn dashed.",
  );
  add(
    d.fx.ok ? "Live" : "Unavailable",
    "Reserve Bank of Zimbabwe, exchange rates",
    "https://www.rbz.co.zw/index.php/research/markets/exchange-rates",
    "The official rate of each working day since the ZiG began in April 2024, read every hour from the Bank's daily rates file. The monthly interest rate and money supply tables come from the Bank too.",
  );
  add(
    "Live",
    "mukoko weather",
    "https://weather.mukoko.com",
    "Current weather for each provincial capital from Nyuchi's own weather service, refreshed every 15 minutes. Its forecasts blend nine global models (ECMWF, NOAA, DWD, UK Met Office and others) via Open-Meteo.",
  );
  add(
    "Live",
    "Nyuchi Maps",
    "https://maps.nyuchi.com",
    "Basemap tiles, built from OpenStreetMap.",
  );
  const watchLine = (k, label, shown) => {
    const x = w[k];
    if (!x) return "";
    if (!x.ok) return ` We couldn't check ZIMSTAT's ${label} page just now.`;
    return x.newer
      ? ` ZIMSTAT's ${label} page lists ${x.latest}, newer than the ${shown} shown here; an update is due.`
      : ` Checked against ZIMSTAT's ${label} page: ${x.latest} is the newest release, the one shown here.`;
  };
  add(
    (w.cpi && w.cpi.newer) || (w.tourism && w.tourism.newer)
      ? "Update due"
      : "Dated",
    "ZIMSTAT",
    "https://zimstat.co.zw/consumer-price-index/",
    `Monthly CPI (${z.month}), quarterly tourist arrivals (${t ? t.quarter : "–"}), the 2022 census and the 2017 poverty survey. ZIMSTAT publishes PDFs and Excel files with no API, so these figures are entered by hand from its releases. This page reads ZIMSTAT's release pages every six hours to spot new ones.` +
      watchLine("cpi", "price statistics", z.month) +
      watchLine("tourism", "tourism", t ? t.quarter : ""),
  );
  add(
    "Dated",
    "AidData",
    d.chinaFinance.url,
    "China's development finance to Zimbabwe, 2000 to 2023, from the Global Chinese Development Finance dataset.",
  );
  add(
    "Not yet",
    "FAOSTAT",
    "https://www.fao.org/faostat/",
    "Food prices and crop output. Its data service wasn't answering when this page was built; it can be added once it's reachable.",
  );
  add(
    d.region && d.region.every((r) => r.ok) ? "Live" : "Unavailable",
    "World Bank, neighbours",
    "https://data.worldbank.org/",
    "The same World Development Indicators for South Africa, Zambia, Botswana and Mozambique, read live.",
  );
  add(
    "Not yet",
    "AfDB, SADC and UNECA",
    null,
    "The African Development Bank's Zimbabwe data portal, SADC statistical yearbooks and UNECA's ECAStats hold regional series, but none offers an open endpoint we could confirm.",
  );
}

/* ── Weather ─────────────────────────────────────────────── */
const WMO = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Thunderstorm with hail",
};
let WEATHER = [];
function renderWeather(w) {
  WEATHER = w.cities || [];
  const box = $id("wx");
  box.textContent = "";
  if (!WEATHER.length) {
    box.appendChild(
      el(
        "p",
        "agree",
        "Weather couldn't be loaded just now. Try again shortly.",
      ),
    );
    return;
  }
  const wxSrc = "mukoko weather";
  $id("wxMeta").textContent =
    "Current conditions in each provincial capital, local time " +
    (WEATHER[0].time ? WEATHER[0].time.slice(11) : "") +
    ", from " +
    wxSrc +
    ". Refreshed every 15 minutes.";
  WEATHER.forEach((c) => {
    const t = el("div", "card tile wx");
    t.appendChild(el("div", "label", c.city));
    t.appendChild(el("div", "sub", c.province));
    t.appendChild(
      el("div", "temp", c.temp != null ? Math.round(c.temp) + "°C" : "–"),
    );
    t.appendChild(el("div", "cond", WMO[c.code] || c.cond || "–"));
    const bits = [];
    if (c.high != null && c.low != null)
      bits.push(`High ${Math.round(c.high)}°, low ${Math.round(c.low)}°`);
    if (c.rainChance != null) bits.push(`${c.rainChance}% chance of rain`);
    if (c.wind != null) bits.push(`wind ${Math.round(c.wind)} km/h`);
    t.appendChild(el("div", "foot", bits.join(" · ")));
    box.appendChild(t);
  });
  syncWeather();
}

/* ── Province map ─────────────────────────────────────────── */
const compact = (v) =>
  v >= 1e6 ? fmtNum(v / 1e6, 1) + "m" : fmtNum(v / 1e3, 0) + "k";
const METRICS = [
  {
    key: "pop2022",
    label: "Population",
    fmt: (v) => v.toLocaleString("en"),
    pin: compact,
    src: "population",
    desc: "people, 2022 census",
  },
  {
    key: "density",
    label: "People per km²",
    fmt: (v) => fmtNum(v, 0),
    pin: (v) => fmtNum(v, 0) + "/km²",
    src: "population",
    desc: "people per km², 2022",
  },
  {
    key: "growth",
    label: "Population growth",
    fmt: (v) => fmtNum(v) + "%",
    pin: (v) => "+" + fmtNum(v) + "%",
    src: "population",
    desc: "% change, 2012 to 2022",
  },
  {
    key: "poor",
    label: "Poverty",
    fmt: (v) => fmtNum(v) + "%",
    pin: (v) => fmtNum(v, 0) + "%",
    src: "poverty",
    desc: "% of people below the poverty line, 2017",
  },
  {
    key: "extreme",
    label: "Extreme poverty",
    fmt: (v) => fmtNum(v) + "%",
    pin: (v) => fmtNum(v, 0) + "%",
    src: "poverty",
    desc: "% below the food poverty line, 2017",
  },
  {
    key: "temp",
    label: "Temperature now",
    fmt: (v) => Math.round(v) + "°C",
    pin: (v) => Math.round(v) + "°",
    src: "weather",
    desc: "°C now in the provincial capital",
  },
];
// Provincial capitals, where each province's label sits.
const CAPITALS = {
  Harare: ["Harare", 31.054, -17.829],
  Bulawayo: ["Bulawayo", 28.583, -20.15],
  Manicaland: ["Mutare", 32.671, -18.971],
  "Mashonaland Central": ["Bindura", 31.331, -17.302],
  "Mashonaland East": ["Marondera", 31.552, -18.185],
  "Mashonaland West": ["Chinhoyi", 30.2, -17.362],
  Masvingo: ["Masvingo", 30.833, -20.073],
  "Matabeleland North": ["Lupane", 27.807, -18.931],
  "Matabeleland South": ["Gwanda", 29.012, -20.939],
  Midlands: ["Gweru", 29.817, -19.45],
};
let metric = METRICS[0];
let PROV = null,
  MAP = null,
  pins = [];
const GUIDE = "https://www.travel-info.co.zw";

function breaks(values) {
  const v = values.filter((x) => x != null).sort((a, b) => a - b);
  const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  return [q(0.2), q(0.4), q(0.6), q(0.8)];
}
function rampColors() {
  return [1, 2, 3, 4, 5].map((i) => css("--seq-" + i));
}
function fillExpr() {
  const b = breaks(PROV.features.map((f) => f.properties[metric.key]));
  const c = rampColors();
  return {
    expr: [
      "step",
      ["coalesce", ["get", metric.key], 0],
      c[0],
      b[0],
      c[1],
      b[1],
      c[2],
      b[2],
      c[3],
      b[3],
      c[4],
    ],
    b,
    c,
  };
}
function renderLegend(b, c) {
  const r = $id("ramp");
  r.textContent = "";
  if (!PROV.features.some((f) => f.properties[metric.key] != null)) {
    r.appendChild(el("span", null, "No figures loaded yet."));
  } else {
    const labels = [
      "< " + metric.fmt(b[0]),
      "",
      "",
      "",
      "≥ " + metric.fmt(b[3]),
    ];
    c.forEach((col, i) => {
      const sw = el("span", "sw");
      const sq = el("i");
      sq.style.background = col;
      sw.appendChild(sq);
      sw.appendChild(
        el("span", null, i === 0 || i === 4 ? labels[i] : metric.fmt(b[i - 1])),
      );
      r.appendChild(sw);
    });
  }
  const s = PROV.sources[metric.src] || {
    label: "mukoko weather",
    url: "https://weather.mukoko.com",
  };
  const src = $id("mapSrc");
  src.textContent = metric.label + ", " + metric.desc + ". Source: ";
  src.appendChild(link(s.url, s.label));
}
function renderMetricPills() {
  const box = $id("metrics");
  box.textContent = "";
  METRICS.forEach((mt) => {
    const b = el("button", "pill", mt.label);
    b.type = "button";
    b.setAttribute("aria-pressed", String(mt === metric));
    b.addEventListener("click", () => {
      metric = mt;
      renderMetricPills();
      paint();
    });
    box.appendChild(b);
  });
}
function paint() {
  const { expr, b, c } = fillExpr();
  renderLegend(b, c);
  if (MAP && MAP.getLayer("prov-fill"))
    MAP.setPaintProperty("prov-fill", "fill-color", expr);
  addPins();
}
// Copy each capital's current temperature onto its province, so weather can shade the map too.
function syncWeather() {
  if (!PROV) return;
  PROV.features.forEach((f) => {
    const w = WEATHER.find((c) => c.province === f.properties.name);
    f.properties.temp = w && w.temp != null ? w.temp : null;
  });
  if (MAP && MAP.getSource("prov")) MAP.getSource("prov").setData(PROV);
  provTable();
  paint();
}
function provTable() {
  const t = el("table"),
    th = el("thead"),
    tr = el("tr");
  [
    "Province",
    "Capital",
    "Population 2022",
    "People per km²",
    "Growth 2012–22",
    "Poverty 2017",
    "Extreme poverty 2017",
    "Weather now",
  ].forEach((h) => tr.appendChild(el("th", null, h)));
  th.appendChild(tr);
  t.appendChild(th);
  const tb = el("tbody");
  PROV.features
    .map((f) => f.properties)
    .sort((a, b) => b.pop2022 - a.pop2022)
    .forEach((p) => {
      const r = el("tr");
      const w = WEATHER.find((c) => c.province === p.name);
      const nameCell = el("td");
      nameCell.appendChild(link(GUIDE + p.guide, p.name));
      r.appendChild(nameCell);
      [
        w ? w.city : "–",
        p.pop2022.toLocaleString("en"),
        fmtNum(p.density, 0),
        fmtNum(p.growth) + "%",
        fmtNum(p.poor) + "%",
        fmtNum(p.extreme) + "%",
        w && w.temp != null
          ? `${Math.round(w.temp)}°C, ${WMO[w.code] || w.cond || ""}`
          : "–",
      ].forEach((v) => r.appendChild(el("td", null, v)));
      tb.appendChild(r);
    });
  t.appendChild(tb);
  const box = $id("provTable");
  box.textContent = "";
  box.appendChild(t);
}
function popupFor(p, short) {
  const box = el("div");
  box.appendChild(el("h4", null, p.name + " Province"));
  const v = p[metric.key];
  box.appendChild(
    el(
      "div",
      "pop-metric",
      `${metric.label}: ${v == null ? "no figure" : metric.fmt(v)}`,
    ),
  );
  if (metric.key !== "pop2022")
    box.appendChild(
      el("div", null, `Population ${p.pop2022.toLocaleString("en")} (2022)`),
    );
  if (metric.key !== "poor")
    box.appendChild(el("div", null, `Poverty ${fmtNum(p.poor)}% (2017)`));
  const w = WEATHER.find((c) => c.province === p.name);
  if (w && w.temp != null)
    box.appendChild(
      el(
        "div",
        null,
        `${w.city} now: ${Math.round(w.temp)}°C, ${WMO[w.code] || w.cond || ""}`,
      ),
    );
  if (!short) {
    const a = link(GUIDE + p.guide, "Read the travel guide");
    a.style.display = "inline-block";
    a.style.marginTop = "6px";
    box.appendChild(a);
  }
  return box;
}
let hoverPop = null;
function showHover(name, lngLat) {
  const f = PROV && PROV.features.find((x) => x.properties.name === name);
  if (!f || !MAP) return;
  if (!hoverPop)
    hoverPop = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      className: "hover-pop",
      maxWidth: "240px",
      offset: 12,
    });
  hoverPop
    .setLngLat(lngLat)
    .setDOMContent(popupFor(f.properties, true))
    .addTo(MAP);
}
function hideHover() {
  if (hoverPop) hoverPop.remove();
}
// One label per province at its capital, showing the chosen measure.
function addPins() {
  if (!MAP || !window.maplibregl || !PROV) return;
  pins.forEach((p) => p.remove());
  pins = [];
  if (!$id("wxToggle").checked) return;
  PROV.features.forEach((f) => {
    const p = f.properties,
      cap = CAPITALS[p.name],
      v = p[metric.key];
    if (!cap || v == null) return;
    const e = el("div", "wx-marker");
    e.appendChild(document.createTextNode(metric.pin(v)));
    e.appendChild(el("span", null, cap[0]));
    e.setAttribute("aria-label", `${p.name}: ${metric.label} ${metric.fmt(v)}`);
    e.addEventListener("mouseenter", () => showHover(p.name, [cap[1], cap[2]]));
    e.addEventListener("mouseleave", hideHover);
    pins.push(
      new maplibregl.Marker({ element: e })
        .setLngLat([cap[1], cap[2]])
        .addTo(MAP),
    );
  });
}
async function initMap() {
  try {
    PROV = await fetch("/api/provinces?v=4").then((r) => r.json());
  } catch {
    document
      .getElementById("map")
      .replaceWith(
        el("p", "map-msg", "The province data couldn't be loaded just now."),
      );
    return;
  }
  renderMetricPills();
  syncWeather();
  $id("wxToggle").addEventListener("change", addPins);
  // Without WebGL the map can't draw, so say so and open the table that holds the same figures.
  const noMap = (why) => {
    const m = $id("map");
    if (m)
      m.replaceWith(
        el(
          "p",
          "map-msg",
          why + " The province table below has the same figures.",
        ),
      );
    const det =
      document.querySelector("#provTable") &&
      document.querySelector("#provTable").closest("details");
    if (det) det.open = true;
  };
  const canGL = (() => {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      return false;
    }
  })();
  if (!canGL) {
    noMap("This browser can't draw the map.");
    return;
  }
  const s = document.createElement("script");
  s.src = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
  s.onerror = () =>
    document
      .getElementById("map")
      .replaceWith(
        el(
          "p",
          "map-msg",
          "The map library couldn't load. The province table below has the same figures.",
        ),
      );
  s.onload = async () => {
    let style;
    try {
      const r = await fetch(
        `/maps/v1/styles/${dark() ? "dark" : "light"}.json`,
      );
      if (!r.ok) throw new Error();
      style = await r.json();
    } catch {
      style = {
        version: 8,
        sources: {},
        layers: [
          {
            id: "bg",
            type: "background",
            paint: { "background-color": css("--muted") },
          },
        ],
      };
    }
    try {
      MAP = new maplibregl.Map({
        container: "map",
        style,
        bounds: [
          [25.2, -22.5],
          [33.1, -15.5],
        ],
        fitBoundsOptions: { padding: 24 },
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
    } catch {
      noMap("The map couldn't start in this browser.");
      return;
    }
    MAP.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );
    MAP.on("load", () => {
      MAP.addSource("prov", {
        type: "geojson",
        data: PROV,
        attribution:
          '<a href="https://www.geoboundaries.org">geoBoundaries</a>',
      });
      MAP.addLayer({
        id: "prov-fill",
        type: "fill",
        source: "prov",
        paint: { "fill-color": fillExpr().expr, "fill-opacity": 0.78 },
      });
      MAP.addLayer({
        id: "prov-line",
        type: "line",
        source: "prov",
        paint: { "line-color": css("--card"), "line-width": 2 },
      });
      const pop = new maplibregl.Popup({
        closeButton: true,
        maxWidth: "260px",
      });
      MAP.on("click", "prov-fill", (e) => {
        const f = e.features && e.features[0];
        if (f)
          pop
            .setLngLat(e.lngLat)
            .setDOMContent(
              popupFor(
                PROV.features.find(
                  (x) => x.properties.name === f.properties.name,
                ).properties,
              ),
            )
            .addTo(MAP);
      });
      MAP.on("mousemove", "prov-fill", (e) => {
        const f = e.features && e.features[0];
        if (f) {
          MAP.getCanvas().style.cursor = "pointer";
          showHover(f.properties.name, e.lngLat);
        }
      });
      MAP.on("mouseleave", "prov-fill", () => {
        MAP.getCanvas().style.cursor = "";
        hideHover();
      });
      MAP.on("click", () => hideHover());
      syncWeather();
    });
  };
  document.head.appendChild(s);
}

/* ── Old #section links go to their page ───────────────────────── */
const OLD_HASH = {
  compare: "growth",
  region: "neighbours",
  fx: "exchange-rates",
  flows: "money-flows",
  trade: "trade",
  mining: "mining",
  provinces: "provinces",
  weather: "weather",
  history: "history",
  china: "other-perspectives",
  sources: "sources",
};
const oldHash = location.hash.slice(1);
if (OLD_HASH[oldHash] && !_getById(oldHash) && !PARAMS.get("embed"))
  location.replace("/" + OLD_HASH[oldHash] + location.search);

/* ── Years shown and turning points ──────────────────────────── */
const rangeSel = $id("range");
if (![...rangeSel.options].some((o) => Number(o.value) === RANGE)) RANGE = 1980;
rangeSel.value = String(RANGE);
rangeSel.addEventListener("change", () => {
  RANGE = Number(rangeSel.value);
  if (DATA) renderCharts();
});
$id("evToggle").checked = SHOW_EVENTS;
$id("evToggle").addEventListener("change", (e) => {
  SHOW_EVENTS = e.target.checked;
  if (DATA) renderCharts();
});
if (PARAMS.get("embed")) document.documentElement.classList.add("embed");

/* ── Load ─────────────────────────────────────────────────── */
fetch("/api/data?v=9")
  .then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  })
  .then(renderData)
  .catch(() => {
    $id("fetched").textContent =
      "Live figures couldn't be loaded. Try again in a moment.";
    $id("tiles").textContent = "";
  });
if (!PARAMS.get("embed") && (_getById("weather") || _getById("provinces"))) {
  fetch("/api/weather?v=4")
    .then((r) => r.json())
    .then((w) => {
      renderWeather(w);
      if (PROV) provTable();
    })
    .catch(() => renderWeather({ cities: [] }));
  if (_getById("map")) initMap();
}
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => DATA && renderCharts(), 200);
});
