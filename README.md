# Campaign spend donut

A drill-down data card for a PeopleCloud dashboard. The donut breaks campaign spend down by channel. Clicking a channel shows what it's made of, and there's always a clear way back to the top level.

**Live prototype:** https://teresalian2k2-dev.github.io/epsilon-challenge-campaign-spend-donut/

This prototype shows six designs for the drill-down, each with how it works, its strengths, things to consider and what I'd explore with more time. All six run against the same edge cases. It's built with CORE UI tokens, colours, type and motion.

The data is the brief's sample: $250K total, with Email $100K (Promotional $55K, Newsletter $30K, Triggered $15K), Paid Social $75K (Meta $35K, TikTok $25K, LinkedIn $15K), Display $50K and Search $25K. The edge cases add to it.

## Where the card lives

I looked at PeopleCloud's product pages to understand where the card lives: a desktop dashboard, used with a mouse, next to other cards. That's why hover does real work here, why the track can be thin, and why the card comes in two directions, for wide and narrow slots.

**Live demo:** _add the GitHub Pages link here_

## How to use it

The page is laid out like a CORE UI component page: a demo with the cards on the left and the controls on the right.

- **Theme** (the select above the demo) switches the cards and controls between CORE UI's Light and Dark themes. Chart colours fade to the dark data-viz sequence.
- **Designs:** all six are on one page, each in its own box, followed by a card saying how it works, what I like about it and things to consider.
- **Controls** apply to every card on the page, and stay in view on the right as you scroll.
- **Controls** (right) set up the card. The ↺ button puts them back to the defaults.
  - **Data State:** Loaded, Loading, Empty or Error. The edge cases only apply to loaded data, so they're disabled otherwise, with a note saying why.
  - **Beyond the Sample:** Multi-level, Single child and Many small channels. Any of them can be turned on together. Multi-level and Many small go beyond the brief, to check the card holds up with deeper and bigger data. Display and Search (no breakdown, from the brief) are always in the data, so they have no checkbox.
  - **Direction:** Horizontal (legend on the right, for a wide slot) or Vertical (legend below, for a narrow slot).
  - **Modifiers › Chart info:** shows CORE UI's optional Chart Info badge (off by default).

The URL updates as you click, so any state can be shared as a link, for example `#cases=multi,many&theme=dark`.

## Designs

### 1. Zoom with Context

**How it works**

- Clicking a channel grows it into the full ring, split into its parts.
- A caret in the legend marks the channels that open, and turns down once one is open.
- Once a channel is open, a thin inner track shows the level you came from, with that channel lit.
- Click the lit slice on the track, or press Esc, to go back.

**Strengths**

- You go deeper without losing sight of the total.
- Every level gets the full ring, so small channels stay readable.
- The track keeps the level you came from in view, so you always know what you opened and how big it is.

**Things to consider**

- Two rings, the inner track and the outer ring, can take a moment to make sense of at first.
- Deep down, the chart only goes back one level at a time, so anyone who misses the legend's carets has to step back level by level.

**What I'd explore with more time**

- A way to jump straight back to Total from the chart when you're several levels deep.
- Outlining the channels you're inside on the track, so the path shows there too.
- The track growing out from the centre vs fading in when a channel opens.

### 2. Sunburst

**How it works**

- Every level is drawn at once, one ring per level, each part sitting just outside its channel.
- Hovering a slice greys out the rest and opens its channel's parts in the legend.
- Clicking a slice keeps its parts open in the legend after the pointer leaves.

**Strengths**

- The whole picture, every level, fits in one glance without clicking.
- Each part sits right outside its channel, so it's clear what belongs to what.
- Hovering one branch greys out the rest, so it's easy to follow one channel all the way out.
- CORE UI already has a sunburst chart, so it would take the least work for engineering to build.

**Things to consider**

- A part only gets the angle of its channel's slice, so a small channel's parts are slivers too thin to read or point at.
- Every level shows at once, which can be a lot to take in at first, depending on what kind of charts people are used to.

**What I'd explore with more time**

- Opening the legend on hover vs only on click, since rows shifting under the pointer can be jarring.
- Names on the outer ring on hover vs only in the centre.

### 3. Split the Slice

**How it works**

- Clicking a channel splits its slice into its parts, in place, at the ring's own size.
- Several channels can be split at once.
- Clicking the channel again, or one of its parts, joins it back up; Esc joins the last one.

**Strengths**

- The parts appear exactly where their channel was, so it's obvious what they belong to.
- Nothing else on the ring moves, so the rest of the total stays where you left it.
- Splitting two channels side by side makes them easy to compare.

**Things to consider**

