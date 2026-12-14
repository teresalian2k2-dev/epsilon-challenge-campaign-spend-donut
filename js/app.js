/* Campaign spend donut: drill-down prototype.
   Plain JS + SVG, no build step. Colours come from CORE UI tokens, read at runtime.
   The data is a tree (channel › type › campaign), and every option works at any depth. */
(() => {
  "use strict";

  const TAU = Math.PI * 2, START = -Math.PI / 2, C = 120; // SVG viewBox is 240 x 240, centre at 120
  // CORE UI radial: bar width is 20% of the radius by default.
  const RING = { r0: 80, r1: 100 };
  const TRACK = { r0: 67, r1: 75 }; // Zoom with Context: the whole total, just inside the ring, so the chart keeps its size
  const MS = { superFast: 100, fast: 200, medium: 300, slow: 400 }; // CORE UI timing tokens

  // ---------------------------------------------------------------- options + edge cases
  const OPTIONS = {
    context: { label: "Zoom with Context" },
    zoom: { label: "Breadcrumbs" },
    sunburst: { label: "Sunburst" },
    popover: { label: "Popover" },
    split: { label: "Split the Slice" },
    arc: { label: "Outer Arc" },
  };
  // One page: every design in its own box, above a card describing it
  const DESIGNS = ["context", "sunburst", "zoom", "popover", "split", "arc"];
  // The other designs: how each one works, what I like, things to consider, and its ideal use case
  const WHY_NOT = {
    sunburst: {
      how: "Every level is drawn at once, one ring per level. Clicking a channel opens its parts in the legend and greys out the other channels.",
      like: "It shows every level at once, so the whole picture fits in one glance. Hovering a branch greys out the rest, which makes it easy to follow one channel all the way out.",
      use: "When every channel is big enough to split, and people want an overview to scan rather than a path to click through, like a summary report.",
      why: "A channel's parts only get the angle of their own slice, so a small channel with a breakdown turns into slivers too thin to read or tap, and every extra ring makes them thinner.",
    },
    zoom: {
      how: "The clicked slice grows into the whole ring and its parts split out. A breadcrumb above the chart goes back.",
      like: "It's the simplest to understand. Every level gets the full ring, and the breadcrumb is a pattern people already know.",
      use: "Deep hierarchies where the detail at each level matters more than how it compares to the rest, like browsing folders.",
      why: "Once you open a channel, the rest of the chart disappears, so you lose the sense of scale. A breadcrumb inside a dashboard card is also unusual. In CORE UI it's page navigation, so here it looks like it would take you to another page, not move the chart.",
    },
    popover: {
      how: "Hovering a channel opens a popover beside it, with its parts as bars.",
      like: "It's a quick peek. You see the breakdown without leaving the chart, and nothing on the chart moves.",
      use: "Data with a single level of breakdown, on a desktop dashboard where people hover to preview.",
      why: "It only works for one level. Anything deeper has to open inside the popover itself, so drilling further means clicking around in a small floating box instead of the chart.",
    },
    split: {
      how: "Hovering a channel splits its slice into its parts in place, and nothing else moves. Clicking keeps it split.",
      like: "The parts appear exactly where their channel was, so it's obvious what they belong to, and nothing else moves.",
      use: "A few large channels, each with only two or three parts.",
      why: "The parts are squeezed into the slice they come from. A big channel like Email splits fine, but a small one with several parts, like Other, ends up as slivers you can't read or tap.",
    },
    arc: {
      how: "An arc grows outside the clicked slice, showing its parts. Each level adds another arc.",
      like: "The parts sit right next to their channel, so the link between them is clear, and the base ring never changes.",
      use: "One level of breakdown on big channels, where there's room around the chart.",
      why: "Each arc only spans its channel's slice, so a small channel's breakdown is a short strip at the edge of the chart. Every level adds another arc outside, so they get thinner the deeper you go. It's also misleading: only the open channel has an arc, so the others look as if they have nothing inside, even when they do.",
    },
  };

  // Final design: how it works, what I like, things to consider, and next steps
  const FINAL = {
    "how": "Clicking a channel grows its slice into the full ring, split into its parts. A thin track inside the ring always shows the whole total, with the open channel lit up in its real place. The centre names the open channel, its spend, its share of the level above and its share of the total; pointing at a slice or a legend row shows it there instead, so the card needs no tooltip. Every percentage in the legend is out of the total, so it reads as one list. In the legend, the open channel expands like a tree, with its parts underneath; clicking it again closes it and goes back up a level. Clicking a channel on the track jumps straight to it; clicking the open one, or pressing Esc, goes back.",
    "like": "It drills down the way the brief asks without losing the whole picture: the track keeps the sense of scale. Every level gets the full ring, so even small channels are easy to read and tap. You always know where you are and how to get back, and the motion shows where each slice goes.",
    "consider": [
      "The track only shows the level directly above. Further up, the legend's open rows show the path.",
      "The deeper you go, the thinner the open slice gets on the track: a part that's 2% of the total is a sliver that's hard to see and to point at, so the legend is the dependable way in.",
      "CORE UI's data colours run out after six channels, and the lightest parts are dim in the dark theme."
    ],
    "next": [
      "Test with people three or four levels deep, to see whether the track and the legend's open rows are enough for them to keep track of where they are."
    ]
  };

  const STATUSES = { ok: "Loaded", loading: "Loading", empty: "Empty", error: "Error" };
  // Combinable edge-case flags. Multi-level and Many small go beyond the brief.
  // Card Actions: which header actions the card shows (CORE UI's own, and the PeopleCloud dashboard's)
  const ACTIONS = {
    move: { label: "Move handle", hint: "PeopleCloud dashboards let you drag cards into place. Shown here, but not wired up.", on: true },
    more: { label: "More menu", hint: "PeopleCloud's card menu, holding View Data Table. Turned off, CORE UI's View Data Table button shows instead.", on: true },
    info: { label: "Chart info", hint: "CORE UI's optional badge that says what the chart shows.", on: false },
  };
  const FLAGS = {
    multi: { label: "Multi-level", hint: "Breakdowns with their own breakdown, 4 levels deep (the most CORE UI allows a sunburst), e.g. Email › Promotional › Black Friday › Early access." },
    single: { label: "Single child", hint: "Paid Social has only one platform. It still opens, to one full ring." },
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
    // CORE UI icons: table (the data viz card's "View data table") and close (modal)
    table: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 3.3v17.3c0 1.3 1.1 2.3 2.3 2.3h17.3c1.3 0 2.3-1.1 2.3-2.3V3.3c0-1.3-1.1-2.3-2.3-2.3H3.3C2 1 1 2.1 1 3.3ZM3.3 3.2h7.6v4.4H3.2V3.3l.1-.1ZM10.9 14.2H3.2V9.8h7.7v4.4ZM13.1 9.8h7.7v4.4h-7.7V9.8ZM3.2 20.7v-4.3h7.7v4.4H3.3l-.1-.1ZM20.7 20.8h-7.6v-4.4h7.7v4.3l-.1.1ZM20.7 3.2l.1.1v4.3h-7.7V3.2h7.6Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.07 4.93a1 1 0 0 0-1.41 0L12 10.59 6.34 4.93a1 1 0 0 0-1.41 1.41L10.59 12l-5.66 5.66a1 1 0 1 0 1.41 1.41L12 13.41l5.66 5.66a1 1 0 0 0 1.41-1.41L13.41 12l5.66-5.66a1 1 0 0 0 0-1.41Z"/></svg>',
    infoFilled: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="var(--coreui-status-info-fill)"/><rect x="7.1" y="7" width="1.8" height="4.6" rx=".6" fill="var(--coreui-status-info-icon-background)"/><circle cx="8" cy="4.9" r="1.05" fill="var(--coreui-status-info-icon-background)"/></svg>',
    // Dashboard card actions, with CORE UI's icons (core-ui.epsilon.com/storybook/assets/icons): dragHandle and more
    drag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6,6.5c1.5,0,2.7-1.2,2.7-2.7s-1.2-2.7-2.7-2.7-2.8,1.2-2.8,2.7,1.2,2.7,2.8,2.7Z"/><path d="M16.4,6.5c1.5,0,2.8-1.2,2.8-2.7s-1.2-2.7-2.8-2.7-2.8,1.2-2.8,2.7,1.2,2.7,2.8,2.7Z"/><path d="M7.6,23c1.5,0,2.7-1.2,2.7-2.7s-1.2-2.8-2.7-2.8-2.8,1.2-2.8,2.8,1.2,2.7,2.8,2.7Z"/><path d="M16.4,23c1.5,0,2.8-1.2,2.8-2.7s-1.2-2.8-2.8-2.8-2.8,1.2-2.8,2.8,1.2,2.7,2.8,2.7Z"/><path d="M7.6,14.8c1.5,0,2.7-1.2,2.7-2.8s-1.2-2.7-2.7-2.7-2.8,1.2-2.8,2.7,1.2,2.8,2.8,2.8Z"/><path d="M16.4,14.8c1.5,0,2.8-1.2,2.8-2.8s-1.2-2.7-2.8-2.7-2.8,1.2-2.8,2.7,1.2,2.8,2.8,2.8Z"/></svg>', // CORE UI dragHandle
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12,5.4c1.2,0,2.2-1,2.2-2.2s-1-2.2-2.2-2.2-2.2,1-2.2,2.2,1,2.2,2.2,2.2Z"/><path d="M12,14.2c1.2,0,2.2-1,2.2-2.2s-1-2.2-2.2-2.2-2.2,1-2.2,2.2,1,2.2,2.2,2.2Z"/><path d="M12,23c1.2,0,2.2-1,2.2-2.2s-1-2.2-2.2-2.2-2.2,1-2.2,2.2,1,2.2,2.2,2.2Z"/></svg>', // CORE UI more
    chev: '<svg class="lg-chev" viewBox="0 0 12 12"><path d="M4.3 2.3 8 6l-3.7 3.7-1-1L6 6 3.3 3.3l1-1Z"/></svg>',
    plus: '<svg viewBox="0 0 12 12"><path d="M5.25 1h1.5v4.25H11v1.5H6.75V11h-1.5V6.75H1v-1.5h4.25V1Z"/></svg>',
    minus: '<svg viewBox="0 0 12 12"><path d="M1 5.25h10v1.5H1z"/></svg>',
    error: '<svg class="error-icon" viewBox="0 0 24 24"><path d="M12 2 1 21h22L12 2Zm0 4.5 7.5 13h-15L12 6.5ZM11 10v5h2v-5h-2Zm0 6v2h2v-2h-2Z"/></svg>',
  };

  // ---------------------------------------------------------------- state
  // settings: what the control panel sets, shared by every card on the page
  const params = new URLSearchParams(location.hash.slice(1));
  const settings = {
    status: STATUSES[params.get("status")] ? params.get("status") : "ok",
    actions: Object.fromEntries(Object.entries(ACTIONS).map(([k, a]) => [k, params.has("actions") ? params.get("actions").split(",").includes(k) : a.on])),
    flags: Object.fromEntries(Object.keys(FLAGS).map((k) => [k, (params.get("cases") || "").split(",").includes(k)])),
    narrow: params.get("direction") === "vertical" || params.get("width") === "narrow",
    theme: params.get("theme") === "dark" ? "dark" : "light",
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  let cards = [], activeCard = null; // activeCard: the one Esc acts on (the last one pointed at or focused)

  // One live card. Its state reads the shared settings (status, flags, width, theme, motion) through its prototype.
  function createCard(card, option, uid) {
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
  // Zoom with Context draws the whole total as a track inside the ring; its slices are keyed "t:<id>"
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
  // Zoom with Context too: its legend lists every channel with the open one's parts inside it, so every
  // percentage is out of the same whole, the total
  const ofTotal = () => state.option === "sunburst" || state.option === "context";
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
        // Zoom with Context: pointing at something greys out the rest of the ring (what you point at, or its parts, keep their colour)
        const hn = state.option === "context" ? node(H) : null;
        items.forEach((n) => { const a = arc(n, ang[n.id], RING); arcs.push(hn ? (lineage(n).includes(hn) ? a : grey(a)) : lift(a)); });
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
          // The whole total stays on screen as a thin track inside the ring, at its real sizes and
          // places: the open slice in its colour, the rest grey until you point at one. The channels
          // you're inside are split into their parts down to the open level, so it always sits in place.
          const track = [], up = D ? lineage(D).slice(0, -1) : [], tAng = D ? globalAngles() : {};
          const walk = (list) => list.forEach((n) => (up.includes(n) ? walk(n.children) : track.push(n)));
          if (D) walk(state.data.channels);
          track.forEach((n) => {
            const a = arc(n, tAng[n.id], TRACK); a.key = TRACK_KEY + n.id; a.drillable = n === D || drillable(n);
            if (n !== D && H !== a.key && H !== n.id) grey(a); // pointing at it, on the track or in the legend, shows its colour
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
            // to another slice on the track: its parts sweep round from the top
            if (D && P && P !== D && !goingIn && !comingBack) return { a0: START, a1: START, op: 1 };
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
        <!-- PeopleCloud dashboard card: the move handle before the title, More (⋮) at the far right -->
        <button type="button" class="Core-Button Core-Button--icon dv-move-btn" aria-label="Move card" data-tooltip="Move">${ICON.drag}</button>
        <div class="donut-header"><h3 id="${uid}-title">Campaign Spend by Channel</h3>
          <button type="button" class="Core-Button Core-Button--icon dv-table-icon" aria-label="View data table" data-tooltip="View Data Table" aria-haspopup="dialog">${ICON.table}</button></div>
        <div class="Core-DataViz-Card-info"><button type="button" class="chart-info" aria-label="About this chart">${ICON.infoFilled}</button></div>
        <div class="dv-more">
          <button type="button" class="Core-Button Core-Button--icon dv-more-btn" aria-label="More actions" data-tooltip="More" aria-haspopup="menu" aria-expanded="false">${ICON.more}</button>
          <ul class="Core-Select-panel dv-more-menu" role="menu" hidden><li class="Core-Option dv-table-btn" role="menuitem" tabindex="-1">View Data Table</li></ul>
        </div>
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
    card.classList.toggle("no-data", d.status !== "ok"); // the data table needs data, so More and View Data Table hide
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
  // The chart and legend are centred on each other (align-items: center). The sunburst's (and Zoom with Context's) legend grows
  // when you open a channel, so re-centring then would move the chart you just clicked. Instead it
  // centres once on the closed legend and holds both in place while the legend opens.
  let closedLegendH = 0;
  function alignSunburst(box, closed) {
    const body = box.parentElement, chart = body.querySelector(".chart");
    // Zoom with Context: chart and legend both sit at the top, so the legend grows downward and nothing moves
    body.classList.toggle("is-top", state.option === "context");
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
    // Breadcrumbs only: in Zoom with Context the track inside the ring is the way back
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
    // Zoom with Context: no tooltip; pointing at a slice or a legend row shows it in the centre
    if (state.option === "context" && state.hover) return node(state.hover);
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
    // Zoom with Context: its share of the level above, then of the total ("47% of Paid Social", "14% of Total");
    // a channel's level above is the total, so it gets the one line
    const of = box.querySelector(".centre-of");
    of.innerHTML = state.option === "context" && D
      ? (D.parent ? `<span>${pct(D.value, D.parent.value)} of ${D.parent.name}</span>` : "") + `<span>${pct(D.value, total())} of Total</span>` : "";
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
      return { rows };
    }
    // other options (Zoom with Context and the sunburst included): channels, with the one you clicked open underneath.
    // In Zoom with Context the legend is the way back: clicking an open row's caret again closes it, a level up.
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
      const n = node(b.dataset.key), inG = G && top(n) === G, isHover = state.hover === b.dataset.key || state.hover === TRACK_KEY + b.dataset.key; // a track slice lights its row too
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
  // CORE UI data-viz tooltip: colour bar, bold value, (percent), then the path ("Email | Promotional | Black Friday").
  function tipHTML(key, message) {
    const n = node(key);
    // Breadcrumbs: the breadcrumb above the chart already shows the trail, so the tooltip names just the slice
    const path = state.option === "zoom" ? n.name : lineage(n).map((x) => x.name).join(" | ");
    const list = () => `<ul>${n.children.map((k) => `<li><span>${k.name}</span><span>${state.option === "context" ? money(k.value) : pct(k.value, shareOf(k))}</span></li>`).join("")}</ul>`;
    let extra = "";
    if (!message && isTrack(key)) {
      // a neighbour shows its breakdown, like a slice in the ring; the open one is already on the ring
      const hint = n.id === state.drilled ? `<div class="tip-hint">Click to go back to ${n.parent ? n.parent.name : "Total"}</div>` : drillable(n) ? list() : `<div class="tip-hint">${NO_BREAKDOWN}</div>`;
      return `<span class="tip-bar" style="background:${n.color}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b>${state.option === "context" ? "" : ` <span>(${pct(n.value, shareOf(n))})</span>`}</div><div class="tip-path">${path}</div>${hint}</div>`;
    }
    if (message) extra = `<div class="tip-hint">${message}</div>`;
    else if (!drillable(n)) extra = `<div class="tip-hint">${NO_BREAKDOWN}</div>`;
    else if (state.option === "sunburst") extra = ""; // the legend opens to show the parts
    else if (state.option === "split" || isZoom()) extra = list();
    else if (state.option === "arc") extra = `<div class="tip-hint">${lineage(node(state.drilled)).includes(n) ? "Click to close" : "Click to see breakdown"}</div>`;
    else extra = "";
    if (!message && state.option === "split" && drillable(n) && n.depth > 0 && !lineage(node(state.drilled)).includes(n)) extra += `<div class="tip-hint">Click to split it further</div>`;
    return `<span class="tip-bar" style="background:${swatch(n)}"></span><div class="tip-body"><div class="tip-value"><b>${money(n.value)}</b>${state.option === "context" ? "" : ` <span>(${pct(n.value, shareOf(n))})</span>`}</div><div class="tip-path">${path}</div>${extra}</div>`;
  }
  function showTip(key, message, sticky) {
    if (state.option === "sunburst" || state.option === "context") return hideTip(); // the centre does this job here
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
    if (sticky) tipTimer = setTimeout(() => { tipTimer = 0; if (state.hover !== key || (state.option === "context" && hoverFromLegend)) hideTip(); else showTip(key); }, 1800);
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
    document.getElementById("demo-frame").appendChild(m); // inside the frame, so it takes the theme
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
    if (state.option === "sunburst" || state.option === "context") renderCentre();
    renderLegend(); renderArcs(MS.superFast); // CORE UI: small changes like hover take $timingSuperFast
    // Zoom with Context: a legend row already shows its name, spend and share, and the tree shows its place,
    // so pointing at a row only lights its slice; the tooltip is for the chart, which has no labels
    if (key && !(state.option === "context" && hoverFromLegend)) showTip(key); else hideTip();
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
    if (state.option === "zoom" || state.option === "popover") return setDrilled(n.id);
    // sunburst, split, outer arc: clicking what's open closes that level
    setDrilled(state.drilled === n.id || lineage(node(state.drilled)).includes(n) ? (n.parent ? n.parent.id : null) : n.id);
  }

  function setDrilled(id) {
    state.prevDrilled = state.drilled; state.drilled = id || null;
    if (isZoom()) state.hover = null;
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

  // Display, Search (and the most detailed slices): a short message, instead of doing nothing.
  // The sunburst has no tooltip; there the centre already shows the slice you clicked.
  function reject(key, msg) {
    if (state.option === "sunburst") return;
    // Zoom with Context: no message; a row with no caret already shows there's nothing to open
    if (state.option === "context") return;
    // Zoom with Context: a channel that's only on the track (Search, while Email is open) shows it there
    if (!engine.cur.has(key) && engine.cur.has(TRACK_KEY + key)) key = TRACK_KEY + key;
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
    // More (⋮): a CORE UI menu holding View Data Table
    const moreBtn = card.querySelector(".dv-more-btn"), menu = card.querySelector(".dv-more-menu");
    const setMenu = (open) => { menu.hidden = !open; moreBtn.setAttribute("aria-expanded", open); if (open) menu.firstElementChild.focus(); };
    moreBtn.onclick = (e) => { e.stopPropagation(); setMenu(menu.hidden); };
    menu.onkeydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); setMenu(false); moreBtn.focus(); } if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.target.click(); } };
    if (!card._menuOutside) { card._menuOutside = true; document.addEventListener("click", (e) => { const m = card.querySelector(".dv-more-menu"); if (m && !m.hidden && !m.contains(e.target)) { m.hidden = true; card.querySelector(".dv-more-btn").setAttribute("aria-expanded", false); } }); }
    card.querySelector(".dv-table-btn").onclick = () => { setMenu(false); openTable(); };
    card.querySelector(".dv-table-icon").onclick = openTable;
    const info = card.querySelector(".chart-info");
    const showInfo = () => { const tip = card.querySelector(".dv-tip"); tip.innerHTML = `<div class="tip-body"><div class="tip-path">How campaign spend splits across channels for the selected dates. Channels with › can be opened to see what they're made of.</div></div>`; tip.classList.add("is-on"); const b = info.getBoundingClientRect(), cb = card.getBoundingClientRect(); tip.style.left = Math.max(8, b.right - cb.left - tip.offsetWidth) + "px"; tip.style.top = (b.bottom - cb.top + 6) + "px"; };
    info.onmouseenter = showInfo; info.onfocus = showInfo; info.onmouseleave = hideTip; info.onblur = hideTip;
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
    if (activeCard && (!e.target.closest || !e.target.closest(".demo-controls, .Core-Select"))) activeCard.back();
  });

  // ---------------------------------------------------------------- control panel

  // CORE UI Radio group (vertical); native radios give arrow keys for free
  function radios(el, name, items, current, onPick) {
    el.querySelectorAll(".Core-FormField").forEach((f) => f.remove());
    el.insertAdjacentHTML("beforeend", items.map(([id, label]) => `<div class="Core-FormField"><label class="Core-FormField-label"><input type="radio" class="Core-Radio-input" name="${name}" value="${id}" ${id === current ? "checked" : ""}><span class="Core-FormField-labelValue">${label}</span></label></div>`).join(""));
    el.querySelectorAll("input").forEach((inp) => (inp.onchange = () => onPick(inp.value)));
  }

  const reload = () => { cards.forEach((c) => c.reload()); saveHash(); syncPanel(); };
  function setStatus(id) { settings.status = id; reload(); }

  // Build the cards for the current tab. "Not Moved Forward" stacks each option under a CORE UI
  // Page Notification (information) saying why it wasn't taken forward.
  function buildCards() {
    cards.forEach((c) => c.destroy()); cards = []; activeCard = null;
    const host = document.getElementById("cards"), list = DESIGNS;
    host.classList.toggle("is-narrow", settings.narrow);
    // Every design in its own box, above a card on how it works and things to consider;
    // one set of controls on the right applies to them all
    document.getElementById("demo-frame").classList.add("is-split");
    const why = (w) => `<div class="dv-why">
        <h3>How it works</h3><p>${w.how}</p>
        <h3>What I like</h3><p>${w.like}</p>
        <h3>Things to consider</h3><p>${w.why}</p>
        <h3>Ideal use case</h3><p>${w.use}</p>
      </div>`;
    const ul = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
    const final = (f) => `<div class="dv-why">
        <h3>How it works</h3><p>${f.how}</p>
        <h3>What I like</h3><p>${f.like}</p>
        <h3>Things to consider</h3>${ul(f.consider)}
        <h3>Next steps</h3>${ul(f.next)}
      </div>`;
    host.innerHTML = list.map((opt, i) => `<section class="dv-option" aria-labelledby="opt-${i}-label">
      <h2 class="dv-option-title" id="opt-${i}-label">${OPTIONS[opt].label}</h2>
      <div class="dv-box"><article class="Core-DataViz-Card dv-card" aria-labelledby="card-${i}-title"></article></div>
      ${opt === "context" ? final(FINAL) : why(WHY_NOT[opt])}</section>`).join("");
    cards = [...host.querySelectorAll(".dv-card")].map((el, i) => createCard(el, list[i], "card-" + i));
    activeCard = cards[0];
  }

  // Control panel: built once, then kept in sync
  const syncActions = () => { const h = document.getElementById("cards"); Object.keys(ACTIONS).forEach((k) => h.classList.toggle("show-" + k, settings.actions[k])); };
  function buildPanel() {
    const item = (id, label, hint, extra = "") => `<div class="Core-FormField" data-item="${id}"><label class="Core-FormField-label"><input type="checkbox" class="Core-Checkbox-input" id="flag-${id}" aria-describedby="hint-${id}" ${extra}><span class="Core-FormField-labelValue">${label}</span></label><p class="Core-FormField-hint" id="hint-${id}">${hint}</p></div>`;
    document.getElementById("case-group").insertAdjacentHTML("beforeend",
      Object.entries(FLAGS).map(([k, f]) => item(k, f.label, f.hint)).join(""));
    Object.keys(FLAGS).forEach((k) => { document.getElementById("flag-" + k).onchange = (e) => { settings.flags[k] = e.target.checked; reload(); }; });
    document.getElementById("action-group").insertAdjacentHTML("beforeend", Object.entries(ACTIONS).map(([k, a]) => item("act-" + k, a.label, a.hint)).join(""));
    Object.keys(ACTIONS).forEach((k) => { const inp = document.getElementById("flag-act-" + k); inp.checked = settings.actions[k]; inp.onchange = () => { settings.actions[k] = inp.checked; syncActions(); saveHash(); }; });
    syncActions();
    document.getElementById("reset-controls").onclick = () => {
      Object.keys(FLAGS).forEach((k) => (settings.flags[k] = false));
      settings.status = "ok"; setWidth(false);
      Object.entries(ACTIONS).forEach(([k, a]) => { settings.actions[k] = a.on; document.getElementById("flag-act-" + k).checked = a.on; }); syncActions();
      reload();
    };
  }

  function setWidth(narrow) { settings.narrow = narrow; saveHash(); document.getElementById("cards").classList.toggle("is-narrow", narrow); cards.forEach((c) => c.setWidth()); }

  function syncPanel() {
    radios(document.getElementById("status-group"), "status", Object.entries(STATUSES), settings.status, (id) => setStatus(id));
    radios(document.getElementById("width-group"), "width", [["horizontal", "Horizontal"], ["vertical", "Vertical"]], settings.narrow ? "vertical" : "horizontal", (id) => setWidth(id === "vertical"));
    // data flags only apply when there's data to show: disabled, and the hint says why
    const live = settings.status === "ok";
    Object.keys(FLAGS).forEach((k) => {
      const inp = document.getElementById("flag-" + k); if (!inp) return;
      inp.checked = settings.flags[k]; inp.disabled = !live;
      inp.closest(".Core-FormField").classList.toggle("is-disabled", !live);
    });
    const why = document.getElementById("flags-why");
    if (why) why.hidden = live;
  }
  const saveHash = () => {
    const on = Object.keys(FLAGS).filter((k) => settings.flags[k]);
    history.replaceState(null, "", "#" + [settings.status !== "ok" && "status=" + settings.status, on.length && "cases=" + on.join(","), settings.narrow && "direction=vertical", Object.entries(ACTIONS).some(([k, a]) => settings.actions[k] !== a.on) && "actions=" + Object.keys(ACTIONS).filter((k) => settings.actions[k]).join(","), settings.theme === "dark" && "theme=dark"].filter(Boolean).join("&"));
  };

  const rm = document.getElementById("reduced-motion");
  rm.checked = settings.reduced;
  rm.onchange = () => { settings.reduced = rm.checked; document.body.classList.toggle("reduced", settings.reduced); };
  document.body.classList.toggle("reduced", settings.reduced);

  // ---------------------------------------------------------------- theme (CORE UI Select)
  const frame = document.getElementById("demo-frame");
  const themeBtn = document.getElementById("theme-btn"), themeList = document.getElementById("theme-list");
  const THEMES = { light: "Light Theme", dark: "Dark Theme" };
  function setTheme(t, first) {
    settings.theme = t;
    frame.classList.toggle("Core-Theme--Light", t === "light"); frame.classList.toggle("Core-Theme--Dark", t === "dark");
    themeBtn.querySelector(".Core-Select-buttonText").textContent = THEMES[t];
    themeList.querySelectorAll(".Core-Option").forEach((o) => { const on = o.dataset.theme === t; o.classList.toggle("is-selected", on); o.setAttribute("aria-selected", on); });
    colourCache = {}; // token colours differ per theme; slices fade to the new ones
    if (!first) { saveHash(); cards.forEach((c) => c.redraw()); }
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
  setTheme(settings.theme, true);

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
  function start() {
    buildPanel();
    buildCards();
    syncPanel();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
