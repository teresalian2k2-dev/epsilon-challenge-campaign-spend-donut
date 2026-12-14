/* Campaign spend donut: drill-down prototype.
   Plain JS + SVG, no build step. Colours come from CORE UI tokens, read at runtime. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, START = -Math.PI / 2, C = 120; // SVG viewBox is 240 x 240, centre at 120
  // CORE UI radial: bar width is 20% of the radius by default.
  const RING = { r0: 80, r1: 100 };
  const INNER = { r0: 58, r1: 76 }, OUTER = { r0: 80, r1: 100 };   // two-ring layouts (sunburst, outer arc)
  const MS = { superFast: 100, fast: 200, medium: 300, slow: 400 }; // CORE UI timing tokens

  // ---------------------------------------------------------------- options + edge cases
  const OPTIONS = {
    zoom: {
      label: "1 · Zoom in place",
      how: "Click Email or Paid Social. The slice grows into the whole ring and its parts split out, right where you clicked.",
      back: "Click All channels in the path above the legend, or press Esc.",
      why: "The drill feels like going into the slice, and the path is real buttons, so the way back is obvious.",
    },
    popover: {
      label: "2 · Popover",
      how: "Hover Email or Paid Social. The slice lifts and a popover opens beside it with the breakdown.",
      back: "Move the pointer away, close the popover, or press Esc.",
      why: "A quick peek that never changes level, so every channel stays in view to compare.",
    },
    sunburst: {
      label: "3 · Sunburst",
      how: "Every channel and its breakdown are on screen. Hover a channel to see what it's made of; click to keep it highlighted.",
      back: "Click the channel again, or press Esc.",
      why: "Fixes the CORE UI sunburst gap: hovering a parent now shows its children, in the tooltip and the legend.",
    },
    split: {
      label: "4 · Split the slice",
      how: "Click Email or Paid Social. The slice divides into its parts in place; the other channels stay put.",
      back: "Click the slice or its legend row again, or press Esc.",
      why: "The smallest change to the donut: one ring, nothing moves.",
    },
    arc: {
      label: "5 · Outer arc",
      how: "Click Email or Paid Social. An arc grows out of that slice showing its breakdown.",
      back: "Click the slice again, click another channel to swap, or press Esc.",
      why: "Keeps the sunburst's parent-to-child link, but only for the slice you asked about.",
    },
  };

  const CASES = {
    default: { label: "Default", note: "Display and Search have no breakdown. They have no › in the legend, and clicking them gives a short shake and a message instead of doing nothing." },
    single: { label: "Single child", note: "Paid Social only has one platform. It still opens, and says so, so a full ring doesn't look broken." },
    unattributed: { label: "Unattributed", note: "Email's parts only add up to $58K of $70K. The remainder shows as hatched Unattributed instead of stretching the parts to 100%." },
    many: { label: "Many small", note: "Four tiny channels are grouped into Other, so they stay clickable. Other opens like any channel." },
    empty: { label: "Empty", note: "No spend in the period. The card keeps its place and says why, using CORE UI's empty chart state." },
    loading: { label: "Loading", note: "The ring and legend keep their shape while data loads, so the dashboard doesn't jump." },
    error: { label: "Error", note: "Data couldn't load. The card explains and offers a retry." },
  };

  const HUES = ["emerald", "aquamarine", "sapphire", "amethyst", "ruby", "amber"];

  function makeData(caseId) {
    if (caseId === "empty") return { status: "empty", channels: [] };
    if (caseId === "loading") return { status: "loading", channels: [] };
    if (caseId === "error") return { status: "error", channels: [] };
    const ch = (name, value, children) => ({ name, value, children: children ? children.map(([n, v, u]) => ({ name: n, value: v, unattributed: !!u })) : null });
    let list = [
      ch("Email", 70, caseId === "unattributed"
        ? [["Promotions", 30], ["Newsletters", 18], ["Triggered", 10], ["Unattributed", 12, true]]
        : [["Promotions", 30], ["Newsletters", 22], ["Triggered", 18]]),
      ch("Paid Social", 50, caseId === "single" ? [["Meta", 50]] : [["Meta", 26], ["TikTok", 14], ["LinkedIn", 10]]),
      ch("Display", 30, null),
      ch("Search", 30, null),
      ch("Direct mail", 20, [["Catalog", 12], ["Postcards", 8]]),
    ];
    if (caseId === "many") {
      list[4] = ch("Direct mail", 10, [["Catalog", 6], ["Postcards", 4]]);
      list.push(ch("Other (4)", 10, [["SMS", 4], ["Podcast", 3], ["Affiliate", 2], ["Out of home", 1]]));
    }
    list.forEach((c, i) => {
      c.id = "c" + i; c.hue = HUES[i % HUES.length]; c.color = `--theme_data-sequence-1_color-${(i % 6) + 1}`;
      if (c.children) c.children.forEach((k, j) => { k.id = c.id + "k" + j; k.parent = c; k.color = shadeVar(c.hue, j, c.children.length); });
    });
    return { status: "ok", channels: list };
  }

  // Children are shaded from their parent's hue (CORE UI data-viz shades), dark to light.
  function shadeVar(hue, j, n) {
    const base = hue === "amber" ? "amber-base" : hue;
    const shades = [`--dv-${hue}-extra-dark`, `--dv-${base}-dark`, `--dv-${base}-light`, `--dv-${hue}-extra-light`];
    const pick = n <= 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    return shades[pick[j % pick.length]];
  }

  // ---------------------------------------------------------------- colour helpers (tokens -> rgb, for tweening)
  const probe = document.createElement("span");
  probe.style.display = "none"; document.body.appendChild(probe);
  const colourCache = {};
  function rgb(varName) {
    if (colourCache[varName]) return colourCache[varName];
    probe.style.color = `var(${varName})`;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
    return (colourCache[varName] = m.slice(0, 3));
  }
  const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

  // ---------------------------------------------------------------- easing (CORE UI $easingStandard)
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t, sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => { let t = x; for (let i = 0; i < 6; i++) { const e = sx(t) - x, d = dx(t); if (Math.abs(e) < 1e-4 || !d) break; t -= e / d; } return sy(Math.min(1, Math.max(0, t))); };
  }
  const easeStandard = bezier(0.4, 0, 0.2, 1);

  // ---------------------------------------------------------------- state
  const params = new URLSearchParams(location.hash.slice(1));
  const state = {
    option: OPTIONS[params.get("option")] ? params.get("option") : "zoom",
    caseId: CASES[params.get("case")] ? params.get("case") : "default",
    narrow: params.get("width") === "narrow",
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    data: null,
    drilled: null,   // channel id that is open / selected
    prevDrilled: null,
    hover: null,     // key under the pointer or keyboard focus
    table: false,
    menu: false,
  };

  const card = document.getElementById("card");

  // ---------------------------------------------------------------- arc engine: tween keyed arcs between layouts
  const engine = {
    svg: null, layer: null, cur: new Map(), els: new Map(), raf: 0,
    mount(svg) { this.svg = svg; this.layer = svg.querySelector(".arcs"); this.cur.clear(); this.els.clear(); },
    path(a) {
      const span = a.a1 - a.a0;
      if (span <= 1e-4 || a.r1 - a.r0 <= 0.05) return "";
      const cx = C + (a.dx || 0), cy = C + (a.dy || 0);
      const p = (r, t) => `${(cx + r * Math.cos(t)).toFixed(2)},${(cy + r * Math.sin(t)).toFixed(2)}`;
      if (span >= TAU - 1e-4) {
        const m = a.a0 + Math.PI;
        return `M${p(a.r1, a.a0)}A${a.r1},${a.r1} 0 1 1 ${p(a.r1, m)}A${a.r1},${a.r1} 0 1 1 ${p(a.r1, a.a0)}Z` +
               `M${p(a.r0, a.a0)}A${a.r0},${a.r0} 0 1 0 ${p(a.r0, m)}A${a.r0},${a.r0} 0 1 0 ${p(a.r0, a.a0)}Z`;
      }
      const big = span > Math.PI ? 1 : 0;
      return `M${p(a.r1, a.a0)}A${a.r1},${a.r1} 0 ${big} 1 ${p(a.r1, a.a1)}L${p(a.r0, a.a1)}A${a.r0},${a.r0} 0 ${big} 0 ${p(a.r0, a.a0)}Z`;
    },
    // target: array of arcs; enter(key, arc) -> starting props; exit(key, arc) -> ending props
    go(target, { dur = MS.medium, enter, exit } = {}) {
      if (state.reduced) dur = Math.min(dur, MS.superFast);
      const from = new Map(), to = new Map();
      const keys = new Set();
      target.forEach((a) => { keys.add(a.key); to.set(a.key, a); from.set(a.key, this.cur.get(a.key) || Object.assign({}, a, { op: 0 }, enter ? enter(a.key, a) : {})); });
      for (const [k, a] of this.cur) if (!keys.has(k)) { from.set(k, a); to.set(k, Object.assign({}, a, { op: 0 }, exit ? exit(k, a) : {}, { leaving: true })); }
      const order = [...target.map((a) => a.key), ...[...to.keys()].filter((k) => !keys.has(k))];
      const t0 = performance.now();
      cancelAnimationFrame(this.raf);
      const lerp = (x, y, t) => x + (y - x) * t;
      const step = (now) => {
        const t = dur ? Math.min(1, (now - t0) / dur) : 1, e = easeStandard(t);
        const next = new Map();
        for (const k of order) {
          const f = from.get(k), g = to.get(k);
          const a = { key: k, data: g.data, kind: g.kind, drillable: g.drillable, hatch: g.hatch, leaving: g.leaving };
          for (const p of ["a0", "a1", "r0", "r1", "op", "dx", "dy"]) a[p] = lerp(f[p] || 0, g[p] || 0, e);
          a.op = lerp(f.op == null ? 1 : f.op, g.op == null ? 1 : g.op, e);
          a.col = [0, 1, 2].map((i) => lerp(f.col[i], g.col[i], e));
          next.set(k, a);
        }
        this.draw(next, order);
        if (t < 1) this.raf = requestAnimationFrame(step);
        else { for (const [k, a] of next) if (a.leaving) next.delete(k); this.cur = next; this.draw(next, [...next.keys()]); return; }
        this.cur = next;
      };
      this.raf = requestAnimationFrame(step);
    },
    draw(arcs, order) {
      const ns = "http://www.w3.org/2000/svg";
      for (const [k, el] of this.els) if (!arcs.has(k)) { el.remove(); this.els.delete(k); }
      order.forEach((k) => {
        const a = arcs.get(k); if (!a) return;
        let el = this.els.get(k);
        if (!el) { el = document.createElementNS(ns, "path"); el.dataset.key = k; el.classList.add("arc"); this.els.set(k, el); }
        this.layer.appendChild(el); // keeps paint order = target order
        el.setAttribute("d", this.path(a));
        el.setAttribute("fill", a.hatch ? "url(#hatch)" : css(a.col));
        el.setAttribute("opacity", a.op.toFixed(3));
        el.classList.toggle("is-drillable", !!a.drillable);
        el.style.pointerEvents = a.leaving ? "none" : "";
      });
    },
    reset() { cancelAnimationFrame(this.raf); this.cur.clear(); for (const el of this.els.values()) el.remove(); this.els.clear(); },
  };

  // ---------------------------------------------------------------- layout helpers
  const total = () => state.data.channels.reduce((s, c) => s + c.value, 0);
  const byId = (id) => state.data.channels.find((c) => c.id === id);
  const findKey = (key) => { for (const c of state.data.channels) { if (c.id === key) return c; if (c.children) for (const k of c.children) if (k.id === key) return k; } return null; };
  const channelOf = (key) => { const n = findKey(key); return n ? (n.parent || n) : null; };
  const drillable = (c) => !!(c && !c.parent && c.children && c.children.length);
  const money = (v) => "$" + (Math.round(v * 10) / 10) + "K";
  const pct = (v, of) => (of ? Math.round((v / of) * 100) : 0) + "%";

  function channelAngles() {
    const T = total(); let a = START; const out = {};
    state.data.channels.forEach((c) => { const s = (c.value / T) * TAU; out[c.id] = { a0: a, a1: a + s }; a += s; });
    return out;
  }
  function childAngles(c, a0, a1) {
    let a = a0; const out = {};
    c.children.forEach((k) => { const s = (k.value / c.value) * (a1 - a0); out[k.id] = { a0: a, a1: a + s }; a += s; });
    return out;
  }
  const arc = (node, ang, ring, extra) => Object.assign({
    key: node.id, data: node, kind: node.parent ? "child" : "channel", drillable: drillable(node),
    a0: ang.a0, a1: ang.a1, r0: ring.r0, r1: ring.r1, op: 1, dx: 0, dy: 0, col: rgb(node.color), hatch: !!node.unattributed,
  }, extra || {});

  // Which channel is "in focus" right now (hover wins over the open one)
  function focusGroup() {
    if (state.hover) return channelOf(state.hover);
    if (state.drilled && state.option !== "zoom") return byId(state.drilled);
    return null;
  }

  // ---------------------------------------------------------------- per-option target layouts
  function layout() {
    const ang = channelAngles(), D = state.drilled ? byId(state.drilled) : null;
    const H = state.hover, HN = H ? findKey(H) : null, G = focusGroup();
    const grey = (a) => { a.col = rgb("--dv-crystal-dark"); a.hatch = false; return a; };
    const dimOthers = (a, inGroup) => { if (G && !inGroup) grey(a); return a; };
    const pop = (a, n) => { if (H === a.key) a.r1 += 4; return a; };
    const arcs = [];
    let enter, exit, dur = MS.medium;

    switch (state.option) {
      case "zoom": {
        if (!D) {
          state.data.channels.forEach((c) => arcs.push(pop(dimOthers(arc(c, ang[c.id], RING), !HN || channelOf(H) === c))));
          const P = state.prevDrilled ? byId(state.prevDrilled) : null;
          if (P) {
            const pi = state.data.channels.indexOf(P), pa = ang[P.id], kids = childAngles(P, pa.a0, pa.a1);
            enter = (k) => { const c = byId(k); if (!c) return {}; if (c === P) return { a0: START, a1: START + TAU, op: 0 }; const i = state.data.channels.indexOf(c); const e = i < pi ? START : START + TAU; return { a0: e, a1: e, op: 0 }; };
            exit = (k) => kids[k] ? Object.assign({}, kids[k], { col: rgb(P.color), op: 1 }) : {};
            dur = MS.slow;
          }
        } else {
          const ka = childAngles(D, START, START + TAU);
          D.children.forEach((k) => arcs.push(pop(dimOthers(arc(k, ka[k.id], RING), !HN || H === k.id || !HN.parent))));
          if (HN && HN.parent) arcs.forEach((a) => { if (a.key !== H) grey(a); });
          if (state.prevDrilled !== D.id || !engine.cur.has(D.children[0].id)) {
            const di = state.data.channels.indexOf(D), da = ang[D.id], kids = childAngles(D, da.a0, da.a1);
            enter = (k) => kids[k] ? Object.assign({}, kids[k], { col: rgb(D.color), r1: RING.r1 }) : {};
            exit = (k) => { const c = byId(k); if (!c) return {}; if (c === D) return { a0: START, a1: START + TAU, op: 0 }; const i = state.data.channels.indexOf(c); const e = i < di ? START : START + TAU; return { a0: e, a1: e, op: 0 }; };
            dur = MS.slow;
          }
        }
        break;
      }
      case "popover": {
        state.data.channels.forEach((c) => {
          const a = arc(c, ang[c.id], RING);
          if (D === c) { const m = (a.a0 + a.a1) / 2; a.dx = Math.cos(m) * 6; a.dy = Math.sin(m) * 6; a.r1 += 4; }
          else if (D) grey(a);
          if (!D) dimOthers(a, !G || G === c);
          arcs.push(pop(a));
        });
        dur = MS.fast;
        break;
      }
      case "sunburst": {
        state.data.channels.forEach((c) => {
          const a = arc(c, ang[c.id], INNER); dimOthers(a, !G || G === c);
          if (H === c.id) a.r1 += 3;
          arcs.push(a);
        });
        state.data.channels.forEach((c) => {
          if (!c.children) return;
          const ka = childAngles(c, ang[c.id].a0, ang[c.id].a1);
          c.children.forEach((k) => { const a = arc(k, ka[k.id], OUTER); dimOthers(a, !G || G === c); arcs.push(pop(a)); });
        });
        dur = MS.fast;
        break;
      }
      case "split": {
        state.data.channels.forEach((c) => {
          if (D === c) {
            const ka = childAngles(c, ang[c.id].a0, ang[c.id].a1);
            c.children.forEach((k) => arcs.push(pop(dimOthers(arc(k, ka[k.id], { r0: RING.r0 - 2, r1: RING.r1 + 6 }), !G || G === c))));
          } else arcs.push(pop(dimOthers(arc(c, ang[c.id], RING), !G || G === c)));
        });
        const P = D || (state.prevDrilled ? byId(state.prevDrilled) : null);
        if (P) {
          const pa = ang[P.id], kids = childAngles(P, pa.a0, pa.a1);
          enter = (k) => kids[k] ? Object.assign({}, kids[k], { col: rgb(P.color), r0: RING.r0, r1: RING.r1, op: 1 }) : (k === P.id ? { op: 1 } : {});
          exit = (k) => kids[k] ? { col: rgb(P.color), r0: RING.r0, r1: RING.r1, op: 1 } : {};
        }
        break;
      }
      case "arc": {
        const base = D ? INNER : RING;
        state.data.channels.forEach((c) => arcs.push(pop(dimOthers(arc(c, ang[c.id], base), !G || G === c))));
        if (D) {
          const ka = childAngles(D, ang[D.id].a0, ang[D.id].a1);
          D.children.forEach((k) => arcs.push(pop(dimOthers(arc(k, ka[k.id], { r0: OUTER.r0 + 2, r1: OUTER.r1 + 2 }), !G || G === D))));
        }
        enter = (k, a) => a.kind === "child" ? { r0: INNER.r1, r1: INNER.r1, op: 1 } : {};
        exit = (k, a) => a.kind === "child" ? { r0: INNER.r1, r1: INNER.r1, op: 0 } : {};
        break;
      }
    }
    return { arcs, enter, exit, dur };
  }

  function renderArcs(dur) {
    if (!engine.svg || state.data.status !== "ok" || state.table) return;
    const L = layout();
    engine.go(L.arcs, { dur: dur || L.dur, enter: L.enter, exit: L.exit });
  }

  // ---------------------------------------------------------------- card markup
  const ICON = {
    info: '<svg viewBox="0 0 16 16"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 1.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM7.25 7h1.5v4.5h-1.5V7Zm.75-2.75a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z"/></svg>',
    infoFilled: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="var(--coreui-status-info-fill)"/><rect x="7.1" y="7" width="1.8" height="4.6" rx=".6" fill="var(--coreui-status-info-icon-background)"/><circle cx="8" cy="4.9" r="1.05" fill="var(--coreui-status-info-icon-background)"/></svg>',
    kebab: '<svg viewBox="0 0 16 16"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>',
    chev: '<svg class="lg-chev" viewBox="0 0 12 12"><path d="M4.3 2.3 8 6l-3.7 3.7-1-1L6 6 3.3 3.3l1-1Z"/></svg>',
    close: '<svg viewBox="0 0 16 16"><path d="m4.4 3.3 3.6 3.6 3.6-3.6 1.1 1.1L9.1 8l3.6 3.6-1.1 1.1L8 9.1l-3.6 3.6-1.1-1.1L6.9 8 3.3 4.4l1.1-1.1Z"/></svg>',
    plus: '<svg viewBox="0 0 12 12"><path d="M5.25 1h1.5v4.25H11v1.5H6.75V11h-1.5V6.75H1v-1.5h4.25V1Z"/></svg>',
    minus: '<svg viewBox="0 0 12 12"><path d="M1 5.25h10v1.5H1z"/></svg>',
    error: '<svg class="error-icon" viewBox="0 0 24 24"><path d="M12 2 1 21h22L12 2Zm0 4.5 7.5 13h-15L12 6.5ZM11 10v5h2v-5h-2Zm0 6v2h2v-2h-2Z"/></svg>',
  };

  function renderCard() {
    card.classList.toggle("is-narrow", state.narrow);
    card.innerHTML = `
      <div class="dv-head">
        <div class="dv-title">
          <h3 id="card-title">Campaign Spend</h3>
          <div class="dv-sub">Last 30 days · all campaigns</div>
        </div>
        <div class="dv-actions">
          <button class="icon-btn" id="menu-btn" aria-label="Card actions" aria-haspopup="menu" aria-expanded="false">${ICON.kebab}</button>
          <button class="chart-info" id="info-btn" aria-label="About this chart">${ICON.infoFilled}</button>
        </div>
      </div>
      <div class="dv-content"></div>
      <div class="dv-tip" role="tooltip" id="tip"></div>`;
    renderContent();
    wireCard();
  }

  function renderContent() {
    const box = card.querySelector(".dv-content");
    closePopover(true);
    const d = state.data;
    if (d.status === "loading") {
      box.innerHTML = `<div class="dv-body" aria-busy="true"><div class="chart"><div class="skel-ring"></div></div>
        <div class="dv-legend"><div class="skel-rows">${[70, 55, 60, 45, 50].map((w) => `<div class="skeleton" style="width:${w}%"></div>`).join("")}</div></div></div>`;
      engine.svg = null; return;
    }
    if (d.status === "empty") {
      box.innerHTML = `<div class="dv-state"><div class="ring-empty" aria-hidden="true"></div>
        <div class="Core-Graphic-Message-Header">No spend in this period</div>
        <div class="Core-Graphic-Message-Paragraph">None of your campaigns spent money in the last 30 days. Try a wider date range.</div></div>`;
      engine.svg = null; return;
    }
    if (d.status === "error") {
      box.innerHTML = `<div class="dv-state">${ICON.error}
        <div class="Core-Graphic-Message-Header">Campaign spend couldn't load</div>
        <div class="Core-Graphic-Message-Paragraph">Something went wrong getting this data. Your campaigns aren't affected.</div>
        <button class="Core-Button" id="retry">Try Again</button></div>`;
      engine.svg = null;
      box.querySelector("#retry").onclick = () => { state.data = makeData("loading"); renderContent(); setTimeout(() => { state.data = makeData("default"); renderContent(); }, 900); };
      return;
    }
    if (state.table) { renderTable(box); engine.svg = null; return; }

    box.innerHTML = `
      <div class="dv-path" id="path"></div>
      <div class="dv-body">
        <div class="chart">
          <svg viewBox="0 0 240 240" role="img" aria-label="Donut chart of campaign spend by channel">
            <defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="var(--dv-crystal-light)"/><rect width="2" height="5" fill="var(--dv-crystal-dark)"/></pattern></defs>
            <g class="arcs"></g>
          </svg>
          <div class="centre" aria-live="polite"><div class="centre-value"></div><div class="centre-label"></div><div class="centre-extra"></div></div>
        </div>
        <div class="dv-legend"></div>
      </div>`;
    engine.reset(); engine.mount(box.querySelector("svg"));
    wireChart();
    renderAll(true);
  }

  // ---------------------------------------------------------------- path, centre, legend
  function renderPath() {
    const el = card.querySelector("#path"); if (!el) return;
    if (state.option === "zoom" && state.drilled) {
      const D = byId(state.drilled);
      el.innerHTML = `<button class="crumb" data-back>All channels</button><span class="crumb-sep anim-in">›</span><button class="crumb anim-in" aria-current="page">${D.name}</button>`;
      el.querySelector("[data-back]").onclick = back;
    } else el.innerHTML = "";
    el.style.display = state.option === "zoom" ? "" : "none";
  }

  let centreAnim = 0, centreShown = null;
  function renderCentre() {
    const box = card.querySelector(".centre"); if (!box) return;
    const D = state.drilled && state.option !== "popover" ? byId(state.drilled) : null;
    const T = total();
    const value = D ? D.value : T;
    const label = D ? (state.option === "zoom" ? `${D.name} · ${pct(D.value, T)} of total` : D.name) : "Total spend";
    let extra = "";
    if (D && D.children.length === 1 && state.option === "zoom") extra = `All in ${D.children[0].name}`;
    box.querySelector(".centre-label").textContent = label;
    box.querySelector(".centre-extra").textContent = extra;
    // count the number between values (motion explains the change)
    const el = box.querySelector(".centre-value"), from = centreShown == null ? value : centreShown, t0 = performance.now(), dur = state.reduced ? 0 : MS.medium;
    cancelAnimationFrame(centreAnim);
    const tick = (now) => { const t = dur ? Math.min(1, (now - t0) / dur) : 1, v = from + (value - from) * easeStandard(t); el.textContent = money(Math.round(v)); centreShown = v; if (t < 1) centreAnim = requestAnimationFrame(tick); else centreShown = value; };
    centreAnim = requestAnimationFrame(tick);
  }

  function legendRows() {
    const T = total(), D = state.drilled ? byId(state.drilled) : null, rows = [];
    const ch = (c) => ({ key: c.id, name: c.name, value: c.value, p: pct(c.value, T), color: c.color, drillable: drillable(c), expanded: false, child: false });
    const kid = (k) => ({ key: k.id, name: k.name, value: k.value, p: pct(k.value, k.parent.value), color: k.color, hatch: k.unattributed, drillable: false, child: true });
    if (state.option === "zoom" && D) return { head: `${D.name} by type · % of ${D.name}`, rows: D.children.map((k) => Object.assign(kid(k), { child: false })) };
    state.data.channels.forEach((c) => {
      const r = ch(c); rows.push(r);
      const open = D === c && ["sunburst", "split", "arc"].includes(state.option);
      if (open) { r.expanded = true; c.children.forEach((k) => rows.push(kid(k))); }
    });
    return { head: state.option === "zoom" ? "All channels · % of total" : null, rows };
  }

  let legendSig = "";
  function renderLegend(force) {
    const box = card.querySelector(".dv-legend"); if (!box) return;
    const { head, rows } = legendRows();
    const sig = state.option + "|" + state.drilled + "|" + state.caseId + "|" + state.narrow;
    if (sig !== legendSig || force) {
      const changedLevel = legendSig.split("|")[1] !== String(state.drilled) && state.option === "zoom";
      legendSig = sig;
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
      const D = state.drilled ? byId(state.drilled) : null;
      let note = "";
      if (D && D.children.length === 1) note = `${D.name} has only one ${D.name === "Paid Social" ? "platform" : "type"}, so it's 100% ${D.children[0].name}.`;
      if (D && D.children.some((k) => k.unattributed)) note = `${money(D.children.find((k) => k.unattributed).value)} of ${D.name} isn't tagged to a type yet.`;
      box.innerHTML = `${head ? `<p class="lg-head">${head}</p>` : ""}
        <ul class="lg-list ${changedLevel ? "anim-in" : ""}" role="list">
          ${rows.map((r, i) => `<li><button class="lg-row ${r.child ? "is-child" : ""} ${r.drillable ? "is-drillable" : ""} ${r.expanded ? "is-expanded" : ""}"
              data-key="${r.key}" style="animation-delay:${i * 30}ms"
              aria-label="${r.name}, ${money(r.value)}, ${r.p}${r.drillable ? ", has breakdown" : ""}" ${r.drillable ? `aria-expanded="${!!r.expanded || (state.drilled === r.key)}"` : ""}>
              <span class="lg-swatch ${r.hatch ? "is-hatched" : ""}" style="background:var(${r.color})"></span>
              <span class="lg-name">${r.name}</span><span class="lg-val">${money(r.value)}</span><span class="lg-pct">${r.p}</span>
              <span>${r.drillable ? ICON.chev : ""}</span></button></li>`).join("")}
        </ul>${note ? `<p class="lg-note">${note}</p>` : ""}`;
      box.querySelectorAll(".lg-row").forEach((b) => {
        b.onclick = () => activate(b.dataset.key, b);
        b.onmouseenter = () => { pointer = null; setHover(b.dataset.key, b); };
        b.onmouseleave = () => setHover(null);
        b.onfocus = () => { pointer = null; setHover(b.dataset.key, b); };
        b.onblur = () => setHover(null);
      });
      if (focused) { const f = box.querySelector(`[data-key="${focused}"]`); if (f) f.focus({ preventScroll: true }); }
    }
    // highlight only (no rebuild)
    const G = focusGroup();
    box.querySelectorAll(".lg-row").forEach((b) => {
      const n = findKey(b.dataset.key), inG = G && (n === G || n.parent === G);
      const isHover = state.hover === b.dataset.key;
      b.classList.toggle("is-active", !!(isHover || (inG && state.option !== "zoom") || (state.option === "popover" && state.drilled === b.dataset.key)));
      b.classList.toggle("is-dim", !!(G && !inG && state.option !== "zoom") || !!(state.option === "zoom" && state.hover && !isHover && findKey(state.hover)));
    });
  }

  function renderAll(force) {
    renderPath(); renderCentre(); renderLegend(force); renderArcs(); renderPopover(); syncPanel();
  }

  // ---------------------------------------------------------------- tooltip
  let tipTimer = 0, pointer = null; // pointer: last mouse position over the chart (card coords)
  function arcPoint(key) {
    const a = engine.cur.get(key); const svg = engine.svg; if (!a || !svg) return null;
    const m = (a.a0 + a.a1) / 2, r = a.r1 + 6;
    const box = svg.getBoundingClientRect(), cb = card.getBoundingClientRect(), s = box.width / 240;
    return { x: box.left - cb.left + (C + (a.dx || 0) + Math.cos(m) * r) * s, y: box.top - cb.top + (C + (a.dy || 0) + Math.sin(m) * r) * s, m };
  }
  // CORE UI data-viz tooltip: colour bar, bold value, (percent), then the path ("Email | Promotions").
  function tipHTML(key, message) {
    const n = findKey(key), T = total();
    const bar = n.unattributed ? "repeating-linear-gradient(45deg,var(--dv-crystal-dark) 0 2px,var(--dv-crystal-light) 2px 4px)" : `var(${n.color})`;
    const path = n.parent ? `${n.parent.name} | ${n.name}` : n.name;
    const share = n.parent ? pct(n.value, n.parent.value) : pct(n.value, T);
    let extra = "";
    if (message) extra = `<div class="tip-hint">${message}</div>`;
    else if (!n.parent && !drillable(n)) extra = `<div class="tip-hint">No breakdown for this channel</div>`;
    else if (!n.parent && state.option === "sunburst") extra = `<ul>${n.children.map((k) => `<li><i style="background:var(${k.color})"></i><span>${k.name}</span><span>${pct(k.value, n.value)}</span></li>`).join("")}</ul>`;
    else if (!n.parent) extra = `<div class="tip-hint">${state.drilled === n.id && state.option !== "zoom" ? "Click to close" : "Click to see breakdown"}</div>`;
    return `<span class="tip-bar" style="background:${bar}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b> <span>(${share})</span></div><div class="tip-path">${path}</div>${extra}</div>`;
  }
  function showTip(key, message, sticky) {
    const tip = card.querySelector("#tip"); if (!tip || !key || !engine.cur.has(key)) return hideTip();
    if (state.option === "popover" && state.drilled === key && !message) return hideTip();
    tip.innerHTML = tipHTML(key, message);
    const p = arcPoint(key); if (!p) return;
    tip.classList.add("is-on");
    const w = tip.offsetWidth, h = tip.offsetHeight, cw = card.clientWidth;
    let x, y;
    if (pointer) { x = pointer.x + 14; y = pointer.y + 16; if (x + w > cw - 8) x = pointer.x - w - 14; }
    else { x = p.x + (Math.cos(p.m) >= 0 ? 4 : -w - 4); y = p.y + (Math.sin(p.m) >= 0 ? 4 : -h - 4); }
    x = Math.max(8, Math.min(cw - w - 8, x)); y = Math.max(8, y);
    tip.style.left = x + "px"; tip.style.top = y + "px";
    clearTimeout(tipTimer); tipTimer = 0;
    if (sticky) tipTimer = setTimeout(() => { tipTimer = 0; if (state.hover !== key) hideTip(); else showTip(key); }, 1800);
  }
  function hideTip() { const tip = card.querySelector("#tip"); if (tip) tip.classList.remove("is-on"); }

  // ---------------------------------------------------------------- popover (option 2)
  let popKey = null;
  function renderPopover() {
    if (state.option !== "popover" || !state.drilled || state.table) return closePopover();
    if (popKey === state.drilled && card.querySelector(".dv-pop")) return;
    closePopover(true);
    const D = byId(state.drilled); popKey = D.id;
    const pop = document.createElement("div");
    pop.className = "dv-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", `${D.name} breakdown`);
    pop.innerHTML = `<div class="pop-head"><b>${D.name}</b><span>${money(D.value)} · ${pct(D.value, total())} of total</span></div>
      ${D.children.map((k, i) => `<div class="pop-row" style="animation-delay:${60 + i * 40}ms"><span class="lg-name">${k.name}</span><span class="lg-val">${money(k.value)}</span><span class="lg-pct">${pct(k.value, D.value)}</span>
        <div class="pop-bar"><i style="width:${(k.value / D.value) * 100}%;background:${k.unattributed ? "repeating-linear-gradient(45deg,var(--dv-crystal-dark) 0 2px,var(--dv-crystal-light) 2px 4px)" : `var(${k.color})`};animation-delay:${80 + i * 40}ms"></i></div></div>`).join("")}
      ${D.children.length === 1 ? `<p class="lg-note" style="margin:6px 0 0">The only ${D.name === "Paid Social" ? "platform" : "type"} with spend.</p>` : ""}`;
    card.appendChild(pop);
    // anchor next to the slice
    requestAnimationFrame(() => placePopover(pop, D));
    // keep it open while the pointer is on it, close shortly after leaving
    pop.onmouseenter = () => { popHovered = true; clearTimeout(popCloseTimer); };
    pop.onmouseleave = () => { popHovered = false; popCloseTimer = setTimeout(() => { if (!state.hover || !drillable(findKey(state.hover))) setOpen(null); }, MS.medium); };
  }
  // Place the popover next to the slice, never on top of it. Uses the slice's final (lifted) shape.
  function sliceBox(id) {
    const t = layout().arcs.find((a) => a.key === id) || engine.cur.get(id); const svg = engine.svg;
    if (!t || !svg) return null;
    const box = svg.getBoundingClientRect(), cb = card.getBoundingClientRect(), sc = box.width / 240;
    const ox = box.left - cb.left, oy = box.top - cb.top;
    let l = Infinity, r = -Infinity, tp = Infinity, bt = -Infinity;
    for (let i = 0; i <= 24; i++) {
      const ang = t.a0 + (t.a1 - t.a0) * (i / 24);
      for (const rad of [t.r0, t.r1]) {
        const x = ox + (C + (t.dx || 0) + Math.cos(ang) * rad) * sc, y = oy + (C + (t.dy || 0) + Math.sin(ang) * rad) * sc;
        l = Math.min(l, x); r = Math.max(r, x); tp = Math.min(tp, y); bt = Math.max(bt, y);
      }
    }
    return { l, r, t: tp, b: bt, cx: (l + r) / 2, cy: (tp + bt) / 2, m: (t.a0 + t.a1) / 2 };
  }
  function placePopover(pop, D) {
    const bb = sliceBox(D.id); if (!bb) return;
    const w = pop.offsetWidth, h = pop.offsetHeight, cw = card.clientWidth, ch = card.clientHeight, G = 8;
    const clampX = (x) => Math.max(G, Math.min(cw - w - G, x)), clampY = (y) => Math.max(G, Math.min(ch - h - G, y));
    const sides = {
      right: () => ({ x: bb.r + G, y: clampY(bb.cy - h / 2) }),
      left: () => ({ x: bb.l - w - G, y: clampY(bb.cy - h / 2) }),
      below: () => ({ x: clampX(bb.cx - w / 2), y: bb.b + G }),
      above: () => ({ x: clampX(bb.cx - w / 2), y: bb.t - h - G }),
    };
    // try the side the slice points to first
    const cx = Math.cos(bb.m), cy = Math.sin(bb.m);
    const h1 = cx >= 0 ? "right" : "left", h2 = cx >= 0 ? "left" : "right", v1 = cy >= 0 ? "below" : "above", v2 = cy >= 0 ? "above" : "below";
    const order = Math.abs(cx) >= Math.abs(cy) ? [h1, v1, v2, h2] : [v1, h1, h2, v2];
    // obstacles: the slice, and the legend when you're hovering from it (so the next rows stay reachable)
    const cb = card.getBoundingClientRect(), obs = [bb];
    const lg = card.querySelector(".dv-legend");
    if (hoverFromLegend && lg) { const r = lg.getBoundingClientRect(); obs.push({ l: r.left - cb.left, r: r.right - cb.left, t: r.top - cb.top, b: r.bottom - cb.top }); }
    const overlaps = (p) => obs.some((o) => p.x < o.r && p.x + w > o.l && p.y < o.b && p.y + h > o.t);
    const inside = (p) => p.x >= G - 0.5 && p.y >= G - 0.5 && p.x + w <= cw - G + 0.5 && p.y + h <= ch - G + 0.5;
    const cands = order.map((k) => sides[k]());
    const pick = cands.find((p) => !overlaps(p) && inside(p)) || cands.find((p) => !overlaps(p));
    pop.style.left = pick.x + "px"; pop.style.top = pick.y + "px";
    pop.style.setProperty("--ox", (bb.cx - pick.x) + "px"); pop.style.setProperty("--oy", (bb.cy - pick.y) + "px");
  }
  function closePopover(instant) {
    const pop = card.querySelector(".dv-pop"); popKey = null; popHovered = false;
    if (!pop) return;
    if (instant || state.reduced) return pop.remove();
    pop.classList.add("is-leaving"); setTimeout(() => pop.remove(), MS.superFast);
  }

  // ---------------------------------------------------------------- table view (card action)
  const openRows = new Set();
  function renderTable(box) {
    const T = total();
    box.innerHTML = `<table class="dv-table"><caption class="dv-sub" style="text-align:left;caption-side:top;padding:0 0 4px">Campaign spend by channel</caption>
      <thead><tr><th scope="col">Channel</th><th scope="col">Spend</th><th scope="col">% of total</th></tr></thead><tbody>
      ${state.data.channels.map((c) => `<tr><td>${drillable(c) ? `<button class="tbl-toggle" data-row="${c.id}" aria-expanded="${openRows.has(c.id)}" aria-label="${openRows.has(c.id) ? "Collapse" : "Expand"} ${c.name}">${openRows.has(c.id) ? ICON.minus : ICON.plus}</button>` : '<span class="tbl-spacer"></span>'}${c.name}</td><td>${money(c.value)}</td><td>${pct(c.value, T)}</td></tr>
        ${openRows.has(c.id) ? c.children.map((k) => `<tr class="is-child"><td>${k.name}</td><td>${money(k.value)}</td><td>${pct(k.value, T)}</td></tr>`).join("") : ""}`).join("")}
      </tbody></table>`;
    box.querySelectorAll(".tbl-toggle").forEach((b) => (b.onclick = () => { const id = b.dataset.row; openRows.has(id) ? openRows.delete(id) : openRows.add(id); renderTable(box); box.querySelector(`[data-row="${id}"]`).focus(); }));
  }

  // ---------------------------------------------------------------- interactions
  // Popover option: hovering a channel that has a breakdown opens its popover (no click needed).
  let popCloseTimer = 0, popHovered = false, suppressKey = null; // suppressKey: closed with Esc, stays closed until you move on
  let hoverFromLegend = false;
  function setHover(key, anchorEl) {
    if (state.hover === key) return;
    state.hover = key; hoverFromLegend = !!anchorEl;
    if (state.option === "popover") {
      const n = key ? findKey(key) : null;
      clearTimeout(popCloseTimer);
      if (key !== suppressKey) suppressKey = null;
      if (n && drillable(n) && key !== suppressKey) { if (state.drilled !== key) setOpen(key); hideTip(); return; }
      if (!n) { popCloseTimer = setTimeout(() => { if (!popHovered && !state.hover) setOpen(null); }, MS.medium); }
      else if (state.drilled) setOpen(null); // moved onto Display or Search
    }
    renderLegend(); renderArcs(MS.superFast * 1.5);
    if (key) showTip(key); else hideTip();
  }
  function setOpen(id) {
    state.prevDrilled = state.drilled; state.drilled = id;
    renderLegend(); renderArcs(); renderPopover(); renderCentre();
  }

  function activate(key) {
    const n = findKey(key); if (!n) return;
    if (n.parent) {
      // a breakdown slice: there's nothing deeper
      if (state.option === "sunburst") return toggleDrill(n.parent.id);
      return reject(key, "This is the most detailed level");
    }
    if (!drillable(n)) return reject(key, "No breakdown for this channel");
    toggleDrill(n.id);
  }

  function toggleDrill(id) {
    const next = state.option === "zoom" || state.option === "popover" ? id : (state.drilled === id ? null : id);
    state.prevDrilled = state.drilled; state.drilled = next;
    if (state.option === "zoom") state.hover = null;
    hideTip();
    renderAll();
    if (state.option === "zoom") { const f = card.querySelector(".lg-row"); if (f && card.contains(document.activeElement)) f.focus({ preventScroll: true }); }
  }

  function back() {
    if (!state.drilled) return;
    state.prevDrilled = state.drilled; state.drilled = null; state.hover = null;
    if (state.option === "popover") { suppressKey = state.prevDrilled; clearTimeout(popCloseTimer); }
    hideTip(); renderAll();
    if (state.option === "zoom") { const r = card.querySelector(`.lg-row[data-key="${state.prevDrilled}"]`); if (r) r.focus({ preventScroll: true }); }
    else if (state.option === "popover") { const r = card.querySelector(`.lg-row[data-key="${state.prevDrilled}"]`); if (r) r.focus({ preventScroll: true }); }
  }

  // Display, Search (and breakdown slices): shake + a short message, instead of doing nothing.
  function reject(key, msg) {
    const el = engine.els.get(key);
    if (el) { el.classList.remove("shake"); void el.getBoundingClientRect(); el.classList.add("shake"); }
    showTip(key, msg, true);
  }

  function wireChart() {
    const svg = engine.svg;
    const track = (e) => { const cb = card.getBoundingClientRect(); pointer = { x: e.clientX - cb.left, y: e.clientY - cb.top }; };
    svg.addEventListener("pointerover", (e) => { track(e); const k = e.target.dataset && e.target.dataset.key; if (k) setHover(k); });
    svg.addEventListener("pointermove", (e) => { track(e); if (state.hover && card.querySelector("#tip.is-on") && !tipTimer) showTip(state.hover); });
    svg.addEventListener("pointerout", (e) => { const to = e.relatedTarget; if (!to || !to.dataset || !to.dataset.key) { pointer = null; setHover(null); } });
    svg.addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.key; if (k) activate(k); else if (state.option === "popover") back(); });
  }

  function wireCard() {
    const info = card.querySelector("#info-btn");
    const showInfo = () => { const tip = card.querySelector("#tip"); tip.innerHTML = `<div class="tip-body"><div class="tip-path">How campaign spend splits across channels for the selected dates. Channels with › can be opened to see what they're made of.</div></div>`; tip.classList.add("is-on"); const b = info.getBoundingClientRect(), cb = card.getBoundingClientRect(); tip.style.left = Math.max(8, b.right - cb.left - tip.offsetWidth) + "px"; tip.style.top = (b.bottom - cb.top + 6) + "px"; };
    info.onmouseenter = showInfo; info.onfocus = showInfo; info.onmouseleave = hideTip; info.onblur = hideTip;

    const btn = card.querySelector("#menu-btn");
    btn.onclick = (e) => { e.stopPropagation(); toggleMenu(!state.menu); };
  }

  function toggleMenu(open) {
    state.menu = open;
    const btn = card.querySelector("#menu-btn"); btn.setAttribute("aria-expanded", open);
    const old = card.querySelector(".menu"); if (old) old.remove();
    if (!open) return;
    const m = document.createElement("div"); m.className = "menu"; m.setAttribute("role", "menu");
    const ok = state.data.status === "ok";
    m.innerHTML = `${ok ? `<button class="menu-item" role="menuitem" data-act="table">${state.table ? "View as Chart" : "View as Table"}</button>` : ""}
      ${ok ? `<button class="menu-item" role="menuitem" data-act="csv">Download CSV</button>` : ""}
      ${ok && state.drilled ? `<button class="menu-item" role="menuitem" data-act="reset">Reset View</button>` : ""}
      ${!ok ? `<button class="menu-item" role="menuitem" data-act="none" disabled>No actions while ${state.data.status === "loading" ? "loading" : "there's no data"}</button>` : ""}`;
    card.appendChild(m);
    const first = m.querySelector(".menu-item"); if (first) first.focus();
    m.onclick = (e) => {
      const act = e.target.dataset.act; if (!act) return;
      toggleMenu(false);
      if (act === "table") { state.table = !state.table; renderContent(); card.querySelector("#menu-btn").focus(); }
      if (act === "csv") downloadCSV();
      if (act === "reset") back();
    };
  }

  function downloadCSV() {
    const lines = [["Channel", "Type", "Spend ($K)", "% of total"]], T = total();
    state.data.channels.forEach((c) => { lines.push([c.name, "", c.value, pct(c.value, T)]); (c.children || []).forEach((k) => lines.push([c.name, k.name, k.value, pct(k.value, T)])); });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.map((l) => l.join(",")).join("\n")], { type: "text/csv" }));
    a.download = "campaign-spend.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  // Keyboard: arrows move through legend rows, Enter/Space opens, Esc goes back.
  card.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.menu) { toggleMenu(false); card.querySelector("#menu-btn").focus(); return; }
      back(); return;
    }
    if (e.target.classList.contains("lg-row") && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const rows = [...card.querySelectorAll(".lg-row")], i = rows.indexOf(e.target);
      const n = rows[(i + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length]; n.focus(); e.preventDefault();
    }
  });
  document.addEventListener("click", (e) => {
    if (!e.target.isConnected) return; // the clicked element was re-rendered inside the card
    if (state.menu && !e.target.closest(".menu")) toggleMenu(false);
    if (state.option === "popover" && state.drilled && !card.contains(e.target)) back();
  });
  window.addEventListener("resize", () => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, byId(state.drilled)); });

  // ---------------------------------------------------------------- control panel
  function segmented(el, items, current, onPick) {
    el.innerHTML = items.map(([id, label]) => `<button class="Core-Segmented-Button ${id === current ? "is-active" : ""}" role="radio" aria-checked="${id === current}" data-id="${id}">${label}</button>`).join("");
    el.querySelectorAll("button").forEach((b) => (b.onclick = () => onPick(b.dataset.id)));
    el.onkeydown = (e) => {
      if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
      const bs = [...el.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
      const n = bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length]; n.focus(); n.click(); e.preventDefault();
    };
  }

  function syncPanel() {
    segmented(document.getElementById("option-group"), Object.entries(OPTIONS).map(([k, o]) => [k, o.label]), state.option, (id) => {
      state.option = id; state.drilled = null; state.prevDrilled = null; state.hover = null; legendSig = "";
      saveHash(); renderContent(); focusSeg("option-group", id);
    });
    segmented(document.getElementById("case-group"), Object.entries(CASES).map(([k, c]) => [k, c.label]), state.caseId, (id) => {
      state.caseId = id; state.data = makeData(id); state.drilled = null; state.prevDrilled = null; state.hover = null; state.table = false; legendSig = "";
      saveHash(); renderContent(); syncPanel(); focusSeg("case-group", id);
    });
    segmented(document.getElementById("width-group"), [["wide", "Wide"], ["narrow", "Narrow"]], state.narrow ? "narrow" : "wide", (id) => {
      state.narrow = id === "narrow"; card.classList.toggle("is-narrow", state.narrow); saveHash(); legendSig = ""; renderAll(true); focusSeg("width-group", id);
      setTimeout(() => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, byId(state.drilled)); }, MS.medium + 20);
    });
    document.getElementById("case-notes").innerHTML = `<p>${CASES[state.caseId].note}</p>`;
  }
  const focusSeg = (group, id) => { const b = document.querySelector(`#${group} [data-id="${id}"]`); if (b) b.focus(); };
  const saveHash = () => history.replaceState(null, "", `#option=${state.option}&case=${state.caseId}${state.narrow ? "&width=narrow" : ""}`);

  const rm = document.getElementById("reduced-motion");
  rm.checked = state.reduced;
  rm.onchange = () => { state.reduced = rm.checked; document.body.classList.toggle("reduced", state.reduced); };
  document.body.classList.toggle("reduced", state.reduced);

  // ---------------------------------------------------------------- start
  function start() {
    state.data = makeData(state.caseId);
    renderCard();
    syncPanel();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