- The parts are squeezed into their channel's slice, so a small channel with several parts ends up as slivers.
- It only shows one level well: splitting a part again makes the slivers even thinner.

**What I'd explore with more time**

- A small gap or outline around each split channel's parts, so they read as one group.
- An active state that keeps the split channel in its colour and greys out the rest, and does the same for a part when it's split further.
- A way to split every channel at once, and to join them all back up at once.

### 4. Breadcrumbs

**How it works**

- Clicking a channel grows it into the full ring, split into its parts.
- A breadcrumb above the chart shows the path, and clicking a level in it goes back there.
- Esc goes back one level.

**Strengths**

- It's the simplest to understand: one ring, one level at a time.
- Every level gets the full ring, so small channels stay readable.
- The breadcrumb can jump back several levels at once.

**Things to consider**

- Once a channel is open the rest of the chart disappears, so you lose how big it is next to the others.
- In CORE UI a breadcrumb is page navigation, so inside a card it looks like it would take you to another page.

**What I'd explore with more time**

- The breadcrumb in the card header vs above the chart.
- Shortening long breadcrumbs at deep levels.
- A small hint of the level above, so the sense of scale isn't lost.

### 5. Popover (Not recommended: doesn't scale)

**How it works**

- Hovering a channel opens a popover beside it, with its parts as bars.
- The chart itself never changes.
- Deeper levels open inside the popover.

**Strengths**

- It's a quick peek: the breakdown shows without leaving the chart.
- Nothing on the chart moves, so the whole total stays in view.
- Bars are easy to compare, even for small parts.

**Things to consider**

- It works best for one level: going deeper means clicking around inside a small floating box.
- Hover alone doesn't work on touch, and the popover can cover the legend or the next card.

**What I'd explore with more time**

- Placing the popover beside the slice vs in a fixed spot next to the chart.
- Bars vs a small donut inside the popover.
- Keeping the slice highlighted while the pointer is in the popover.

### 6. Outer Arc

**How it works**

- Clicking a channel grows an arc just outside its slice, split into its parts.
- Opening a part adds another arc further out.
- Clicking the channel again closes its arcs; Esc closes the outermost one.

**Strengths**

- The parts sit right next to their channel, so the link between them is clear.
- The base ring never changes, so the whole total stays in view.
- It's easy to scan: the ring for channels, the arc for parts.

**Things to consider**

- Each arc only spans its channel's slice, so a small channel's breakdown is a short strip at the edge.
- Only the open channel has an arc, so the others look as if they have nothing inside, even when they do.

**What I'd explore with more time**

- A small mark on the ring for channels that have parts, so the others don't look empty.
- Letting a small channel's arc spread wider than its slice, joined by a thin line.
- How far the arc sits from the ring, so it reads as part of the chart but not as another ring.

### Tooltip vs centre text

For showing what you hover, I went back and forth between a tooltip beside the slice and changing the text in the centre. I went with the centre text in every design.

**Tooltip: strengths**

- It sits right next to the pointer, where you're already looking.
- It's familiar: most charts use one.
- It has room for more detail, like the path to a part.

**Tooltip: drawbacks**

- It covers the slices next to it, and can run over the legend or the card's edge.
- It repeats what the legend already shows.
- It follows the pointer, so it jumps around across small slices.

**Centre text: strengths**

- It uses the empty middle of the donut, so nothing covers the chart.
- It's always in the same place, so it's calm to read while moving between slices.
- It works the same for the legend rows and for keyboard focus.

**Centre text: drawbacks**

- Your eye moves from the slice to the middle to read it.
- There's only room for a few short lines.

## Channels that can't drill down

Display and Search have no breakdown. All six options handle them the same way:

- There's no › next to them in the legend, and the pointer doesn't change over their slices.
- Hovering one shows its spend and share in the centre, like any other slice. The same goes for any slice with nothing beneath it, at every level.
- Clicking one does nothing, so the chart never moves to a level that doesn't exist.

## Edge cases

| Case | What happens |
|---|---|
| Multi-level | Breakdowns with their own breakdowns, 4 levels deep, the most CORE UI allows a sunburst (Email › Promotional › Black Friday › Early access). Each option goes one level deeper the same way: the zooms add to the path (and the track inside the ring always shows the whole total), the popover opens the next level inside itself, the sunburst adds a ring, split splits again, and the outer arc grows another arc. |
| Single child | Paid Social only has Meta. It still opens, to one full ring, and Meta shows 30% of the total. |
| Many small | Four tiny channels are grouped into Other (4), which opens like any channel. |
| Empty | CORE UI's Empty State with its Empty Charts illustration: no spend in this period, try a wider date range. |
| Loading | CORE UI's skeleton: the ring and legend keep their shape and shimmer while data loads. |
| Loading to Loaded | On arriving at the page, switching Data State back to Loaded, or Try Again, the skeleton shows for a moment, then the ring sweeps round clockwise from the top and the legend rows fade up in turn. |
| Error | CORE UI's Empty State with its No Data illustration, a plain explanation and a Try Again button. |

