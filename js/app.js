/* Campaign spend donut: drill-down prototype.
   Plain JS + SVG, no build step. Colours come from CORE UI tokens, read at runtime.
   The data is a tree (channel › type › campaign), and every option works at any depth. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, START = -Math.PI / 2, C = 120; // SVG viewBox is 240 x 240, centre at 120
  // CORE UI radial: bar width is 20% of the radius by default.
  const RING = { r0: 80, r1: 100 };
  const MS = { superFast: 100, fast: 200, medium: 300, slow: 400 }; // CORE UI timing tokens

  // ---------------------------------------------------------------- options + edge cases
  const OPTIONS = {
    zoom: { label: "Zoom in Place" },
    popover: { label: "Popover" },
    sunburst: { label: "Sunburst" },
    split: { label: "Split the Slice" },
    arc: { label: "Outer Arc" },
  };

  const STATUSES = { ok: "Loaded", loading: "Loading", empty: "Empty", error: "Error" };
  // Combinable data flags. "brief" ones answer the design brief; "scale" ones go beyond it.
  const FLAGS = {
    single: { group: "edge", label: "Single child", hint: "Paid Social has only one platform. It still opens, and says so." },
    unattributed: { group: "edge", label: "Unattributed spend", hint: "Part of Email isn't tagged to a type. It shows as its own part instead of stretching the rest to 100%." },
    multi: { group: "scale", label: "Multi-level", hint: "Breakdowns with their own breakdown, e.g. Email › Promotions › Black Friday." },
    many: { group: "scale", label: "Many small channels", hint: "Tiny channels are grouped into Other, which opens like any channel." },
  };

  // Like the CORE UI sunburst: every child is the same lighter tint of its parent's colour, split by white gaps.
  const childTint = (parentColour) => `color-mix(in srgb, ${parentColour} 55%, var(--coreui-card-primary-background))`;

  // node spec: [name, value, children?, unattributed?]
  function makeData(status, f) {
    if (status !== "ok") return { status, channels: [], nodes: new Map() };
    const email = f.unattributed
      ? [["Promotions", 30, f.multi ? [["Black Friday", 14], ["Spring sale", 10], ["Clearance", 6]] : null],
         ["Newsletters", 18, f.multi ? [["Weekly digest", 11], ["Monthly roundup", 7]] : null],
         ["Triggered", 10], ["Unattributed", 12, null, true]]
      : [["Promotions", 30, f.multi ? [["Black Friday", 14], ["Spring sale", 10], ["Clearance", 6]] : null],
         ["Newsletters", 22, f.multi ? [["Weekly digest", 14], ["Monthly roundup", 8]] : null],
         ["Triggered", 18]];
    const social = f.single
      ? [["Meta", 50, f.multi ? [["Facebook", 30], ["Instagram", 20]] : null]]
      : [["Meta", 26, f.multi ? [["Facebook", 16], ["Instagram", 10]] : null], ["TikTok", 14], ["LinkedIn", 10]];
    let spec = [["Email", 70, email], ["Paid Social", 50, social], ["Display", 30], ["Search", 30], ["Direct mail", 20, [["Catalog", 12], ["Postcards", 8]]]];
    if (f.many) {
      spec[4] = ["Direct mail", 10, [["Catalog", 6], ["Postcards", 4]]];
      spec.push(["Other (4)", 10, [["SMS", 4], ["Podcast", 3], ["Affiliate", 2], ["Out of home", 1]]]);
    }
    const nodes = new Map();
    const build = ([name, value, kids, unattributed], parent, id, color) => {
      const n = { id, name, value, parent, depth: parent ? parent.depth + 1 : 0, color, unattributed: !!unattributed, children: null };
      nodes.set(id, n);
      if (kids && kids.length) n.children = kids.map((k, j) => build(k, n, `${id}-${j}`, childTint(color)));
      return n;
    };
    const channels = spec.map((s, i) => build(s, null, "c" + i, `var(--theme_data-sequence-1_color-${(i % 6) + 1})`));
    return { status: "ok", channels, nodes };
  }

  // ---------------------------------------------------------------- colour helpers (tokens -> rgb, for tweening)
  const probe = document.createElement("span");
  probe.style.display = "none"; document.getElementById("demo-frame").appendChild(probe); // resolve inside the themed frame
  let colourCache = {};
  function rgb(expr) {
    if (!expr.includes("(")) expr = `var(${expr})`; // bare token name
    if (colourCache[expr]) return colourCache[expr];
    probe.style.color = expr;
    const c = getComputedStyle(probe).color, m = c.match(/[\d.]+/g).map(Number);
    const out = c.startsWith("color(") ? m.slice(0, 3).map((v) => v * 255) : m.slice(0, 3); // color-mix() computes to color(srgb r g b)
    return (colourCache[expr] = out);
  }
  const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;
  // Unattributed is still one of the parent's parts, so it gets the same tint as its siblings.
  const swatch = (n) => n.color;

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
    status: STATUSES[params.get("status")] ? params.get("status") : "ok",
    flags: Object.fromEntries(Object.keys(FLAGS).map((k) => [k, (params.get("cases") || "").split(",").includes(k)])),
    narrow: params.get("width") === "narrow",
    theme: params.get("theme") === "dark" ? "dark" : "light",
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    data: null,
    drilled: null,     // id of the node that is open (zoom: the level you're looking at)
    prevDrilled: null,
    hover: null,       // id under the pointer or keyboard focus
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
          const a = { key: k, data: g.data, drillable: g.drillable, hatch: g.hatch, leaving: g.leaving };
          for (const p of ["a0", "a1", "r0", "r1", "dx", "dy"]) a[p] = lerp(f[p] || 0, g[p] || 0, e);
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

  // ---------------------------------------------------------------- tree helpers
  const total = () => state.data.channels.reduce((s, c) => s + c.value, 0);
  const node = (id) => (id ? state.data.nodes.get(id) || null : null);
  const top = (n) => { while (n && n.parent) n = n.parent; return n; };
  const lineage = (n) => { const out = []; while (n) { out.unshift(n); n = n.parent; } return out; }; // channel ... n
  const drillable = (n) => !!(n && n.children && n.children.length);
  const siblings = (n) => (n.parent ? n.parent.children : state.data.channels);
  const shareOf = (n) => (n.parent ? n.parent.value : total());
  const ofWhat = (n) => (n.parent ? n.parent.name : "total");
  const money = (v) => "$" + (Math.round(v * 10) / 10) + "K";
  const pct = (v, of) => (of ? Math.round((v / of) * 100) : 0) + "%";
  const maxDepth = () => { let d = 0; state.data.nodes.forEach((n) => (d = Math.max(d, n.depth))); return d; };
  const kindWord = (n) => (n.depth === 0 ? (n.name === "Paid Social" ? "platform" : "type") : "campaign");

  // angles of a set of nodes laid out between a0 and a1
  function spread(list, a0, a1) {
    const sum = list.reduce((s, n) => s + n.value, 0); let a = a0; const out = {};
    list.forEach((n) => { const s = (n.value / sum) * (a1 - a0); out[n.id] = { a0: a, a1: a + s }; a += s; });
    return out;
  }
  // children are sized against their parent's value (so an unattributed remainder keeps its true share)
  function childSpread(p, a0, a1) {
    let a = a0; const out = {};
    p.children.forEach((k) => { const s = (k.value / p.value) * (a1 - a0); out[k.id] = { a0: a, a1: a + s }; a += s; });
    return out;
  }
  // every node's angle when the whole tree shares one circle (sunburst, split, outer arc)
  function globalAngles() {
    const out = spread(state.data.channels, START, START + TAU);
    const walk = (n) => { if (!drillable(n)) return; Object.assign(out, childSpread(n, out[n.id].a0, out[n.id].a1)); n.children.forEach(walk); };
    state.data.channels.forEach(walk);
    return out;
  }
  // zoom: the items and angles of the level you're looking at (null = all channels)
  const levelItems = (v) => (v ? v.children : state.data.channels);
  const levelAngles = (v) => (v ? childSpread(v, START, START + TAU) : spread(state.data.channels, START, START + TAU));

  const arc = (n, ang, ring) => ({
    key: n.id, data: n, drillable: drillable(n),
    a0: ang.a0, a1: ang.a1, r0: ring.r0, r1: ring.r1, op: 1, dx: 0, dy: 0, col: rgb(n.color), hatch: false,
  });

  // rings for 1..4 levels sharing the space between the hole and the edge (CORE UI: no more than 4 rings)
  function rings(count, inner, outer) {
    const gap = 4, w = (outer - inner - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, i) => ({ r0: inner + i * (w + gap), r1: inner + i * (w + gap) + w }));
  }

  // Split option: which channel is split by hovering it (kept a moment after the pointer leaves)
  let splitHoverId = null, splitTimer = 0;

  // Which channel is "in focus" right now (hover wins over the open one)
  function focusGroup() {
    if (state.hover) return top(node(state.hover));
    if (state.drilled && state.option !== "zoom") return top(node(state.drilled));
    return null;
  }

  // ---------------------------------------------------------------- per-option target layouts
  function layout() {
    const D = node(state.drilled), P = node(state.prevDrilled);
    const H = state.hover, HN = node(H), G = focusGroup();
    const grey = (a) => { a.col = rgb("--dv-muted"); a.hatch = false; return a; };
    const dim = (a) => { if (G && top(a.data) !== G) grey(a); return a; };
    const lift = (a) => { if (H === a.key) a.r1 += 4; return a; };
    const arcs = [];
    let enter, exit, dur = MS.medium;

    switch (state.option) {
      case "zoom": {
        const items = levelItems(D), ang = levelAngles(D);
        items.forEach((n) => { const a = lift(arc(n, ang[n.id], RING)); if (HN && H !== n.id && items.includes(HN)) grey(a); arcs.push(a); });
        const parentId = (n) => (n && n.parent ? n.parent.id : null);
        const collapse = (list, pivot, k) => { const i = list.findIndex((n) => n.id === k), pi = list.indexOf(pivot); const e = i < pi ? START : START + TAU; return { a0: e, a1: e, op: 0 }; };
        if (D && parentId(D) === (P ? P.id : null) && P !== D) {
          // going in: D's children grow out of D's slice; its siblings get pushed off the ring
          const sp = levelAngles(D.parent)[D.id], kids = childSpread(D, sp.a0, sp.a1), sib = levelItems(D.parent);
          enter = (k) => (kids[k] ? Object.assign({}, kids[k], { col: rgb(D.color), r1: RING.r1 }) : {});
          exit = (k) => (k === D.id ? { a0: START, a1: START + TAU, op: 0 } : collapse(sib, D, k));
          dur = MS.slow;
        } else if (P && parentId(P) === (D ? D.id : null)) {
          // coming back: P's children fold into P's slice; its siblings slide back in
          const sp = ang[P.id], kids = drillable(P) ? childSpread(P, sp.a0, sp.a1) : {};
          enter = (k) => (k === P.id ? { a0: START, a1: START + TAU, op: 0 } : collapse(items, P, k));
          exit = (k) => (kids[k] ? Object.assign({}, kids[k], { col: rgb(P.color), op: 1 }) : {});
          dur = MS.slow;
        }
        break;
      }
      case "popover": {
        const ang = spread(state.data.channels, START, START + TAU);
        state.data.channels.forEach((c) => {
          const a = arc(c, ang[c.id], RING);
          if (D === c) { const m = (a.a0 + a.a1) / 2; a.dx = Math.cos(m) * 6; a.dy = Math.sin(m) * 6; a.r1 += 4; }
          else if (D) grey(a);
          if (!D) dim(a);
          arcs.push(lift(a));
        });
        dur = MS.fast;
        break;
      }
      case "sunburst": {
        // one ring per level, all on screen
        const ang = globalAngles(), R = rings(maxDepth() + 1, maxDepth() >= 2 ? 44 : 56, 100);
        state.data.nodes.forEach((n) => { const a = dim(arc(n, ang[n.id], R[n.depth])); if (H === n.id) a.r1 += 3; arcs.push(a); });
        arcs.sort((x, y) => x.data.depth - y.data.depth);
        dur = MS.fast;
        break;
      }
      case "split": {
        // a split slice is replaced by its parts in place, each level standing a little prouder
        const ang = globalAngles(), open = new Set(lineage(D).map((n) => n.id));
        if (splitHoverId) open.add(splitHoverId);
        const ringAt = (d) => ({ r0: RING.r0 - 2 * d, r1: RING.r1 + 6 * d });
        const place = (n) => { if (open.has(n.id) && drillable(n)) n.children.forEach(place); else arcs.push(lift(dim(arc(n, ang[n.id], ringAt(n.depth))))); };
        state.data.channels.forEach(place);
        enter = (k) => { const n = node(k); if (n && n.parent && !engine.cur.has(n.id)) return { col: rgb(n.parent.color), r0: ringAt(n.parent.depth).r0, r1: ringAt(n.parent.depth).r1, op: 1 }; return { op: 1 }; };
        exit = (k) => { const n = node(k); return n && n.parent ? { col: rgb(n.parent.color), r0: ringAt(n.parent.depth).r0, r1: ringAt(n.parent.depth).r1, op: 1 } : {}; };
        dur = MS.fast;
        break;
      }
      case "arc": {
        // the base ring, plus one outer arc for every open level
        const ang = globalAngles(), path = lineage(D).filter(drillable), R = path.length ? rings(path.length + 1, [0, 62, 50, 42][path.length], 102) : [RING];
        state.data.channels.forEach((c) => arcs.push(lift(dim(arc(c, ang[c.id], R[0])))));
        path.forEach((p, i) => p.children.forEach((k) => arcs.push(lift(dim(arc(k, ang[k.id], R[i + 1]))))));
        enter = (k) => { const n = node(k); if (!n || !n.parent) return {}; const r = R[Math.max(0, path.indexOf(n.parent))].r1; return { r0: r, r1: r, op: 1 }; };
        exit = (k, a) => ({ r1: a.r0, op: 0 });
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
    infoFilled: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="var(--coreui-status-info-fill)"/><rect x="7.1" y="7" width="1.8" height="4.6" rx=".6" fill="var(--coreui-status-info-icon-background)"/><circle cx="8" cy="4.9" r="1.05" fill="var(--coreui-status-info-icon-background)"/></svg>',
    kebab: '<svg viewBox="0 0 16 16"><circle cx="8" cy="3" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="8" cy="13" r="1.5"/></svg>',
    chev: '<svg class="lg-chev" viewBox="0 0 12 12"><path d="M4.3 2.3 8 6l-3.7 3.7-1-1L6 6 3.3 3.3l1-1Z"/></svg>',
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
          <button class="Core-Button Core-Button--icon" id="menu-btn" aria-label="More Actions" data-tooltip="More Actions" aria-haspopup="menu" aria-expanded="false">${ICON.kebab}</button>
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
    // Card actions only apply to data: hidden (not disabled) while there's none, per CORE UI Disable vs Hide
    const mb = card.querySelector("#menu-btn"); if (mb) mb.hidden = d.status !== "ok";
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
        <div class="Core-Graphic-Message-Paragraph">Something went wrong. Please try again.</div>
        <button type="button" class="Core-Button Core-Button--secondary" id="retry">Try Again</button></div>`;
      engine.svg = null;
      box.querySelector("#retry").onclick = () => { setStatus("loading"); setTimeout(() => setStatus("ok"), 900); };
      return;
    }
    if (state.table) { renderTable(box); engine.svg = null; return; }

    box.innerHTML = `
      <div class="dv-path" id="path"></div>
      <div class="dv-body">
        <div class="chart">
          <svg viewBox="0 0 240 240" role="img" aria-label="Donut chart of campaign spend by channel">
            <defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="var(--dv-muted-light)"/><rect width="2" height="5" fill="var(--dv-muted)"/></pattern></defs>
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
    el.style.display = state.option === "zoom" ? "" : "none";
    const D = node(state.drilled);
    if (state.option !== "zoom" || !D) { el.innerHTML = ""; return; }
    const chain = lineage(D);
    el.innerHTML = `<button class="crumb" data-to="">All channels</button>` + chain.map((n, i) =>
      `<span class="crumb-sep anim-in">›</span><button class="crumb anim-in" data-to="${n.id}" ${i === chain.length - 1 ? 'aria-current="page"' : ""}>${n.name}</button>`).join("");
    el.querySelectorAll(".crumb:not([aria-current])").forEach((b) => (b.onclick = () => goTo(b.dataset.to || null)));
  }

  // the node whose number the centre shows
  function centreNode() {
    if (state.option === "popover") return null;
    if (state.drilled) return node(state.drilled);
    if (state.option === "split" && splitHoverId) return node(splitHoverId);
    return null;
  }

  let centreAnim = 0, centreShown = null;
  function renderCentre() {
    const box = card.querySelector(".centre"); if (!box) return;
    const D = centreNode(), T = total();
    const value = D ? D.value : T;
    const label = D ? (state.option === "zoom" ? `${D.name} · ${pct(D.value, shareOf(D))} of ${ofWhat(D)}` : D.name) : "Total spend";
    const extra = D && state.option === "zoom" && drillable(D) && D.children.length === 1 ? `All in ${D.children[0].name}` : "";
    box.querySelector(".centre-label").textContent = label;
    box.querySelector(".centre-extra").textContent = extra;
    // count the number between values (motion explains the change)
    const el = box.querySelector(".centre-value"), from = centreShown == null ? value : centreShown, t0 = performance.now(), dur = state.reduced ? 0 : MS.medium;
    cancelAnimationFrame(centreAnim);
    const tick = (now) => { const t = dur ? Math.min(1, (now - t0) / dur) : 1, v = from + (value - from) * easeStandard(t); el.textContent = money(Math.round(v)); centreShown = v; if (t < 1) centreAnim = requestAnimationFrame(tick); else centreShown = value; };
    centreAnim = requestAnimationFrame(tick);
  }

  function legendRows() {
    const D = node(state.drilled), rows = [];
    const row = (n, depth) => ({ n, key: n.id, depth, p: pct(n.value, shareOf(n)), drillable: drillable(n), expanded: false });
    if (state.option === "zoom") {
      levelItems(D).forEach((n) => rows.push(row(n, 0)));
      return { head: D ? `${D.name} · % of ${D.name}` : "All channels · % of total", rows };
    }
    // other options: channels, with the open path expanded underneath
    const open = new Set(state.option === "popover" ? [] : lineage(D).map((n) => n.id));
    const add = (list, depth) => list.forEach((n) => { const r = row(n, depth); rows.push(r); if (open.has(n.id) && drillable(n)) { r.expanded = true; add(n.children, depth + 1); } });
    add(state.data.channels, 0);
    return { head: null, rows };
  }

  let legendSig = "";
  function renderLegend(force) {
    const box = card.querySelector(".dv-legend"); if (!box) return;
    const { head, rows } = legendRows();
    const sig = state.option + "|" + state.drilled + "|" + JSON.stringify(state.flags) + "|" + state.narrow;
    if (sig !== legendSig || force) {
      const changedLevel = legendSig.split("|")[1] !== String(state.drilled) && state.option === "zoom";
      legendSig = sig;
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
      const D = state.option === "popover" ? null : node(state.drilled);
      let note = "";
      if (D && drillable(D) && D.children.length === 1) note = `${D.name} has only one ${kindWord(D)}, so it's 100% ${D.children[0].name}.`;
      if (D && drillable(D) && D.children.some((k) => k.unattributed)) note = `${money(D.children.find((k) => k.unattributed).value)} of ${D.name} isn't tagged to a ${kindWord(D)} yet.`;
      box.innerHTML = `${head ? `<p class="lg-head">${head}</p>` : ""}
        <ul class="lg-list ${changedLevel ? "anim-in" : ""}" role="list">
          ${rows.map((r, i) => `<li><button class="lg-row ${r.depth ? "is-child" : ""} ${r.drillable ? "is-drillable" : ""} ${r.expanded ? "is-expanded" : ""}"
              data-key="${r.key}" style="animation-delay:${i * 30}ms;${r.depth ? `padding-left:${5 + 18 * r.depth}px` : ""}"
              aria-label="${r.n.name}, ${money(r.n.value)}, ${r.p}${r.drillable ? ", has breakdown" : ""}" ${r.drillable ? `aria-expanded="${r.expanded}"` : ""}>
              <span class="lg-swatch" style="background:${r.n.color}"></span>
              <span class="lg-name">${r.n.name}</span><span class="lg-val">${money(r.n.value)}</span><span class="lg-pct">${r.p}</span>
              <span>${r.drillable ? ICON.chev : ""}</span></button></li>`).join("")}
        </ul>${note ? `<p class="lg-note">${note}</p>` : ""}`;
      box.querySelectorAll(".lg-row").forEach((b) => {
        b.onclick = () => activate(b.dataset.key);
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
      const n = node(b.dataset.key), inG = G && top(n) === G, isHover = state.hover === b.dataset.key;
      if (state.option === "zoom") {
        b.classList.toggle("is-active", isHover);
        b.classList.toggle("is-dim", !!(state.hover && !isHover && node(state.hover) && siblings(node(state.hover)).includes(n)));
      } else {
        b.classList.toggle("is-active", !!(isHover || inG));
        b.classList.toggle("is-dim", !!(G && !inG));
      }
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
  // CORE UI data-viz tooltip: colour bar, bold value, (percent), then the path ("Email | Promotions | Black Friday").
  function tipHTML(key, message) {
    const n = node(key);
    const path = lineage(n).map((x) => x.name).join(" | ");
    const list = () => `<ul>${n.children.map((k) => `<li><span>${k.name}</span><span>${pct(k.value, n.value)}</span></li>`).join("")}</ul>`;
    let extra = "";
    if (message) extra = `<div class="tip-hint">${message}</div>`;
    else if (!drillable(n)) extra = n.depth === 0 ? `<div class="tip-hint">No breakdown for this channel</div>` : "";
    else if (state.option === "sunburst") extra = list();
    else if (state.option === "split") extra = list();
    else if (state.option === "arc") extra = `<div class="tip-hint">${lineage(node(state.drilled)).includes(n) ? "Click to close" : "Click to see breakdown"}</div>`;
    else extra = `<div class="tip-hint">Click to see breakdown</div>`;
    if (!message && state.option === "split" && drillable(n) && n.depth > 0 && !lineage(node(state.drilled)).includes(n)) extra += `<div class="tip-hint">Click to split it further</div>`;
    return `<span class="tip-bar" style="background:${swatch(n)}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b> <span>(${pct(n.value, shareOf(n))})</span></div><div class="tip-path">${path}</div>${extra}</div>`;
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
  let popKey = null, popNodeId = null; // popKey: the channel it's anchored to; popNodeId: the level shown inside it
  function renderPopover() {
    if (state.option !== "popover" || !state.drilled || state.table) return closePopover();
    if (popKey === state.drilled && card.querySelector(".dv-pop")) return;
    closePopover(true);
    const D = node(state.drilled); popKey = D.id; popNodeId = D.id;
    const pop = document.createElement("div");
    pop.className = "dv-pop"; pop.setAttribute("role", "dialog");
    card.appendChild(pop);
    fillPopover(pop);
    requestAnimationFrame(() => placePopover(pop, D));
    // keep it open while the pointer is on it, close shortly after leaving
    pop.onmouseenter = () => { popHovered = true; clearTimeout(popCloseTimer); };
    pop.onmouseleave = () => { popHovered = false; popCloseTimer = setTimeout(() => { if (!state.hover || !drillable(node(state.hover))) setOpen(null); }, MS.medium); };
  }
  // the popover's content; a breakdown with its own breakdown opens inside the popover
  function fillPopover(pop) {
    const N = node(popNodeId), chain = lineage(N);
    pop.setAttribute("aria-label", `${N.name} breakdown`);
    pop.innerHTML = `<div class="pop-head"><span class="pop-crumbs">${chain.map((n, i) => i < chain.length - 1
        ? `<button class="crumb" data-node="${n.id}">${n.name}</button><span class="crumb-sep">›</span>` : `<b>${n.name}</b>`).join("")}</span>
        <span class="pop-meta">${money(N.value)} · ${pct(N.value, shareOf(N))} of ${ofWhat(N)}</span></div>
      ${N.children.map((k, i) => `<div class="pop-row ${drillable(k) ? "is-drillable" : ""}" ${drillable(k) ? `role="button" tabindex="0" data-node="${k.id}" aria-label="${k.name}, open breakdown"` : ""} style="animation-delay:${60 + i * 40}ms">
          <span class="lg-name">${k.name}</span><span class="lg-val">${money(k.value)}</span><span class="lg-pct">${pct(k.value, N.value)}</span><span class="pop-chev">${drillable(k) ? ICON.chev : ""}</span>
          <div class="pop-bar"><i style="width:${(k.value / N.value) * 100}%;background:${swatch(k)};animation-delay:${80 + i * 40}ms"></i></div></div>`).join("")}
      ${N.children.length === 1 ? `<p class="lg-note" style="margin:6px 0 0">The only ${kindWord(N)} with spend.</p>` : ""}`;
    pop.querySelectorAll("[data-node]").forEach((el) => {
      const go = () => { popNodeId = el.dataset.node; fillPopover(pop); const f = pop.querySelector(".pop-row.is-drillable, .crumb"); if (f && pop.contains(document.activeElement)) f.focus(); };
      el.onclick = (e) => { e.stopPropagation(); go(); };
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    });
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
    const pick = cands.find((p) => !overlaps(p) && inside(p)) || cands.find((p) => !overlaps(p)) || cands[0];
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
    const rows = (list) => list.map((n) => `<tr class="${n.depth ? "is-child" : ""}"><td style="${n.depth ? `padding-left:${8 + 24 * n.depth}px` : ""}">${drillable(n)
        ? `<button class="tbl-toggle" data-row="${n.id}" aria-expanded="${openRows.has(n.id)}" aria-label="${openRows.has(n.id) ? "Collapse" : "Expand"} ${n.name}">${openRows.has(n.id) ? ICON.minus : ICON.plus}</button>`
        : '<span class="tbl-spacer"></span>'}${n.name}</td><td>${money(n.value)}</td><td>${pct(n.value, T)}</td></tr>${openRows.has(n.id) && drillable(n) ? rows(n.children) : ""}`).join("");
    box.innerHTML = `<table class="dv-table"><caption class="dv-sub" style="text-align:left;caption-side:top;padding:0 0 4px">Campaign spend by channel</caption>
      <thead><tr><th scope="col">Channel</th><th scope="col">Spend</th><th scope="col">% of total</th></tr></thead><tbody>${rows(state.data.channels)}</tbody></table>`;
    box.querySelectorAll(".tbl-toggle").forEach((b) => (b.onclick = () => { const id = b.dataset.row; openRows.has(id) ? openRows.delete(id) : openRows.add(id); renderTable(box); box.querySelector(`[data-row="${id}"]`).focus(); }));
  }

  // ---------------------------------------------------------------- interactions
  // Popover option: hovering a channel that has a breakdown opens its popover (no click needed).
  let popCloseTimer = 0, popHovered = false, suppressKey = null; // suppressKey: closed with Esc, stays closed until you move on
  let hoverFromLegend = false;
  function setHover(key, anchorEl) {
    if (state.hover === key) return;
    state.hover = key; hoverFromLegend = !!anchorEl;
    const n = node(key);
    if (state.option === "popover") {
      clearTimeout(popCloseTimer);
      if (key !== suppressKey) suppressKey = null;
      if (n && n.depth === 0 && drillable(n) && key !== suppressKey) { if (state.drilled !== key) setOpen(key); hideTip(); return; }
      if (!n) { popCloseTimer = setTimeout(() => { if (!popHovered && !state.hover) setOpen(null); }, MS.medium); }
      else if (state.drilled) setOpen(null); // moved onto Display or Search
    }
    if (state.option === "split") {
      // Split option: hovering a channel splits it; it joins back up a moment after you leave it
      const c = top(n);
      clearTimeout(splitTimer);
      if (c && drillable(c)) { if (splitHoverId !== c.id) { splitHoverId = c.id; renderCentre(); } }
      else if (splitHoverId) {
        const leave = () => { splitHoverId = null; renderArcs(); renderCentre(); };
        if (n) leave(); else splitTimer = setTimeout(leave, MS.fast);
      }
    }
    renderLegend(); renderArcs(MS.superFast * 1.5);
    if (key) showTip(key); else hideTip();
  }
  function setOpen(id) {
    state.prevDrilled = state.drilled; state.drilled = id;
    renderLegend(); renderArcs(); renderPopover(); renderCentre();
  }

  function activate(key) {
    const n = node(key); if (!n) return;
    if (!drillable(n)) {
      if (state.option === "sunburst" && n.parent) return setDrilled(state.drilled === n.parent.id ? n.parent.parent && n.parent.parent.id : n.parent.id);
      return reject(key, n.depth === 0 ? "No breakdown for this channel" : "This is the most detailed level");
    }
    if (state.option === "zoom" || state.option === "popover") return setDrilled(n.id);
    // sunburst, split, outer arc: clicking what's open closes that level
    setDrilled(state.drilled === n.id || lineage(node(state.drilled)).includes(n) ? (n.parent ? n.parent.id : null) : n.id);
  }

  function setDrilled(id) {
    state.prevDrilled = state.drilled; state.drilled = id || null;
    if (state.option === "zoom") state.hover = null;
    hideTip();
    renderAll();
    if (state.option === "zoom") { const f = card.querySelector(".lg-row"); if (f && card.contains(document.activeElement)) f.focus({ preventScroll: true }); }
  }
  const goTo = (id) => { const was = state.drilled; setDrilled(id); const r = card.querySelector(`.lg-row[data-key="${was}"]`); if (r) r.focus({ preventScroll: true }); };

  // Esc and the path: one level up
  function back() {
    if (!state.drilled) return;
    const D = node(state.drilled);
    if (state.option === "popover") {
      state.prevDrilled = state.drilled; state.drilled = null; state.hover = null;
      suppressKey = state.prevDrilled; clearTimeout(popCloseTimer);
      hideTip(); renderAll();
      const r = card.querySelector(`.lg-row[data-key="${state.prevDrilled}"]`); if (r) r.focus({ preventScroll: true });
      return;
    }
    state.hover = null;
    goTo(D.parent ? D.parent.id : null);
  }
  function resetView() { state.hover = null; setDrilled(null); }

  // Display, Search (and the most detailed slices): shake + a short message, instead of doing nothing.
  function reject(key, msg) {
    const el = engine.els.get(key);
    if (el) { el.classList.remove("shake"); void el.getBoundingClientRect(); el.classList.add("shake"); }
    showTip(key, msg, true);
  }

  function wireChart() {
    const svg = engine.svg;
    const track = (e) => { const cb = card.getBoundingClientRect(); pointer = { x: e.clientX - cb.left, y: e.clientY - cb.top }; };
    // slices get swapped out under the pointer (split, zoom), so don't rely on pointerout alone
    svg.addEventListener("pointerover", (e) => { track(e); const k = e.target.dataset && e.target.dataset.key; setHover(k || null); });
    svg.addEventListener("pointerleave", () => { pointer = null; setHover(null); });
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
    m.innerHTML = `${ok ? `<button class="menu-item" role="menuitem" data-act="table">${state.table ? "View as chart" : "View as table"}</button>` : ""}
      ${ok ? `<button class="menu-item" role="menuitem" data-act="csv">Download CSV</button>` : ""}
      ${ok && state.drilled ? `<button class="menu-item" role="menuitem" data-act="reset">Reset view</button>` : ""}
`;
    card.appendChild(m);
    const first = m.querySelector(".menu-item"); if (first) first.focus();
    m.onclick = (e) => {
      const act = e.target.dataset.act; if (!act) return;
      toggleMenu(false);
      if (act === "table") { state.table = !state.table; renderContent(); card.querySelector("#menu-btn").focus(); }
      if (act === "csv") downloadCSV();
      if (act === "reset") resetView();
    };
  }

  function downloadCSV() {
    const lines = [["Path", "Spend ($K)", "% of total"]], T = total();
    state.data.nodes.forEach((n) => lines.push([lineage(n).map((x) => x.name).join(" › "), n.value, pct(n.value, T)]));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.map((l) => l.map((v) => `"${v}"`).join(",")).join("\n")], { type: "text/csv" }));
    a.download = "campaign-spend.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  // Keyboard: arrows move through legend rows, Enter/Space opens, Esc goes back a level.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.menu) { toggleMenu(false); card.querySelector("#menu-btn").focus(); return; }
      if (!e.target.closest || !e.target.closest(".demo-controls, .Core-Tabs, .Core-Select")) back();
      return;
    }
    if (!card.contains(e.target)) return;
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
  window.addEventListener("resize", () => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, node(state.drilled)); });

  // ---------------------------------------------------------------- control panel
  // CORE UI Tab: roving focus, arrows move and select
  function tabs(el, items, current, onPick) {
    el.innerHTML = items.map(([id, label]) => `<button type="button" class="Core-Tab ${id === current ? "is-active" : ""}" role="tab" id="tab-${id}" aria-selected="${id === current}" aria-controls="demo-panel" tabindex="${id === current ? 0 : -1}" data-id="${id}">${label}</button>`).join("");
    el.querySelectorAll("button").forEach((b) => (b.onclick = () => onPick(b.dataset.id)));
    el.onkeydown = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const bs = [...el.querySelectorAll("button")], i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length].click(); e.preventDefault();
    };
    document.getElementById("demo-panel").setAttribute("aria-labelledby", "tab-" + current);
  }
  // CORE UI Radio group (vertical); native radios give arrow keys for free
  function radios(el, name, items, current, onPick) {
    el.querySelectorAll(".Core-FormField").forEach((f) => f.remove());
    el.insertAdjacentHTML("beforeend", items.map(([id, label]) => `<div class="Core-FormField"><label class="Core-FormField-label"><input type="radio" class="Core-Radio-input" name="${name}" value="${id}" ${id === current ? "checked" : ""}><span class="Core-FormField-labelValue">${label}</span></label></div>`).join(""));
    el.querySelectorAll("input").forEach((inp) => (inp.onchange = () => onPick(inp.value)));
  }

  const resetState = () => { state.drilled = null; state.prevDrilled = null; state.hover = null; splitHoverId = null; legendSig = ""; };
  const reload = () => { state.data = makeData(state.status, state.flags); resetState(); state.table = false; openRows.clear(); saveHash(); renderContent(); syncPanel(); };
  function setStatus(id) { state.status = id; reload(); }

  // Control panel: built once, then kept in sync
  function buildPanel() {
    const item = (id, label, hint, extra = "") => `<div class="Core-FormField" data-item="${id}"><label class="Core-FormField-label"><input type="checkbox" class="Core-Checkbox-input" id="flag-${id}" aria-describedby="hint-${id}" ${extra}><span class="Core-FormField-labelValue">${label}</span></label><p class="Core-FormField-hint" id="hint-${id}">${hint}</p></div>`;
    // Display and Search come from the brief, so they're always on (disabled, and the hint says why)
    document.getElementById("edge-group").insertAdjacentHTML("beforeend",
      item("nobreakdown", "Channels without a breakdown", "Display and Search (from the brief). Always on: no ›, and a click explains instead of doing nothing.", "checked disabled") +
      Object.entries(FLAGS).filter(([, f]) => f.group === "edge").map(([k, f]) => item(k, f.label, f.hint)).join(""));
    document.getElementById("scale-group").insertAdjacentHTML("beforeend",
      Object.entries(FLAGS).filter(([, f]) => f.group === "scale").map(([k, f]) => item(k, f.label, f.hint)).join(""));
    document.querySelector('[data-item="nobreakdown"]').classList.add("is-disabled");
    Object.keys(FLAGS).forEach((k) => { document.getElementById("flag-" + k).onchange = (e) => { state.flags[k] = e.target.checked; reload(); }; });
    document.getElementById("reset-controls").onclick = () => {
      Object.keys(FLAGS).forEach((k) => (state.flags[k] = false));
      state.status = "ok"; setWidth(false); reload();
    };
  }

  function setWidth(narrow) {
    state.narrow = narrow; card.classList.toggle("is-narrow", narrow); saveHash(); legendSig = ""; renderAll(true);
    setTimeout(() => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, node(state.drilled)); }, MS.medium + 20);
  }

  function syncPanel() {
    tabs(document.getElementById("option-tabs"), Object.entries(OPTIONS).map(([k, o]) => [k, o.label]), state.option, (id) => {
      state.option = id; resetState();
      saveHash(); renderContent(); syncPanel(); document.getElementById("tab-" + id).focus();
    });
    // CORE UI browser tab title: page | section (the active tab) | app
    document.title = `Campaign Spend Donut | ${OPTIONS[state.option].label} | Prototype`;
    radios(document.getElementById("status-group"), "status", Object.entries(STATUSES), state.status, (id) => setStatus(id));
    radios(document.getElementById("width-group"), "width", [["wide", "Wide (560px)"], ["narrow", "Narrow (320px)"]], state.narrow ? "narrow" : "wide", (id) => setWidth(id === "narrow"));
    // data flags only apply when there's data to show: disabled, and the hint says why
    const live = state.status === "ok";
    Object.keys(FLAGS).forEach((k) => {
      const inp = document.getElementById("flag-" + k); if (!inp) return;
      inp.checked = state.flags[k]; inp.disabled = !live;
      inp.closest(".Core-FormField").classList.toggle("is-disabled", !live);
    });
    const why = document.getElementById("flags-why");
    if (why) why.hidden = live;
  }
  const saveHash = () => {
    const on = Object.keys(FLAGS).filter((k) => state.flags[k]);
    history.replaceState(null, "", `#option=${state.option}${state.status !== "ok" ? "&status=" + state.status : ""}${on.length ? "&cases=" + on.join(",") : ""}${state.narrow ? "&width=narrow" : ""}${state.theme === "dark" ? "&theme=dark" : ""}`);
  };

  const rm = document.getElementById("reduced-motion");
  rm.checked = state.reduced;
  rm.onchange = () => { state.reduced = rm.checked; document.body.classList.toggle("reduced", state.reduced); };
  document.body.classList.toggle("reduced", state.reduced);

  // ---------------------------------------------------------------- theme (CORE UI Select)
  const frame = document.getElementById("demo-frame");
  const themeBtn = document.getElementById("theme-btn"), themeList = document.getElementById("theme-list");
  const THEMES = { light: "Light Theme", dark: "Dark Theme" };
  function setTheme(t, first) {
    state.theme = t;
    frame.classList.toggle("Core-Theme--Light", t === "light"); frame.classList.toggle("Core-Theme--Dark", t === "dark");
    themeBtn.querySelector(".Core-Select-buttonText").textContent = THEMES[t];
    themeList.querySelectorAll(".Core-Option").forEach((o) => { const on = o.dataset.theme === t; o.classList.toggle("is-selected", on); o.setAttribute("aria-selected", on); });
    colourCache = {}; // token colours differ per theme; slices fade to the new ones
    if (!first) { saveHash(); renderAll(true); }
  }
  function openThemes(open) {
    themeList.hidden = !open; themeBtn.setAttribute("aria-expanded", open);
    if (open) (themeList.querySelector(".is-selected") || themeList.firstElementChild).focus();
  }
  themeBtn.onclick = (e) => { e.stopPropagation(); openThemes(themeList.hidden); };
  themeList.onclick = (e) => { const o = e.target.closest(".Core-Option"); if (!o) return; setTheme(o.dataset.theme); openThemes(false); themeBtn.focus(); };
  themeList.onkeydown = (e) => {
    const os = [...themeList.querySelectorAll(".Core-Option")], i = os.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { os[(i + (e.key === "ArrowDown" ? 1 : -1) + os.length) % os.length].focus(); e.preventDefault(); }
    else if (e.key === "Enter" || e.key === " ") { os[i].click(); e.preventDefault(); }
    else if (e.key === "Escape" || e.key === "Tab") { openThemes(false); themeBtn.focus(); if (e.key === "Escape") e.preventDefault(); }
  };
  document.addEventListener("click", (e) => { if (!themeList.hidden && !e.target.closest("#theme-select")) openThemes(false); });
  setTheme(state.theme, true);

  // CORE UI standard tooltip for icon-only buttons (shown on hover and focus, 100ms delay)
  const uiTip = document.getElementById("ui-tip");
  let uiTipTimer = null;
  const showUiTip = (el) => {
    clearTimeout(uiTipTimer);
    uiTipTimer = setTimeout(() => {
      uiTip.textContent = el.dataset.tooltip; uiTip.classList.add("is-on");
      const b = el.getBoundingClientRect();
      uiTip.style.left = Math.max(8, Math.min(innerWidth - uiTip.offsetWidth - 8, b.left + b.width / 2 - uiTip.offsetWidth / 2)) + "px";
      uiTip.style.top = (b.top - uiTip.offsetHeight - 6) + "px";
    }, MS.superFast);
  };
  const hideUiTip = () => { clearTimeout(uiTipTimer); uiTip.classList.remove("is-on"); };
  ["pointerover", "focusin"].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target.closest && e.target.closest("[data-tooltip]"); if (t && !(t.id === "menu-btn" && state.menu)) showUiTip(t); }));
  ["pointerout", "focusout", "click"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest("[data-tooltip]")) hideUiTip(); }));

  // ---------------------------------------------------------------- start
  function start() {
    state.data = makeData(state.status, state.flags);
    buildPanel();
    renderCard();
    syncPanel();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
