/* Campaign spend donut: drill-down prototype.
   Plain JS + SVG, no build step. Colours come from CORE UI tokens, read at runtime.
   The data is a tree (channel › type › campaign), and every option works at any depth. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, START = -Math.PI / 2, C = 120; // SVG viewBox is 240 x 240, centre at 120
  // CORE UI radial: bar width is 20% of the radius by default.
  const RING = { r0: 80, r1: 100 };
  const TRACK = { r0: 67, r1: 75 }; // Zoom with Context: the level above, just inside the ring, so the chart keeps its size
  const MS = { superFast: 100, fast: 200, medium: 300, slow: 400 }; // CORE UI timing tokens

  // ---------------------------------------------------------------- options + edge cases
  const OPTIONS = {
    context: { label: "Zoom with Context" },
    zoom: { label: "Zoom in Place" },
    sunburst: { label: "Sunburst" },
    popover: { label: "Popover" },
    split: { label: "Split the Slice" },
    arc: { label: "Outer Arc" },
  };
  // The page's tabs: the final design, and the experiments that weren't moved forward, stacked with the reason for each
  const PAGES = {
    context: { label: "Final Design", cards: ["context"] },
    other: { label: "Experimentations", cards: ["sunburst", "zoom", "popover", "split", "arc"] },
  };
  // Experimentations: for each one, how it works, what it breaks, the edge cases it breaks,
  // and why the final design (Zoom with Context) handles it better
  const WHY_NOT = {
    sunburst: {
      how: "Every level is drawn at once, one ring per level. Clicking a channel opens its parts in the legend and greys out the other channels.",
      breaks: [
        "The click doesn't drill down. Nothing on the chart changes level; only the legend opens, so it reads as a highlight rather than the drill-down the brief asks for.",
        "Every percentage is of the total, so Promotional reads 22% of $250K, not 55% of Email. The share people usually want, of the channel they opened, isn't shown.",
        "Hovering takes over the centre, so the total disappears whenever the pointer is on the chart.",
      ],
      edges: [
        ["Multi-level", "Four rings share the space, so the outer rings are thin. CORE UI allows four levels at most, so a fifth can't be drawn at all."],
        ["Many small channels", "Out of home ($1K) is a sliver of Other's sliver, too small to point at."],
        ["Touch", "Thin outer rings are hard targets for a finger."],
        ["Narrow width", "With a channel open, the legend grows long and has to scroll."],
      ],
      better: "Zoom with Context shows one level at a time across the full ring, so every slice stays easy to read and hit at any depth. The level above stays on screen as the track, instead of as more rings.",
    },
    zoom: {
      how: "The clicked slice grows into the whole ring and its parts split out. A breadcrumb above the chart goes back.",
      breaks: [
        "Once a channel opens, the other channels leave the chart. Nothing shows how big the open channel is next to the rest, so people lose the whole picture.",
        "Moving from Email to Paid Social takes two clicks: back to the top, then in again.",
        "The breadcrumb row comes and goes above the chart, so the card has a blank strip at the top level.",
      ],
      edges: [
        ["Multi-level", "Three levels down, only the breadcrumb says where you are. Nothing on the chart shows how Black Friday fits into Email or the total."],
        ["Single child", "Paid Social opens to one full ring of Meta, and the chart gives no sense of how big Paid Social itself is."],
      ],
      better: "Zoom with Context zooms the same way, but keeps the level above as a track inside the ring. You can see the open channel's share at a glance and jump straight to a neighbour. The centre's link back replaces the breadcrumb, so the card's height never changes.",
    },
    popover: {
      how: "Hovering a channel opens a popover beside it, with its parts as bars.",
      breaks: [
        "It opens on hover, so popovers flash open and shut as the pointer crosses the chart.",
        "The popover covers the legend or whatever sits next to the chart.",
        "The chart itself never changes. The breakdown lives in a second piece of UI beside it.",
      ],
      edges: [
        ["Touch", "There's no hover on touch screens, so it needs a second way in."],
        ["Multi-level", "Deeper levels open inside the popover with their own breadcrumb, like a small app inside a tooltip."],
        ["Narrow width", "There's little room beside the chart, so the popover covers the card."],
        ["Keyboard", "Focus has to move into a floating layer and back out again."],
      ],
      better: "Zoom with Context opens on click, puts the breakdown in the chart and legend themselves, and covers nothing.",
    },
    split: {
      how: "Hovering a channel splits its slice into its parts in place, and nothing else moves. Clicking keeps it split.",
      breaks: [
        "The parts have to fit inside the slice's own angle, so they're only ever as big as their channel allows.",
        "The slice changes shape under the pointer as you hover.",
      ],
      edges: [
        ["Many small channels", "Other (4% of the ring) splits into four slivers, the smallest 0.4% of the circle, too thin to read or point at."],
        ["Multi-level", "Each level splits an already thin part again, into thinner slivers still."],
        ["Single child", "Paid Social splits into just Meta, so nothing visibly changes."],
        ["Touch", "There's no hover on touch screens."],
      ],
      better: "In Zoom with Context the parts get the whole ring, so even the smallest one is readable and easy to hit.",
    },
    arc: {
      how: "An arc grows outside the clicked slice, showing its parts. Each level adds another arc.",
      breaks: [
        "Every new level squeezes the rings thinner, because the arcs and the ring have to share the chart's width.",
        "The arcs sit at the slice's own angle, so a small channel gets small arcs.",
      ],
      edges: [
        ["Multi-level", "By the third level the arcs are thin and hard to point at."],
        ["Many small channels", "Other's arc is a short strip outside a 4% slice."],
        ["Touch", "Thin arcs are hard targets for a finger."],
      ],
      better: "Zoom with Context keeps the chart and its ring the same size at every level, with the level above tucked inside as a track.",
    },
  };

  const STATUSES = { ok: "Loaded", loading: "Loading", empty: "Empty", error: "Error" };
  // Combinable edge-case flags. Multi-level and Many small go beyond the brief.
  const FLAGS = {
    single: { label: "Single child", hint: "Paid Social has only one platform. It still opens, to one full ring." },
    multi: { label: "Multi-level", hint: "Breakdowns with their own breakdown, 4 levels deep (the most CORE UI allows a sunburst), e.g. Email › Promotional › Black Friday › Early access." },
    many: { label: "Many small channels", hint: "Tiny channels are grouped into Other, which opens like any channel." },
  };

  // Like the CORE UI sunburst: each level is the channel's colour at a lower strength, 1.25 / (level + 1):
  // 100%, 62.5%, 41.7%, 31.25%. (CORE UI uses fill-opacity; mixing with the card colour looks the same
  // and also works in the dark theme.)
  const levelTint = (channelColour, depth) => `color-mix(in srgb, ${channelColour} ${(125 / (depth + 1)).toFixed(2)}%, var(--coreui-card-primary-background))`;

  // node spec: [name, value, children?]
  function makeData(status, f) {
    if (status !== "ok") return { status, channels: [], nodes: new Map() };
    // The brief's sample data: $250K across Email, Paid Social, Display and Search.
    // The edge cases only add to it (Multi-level adds deeper levels; Many small adds an Other channel).
    const promo = ["Promotional", 55, f.multi ? [["Black Friday", 25, [["Early access", 15], ["Doorbusters", 10]]], ["Spring sale", 18], ["Clearance", 12]] : null];
    const email = [promo, ["Newsletter", 30, f.multi ? [["Weekly digest", 18], ["Monthly roundup", 12]] : null], ["Triggered", 15]];
    const social = f.single
      ? [["Meta", 75, f.multi ? [["Facebook", 45, [["Feed", 27], ["Stories", 18]]], ["Instagram", 30]] : null]]
      : [["Meta", 35, f.multi ? [["Facebook", 20, [["Feed", 12], ["Stories", 8]]], ["Instagram", 15]] : null], ["TikTok", 25], ["LinkedIn", 15]];
    const spec = [["Email", 100, email], ["Paid Social", 75, social], ["Display", 50], ["Search", 25]];
    if (f.many) spec.push(["Other (4)", 10, [["SMS", 4], ["Podcast", 3], ["Affiliate", 2], ["Out of home", 1]]]);
    const nodes = new Map();
    const build = ([name, value, kids], parent, id, color, base = color) => {
      const n = { id, name, value, parent, depth: parent ? parent.depth + 1 : 0, color, children: null };
      nodes.set(id, n);
      if (kids && kids.length) {
        n.children = kids.map((k, j) => build(k, n, `${id}-${j}`, levelTint(base, n.depth + 1), base));
        // Zoom options show one level on its own, so each part gets its own step of the channel colour,
        // instead of one tint for the whole level. They start at CORE UI's sunburst strength for the level
        // below (62.5%), clearly lighter than the channel itself, so in Zoom with Context the open channel on
        // the track stands apart from its parts; the lightest is 35%.
        const m = n.children.length;
        n.children.forEach((k, j) => (k.shade = `color-mix(in srgb, ${base} ${(62.5 - (m > 1 ? (j * 27.5) / (m - 1) : 0)).toFixed(1)}%, var(--coreui-card-primary-background))`));
      }
      return n;
    };
    const channels = spec.map((s, i) => build(s, null, "c" + i, `var(--theme_data-sequence-1_color-${(i % 6) + 1})`));
    return { status: "ok", channels, nodes };
  }

  // ---------------------------------------------------------------- colour helpers (tokens -> rgb, for tweening)
  // Each demo has its own theme, so a colour resolves inside the frame the card sits in
  const colourCache = {};
  function rgbIn(el, expr) {
    if (!expr.includes("(")) expr = `var(${expr})`; // bare token name
    const frame = el.closest(".demo-frame") || document.body;
    const key = (frame.classList.contains("Core-Theme--Dark") ? "dark|" : "light|") + expr;
    if (colourCache[key]) return colourCache[key];
    let probe = frame.querySelector(":scope > .dv-probe");
    if (!probe) { probe = document.createElement("span"); probe.className = "dv-probe"; probe.style.display = "none"; frame.appendChild(probe); }
    probe.style.color = expr;
    const c = getComputedStyle(probe).color, m = c.match(/[\d.]+/g).map(Number);
    const out = c.startsWith("color(") ? m.slice(0, 3).map((v) => v * 255) : m.slice(0, 3); // color-mix() computes to color(srgb r g b)
    return (colourCache[key] = out);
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
  // CORE UI motion: standard for what stays on screen, out (decelerate) for what enters, in (accelerate) for what leaves
  const easeStandard = bezier(0.4, 0, 0.2, 1), easeOut = bezier(0, 0, 0.2, 1), easeIn = bezier(0.4, 0, 1, 1);

  const ICON = {
    // CORE UI information icon (Page Notification)
    information: '<svg role="img" aria-label="Information" viewBox="0 0 24 24"><path d="M12,1C5.9,1,1,5.9,1,12s4.9,11,11,11,11-4.9,11-11S18.1,1,12,1ZM13.5,17.5c0,.6-.4,1.1-.8,1.1h-1.6c-.5,0-.8-.5-.8-1.1v-5.5c0-.6.4-1.1.8-1.1h1.6c.5,0,.8.5.8,1.1v5.5ZM12,9.36c-.94,0-1.71-.76-1.71-1.71s.76-1.71,1.71-1.71,1.71.76,1.71,1.71-.76,1.71-1.71,1.71Z"/></svg>',
    infoFilled: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="var(--coreui-status-info-fill)"/><rect x="7.1" y="7" width="1.8" height="4.6" rx=".6" fill="var(--coreui-status-info-icon-background)"/><circle cx="8" cy="4.9" r="1.05" fill="var(--coreui-status-info-icon-background)"/></svg>',
    // CORE UI icons: table (the data viz card's "View data table") and close (modal)
    table: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 3.3v17.3c0 1.3 1.1 2.3 2.3 2.3h17.3c1.3 0 2.3-1.1 2.3-2.3V3.3c0-1.3-1.1-2.3-2.3-2.3H3.3C2 1 1 2.1 1 3.3ZM3.3 3.2h7.6v4.4H3.2V3.3l.1-.1ZM10.9 14.2H3.2V9.8h7.7v4.4ZM13.1 9.8h7.7v4.4h-7.7V9.8ZM3.2 20.7v-4.3h7.7v4.4H3.3l-.1-.1ZM20.7 20.8h-7.6v-4.4h7.7v4.3l-.1.1ZM20.7 3.2l.1.1v4.3h-7.7V3.2h7.6Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.07 4.93a1 1 0 0 0-1.41 0L12 10.59 6.34 4.93a1 1 0 0 0-1.41 1.41L10.59 12l-5.66 5.66a1 1 0 1 0 1.41 1.41L12 13.41l5.66 5.66a1 1 0 0 0 1.41-1.41L13.41 12l5.66-5.66a1 1 0 0 0 0-1.41Z"/></svg>',
    chev: '<svg class="lg-chev" viewBox="0 0 12 12"><path d="M4.3 2.3 8 6l-3.7 3.7-1-1L6 6 3.3 3.3l1-1Z"/></svg>',
    plus: '<svg viewBox="0 0 12 12"><path d="M5.25 1h1.5v4.25H11v1.5H6.75V11h-1.5V6.75H1v-1.5h4.25V1Z"/></svg>',
    minus: '<svg viewBox="0 0 12 12"><path d="M1 5.25h10v1.5H1z"/></svg>',
    error: '<svg class="error-icon" viewBox="0 0 24 24"><path d="M12 2 1 21h22L12 2Zm0 4.5 7.5 13h-15L12 6.5ZM11 10v5h2v-5h-2Zm0 6v2h2v-2h-2Z"/></svg>',
  };

  // ---------------------------------------------------------------- state
  // Each demo box has its own control panel and settings; they all start from the link
  const params = new URLSearchParams(location.hash.slice(1));
  const asked = params.get("option");
  let page = PAGES[asked] ? asked : OPTIONS[asked] ? "other" : "context";
  const initial = {
    status: STATUSES[params.get("status")] ? params.get("status") : "ok",
    flags: Object.fromEntries(Object.keys(FLAGS).map((k) => [k, (params.get("cases") || "").split(",").includes(k)])),
    narrow: params.get("width") === "narrow",
    theme: params.get("theme") === "dark" ? "dark" : "light",
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  const freshSettings = () => Object.assign({}, initial, { flags: Object.assign({}, initial.flags) });
  let demos = [], cards = [], activeCard = null; // activeCard: the one Esc acts on (the last one pointed at or focused)

  // One live card. Its state reads its demo's settings (status, flags, width, theme, motion) through its prototype;
  // onRender keeps that demo's control panel in step.
  function createCard(card, option, uid, settings, onRender) {
  const rgb = (expr) => rgbIn(card, expr);
  const state = Object.assign(Object.create(settings), {
    option,
    data: makeData(settings.status, settings.flags),
    drilled: null,     // id of the node that is open (zoom: the level you're looking at)
    prevDrilled: null,
    hover: null,       // id under the pointer or keyboard focus
    table: false,
  });
  const ac = new AbortController(), on = { signal: ac.signal }; // document listeners, removed with the card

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
      const entering = new Set();
      target.forEach((a) => { keys.add(a.key); to.set(a.key, a); if (!this.cur.has(a.key)) entering.add(a.key); from.set(a.key, this.cur.get(a.key) || Object.assign({}, a, { op: 0 }, enter ? enter(a.key, a) : {})); });
      for (const [k, a] of this.cur) if (!keys.has(k)) { from.set(k, a); to.set(k, Object.assign({}, a, { op: 0 }, exit ? exit(k, a) : {}, { leaving: true })); }
      const order = [...target.map((a) => a.key), ...[...to.keys()].filter((k) => !keys.has(k))];
      const t0 = performance.now();
      cancelAnimationFrame(this.raf);
      const lerp = (x, y, t) => x + (y - x) * t;
      const step = (now) => {
        const t = dur ? Math.min(1, (now - t0) / dur) : 1;
        const next = new Map();
        for (const k of order) {
          const f = from.get(k), g = to.get(k);
          const e = g.leaving ? easeIn(t) : entering.has(k) ? easeOut(t) : easeStandard(t);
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
        el.setAttribute("fill", a.hatch ? `url(#${uid}-hatch)` : css(a.col));
        el.setAttribute("opacity", a.op.toFixed(3));
        el.classList.toggle("is-drillable", !!a.drillable);
        el.style.pointerEvents = a.leaving ? "none" : "";
      });
    },
    reset() { cancelAnimationFrame(this.raf); this.cur.clear(); for (const el of this.els.values()) el.remove(); this.els.clear(); },
  };

  // ---------------------------------------------------------------- tree helpers
  const total = () => state.data.channels.reduce((s, c) => s + c.value, 0);
  // Zoom with Context draws the level above as a track inside the ring; its slices are keyed "t:<id>"
  const TRACK_KEY = "t:";
  const isTrack = (key) => !!key && key.startsWith(TRACK_KEY);
  const node = (id) => (id ? state.data.nodes.get(isTrack(id) ? id.slice(TRACK_KEY.length) : id) || null : null);
  const isZoom = () => state.option === "zoom" || state.option === "context";
  const colorOf = (n) => (isZoom() && n.shade ? n.shade : n.color);
  const swatch = colorOf;
  const top = (n) => { while (n && n.parent) n = n.parent; return n; };
  const lineage = (n) => { const out = []; while (n) { out.unshift(n); n = n.parent; } return out; }; // channel ... n
  const drillable = (n) => !!(n && n.children && n.children.length);
  const siblings = (n) => (n.parent ? n.parent.children : state.data.channels);
  // The sunburst shows every ring as a share of the grand total, as CORE UI's sunburst does.
  // The drill-down options show a share of the opened parent.
  const ofTotal = () => state.option === "sunburst";
  const shareOf = (n) => (n.parent && !ofTotal() ? n.parent.value : total());
  const ofWhat = (n) => (n.parent && !ofTotal() ? n.parent.name : "total");
  const money = (v) => "$" + (Math.round(v * 10) / 10) + "K";
  const pct = (v, of) => (of ? Math.round((v / of) * 100) : 0) + "%";
  const SUN_MAX = 4; // CORE UI: a sunburst has at most 4 levels
  const maxDepth = () => { let d = 0; state.data.nodes.forEach((n) => (d = Math.max(d, n.depth))); return d; };
  const NO_BREAKDOWN = "No further breakdown available";
  const kindWord = (n) => (n.depth === 0 ? (n.name === "Paid Social" ? "platform" : "type") : n.depth === 1 ? "campaign" : "part");

  // angles of a set of nodes laid out between a0 and a1
  function spread(list, a0, a1) {
    const sum = list.reduce((s, n) => s + n.value, 0); let a = a0; const out = {};
    list.forEach((n) => { const s = (n.value / sum) * (a1 - a0); out[n.id] = { a0: a, a1: a + s }; a += s; });
    return out;
  }
  // children are sized against their parent's value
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
    a0: ang.a0, a1: ang.a1, r0: ring.r0, r1: ring.r1, op: 1, dx: 0, dy: 0, col: rgb(colorOf(n)), hatch: false,
  });

  // rings for 1..4 levels sharing the space between the hole and the edge (CORE UI: no more than 4 rings)
  function rings(count, inner, outer) {
    const gap = 4, w = (outer - inner - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, i) => ({ r0: inner + i * (w + gap), r1: inner + i * (w + gap) + w }));
  }

  // Split option: which channel is split by hovering it (kept a moment after the pointer leaves)
  let splitHoverId = null, splitTimer = 0;

  // Which channel is "in focus": the one you clicked open (sunburst, split, outer arc); the others grey out
  // so its rings stand out. CORE UI's selectable radial marks the clicked segment but leaves the rest in
  // colour; drilling is a bigger change, so this goes further. Hover never greys anything out: like
  // CORE UI's radial, it just turns the slice you're on a light shade.
  // sunburst hover: the hovered slice and its parts; everything else, its parents included, greys out
  function sunBranch(key) {
    const n = node(key); if (!n) return null;
    const ids = new Set([n.id]);
    const down = (x) => (x.children || []).forEach((k) => { ids.add(k.id); down(k); }); down(n);
    return ids;
  }
  function focusGroup() {
    if (state.drilled && (state.option === "sunburst" || state.option === "split" || state.option === "arc")) return top(node(state.drilled));
    return null;
  }

  // ---------------------------------------------------------------- per-option target layouts
  function layout() {
    const D = node(state.drilled), P = node(state.prevDrilled);
    const H = state.hover, G = focusGroup();
    const grey = (a) => { a.col = rgb("--dv-muted"); a.hatch = false; return a; };
    const dim = (a) => { if (G && top(a.data) !== G) grey(a); return a; };
    // Like CORE UI's radial: the slice you're on turns a very light shade of its colour (their 20% opacity),
    // instead of growing or moving. Mixed with the card colour so it holds in the dark theme too.
    const light = (a) => { a.col = rgb(`color-mix(in srgb, ${colorOf(a.data)} 20%, var(--theme_data-surface-1_color-1))`); a.hatch = false; return a; };
    const lift = (a) => (H === a.key ? light(a) : a);
    const arcs = [];
    let enter, exit, dur = MS.medium;

    switch (state.option) {
      case "zoom":
      case "context": {
        const items = levelItems(D), ang = levelAngles(D);
        items.forEach((n) => arcs.push(lift(arc(n, ang[n.id], RING))));
        const parentId = (n) => (n && n.parent ? n.parent.id : null);
        const collapse = (list, pivot, k) => { const i = list.findIndex((n) => n.id === k), pi = list.indexOf(pivot); const e = i < pi ? START : START + TAU; return { a0: e, a1: e, op: 0 }; };
        if (D && parentId(D) === (P ? P.id : null) && P !== D) {
          // going in: D's children grow out of D's slice; its siblings get pushed off the ring
          const sp = levelAngles(D.parent)[D.id], kids = childSpread(D, sp.a0, sp.a1), sib = levelItems(D.parent);
          enter = (k) => (kids[k] ? Object.assign({}, kids[k], { col: rgb(colorOf(D)), r1: RING.r1 }) : {});
          exit = (k) => (k === D.id ? { a0: START, a1: START + TAU, op: 0 } : collapse(sib, D, k));
          dur = MS.slow;
        } else if (P && parentId(P) === (D ? D.id : null)) {
          // coming back: P's children fold into P's slice; its siblings slide back in
          const sp = ang[P.id], kids = drillable(P) ? childSpread(P, sp.a0, sp.a1) : {};
          enter = (k) => (k === P.id ? { a0: START, a1: START + TAU, op: 0 } : collapse(items, P, k));
          exit = (k) => (kids[k] ? Object.assign({}, kids[k], { col: rgb(colorOf(P)), op: 1 }) : {});
          dur = MS.slow;
        }
        if (state.option === "context") {
          // The level above stays on screen as a thin track inside the ring, at its real sizes:
          // the open slice in its colour, the rest grey until you point at one.
          const track = D ? levelItems(D.parent) : [], tAng = D ? levelAngles(D.parent) : {};
          track.forEach((n) => {
            const a = arc(n, tAng[n.id], TRACK); a.key = TRACK_KEY + n.id; a.drillable = n === D || drillable(n);
            if (n !== D && H !== a.key) grey(a);
            arcs.push(a);
          });
          const zEnter = enter, zExit = exit, goingIn = D && P === D.parent, comingBack = P && P.parent === D;
          const away = { r0: TRACK.r0 - 6, r1: TRACK.r0 - 6, op: 0 }; // just inside the track
          enter = (k, a) => {
            const n = node(k);
            // going in: the old level sinks in from the ring and thins into the track
            if (isTrack(k)) return goingIn ? { r0: RING.r0, r1: RING.r1, col: rgb(colorOf(n)), op: 1 } : away;
            // coming back: the track grows back out into the ring
            if (comingBack && n.parent === D) return { r0: TRACK.r0, r1: TRACK.r1, col: rgb(n === P ? colorOf(n) : "--dv-muted"), op: 1 };
            // to a neighbour on the track: its parts sweep round from the top
            if (D && P && P.parent === D.parent && P !== D) return { a0: START, a1: START, op: 1 };
            return zEnter ? zEnter(k, a) : {};
          };
          exit = (k, a) => {
            const n = node(k);
            if (isTrack(k)) return comingBack && n.parent === D ? { r0: RING.r0, r1: RING.r1, col: rgb(colorOf(n)), op: 0 } : away;
            if (goingIn && n.parent === D.parent) return n === D ? { a0: START, a1: START + TAU, op: 0 } : { r0: TRACK.r0, r1: TRACK.r1, col: rgb("--dv-muted"), op: 0 };
            return zExit ? zExit(k, a) : {};
          };
        }
        break;
      }
      case "popover": {
        const ang = spread(state.data.channels, START, START + TAU);
        state.data.channels.forEach((c) => {
          const a = arc(c, ang[c.id], RING);
          if (D === c) light(a);
          arcs.push(lift(a));
        });
        dur = MS.fast;
        break;
      }
      case "sunburst": {
        // one ring per level, all on screen
        // CORE UI allows a sunburst at most 4 levels (rings); anything deeper isn't drawn
        const levels = Math.min(maxDepth() + 1, SUN_MAX), ang = globalAngles(), R = rings(levels, levels >= 3 ? 44 : 56, 100);
        // hovering a slice keeps it and its own parts in colour and greys out the rest, its parents included
        const branch = sunBranch(H);
        state.data.nodes.forEach((n) => { if (n.depth >= SUN_MAX) return; const a = arc(n, ang[n.id], R[n.depth]); arcs.push(branch ? (branch.has(n.id) ? a : grey(a)) : lift(dim(a))); });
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

  function renderCard() {
    card.classList.toggle("is-narrow", state.narrow);
    card.classList.toggle("is-context", state.option === "context");
    card.innerHTML = `
      <div class="Core-DataViz-Card-header">
        <div class="donut-header">
          <h3 id="${uid}-title">Campaign Spend by Channel</h3>
          <button type="button" class="Core-Button Core-Button--icon dv-table-btn" aria-label="View data table" data-tooltip="View Data Table" aria-haspopup="dialog">${ICON.table}</button>
        </div>
        <div class="Core-DataViz-Card-info"><button type="button" class="chart-info" aria-label="About this chart">${ICON.infoFilled}</button></div>
      </div>
      <div class="dv-content"></div>
      <div class="dv-tip" role="tooltip"></div>`;
    renderContent();
    wireCard();
  }

  function renderContent() {
    const box = card.querySelector(".dv-content");
    closePopover(true);
    const d = state.data;
    // The table button only applies to data: hidden (not disabled) while there's none, per CORE UI Disable vs Hide
    const tb = card.querySelector(".dv-table-btn"); if (tb) tb.hidden = d.status !== "ok";
    if (d.status === "loading") {
      box.innerHTML = `<div class="dv-body" aria-busy="true"><div class="chart"><div class="skel-ring"></div></div>
        <div class="dv-legend"><div class="skel-rows">${[70, 55, 60, 45, 50].map((w) => `<div class="skeleton" style="width:${w}%"></div>`).join("")}</div></div></div>`;
      engine.svg = null; return;
    }
    if (d.status === "empty") {
      box.innerHTML = `<div class="dv-state"><div class="ring-empty" aria-hidden="true"></div>
        <div class="Core-Graphic-Message-Header">No spend in this period</div>
        <div class="Core-Graphic-Message-Paragraph">None of your campaigns spent money in this period. Try a wider date range.</div></div>`;
      engine.svg = null; return;
    }
    if (d.status === "error") {
      box.innerHTML = `<div class="dv-state">${ICON.error}
        <div class="Core-Graphic-Message-Header">Campaign spend couldn't load</div>
        <div class="Core-Graphic-Message-Paragraph">Something went wrong. Please try again.</div>
        <button type="button" class="Core-Button Core-Button--secondary" data-retry>Try Again</button></div>`;
      engine.svg = null;
      box.querySelector("[data-retry]").onclick = () => { setStatus("loading"); setTimeout(() => setStatus("ok"), 900); };
      return;
    }

    box.innerHTML = `
      <div class="dv-path"></div>
      <div class="dv-body">
        <div class="chart">
          <svg viewBox="0 0 240 240" role="img" aria-label="Donut chart of campaign spend by channel">
            <defs><pattern id="${uid}-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="var(--dv-muted-light)"/><rect width="2" height="5" fill="var(--dv-muted)"/></pattern></defs>
            <g class="arcs"></g>
          </svg>
          <div class="centre" aria-live="polite"><div class="centre-line"><span class="centre-value"></span><span class="centre-pct"></span></div><div class="centre-label"></div><div class="centre-of"></div></div>
        </div>
        <div class="dv-legend"></div>
      </div>`;
    engine.reset(); engine.mount(box.querySelector("svg"));
    wireChart();
    renderAll(true);
  }

  // ---------------------------------------------------------------- path, centre, legend
  // The chart and legend are centred on each other (align-items: center). The sunburst's legend grows
  // when you open a channel, so re-centring then would move the chart you just clicked. Instead it
  // centres once on the closed legend and holds both in place while the legend opens.
  let closedLegendH = 0;
  function alignSunburst(box, closed) {
    const body = box.parentElement, chart = body.querySelector(".chart");
    const sun = state.option === "sunburst" && getComputedStyle(body).gridTemplateColumns.split(" ").length > 1;
    body.classList.toggle("is-held", sun);
    if (!sun) { chart.style.marginTop = box.style.marginTop = ""; return; }
    if (closed || !closedLegendH) closedLegendH = box.offsetHeight;
    const C = chart.offsetHeight;
    chart.style.marginTop = Math.max(0, (closedLegendH - C) / 2) + "px";
    box.style.marginTop = Math.max(0, (C - closedLegendH) / 2) + "px";
  }
  const breadcrumb = (items, attr) => `<nav aria-label="Breadcrumb" class="Core-PageHeader-navigation is-secondary">${items.map((n, i) => i < items.length - 1
    ? `<button type="button" class="Core-PageHeader-navigationLink crumb" ${attr}="${n.id}">${n.name}</button><span class="Core-PageHeader-navigationSlash" role="separator" aria-hidden="true"></span>`
    : `<span class="Core-PageHeader-navigationEnd" aria-current="page">${n.name}</span>`).join("")}</nav>`;
  function renderPath() {
    const el = card.querySelector(".dv-path"); if (!el) return;
    // Zoom in Place only: in Zoom with Context the track inside the ring is the way back
    const shown = state.option === "zoom";
    el.style.display = shown ? "" : "none";
    const D = node(state.drilled);
    if (!shown || !D) { el.innerHTML = ""; return; }
    const chain = lineage(D);
    // CORE UI Breadcrumb (secondary, full path): only shown with a parent level; the active level is a label, not a link
    el.innerHTML = breadcrumb([{ id: "", name: "Total" }, ...chain], "data-to");
    el.querySelectorAll(".crumb").forEach((b) => (b.onclick = () => goTo(b.dataset.to || null)));
  }

  // the node whose number the centre shows
  // Sunburst has no hover tooltip: the centre shows the slice you're on instead, then what you clicked.
  function centreNode() {
    if (state.option === "popover") return null;
    if (state.option === "sunburst" && state.hover) return node(state.hover);
    if (state.drilled) return node(state.drilled);
    if (state.option === "split" && splitHoverId) return node(splitHoverId);
    return null;
  }

  let centreAnim = 0, centreShown = null;
  function renderCentre() {
    const box = card.querySelector(".centre"); if (!box) return;
    const D = centreNode(), T = total();
    const value = D ? D.value : T;
    // zoom reads like the tooltip: "$70K (35%)" over the name; the breadcrumb says what the 35% is of
    const label = D ? D.name : "Total";
    // Zoom with Context: no percent, the track inside the ring already shows the open channel's share
    box.querySelector(".centre-pct").textContent = D && (state.option === "zoom" || state.option === "sunburst") ? `(${pct(D.value, shareOf(D))})` : "";
    const lab = box.querySelector(".centre-label");
    lab.textContent = label;
    // Zoom with Context reads top-down, name first: Email, $100K, 40% of Total (the page order
    // matches what's on screen, so a screen reader reads it the same way)
    if (state.option === "context") box.prepend(lab); else box.querySelector(".centre-line").after(lab);
    // Zoom with Context: "40% of Total" under the name, and the level above is a link back to it
    const of = box.querySelector(".centre-of");
    if (state.option === "context" && D) {
      of.innerHTML = `${pct(D.value, shareOf(D))} of <button type="button" class="centre-up">${D.parent ? D.parent.name : "Total"}</button>`;
      of.querySelector(".centre-up").onclick = () => back();
    } else of.innerHTML = "";
    // count the number between values (motion explains the change)
    const el = box.querySelector(".centre-value"), from = centreShown == null ? value : centreShown, t0 = performance.now(), dur = state.reduced ? 0 : MS.medium;
    cancelAnimationFrame(centreAnim);
    const tick = (now) => { const t = dur ? Math.min(1, (now - t0) / dur) : 1, v = from + (value - from) * easeStandard(t); el.textContent = money(Math.round(v)); centreShown = v; if (t < 1) centreAnim = requestAnimationFrame(tick); else centreShown = value; };
    centreAnim = requestAnimationFrame(tick);
  }

  function legendRows() {
    const D = node(state.drilled), rows = [];
    const row = (n, depth) => ({ n, key: n.id, depth, p: pct(n.value, shareOf(n)), drillable: drillable(n), expanded: false });
    if (isZoom()) {
      levelItems(D).forEach((n) => rows.push(row(n, 0)));
      return { rows };
    }
    // other options (the sunburst included): channels, with the one you clicked open underneath.
    // The brief drills on click, so in the sunburst a click opens a channel's parts in the legend.
    const open = new Set(state.option === "popover" ? [] : lineage(D).map((n) => n.id));
    const add = (list, depth) => list.forEach((n) => { const r = row(n, depth); rows.push(r); if (open.has(n.id) && drillable(n) && !(state.option === "sunburst" && depth + 1 >= SUN_MAX)) { r.expanded = true; add(n.children, depth + 1); } });
    add(state.data.channels, 0);
    return { rows };
  }

  let legendSig = "";
  function renderLegend(force) {
    const box = card.querySelector(".dv-legend"); if (!box) return;
    const { rows } = legendRows();
    const sig = state.option + "|" + state.drilled + "|" + JSON.stringify(state.flags) + "|" + state.narrow;
    if (sig !== legendSig || force) {
      const changedLevel = legendSig.split("|")[1] !== String(state.drilled) && isZoom();
      legendSig = sig;
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
      box.innerHTML = `
        <ul class="Core-DataViz-Legend is-vertical lg-list ${state.option === "sunburst" ? "is-scroll" : ""} ${changedLevel ? "anim-in" : ""}" role="list">
          ${rows.map((r, i) => `<li class="Core-DataViz-Legend-item"><button type="button" class="lg-row ${r.depth ? "is-child" : ""} ${r.drillable ? "is-drillable" : ""} ${r.expanded ? "is-expanded" : ""}"
              data-key="${r.key}" style="animation-delay:${i * 30}ms;${r.depth ? `padding-left:${5 + 12 * r.depth}px` : ""}"
              aria-label="${r.n.name}, ${money(r.n.value)}, ${r.p}${r.drillable ? ", has breakdown" : ""}" ${r.drillable ? `aria-expanded="${r.expanded}"` : ""}>
              <span class="Core-DataViz-Legend-item-color lg-swatch" style="background-color:${colorOf(r.n)}"></span>
              <span class="lg-name" title="${r.n.name}">${r.n.name}</span><span class="lg-val">${money(r.n.value)}</span><span class="lg-pct">${r.p}</span>
              <span>${r.drillable ? ICON.chev : ""}</span></button></li>`).join("")}
        </ul>`;
      // the hover clears when the pointer leaves the whole legend, not each row: moving through
      // the gap between two rows keeps the last one until the next one takes over
      box.querySelector(".lg-list").onmouseleave = () => leaveHover();
      box.querySelectorAll(".lg-row").forEach((b) => {
        b.onclick = () => activate(b.dataset.key);
        b.onmouseenter = () => { pointer = null; setHover(b.dataset.key, b); };
        b.onfocus = () => { pointer = null; setHover(b.dataset.key, b); };
        b.onblur = () => leaveHover();
      });
      if (focused) { const f = box.querySelector(`[data-key="${focused}"]`); if (f) f.focus({ preventScroll: true }); }
      alignSunburst(box, !state.drilled);
    }
    // highlight only (no rebuild)
    const G = focusGroup();
    box.querySelectorAll(".lg-row").forEach((b) => {
      const n = node(b.dataset.key), inG = G && top(n) === G, isHover = state.hover === b.dataset.key;
      if (isZoom()) {
        b.classList.toggle("is-active", isHover);
        b.classList.toggle("is-dim", false);
      } else if (state.option === "sunburst") {
        // the row you are on gets the highlight; on hover the legend keeps its colours (only the rings grey out)
        b.classList.toggle("is-active", state.hover ? isHover : state.drilled === b.dataset.key);
        b.classList.toggle("is-dim", !state.hover && !!(G && !inG));
      } else {
        b.classList.toggle("is-active", !!(isHover || inG));
        b.classList.toggle("is-dim", !!(G && !inG));
      }
    });
  }

  function renderAll(force) {
    renderPath(); renderCentre(); renderLegend(force); renderArcs(); renderPopover(); onRender();
  }

  // ---------------------------------------------------------------- tooltip
  let tipTimer = 0, pointer = null; // pointer: last mouse position over the chart (card coords)
  function arcPoint(key) {
    const a = engine.cur.get(key); const svg = engine.svg; if (!a || !svg) return null;
    const m = (a.a0 + a.a1) / 2, r = a.r1 + 6;
    const box = svg.getBoundingClientRect(), cb = card.getBoundingClientRect(), s = box.width / 240;
    return { x: box.left - cb.left + (C + (a.dx || 0) + Math.cos(m) * r) * s, y: box.top - cb.top + (C + (a.dy || 0) + Math.sin(m) * r) * s, m };
  }
  // CORE UI data-viz tooltip: colour bar, bold value, (percent), then the path ("Email | Promotional | Black Friday").
  function tipHTML(key, message) {
    const n = node(key);
    // zoom: the breadcrumb above the chart already shows the trail, so the tooltip names just the slice
    const path = isZoom() ? n.name : lineage(n).map((x) => x.name).join(" | ");
    const list = () => `<ul>${n.children.map((k) => `<li><span>${k.name}</span><span>${pct(k.value, n.value)}</span></li>`).join("")}</ul>`;
    let extra = "";
    if (!message && isTrack(key)) {
      // a neighbour shows its breakdown, like a slice in the ring; the open one is already on the ring
      const hint = n.id === state.drilled ? `<div class="tip-hint">Click to go back</div>` : drillable(n) ? list() : `<div class="tip-hint">${NO_BREAKDOWN}</div>`;
      return `<span class="tip-bar" style="background:${n.color}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b> <span>(${pct(n.value, shareOf(n))})</span></div><div class="tip-path">${n.name}</div>${hint}</div>`;
    }
    if (message) extra = `<div class="tip-hint">${message}</div>`;
    else if (!drillable(n)) extra = `<div class="tip-hint">${NO_BREAKDOWN}</div>`;
    else if (state.option === "sunburst") extra = ""; // the legend opens to show the parts
    else if (state.option === "split" || isZoom()) extra = list();
    else if (state.option === "arc") extra = `<div class="tip-hint">${lineage(node(state.drilled)).includes(n) ? "Click to close" : "Click to see breakdown"}</div>`;
    else extra = "";
    if (!message && state.option === "split" && drillable(n) && n.depth > 0 && !lineage(node(state.drilled)).includes(n)) extra += `<div class="tip-hint">Click to split it further</div>`;
    return `<span class="tip-bar" style="background:${swatch(n)}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b> <span>(${pct(n.value, shareOf(n))})</span></div><div class="tip-path">${path}</div>${extra}</div>`;
  }
  function showTip(key, message, sticky) {
    if (state.option === "sunburst") return hideTip(); // the centre does this job in the sunburst
    const tip = card.querySelector(".dv-tip"); if (!tip || !key || !engine.cur.has(key)) return hideTip();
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
  function hideTip() { const tip = card.querySelector(".dv-tip"); if (tip) tip.classList.remove("is-on"); }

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
    // a nested level gets a CORE UI breadcrumb above its title (the active level matches the title)
    pop.innerHTML = `<div class="pop-head">${chain.length > 1 ? breadcrumb(chain, "data-node") : ""}<b>${N.name}</b>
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

  // ---------------------------------------------------------------- data table (CORE UI data viz card: table button opens a Modal with a Table)
  const openRows = new Set();
  function tableHTML() {
    const T = total();
    const rows = (list) => list.map((n) => `<tr class="${n.depth ? "is-child" : ""}"><td class="Core-Table-actionColumn">${drillable(n)
        ? `<button type="button" class="tbl-toggle" data-row="${n.id}" aria-expanded="${openRows.has(n.id)}" aria-label="${openRows.has(n.id) ? "Collapse" : "Expand"} ${n.name}" style="margin-left:${16 * n.depth}px">${openRows.has(n.id) ? ICON.minus : ICON.plus}</button>` : ""}</td>
        <td style="${n.depth ? `padding-left:${16 + 16 * n.depth}px` : ""}">${n.name}</td><td>${money(n.value)}</td><td>${pct(n.value, T)}</td></tr>${openRows.has(n.id) && drillable(n) ? rows(n.children) : ""}`).join("");
    return `<div class="Core-Table"><table class="has-vertical-lines"><thead><tr class="Core-Table-headerRow"><th scope="col" class="Core-Table-actionColumn"><span class="sr-only">Expand</span></th><th scope="col">Channel</th><th scope="col">Spend</th><th scope="col">% of Total</th></tr></thead><tbody>${rows(state.data.channels)}</tbody></table></div>`;
  }
  let modalReturn = null;
  function openTable() {
    closeTable();
    modalReturn = document.activeElement;
    const m = document.createElement("div"); m.className = "Core-Panel-content dv-modal";
    m.innerHTML = `<div class="Core-Panel-overlay is-active"></div>
      <div class="Core-Modal Core-Modal--width6of10 Core-Modal--heightAuto" role="dialog" aria-modal="true" aria-labelledby="tbl-title">
        <div class="Core-Modal-title"><div class="Core-Modal-titleText" id="tbl-title">Campaign Spend by Channel</div>
          <div class="Core-Modal-titleCloseButton"><button type="button" class="Core-Button Core-Button--icon-large" aria-label="Close" id="tbl-close">${ICON.close}</button></div></div>
        <div class="Core-Modal-contentWrapper"><div class="Core-Modal-content">${tableHTML()}</div></div>
      </div>`;
    card.closest(".demo-frame").appendChild(m); // inside the frame, so it takes the theme
    const wire = () => m.querySelectorAll(".tbl-toggle").forEach((b) => (b.onclick = () => {
      const id = b.dataset.row; openRows.has(id) ? openRows.delete(id) : openRows.add(id);
      m.querySelector(".Core-Modal-content").innerHTML = tableHTML(); wire(); m.querySelector(`[data-row="${id}"]`).focus();
    }));
    wire();
    m.querySelector(".Core-Panel-overlay").onclick = closeTable;
    m.querySelector("#tbl-close").onclick = closeTable;
    m.addEventListener("keydown", (e) => { // keep focus inside the modal
      if (e.key !== "Tab") return;
      const f = [...m.querySelectorAll("button")], i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); }
    });
    m.querySelector("#tbl-close").focus();
  }
  function closeTable() {
    const m = document.querySelector(".dv-modal"); if (!m) return false;
    m.remove(); if (modalReturn && modalReturn.isConnected) modalReturn.focus(); modalReturn = null; return true;
  }

  // ---------------------------------------------------------------- interactions
  // Popover option: hovering a channel that has a breakdown opens its popover (no click needed).
  let popCloseTimer = 0, popHovered = false, suppressKey = null; // suppressKey: closed with Esc, stays closed until you move on
  let hoverFromLegend = false;
  // Leaving a slice or legend row clears the hover a moment later ($timingSuperFast), so crossing
  // the gap between two rows or slices goes straight from one to the next without flashing back.
  let leaveTimer = 0;
  function leaveHover() { clearTimeout(leaveTimer); leaveTimer = setTimeout(() => setHover(null), MS.superFast); }
  function setHover(key, anchorEl) {
    if (key) clearTimeout(leaveTimer);
    if (state.hover === key) return;
    state.hover = key; hoverFromLegend = !!anchorEl;
    if (state.option === "sunburst" && key && !anchorEl) {
      // hovering a slice brings its row into view in the scrolling legend (without scrolling the page)
      const list = card.querySelector(".lg-list.is-scroll"), r = list && list.querySelector(`[data-key="${key}"]`);
      if (r) { const top = r.offsetTop - list.offsetTop, bottom = top + r.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top; else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight; }
    }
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
    if (state.option === "sunburst") renderCentre();
    renderLegend(); renderArcs(MS.superFast); // CORE UI: small changes like hover take $timingSuperFast
    if (key) showTip(key); else hideTip();
  }
  function setOpen(id) {
    state.prevDrilled = state.drilled; state.drilled = id;
    renderLegend(); renderArcs(); renderPopover(); renderCentre();
  }

  function activate(key) {
    const n = node(key); if (!n) return;
    // the track: the open slice goes back up a level, a neighbour opens in its place
    if (isTrack(key)) {
      if (n.id === state.drilled) return back();
      return drillable(n) ? setDrilled(n.id) : reject(key, NO_BREAKDOWN);
    }
    if (!drillable(n)) {
      // sunburst: clicking a part opens its channel (its parent) in the legend, if it isn't open already;
      // nothing closes, and the part shows in the centre as it does on hover
      if (state.option === "sunburst" && n.parent) {
        if (!lineage(node(state.drilled)).includes(n.parent)) setDrilled(n.parent.id);
        return;
      }
      return reject(key, NO_BREAKDOWN);
    }
    if (isZoom() || state.option === "popover") return setDrilled(n.id);
    // sunburst, split, outer arc: clicking what's open closes that level
    setDrilled(state.drilled === n.id || lineage(node(state.drilled)).includes(n) ? (n.parent ? n.parent.id : null) : n.id);
  }

  function setDrilled(id) {
    state.prevDrilled = state.drilled; state.drilled = id || null;
    if (isZoom()) state.hover = null;
    hideTip();
    renderAll();
    if (isZoom()) { const f = card.querySelector(".lg-row"); if (f && card.contains(document.activeElement)) f.focus({ preventScroll: true }); }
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

  // Display, Search (and the most detailed slices): a short message, instead of doing nothing.
  // The sunburst has no tooltip; there the centre already shows the slice you clicked.
  function reject(key, msg) {
    if (state.option === "sunburst") return;
    showTip(key, msg, true);
  }

  function wireChart() {
    const svg = engine.svg;
    const track = (e) => { const cb = card.getBoundingClientRect(); pointer = { x: e.clientX - cb.left, y: e.clientY - cb.top }; };
    // slices get swapped out under the pointer (split, zoom), so don't rely on pointerout alone
    svg.addEventListener("pointerover", (e) => { track(e); const k = e.target.dataset && e.target.dataset.key; setHover(k || null); });
    svg.addEventListener("pointerleave", () => { pointer = null; leaveHover(); });
    svg.addEventListener("pointermove", (e) => { track(e); if (state.hover && card.querySelector(".dv-tip.is-on") && !tipTimer) showTip(state.hover); });
    svg.addEventListener("pointerout", (e) => { const to = e.relatedTarget; if (!to || !to.dataset || !to.dataset.key) { pointer = null; leaveHover(); } });
    svg.addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.key; if (k) activate(k); else if (state.option === "popover") back(); });
  }

  function wireCard() {
    const info = card.querySelector(".chart-info");
    const showInfo = () => { const tip = card.querySelector(".dv-tip"); tip.innerHTML = `<div class="tip-body"><div class="tip-path">How campaign spend splits across channels for the selected dates. Channels with › can be opened to see what they're made of.</div></div>`; tip.classList.add("is-on"); const b = info.getBoundingClientRect(), cb = card.getBoundingClientRect(); tip.style.left = Math.max(8, b.right - cb.left - tip.offsetWidth) + "px"; tip.style.top = (b.bottom - cb.top + 6) + "px"; };
    info.onmouseenter = showInfo; info.onfocus = showInfo; info.onmouseleave = hideTip; info.onblur = hideTip;
    card.querySelector(".dv-table-btn").onclick = openTable;
  }

  // Keyboard: arrows move through legend rows, Enter/Space opens (Esc is handled for the page, below).
  document.addEventListener("keydown", (e) => {
    if (!card.contains(e.target)) return;
    if (e.target.classList.contains("lg-row") && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const rows = [...card.querySelectorAll(".lg-row")], i = rows.indexOf(e.target);
      const n = rows[(i + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length]; n.focus(); e.preventDefault();
    }
  }, on);
  document.addEventListener("click", (e) => {
    if (!e.target.isConnected) return; // the clicked element was re-rendered inside the card
    if (state.option === "popover" && state.drilled && !card.contains(e.target)) back();
  }, on);
  window.addEventListener("resize", () => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, node(state.drilled)); }, on);

  const resetState = () => { state.drilled = null; state.prevDrilled = null; state.hover = null; splitHoverId = null; legendSig = ""; };
  const api = {
    el: card, back, closeTable,
    reload() { state.data = makeData(settings.status, settings.flags); resetState(); state.table = false; openRows.clear(); renderContent(); },
    redraw() { renderAll(true); },
    setWidth() {
      card.classList.toggle("is-narrow", settings.narrow); legendSig = ""; renderAll(true);
      setTimeout(() => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, node(state.drilled)); }, MS.medium + 20);
    },
    destroy() { ac.abort(); cancelAnimationFrame(engine.raf); cancelAnimationFrame(centreAnim); clearTimeout(splitTimer); clearTimeout(popCloseTimer); clearTimeout(tipTimer); clearTimeout(leaveTimer); closeTable(); },
  };
  ["pointerenter", "focusin"].forEach((ev) => card.addEventListener(ev, () => (activeCard = api)));
  renderCard();
  return api;
  } // createCard

  // Esc: close the data table if it's open, otherwise go back a level in the card you were last using
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (cards.some((c) => c.closeTable())) return;
    if (activeCard && (!e.target.closest || !e.target.closest(".demo-controls, .Core-Tabs, .Core-Select"))) activeCard.back();
  });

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

  // ---------------------------------------------------------------- demo boxes
  // A demo box, like a CORE UI component page's Demo + Code: theme select, then the card on the left and
  // its own controls on the right. Final Design has one; Experimentations has one per experiment.
  const THEMES = { light: "Light Theme", dark: "Dark Theme" };
  const demoHTML = (i) => `<div class="demo">
      <div class="Core-Select demo-theme">
        <button type="button" class="Core-Select-button theme-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="theme-list-${i}" aria-label="Theme">
          <span class="Core-Select-buttonText">Light Theme</span>
          <svg class="Core-Select-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.6 13.1H6.4a.8.8 0 0 0-.6 1.4l5.6 5.6a.8.8 0 0 0 1.2 0l5.6-5.6a.8.8 0 0 0-.6-1.4Z"/><path d="M17.6 10.9H6.4a.8.8 0 0 1-.6-1.4l5.6-5.6a.8.8 0 0 1 1.2 0l5.6 5.6a.8.8 0 0 1-.6 1.4Z"/></svg>
        </button>
        <ul class="Core-Select-panel theme-list" id="theme-list-${i}" role="listbox" aria-label="Theme" hidden>
          ${Object.entries(THEMES).map(([k, l]) => `<li class="Core-Option" role="option" data-theme="${k}" tabindex="-1">${l}</li>`).join("")}
        </ul>
      </div>
      <div class="demo-frame Core-Theme--Light">
        <div class="demo-preview">
          <div class="dv-stack"><article class="Core-DataViz-Card dv-card" aria-labelledby="card-${i}-title"></article></div>
          <p class="text-style-muted-2 demo-note">Keyboard: Tab to the legend, arrows to move, Enter to open, Esc to go back.</p>
        </div>
        <aside class="demo-controls" aria-label="Controls">
          <button type="button" class="Core-Button Core-Button--icon demo-reset" aria-label="Reset Controls" data-tooltip="Reset Controls">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 1-7.75 10h2.08A6 6 0 1 0 12 6H8.83l2.58 2.59L10 10 5 5l5-5 1.41 1.41L8.83 4H12Z"/></svg>
          </button>
          <fieldset class="Core-RadioGroup status-group"><legend class="Core-RadioGroup-label">Data State</legend></fieldset>
          <fieldset class="Core-RadioGroup width-group"><legend class="Core-RadioGroup-label">Card Width</legend></fieldset>
          <fieldset class="Core-CheckboxGroup">
            <legend class="Core-CheckboxGroup-label">Modifiers</legend>
            <div class="Core-FormField"><label class="Core-FormField-label"><input type="checkbox" class="Core-Checkbox-input reduced-motion"><span class="Core-FormField-labelValue">Reduced motion</span></label></div>
          </fieldset>
          <fieldset class="Core-CheckboxGroup case-group">
            <legend class="Core-CheckboxGroup-label">Edge Cases</legend>
            <p class="Core-FormField-hint group-hint">Unusual or bigger data the card has to handle.</p>
            <p class="Core-FormField-hint group-hint flags-why" hidden>These need data, so they're off unless Data State is Loaded.</p>
            ${Object.entries(FLAGS).map(([k, f]) => `<div class="Core-FormField"><label class="Core-FormField-label"><input type="checkbox" class="Core-Checkbox-input" data-flag="${k}" aria-describedby="hint-${k}-${i}"><span class="Core-FormField-labelValue">${f.label}</span></label><p class="Core-FormField-hint" id="hint-${k}-${i}">${f.hint}</p></div>`).join("")}
          </fieldset>
        </aside>
      </div>
    </div>`;

  function createDemo(root, option, s, i) {
    const q = (sel) => root.querySelector(sel);
    const frame = q(".demo-frame"), themeBtn = q(".theme-btn"), themeList = q(".theme-list"), rm = q(".reduced-motion");
    const demo = { settings: s, cards: [] };
    const sync = () => {
      radios(q(".status-group"), `status-${i}`, Object.entries(STATUSES), s.status, (id) => { s.status = id; reload(); });
      radios(q(".width-group"), `width-${i}`, [["wide", "Wide"], ["narrow", "Narrow"]], s.narrow ? "narrow" : "wide", (id) => setWidth(id === "narrow"));
      // data flags only apply when there's data to show: disabled, and the hint says why
      const live = s.status === "ok";
      root.querySelectorAll("[data-flag]").forEach((inp) => { inp.checked = s.flags[inp.dataset.flag]; inp.disabled = !live; inp.closest(".Core-FormField").classList.toggle("is-disabled", !live); });
      q(".flags-why").hidden = live;
      rm.checked = s.reduced;
    };
    const reload = () => { demo.cards.forEach((c) => c.reload()); if (i === 0) saveHash(); sync(); };
    const setWidth = (narrow) => { s.narrow = narrow; if (i === 0) saveHash(); demo.cards.forEach((c) => c.setWidth()); };
    root.querySelectorAll("[data-flag]").forEach((inp) => (inp.onchange = () => { s.flags[inp.dataset.flag] = inp.checked; reload(); }));
    q(".demo-reset").onclick = () => { Object.keys(FLAGS).forEach((k) => (s.flags[k] = false)); s.status = "ok"; setWidth(false); reload(); };
    rm.onchange = () => { s.reduced = rm.checked; root.classList.toggle("reduced", s.reduced); };
    root.classList.toggle("reduced", s.reduced);
    // CORE UI Select: the theme for this demo's frame
    const setTheme = (t, first) => {
      s.theme = t;
      frame.classList.toggle("Core-Theme--Light", t === "light"); frame.classList.toggle("Core-Theme--Dark", t === "dark");
      themeBtn.querySelector(".Core-Select-buttonText").textContent = THEMES[t];
      themeList.querySelectorAll(".Core-Option").forEach((o) => { const on = o.dataset.theme === t; o.classList.toggle("is-selected", on); o.setAttribute("aria-selected", on); });
      if (!first) { if (i === 0) saveHash(); demo.cards.forEach((c) => c.redraw()); } // slices fade to the new theme's colours
    };
    const openThemes = (open) => { themeList.hidden = !open; themeBtn.setAttribute("aria-expanded", open); if (open) (themeList.querySelector(".is-selected") || themeList.firstElementChild).focus(); };
    themeBtn.onclick = (e) => { e.stopPropagation(); openThemes(themeList.hidden); };
    themeList.onclick = (e) => { const o = e.target.closest(".Core-Option"); if (!o) return; setTheme(o.dataset.theme); openThemes(false); themeBtn.focus(); };
    themeList.onkeydown = (e) => {
      const os = [...themeList.querySelectorAll(".Core-Option")], k = os.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { os[(k + (e.key === "ArrowDown" ? 1 : -1) + os.length) % os.length].focus(); e.preventDefault(); }
      else if (e.key === "Enter" || e.key === " ") { os[k].click(); e.preventDefault(); }
      else if (e.key === "Escape" || e.key === "Tab") { openThemes(false); themeBtn.focus(); if (e.key === "Escape") e.preventDefault(); }
    };
    setTheme(s.theme, true);
    demo.cards = [createCard(q(".dv-card"), option, `card-${i}`, s, sync)];
    sync();
    return demo;
  }
  // a click outside an open theme menu closes it
  document.addEventListener("click", (e) => document.querySelectorAll(".theme-list:not([hidden])").forEach((l) => {
    if (!l.closest(".Core-Select").contains(e.target)) { l.hidden = true; l.parentElement.querySelector(".theme-btn").setAttribute("aria-expanded", false); }
  }));

  // Experimentations: what each one is, what it breaks, the edge cases it breaks, and why the final design does better
  const why = (w) => `<div class="dv-why">
      <p class="dv-why-how">${w.how}</p>
      <h3>What it breaks</h3><ul>${w.breaks.map((b) => `<li>${b}</li>`).join("")}</ul>
      <h3>Edge cases it breaks</h3><ul>${w.edges.map(([k, b]) => `<li><b>${k}:</b> ${b}</li>`).join("")}</ul>
      <h3>Why the final design does it better</h3><p>${w.better}</p>
    </div>`;

  // Build the tab: Final Design is one demo box; Experimentations stacks one per experiment, each under its card
  function buildPage() {
    cards.forEach((c) => c.destroy()); demos = []; cards = []; activeCard = null;
    const host = document.getElementById("demos"), list = PAGES[page].cards, stacked = list.length > 1;
    host.innerHTML = list.map((opt, i) => stacked
      ? `<section class="exp" aria-labelledby="exp-${i}"><h2 class="dv-option-title" id="exp-${i}">${OPTIONS[opt].label}</h2>${why(WHY_NOT[opt])}${demoHTML(i)}</section>`
      : demoHTML(i)).join("");
    const roots = host.querySelectorAll(".demo");
    demos = list.map((opt, i) => createDemo(roots[i], opt, i === 0 ? demoSettings0 : freshSettings(), i));
    cards = demos.flatMap((d) => d.cards); activeCard = cards[0];
    syncTabs();
  }
  let demoSettings0 = freshSettings(); // the first demo's settings are the ones the link keeps

  function syncTabs() {
    tabs(document.getElementById("option-tabs"), Object.entries(PAGES).map(([k, o]) => [k, o.label]), page, (id) => {
      page = id; demoSettings0 = freshSettings();
      saveHash(); buildPage(); document.getElementById("tab-" + id).focus();
    });
    // CORE UI browser tab title: page | section (the active tab) | app
    document.title = `Campaign Spend Donut | ${PAGES[page].label} | Prototype`;
  }
  const saveHash = () => {
    const s = demoSettings0, on = Object.keys(FLAGS).filter((k) => s.flags[k]);
    history.replaceState(null, "", `#option=${page}${s.status !== "ok" ? "&status=" + s.status : ""}${on.length ? "&cases=" + on.join(",") : ""}${s.narrow ? "&width=narrow" : ""}${s.theme === "dark" ? "&theme=dark" : ""}`);
  };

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
  ["pointerover", "focusin"].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target.closest && e.target.closest("[data-tooltip]"); if (t) showUiTip(t); }));
  ["pointerout", "focusout", "click"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest("[data-tooltip]")) hideUiTip(); }));

  // ---------------------------------------------------------------- start
  function start() { buildPage(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