## Card actions

The card is CORE UI's Data Viz Card, as used by the CORE UI radial chart: 24px padding, a 24px header with the title, a **View data table** icon button and, if turned on, the Chart Info badge, then the chart and a vertical Data Viz Legend.

- **▦ View data table** opens a CORE UI Modal with a CORE UI Table, as the CORE UI radial demo does. Rows with a breakdown expand with +. The button is hidden while there's no data.
- **ⓘ Chart info** (CORE UI's optional Chart Info element, under Modifiers) explains what the chart shows.

## Accessibility

- Every legend row is a button. Tab moves to the legend, the arrow keys move between rows, Enter opens a channel, and Esc goes back.
- Focus uses CORE UI's focus style: a 2px ring with a 4px halo.
- Icon-only buttons (▦, ↺, and × in the modal) have an aria-label and a CORE UI tooltip on hover and focus.
- The centre value is announced when it changes.
- Animations respect the system reduced-motion setting: with it on, every animation shortens to a fade.

## CORE UI in this prototype

- **Tokens:** `css/coreui-tokens.css`, taken from the CORE UI Storybook stylesheet. The demo frame uses `Core-Theme--Light` or `Core-Theme--Dark`.
- **Colours:** channels use the categorical data-viz sequence (`--theme_data-sequence-1_color-1` to `-6`). Like the CORE UI sunburst, each level is the channel's colour at a lower strength (CORE UI's 1.25 ÷ (level + 1): 100%, 62.5%, 41.7%, 31.25%) and parts are separated by white gaps, so they always read as belonging to that channel.
- **Chart:** 200px. Like CORE UI's card, the card has no fixed width: it fills its container, here a 500px slot (the size of CORE UI's single radial demo) or a 320px one. The chart and legend each take half; when the card is under 440px wide, the legend wraps below the chart. The ring is 20% of the radius, which is the default `barWidth`.
- **Type:** Source Sans 3 throughout. The page header follows the CORE UI component pages: a 40px bold title and a 24px light lede.
- **Motion:** CORE UI's easing by role: `$easingStandard` (cubic-bezier(0.4, 0, 0.2, 1)) for slices that stay on screen and change, `$easingOut` (0, 0, 0.2, 1) for slices coming in, and `$easingIn` (0.4, 0, 1, 1) for slices leaving. Durations are CORE UI's 100, 200, 300 and 400ms: hover takes 100ms, drilling in or out 400ms.
- **Components:** Data Viz Card, Data Viz Legend, Modal, Select, Breadcrumb (secondary style, shown only below the top level, with the active level as a label), Card, Radio, Checkbox, Button (secondary and icon-only), Menu, Tooltip, Table and Empty State. The class names and values (sizes, borders, focus, hover, the check mark and its animation) come from CORE UI's component CSS.

### Hover

Pointing at a slice or a legend row keeps it (and its parts) in colour and greys out the rest of the chart, the channel it belongs to included, so it stands out without changing colour itself. Nothing grows or moves on hover.

### Checklist for All Apps

| Item | In the prototype |
|---|---|
| Empty states | Empty and Error use CORE UI's Empty State in its small (Mini) size, with its Empty Charts and No Data illustrations and its fade-in |
| Error pages / generic API error | The Error data state reads "Something went wrong. Please try again." with a Try Again button (secondary) |
| Loading indicators | The Loading data state uses CORE UI's skeleton (its Table Data loading variant): 24px bars with 4px corners, shimmering between its greys every second, shaped like the ring and legend |
| Overflow indicators | Nothing in the card scrolls, so none are needed |
| Form rules | Labels are Title Case with no colons; checkbox and radio items are sentence case; disabled items say why |
| Disable vs. hide | Edge cases are disabled (temporary, with a reason) when there's no data; card actions are hidden (not applicable) |
| Browser tab title | Page and app: `Campaign Spend Donut \| Prototype` |
| Session timeout, unsaved changes | Not applicable: there's no sign-in and nothing to save |

## Run it locally

No build step. Serve the folder and open it:

```
python3 -m http.server 5173
```

Then go to http://localhost:5173.

## Files

- `index.html`: the page.
- `css/coreui-tokens.css`: CORE UI tokens.
- `css/app.css`: card and page styles, built on those tokens.
- `js/app.js`: data, the arc animation engine, and the six interactions, as a card factory so several cards can run on one page.
