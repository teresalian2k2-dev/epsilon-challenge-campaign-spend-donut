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
    popover: { label: "Popover", note: "Not recommended: doesn't scale" },
    split: { label: "Split the Slice" },
    arc: { label: "Outer Arc" },
  };
  // One page: every design in its own box, above a card describing it
  const DESIGNS = ["context", "sunburst", "split", "zoom", "popover", "arc"];
  // Each design's notes, as bullets in four columns: how it works, strengths, things to consider,
  // and what I'd explore with more time
  const NOTES = {
    "context": {
      "idea": [
        "Clicking a channel grows it into the full ring, split into its parts.",
        "A caret in the legend marks the channels that open, and turns down once one is open.",
        "Once a channel is open, a thin inner track shows the level you came from, with that channel lit.",
        "Click the lit slice on the track, or press Esc, to go back."
      ],
      "works": [
        "You go deeper without losing sight of the total.",
        "Every level gets the full ring, so small channels stay readable.",
        "The track keeps the level you came from in view, so you always know what you opened and how big it is."
      ],
      "consider": [
        "Two rings, the inner track and the outer ring, can take a moment to make sense of at first.",
        "Deep down, the chart only goes back one level at a time, so anyone who misses the legend's carets has to step back level by level."
      ],
      "explore": [
        "A way to jump straight back to Total from the chart when you're several levels deep.",
        "Outlining the channels you're inside on the track, so the path shows there too.",
        "The track growing out from the centre vs fading in when a channel opens."
      ]
    },
    "sunburst": {
      "idea": [
        "Every level is drawn at once, one ring per level, each part sitting just outside its channel.",
        "Hovering a slice greys out the rest and opens its channel's parts in the legend.",
        "Clicking a slice keeps its parts open in the legend after the pointer leaves."
      ],
      "works": [
        "The whole picture, every level, fits in one glance without clicking.",
        "Each part sits right outside its channel, so it's clear what belongs to what.",
        "Hovering one branch greys out the rest, so it's easy to follow one channel all the way out.",
        "CORE UI already has a sunburst chart, so it would take the least work for engineering to build."
      ],
      "consider": [
        "A part only gets the angle of its channel's slice, so a small channel's parts are slivers too thin to read or point at.",
        "Every level shows at once, which can be a lot to take in at first, depending on what kind of charts people are used to."
      ],
      "explore": [
        "Opening the legend on hover vs only on click, since rows shifting under the pointer can be jarring.",
        "Names on the outer ring on hover vs only in the centre."
      ]
    },
    "zoom": {
      "idea": [
        "Clicking a channel grows it into the full ring, split into its parts.",
        "A breadcrumb above the chart shows the path, and clicking a level in it goes back there.",
        "Esc goes back one level."
      ],
      "works": [
        "It's the simplest to understand: one ring, one level at a time.",
        "Every level gets the full ring, so small channels stay readable.",
        "The breadcrumb can jump back several levels at once."
      ],
      "consider": [
        "Once a channel is open the rest of the chart disappears, so you lose how big it is next to the others.",
        "In CORE UI a breadcrumb is page navigation, so inside a card it looks like it would take you to another page."
      ],
      "explore": [
        "The breadcrumb in the card header vs above the chart.",
        "Shortening long breadcrumbs at deep levels.",
        "A small hint of the level above, so the sense of scale isn't lost."
      ]
    },
    "popover": {
      "idea": [
        "Hovering a channel opens a popover beside it, with its parts as bars.",
        "The chart itself never changes.",
        "Deeper levels open inside the popover."
      ],
      "works": [
        "It's a quick peek: the breakdown shows without leaving the chart.",
        "Nothing on the chart moves, so the whole total stays in view.",
        "Bars are easy to compare, even for small parts."
      ],
      "consider": [
        "It works best for one level: going deeper means clicking around inside a small floating box.",
        "Hover alone doesn't work on touch, and the popover can cover the legend or the next card."
      ],
      "explore": [
        "Placing the popover beside the slice vs in a fixed spot next to the chart.",
        "Bars vs a small donut inside the popover.",
        "Keeping the slice highlighted while the pointer is in the popover."
      ]
    },
    "split": {
      "idea": [
        "Clicking a channel splits its slice into its parts, in place, at the ring's own size.",
        "Several channels can be split at once.",
        "Clicking the channel again, or one of its parts, joins it back up; Esc joins the last one."
      ],
      "works": [
        "The parts appear exactly where their channel was, so it's obvious what they belong to.",
        "Nothing else on the ring moves, so the rest of the total stays where you left it.",
        "Splitting two channels side by side makes them easy to compare."
      ],
      "consider": [
        "The parts are squeezed into their channel's slice, so a small channel with several parts ends up as slivers.",
        "It only shows one level well: splitting a part again makes the slivers even thinner."
      ],
      "explore": [
        "A small gap or outline around each split channel's parts, so they read as one group.",
        "An active state that keeps the split channel in its colour and greys out the rest, and does the same for a part when it's split further.",
        "A way to split every channel at once, and to join them all back up at once."
      ]
    },
    "arc": {
      "idea": [
        "Clicking a channel grows an arc just outside its slice, split into its parts.",
        "Opening a part adds another arc further out.",
        "Clicking the channel again closes its arcs; Esc closes the outermost one."
      ],
      "works": [
        "The parts sit right next to their channel, so the link between them is clear.",
        "The base ring never changes, so the whole total stays in view.",
        "It's easy to scan: the ring for channels, the arc for parts."
      ],
      "consider": [
        "Each arc only spans its channel's slice, so a small channel's breakdown is a short strip at the edge.",
        "Only the open channel has an arc, so the others look as if they have nothing inside, even when they do."
      ],
      "explore": [
        "A small mark on the ring for channels that have parts, so the others don't look empty.",
        "Letting a small channel's arc spread wider than its slice, joined by a thin line.",
        "How far the arc sits from the ring, so it reads as part of the chart but not as another ring."
      ]
    }
  };

  const STATUSES = { ok: "Loaded", loading: "Loading", empty: "Empty", error: "Error" };
  // Combinable edge-case flags. Multi-level and Many small go beyond the brief.
  // Modifiers: CORE UI's optional Chart Info badge, off by default
  const ACTIONS = {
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
    chev: '<svg class="lg-chev" viewBox="0 0 12 12"><path d="M4.3 2.3 8 6l-3.7 3.7-1-1L6 6 3.3 3.3l1-1Z"/></svg>',
    plus: '<svg viewBox="0 0 12 12"><path d="M5.25 1h1.5v4.25H11v1.5H6.75V11h-1.5V6.75H1v-1.5h4.25V1Z"/></svg>',
    minus: '<svg viewBox="0 0 12 12"><path d="M1 5.25h10v1.5H1z"/></svg>',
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
    data: makeData("loading", settings.flags),
    drilled: null,     // id of the node that is open (zoom: the level you're looking at)
    prevDrilled: null,
    hover: null,       // id under the pointer or keyboard focus
    splits: [],        // Split the Slice: every slice that's split open, in the order they were opened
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
  // every percentage in every design is out of the total (Zoom with Context's centre also gives the level above)
  const ofTotal = () => true;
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


  // No active state: clicking opens a channel but greys nothing out, so with nothing pointed at every
  // channel keeps its colour. Hover greys out everything but the slice you're on, its parts and its
  // channel; the slice itself keeps its colour.
  // sunburst hover: the hovered slice and its parts; everything else, its parents included, greys out
  function sunBranch(key) {
    const n = node(key); if (!n) return null;
    const ids = new Set([n.id]);
    const down = (x) => (x.children || []).forEach((k) => { ids.add(k.id); down(k); }); down(n);
    return ids;
  }
  function focusGroup() {
    return null; // no active state: with nothing pointed at, every channel keeps its colour
  }

  // ---------------------------------------------------------------- per-option target layouts
  function layout() {
    const D = node(state.drilled), P = node(state.prevDrilled);
    const H = state.hover, G = focusGroup();
    const grey = (a) => { a.col = rgb("--dv-muted"); a.hatch = false; return a; };
    const dim = (a) => { if (G && top(a.data) !== G) grey(a); return a; };
    // Pointing at a slice never recolours it: the rest of the chart greys out instead (below)
    const lift = (a) => a;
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
            // at rest the open slice keeps its colour; pointing at something colours only that (on the track or in the legend),
            // so pointing at one of the open channel's parts greys the channel out too
            const lit = H ? H === a.key || H === n.id || (hn && lineage(n).includes(hn)) : n === D;
            if (!lit) grey(a);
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
        // a split slice is replaced by its parts in place, at the same size as the ring
        // several slices can be split at once
        const ang = globalAngles(), open = new Set(state.splits);
        const ringAt = () => RING;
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
    // every design: pointing at a slice or a row greys out everything but it and its parts (the channel it's in greys out too)
    // (Zoom with Context and the sunburst do this above, with their track and branches)
    if (H && state.option !== "context" && state.option !== "sunburst") {
      const hn = node(H);
      // what you point at gets its colour back even if a click had greyed it out
      if (hn) arcs.forEach((a) => { if (lineage(a.data).includes(hn)) a.col = rgb(colorOf(a.data)); else grey(a); });
    }
    return { arcs, enter, exit, dur };
  }

  function renderArcs(dur) {
    if (!engine.svg || state.data.status !== "ok" || state.table) return;
    const L = layout();
    // just loaded: every slice sweeps round clockwise from the top into place
    if (intro) { intro = false; return engine.go(L.arcs, { dur: MS.slow, enter: () => ({ a0: START, a1: START, op: 1 }) }); }
    engine.go(L.arcs, { dur: dur || L.dur, enter: L.enter, exit: L.exit });
  }

  // Loading into Loaded: on arriving at the page, and whenever Data State comes back to Loaded (or Try Again),
  // the card shows the skeleton for a moment and then the chart sweeps in. Other changes apply straight away.
  const LOAD_MS = 800;
  let intro = false, loadTimer = 0;
  function load(status) {
    clearTimeout(loadTimer);
    if (status === "ok" && state.data.status !== "ok") {
      state.data = makeData("loading", settings.flags); renderContent();
      loadTimer = setTimeout(() => { state.data = makeData("ok", settings.flags); intro = true; renderContent(); }, LOAD_MS);
      return;
    }
    state.data = makeData(status, settings.flags); renderContent();
  }

  // ---------------------------------------------------------------- card markup

  function renderCard() {
    card.classList.toggle("is-narrow", state.narrow);
    card.classList.toggle("is-context", state.option === "context");
    card.innerHTML = `
      <div class="Core-DataViz-Card-header">
        <div class="donut-header"><h3 id="${uid}-title">Campaign Spend by Channel</h3>
          <button type="button" class="Core-Button Core-Button--icon dv-table-icon" aria-label="View data table" data-tooltip="View Data Table" aria-haspopup="dialog">${ICON.table}</button></div>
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
    card.classList.toggle("no-data", d.status !== "ok"); // the data table needs data, so View Data Table hides
    if (d.status === "loading") {
      // the skeleton takes the loaded layout's exact shape: the ring at its real size and thickness,
      // and one bar per legend row the data will have, built from the legend's own row and list styles
      const rows = makeData("ok", settings.flags).channels.length;
      box.innerHTML = `<div class="dv-body is-top" aria-busy="true"><div class="chart"><div class="skel-ring" style="--hole:${RING.r0 / RING.r1}"></div></div>
        <div class="dv-legend"><ul class="Core-DataViz-Legend is-vertical lg-list" role="list" aria-hidden="true">${`<li class="Core-DataViz-Legend-item"><div class="lg-row skeleton">&nbsp;</div></li>`.repeat(rows)}</ul></div></div>`;
      engine.svg = null; return;
    }
    // Empty and error: CORE UI Empty State (Graphic Message), the Mini size for small spaces like a card,
    // with its own illustrations: Empty Charts for no spend, No Data when it couldn't load
    const graphic = (svg, title, text, extra = "") => `<div class="dv-state"><div class="Core-Graphic-Message Core-Mini">
        <div class="Core-Graphic-icon">${svg}</div>
        <div class="Core-Graphic-Message-Content"><strong class="Core-Graphic-Message-Header">${title}</strong>
        <p class="Core-Graphic-Message-Paragraph">${text}</p>${extra}</div></div></div>`;
    if (d.status === "empty") {
      box.innerHTML = graphic(`<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false"><defs><linearGradient id="${uid}-graphic" y1="80" x2="160" y2="80" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#aad3ff"></stop><stop offset="0.04" stop-color="#add4ff" stop-opacity="0.96"></stop><stop offset="0.71" stop-color="#dbecff" stop-opacity="0.28"></stop><stop offset="1" stop-color="#eef5ff" stop-opacity="0"></stop></linearGradient></defs><path d="M54.63,149.9c-15.93.19-24.64-5.69-30-15.73a76.49,76.49,0,0,1-6.9-20.76c-1.63-8.21-4.66-15.23-10.41-21.36-9.43-10-9.8-19.61-1.1-30.34,2.78-3.43,6.56-6.13,10.16-8.77A30.54,30.54,0,0,1,24,49.13C35.6,45,43.56,37.22,48.93,26.12c6.43-13.29,17.42-18.37,31.79-15,5,1.16,10.36,2.91,14.23,6,8.72,7.05,18.56,10.83,29.1,14.1,18.31,5.68,30.42,18.31,34.93,37.08,3.07,12.79-.82,24.06-11.11,32.54-8.93,7.35-19.05,12.68-30.57,14.42-16.09,2.43-28.45,11.11-39.55,22.27C70.29,145.06,61.47,149.73,54.63,149.9Z" fill="url(#${uid}-graphic)"></path><path d="M113.7,100.36a1.65,1.65,0,0,0-.65-2.23L81.47,80.81a1.62,1.62,0,0,0-2.22.65L61.92,113a1.64,1.64,0,0,0,.65,2.22A37.7,37.7,0,0,0,113.7,100.36Z" fill="#70b7ff"></path><path d="M44.36,82.46l36.31-5.83,31.08,17.06A1.65,1.65,0,0,0,114,93c9.12-16.62,1.73-38.27-16.48-48.25A37.69,37.69,0,0,0,46.38,59.68,27.94,27.94,0,0,0,42.5,81.15,1.63,1.63,0,0,0,44.36,82.46Z" fill="#2b99ff"></path><path d="M59.05,111.46,74.8,82.75a1.63,1.63,0,0,0-.64-2.22,1.69,1.69,0,0,0-1.08-.18l-33.34,6a1.65,1.65,0,0,0-1.09.72l0,.1a1.59,1.59,0,0,0-.15,1.19A37.73,37.73,0,0,0,56.83,112.1,1.63,1.63,0,0,0,59.05,111.46Z" fill="#eef5ff"></path></svg>`, "No spend in this period", "None of your campaigns spent money in this period. Try a wider date range.");
      engine.svg = null; return;
    }
    if (d.status === "error") {
      box.innerHTML = graphic(`<svg viewBox="0 0 160 160" aria-hidden="true" focusable="false"><defs><linearGradient id="${uid}-graphic" x1="8829.28" y1="-2146.64" x2="8991.91" y2="-2144.79" gradientTransform="translate(9244.72 369.22) rotate(-164.65)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#aad3ff"></stop><stop offset="0.04" stop-color="#add4ff" stop-opacity="0.96"></stop><stop offset="0.71" stop-color="#dbecff" stop-opacity="0.28"></stop><stop offset="1" stop-color="#eef5ff" stop-opacity="0"></stop></linearGradient></defs><path d="M14.23,113.81C3.23,102.82-1.89,88.22.63,76s12.58-22.15,23.66-33.4S47.41,18.74,64.43,15.77s38.94,3.76,55,15,26.12,26.8,33,43.07,10.68,33.19,4.12,46-23.34,21.62-41.32,24.22-37.08-1-55.1-6.47S25.24,124.8,14.23,113.81Z" fill="url(#${uid}-graphic)"></path><path d="M22.19,89.44a24.27,24.27,0,0,1,9.09-18.27A12.35,12.35,0,0,1,47,54.39a24.32,24.32,0,0,1,40.23-4.1,20.09,20.09,0,0,1,32.86,16.08c0,.23,0,.45,0,.68a24.33,24.33,0,1,1-21.86,42.34,24.31,24.31,0,0,1-37.54.56A24.33,24.33,0,0,1,22.19,89.44Zm0,0" fill="#2b99ff"></path><path d="M60.63,110l0,0h0Zm0,0" fill="#c1cdd3"></path><path d="M101.4,83a23.58,23.58,0,1,1-6.91-16.68A23.58,23.58,0,0,1,101.4,83Zm0,0" fill="#aad3ff"></path><path d="M87,88l-5-5,5-5a2.95,2.95,0,0,0-4.17-4.17l-5,5-5-5A2.95,2.95,0,0,0,68.64,78l5,5-5,5a2.95,2.95,0,1,0,4.17,4.17l5-5,5,5A2.95,2.95,0,0,0,87,88Zm0,0" fill="#eff5ff"></path></svg>`, "Campaign spend couldn't load", "Something went wrong. Please try again.",
        `<button type="button" class="Core-Button Core-Button--secondary" data-retry>Try Again</button>`);
      engine.svg = null;
      box.querySelector("[data-retry]").onclick = () => setStatus("ok");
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
  function alignTop(box) {
    // every design: chart and legend both sit at the top, so the legend grows downward and nothing bounces
    const body = box.parentElement;
    body.classList.add("is-top");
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
  function centreNode() {
    // no tooltips: pointing at a slice or a legend row shows it in the centre, in every design
    if (state.hover) return node(state.hover);
    if (state.option === "popover") return null;
    if (state.drilled) return node(state.drilled);
    return null;
  }

  function renderCentre() {
    const box = card.querySelector(".centre"); if (!box) return;
    const D = centreNode(), T = total();
    const value = D ? D.value : T;
    // zoom and sunburst read "$70K (35%)" over the name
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
    // the number changes straight away, with no count-up
    box.querySelector(".centre-value").textContent = money(value);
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
    // sunburst: hovering a channel (or one of its parts) opens it in the legend; otherwise the clicked one stays open
    const openNode = state.option === "sunburst" ? node(sunOpen) || D : D;
    const open = new Set(state.option === "popover" ? [] : state.option === "split" ? state.splits : lineage(openNode).map((n) => n.id));
    const add = (list, depth) => list.forEach((n) => { const r = row(n, depth); rows.push(r); if (open.has(n.id) && drillable(n) && !(state.option === "sunburst" && depth + 1 >= SUN_MAX)) { r.expanded = true; add(n.children, depth + 1); } });
    add(state.data.channels, 0);
    return { rows };
  }

  let legendSig = "";
  function renderLegend(force) {
    const box = card.querySelector(".dv-legend"); if (!box) return;
    const { rows } = legendRows();
    const sig = state.option + "|" + state.drilled + "|" + state.splits.join(",") + "|" + JSON.stringify(state.flags) + "|" + state.narrow + "|" + (state.option === "sunburst" ? sunOpen : "");
    if (sig !== legendSig || force) {
      const changedLevel = (legendSig.split("|")[1] !== String(state.drilled) && isZoom()) || intro;
      legendSig = sig;
      const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
      box.innerHTML = `
        <ul class="Core-DataViz-Legend is-vertical lg-list ${state.option === "sunburst" ? "is-scroll" : ""} ${changedLevel ? "anim-in" : ""}" role="list">
          ${rows.map((r, i) => `<li class="Core-DataViz-Legend-item"><button type="button" class="lg-row ${r.depth ? "is-child" : ""} ${r.drillable ? "is-drillable" : ""} ${r.expanded ? "is-expanded" : ""}"
              data-key="${r.key}" style="animation-delay:${i * 30}ms;${r.depth ? `padding-left:${5 + 12 * r.depth}px` : ""}"
              aria-label="${r.n.name}, ${money(r.n.value)}, ${r.p}${r.drillable ? ", has breakdown" : ""}" ${r.drillable ? `aria-expanded="${r.expanded}"` : ""}>
              <span class="Core-DataViz-Legend-item-color lg-swatch" style="background-color:${colorOf(r.n)}"></span>
              <span class="lg-name" title="${r.n.name}">${r.n.name}</span><span class="lg-val">${money(r.n.value)}</span><span class="lg-pct">${r.p}</span>
              <span class="lg-chev-cell">${r.drillable ? ICON.chev : ""}</span></button></li>`).join("")}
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
      alignTop(box);
    }
    // highlight only (no rebuild)
    // legend rows are never greyed out; only the chart greys
    box.querySelectorAll(".lg-row").forEach((b) => {
      const isHover = state.hover === b.dataset.key || state.hover === TRACK_KEY + b.dataset.key; // a track slice lights its row too
      if (isZoom()) {
        b.classList.toggle("is-active", isHover);
        b.classList.toggle("is-dim", false);
      } else if (state.option === "sunburst") {
        // the row you are on gets the highlight; on hover the legend keeps its colours (only the rings grey out)
        b.classList.toggle("is-active", isHover); // only what you point at is highlighted
        b.classList.toggle("is-dim", false);
      } else {
        // only the open channel's row is highlighted (its parts stay plain), unless you point at a part
        b.classList.toggle("is-active", isHover); // only what you point at is highlighted
        b.classList.toggle("is-dim", false);
      }
    });
  }

  function renderAll(force) {
    renderPath(); renderCentre(); renderLegend(force); renderArcs(); renderPopover(); syncPanel();
  }

  // ---------------------------------------------------------------- tooltip
  // No hover tooltips: the centre shows what you point at, in every design. The .dv-tip box is
  // only used by the Chart Info badge.
  let tipTimer = 0, pointer = null; // pointer: last mouse position over the chart (card coords)
  function showTip() { hideTip(); }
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
          <span class="lg-name">${k.name}</span><span class="lg-val">${money(k.value)}</span><span class="lg-pct">${pct(k.value, total())}</span><span class="pop-chev">${drillable(k) ? ICON.chev : ""}</span>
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
  // sunburst: what the legend shows open. It follows the hover, but waits a moment before closing,
  // so you can move from a slice across to its parts in the legend.
  let sunOpen = null, sunTimer = 0;
  // Leaving a slice or legend row clears the hover a moment later ($timingSuperFast), so crossing
  // the gap between two rows or slices goes straight from one to the next without flashing back.
  let leaveTimer = 0;
  function leaveHover() { clearTimeout(leaveTimer); leaveTimer = setTimeout(() => setHover(null), MS.superFast); }
  function setHover(key, anchorEl) {
    if (key) clearTimeout(leaveTimer);
    if (state.hover === key) return;
    state.hover = key; hoverFromLegend = !!anchorEl;
    if (state.option === "sunburst") {
      clearTimeout(sunTimer);
      const hn = node(key);
      // a channel or part with a breakdown opens; a part without one keeps its parent open
      // only the chart opens it: pointing at legend rows keeps it as it is, so rows never shift under the pointer
      if (hn && !anchorEl) sunOpen = drillable(hn) ? hn.id : hn.parent ? hn.parent.id : null;
      else sunTimer = setTimeout(() => { if (!state.hover) { sunOpen = null; renderLegend(); } }, MS.medium);
    }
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
    renderCentre();
    renderLegend(); renderArcs(MS.superFast); // CORE UI: small changes like hover take $timingSuperFast
    hideTip();
  }
  function setOpen(id) {
    state.prevDrilled = state.drilled; state.drilled = id;
    renderLegend(); renderArcs(); renderPopover(); renderCentre();
  }

  // Split the Slice: open or close one slice without touching the others
  function setSplits(list) {
    state.splits = list;
    state.prevDrilled = state.drilled; state.drilled = list.length ? list[list.length - 1] : null;
    renderAll();
  }
  function toggleSplit(n) {
    const inside = (id) => lineage(node(id)).includes(n); // n itself and everything split inside it
    if (state.splits.includes(n.id)) return setSplits(state.splits.filter((id) => !inside(id)));
    setSplits([...state.splits, n.id]);
  }
  function activate(key) {
    const n = node(key); if (!n) return;
    if (state.option === "split") {
      // clicking a slice with parts splits it (or joins it back up); clicking a part with nothing inside joins its slice back up
      if (drillable(n)) return toggleSplit(n);
      if (n.parent && state.splits.includes(n.parent.id)) return toggleSplit(n.parent);
      return reject(key, NO_BREAKDOWN);
    }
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
    if (state.option === "split") { if (state.splits.length) toggleSplit(node(state.splits[state.splits.length - 1])); return; }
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
  // no message: a row with no caret already shows there's nothing to open
  function reject() {}

  function wireChart() {
    const svg = engine.svg;
    const track = (e) => { const cb = card.getBoundingClientRect(); pointer = { x: e.clientX - cb.left, y: e.clientY - cb.top }; };
    // slices get swapped out under the pointer (split, zoom), so don't rely on pointerout alone
    svg.addEventListener("pointerover", (e) => { track(e); const k = e.target.dataset && e.target.dataset.key; setHover(k || null); });
    svg.addEventListener("pointerleave", () => { pointer = null; leaveHover(); });
    svg.addEventListener("pointermove", track);
    svg.addEventListener("pointerout", (e) => { const to = e.relatedTarget; if (!to || !to.dataset || !to.dataset.key) { pointer = null; leaveHover(); } });
    svg.addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.key; if (k) activate(k); else if (state.option === "popover") back(); });
  }

  function wireCard() {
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

  const resetState = () => { sunOpen = null; clearTimeout(sunTimer); state.splits = []; state.drilled = null; state.prevDrilled = null; state.hover = null; legendSig = ""; };
  const api = {
    el: card, back, closeTable,
    reload() { resetState(); state.table = false; openRows.clear(); load(settings.status); },
    redraw() { renderAll(true); },
    setWidth() {
      card.classList.toggle("is-narrow", settings.narrow); legendSig = ""; renderAll(true);
      setTimeout(() => { const pop = card.querySelector(".dv-pop"); if (pop && state.drilled) placePopover(pop, node(state.drilled)); }, MS.medium + 20);
    },
    destroy() { ac.abort(); clearTimeout(loadTimer); cancelAnimationFrame(engine.raf); clearTimeout(popCloseTimer); clearTimeout(sunTimer); clearTimeout(tipTimer); clearTimeout(leaveTimer); closeTable(); },
  };
  ["pointerenter", "focusin"].forEach((ev) => card.addEventListener(ev, () => (activeCard = api)));
  renderCard();
  load(settings.status);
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
    const ul = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
    const col = (title, items) => `<div class="dv-why-col"><h3>${title}</h3>${ul(items)}</div>`;
    const notes = (n) => `<div class="dv-why">
        ${col("How it works", n.idea)}${col("Strengths", n.works)}${col("Things to consider", n.consider)}${col("What I'd explore with more time", n.explore)}
      </div>`;
    host.innerHTML = list.map((opt, i) => `<section class="dv-option" aria-labelledby="opt-${i}-label">
      <h2 class="dv-option-title" id="opt-${i}-label">${i + 1}. ${OPTIONS[opt].label}${OPTIONS[opt].note ? ` (${OPTIONS[opt].note})` : ""}</h2>
      <div class="dv-panel"><div class="dv-box"><article class="Core-DataViz-Card dv-card" aria-labelledby="card-${i}-title"></article></div>
      ${notes(NOTES[opt])}</div></section>`).join("");
    host.insertAdjacentHTML("beforeend", hoverCompare());
    cards = [...host.querySelectorAll(".dv-card")].map((el, i) => createCard(el, list[i], "card-" + i));
    activeCard = cards[0];
  }

  // Below the designs: the two ways I considered for showing what you hover, side by side.
  // Two still donuts with Paid Social hovered: one with the cards' own tooltip (CORE UI's data-viz tooltip) beside the slice, one with the centre text.
  const COMPARE = [
      ["Tooltip: strengths", ["It sits right next to the pointer, where you're already looking.", "It's familiar: most charts use one.", "It has room for more detail, like the path to a part."]],
      ["Tooltip: drawbacks", ["It covers the slices next to it, and can run over the legend or the card's edge.", "It repeats what the legend already shows.", "It follows the pointer, so it jumps around across small slices."]],
      ["Centre text: strengths", ["It uses the empty middle of the donut, so nothing covers the chart.", "It's always in the same place, so it's calm to read while moving between slices.", "It works the same for the legend rows and for keyboard focus."]],
      ["Centre text: drawbacks", ["Your eye moves from the slice to the middle to read it.", "There's only room for a few short lines."]]
  ];
  function hoverCompare() {
    const values = [100, 75, 50, 25], sum = 250, hovered = 1;
    let a = START;
    const arcs = values.map((v, i) => {
      const a0 = a, a1 = a + (v / sum) * TAU; a = a1;
      const fill = i === hovered ? `var(--theme_data-sequence-1_color-${i + 1})` : "var(--dv-muted)";
      const pt = (r, t) => `${(C + r * Math.cos(t)).toFixed(2)},${(C + r * Math.sin(t)).toFixed(2)}`, big = a1 - a0 > Math.PI ? 1 : 0;
      return `<path class="arc" fill="${fill}" d="M${pt(RING.r1, a0)}A${RING.r1},${RING.r1} 0 ${big} 1 ${pt(RING.r1, a1)}L${pt(RING.r0, a1)}A${RING.r0},${RING.r0} 0 ${big} 0 ${pt(RING.r0, a0)}Z"/>`;
    }).join("");
    const donut = (inner) => `<div class="chart"><svg viewBox="0 0 240 240" aria-hidden="true">${arcs}</svg>${inner}</div>`;
    const ul = (items) => `<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`;
    return `<section class="dv-option dv-compare-section" aria-labelledby="compare-label">
      <h2 class="dv-option-title" id="compare-label">Tooltip vs centre text</h2>
      <div class="dv-panel">
        <p class="dv-compare-intro">For showing what you hover, I went back and forth between a tooltip beside the slice and changing the text in the centre. I went with the centre text in every design.</p>
        <div class="dv-compare">
          <figure>${donut(`<div class="centre"><div class="centre-label">Total</div><div class="centre-value">$250K</div></div>
            <div class="dv-tip is-on dv-compare-tip" role="presentation"><span class="tip-bar" style="background:var(--theme_data-sequence-1_color-2)"></span><div class="tip-body"><div class="tip-value"><b>$75K</b> <span>(30%)</span></div><div class="tip-path">Paid Social</div></div></div>`)}
            <figcaption><strong>Tooltip</strong> A tooltip opens beside the slice you hover.</figcaption></figure>
          <figure>${donut(`<div class="centre"><div class="centre-label">Paid Social</div><div class="centre-value">$75K</div><div class="centre-of"><span>30% of Total</span></div></div>`)}
            <figcaption><strong>Centre text (chosen)</strong> The text in the middle changes to the slice you hover.</figcaption></figure>
        </div>
        <div class="dv-why">${COMPARE.map(([t, items]) => `<div class="dv-why-col"><h3>${t}</h3>${ul(items)}</div>`).join("")}</div>
      </div></section>`;
  }

  // Control panel: built once, then kept in sync
  const syncActions = () => { const h = document.getElementById("cards"); Object.keys(ACTIONS).forEach((k) => h.classList.toggle("show-" + k, settings.actions[k])); };
  function buildPanel() {
    const item = (id, label, hint, extra = "") => `<div class="Core-FormField" data-item="${id}"><label class="Core-FormField-label"><input type="checkbox" class="Core-Checkbox-input" id="flag-${id}" aria-describedby="hint-${id}" ${extra}><span class="Core-FormField-labelValue">${label}</span></label><p class="Core-FormField-hint" id="hint-${id}">${hint}</p></div>`;
    document.getElementById("case-group").insertAdjacentHTML("beforeend",
      Object.entries(FLAGS).map(([k, f]) => item(k, f.label, f.hint)).join(""));
    Object.keys(FLAGS).forEach((k) => { document.getElementById("flag-" + k).onchange = (e) => { settings.flags[k] = e.target.checked; reload(); }; });
    document.getElementById("modifier-group").insertAdjacentHTML("beforeend", Object.entries(ACTIONS).map(([k, a]) => item("act-" + k, a.label, a.hint)).join(""));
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

  // reduced motion follows the system setting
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
