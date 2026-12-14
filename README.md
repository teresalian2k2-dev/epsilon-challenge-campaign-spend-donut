# Campaign spend donut

A drill-down data card for a PeopleCloud dashboard. The donut breaks campaign spend down by channel. Clicking a channel shows what it's made of, and there's always a clear way back to the top level.

This prototype shows six designs for the drill-down, each with how it works, what I like and things to consider. All six run against the same edge cases. It's built with CORE UI tokens, colours, type and motion.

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

### Zoom with Context

**The idea**

- Clicking a channel grows its slice into the full ring, split into its parts.
- A thin track inside the ring always shows the whole total, with the open channel lit up in its real place.
- The centre shows the open channel, its spend, its share of the level above and of the total. Hovering a slice or legend row shows that one instead.
- The legend opens like a tree, with the open channel's parts underneath. Every percentage is out of the total.
- Clicking a grey channel on the track jumps to it. Clicking the lit one, the open legend row, or pressing Esc goes back.

**What works**

- It drills down the way the brief asks without losing the whole picture: the track keeps the sense of scale.
- Every level gets the full ring, so even small channels are easy to read and click.
- You always know where you are and how to get back.
- The motion shows where each slice goes.

**Things to consider**

- The track shows where the open channel sits in the total, not the path to it. The legend's open rows show the path.
- Deep down, the lit slice on the track gets thin: a part that's 2% of the total is a sliver that's hard to see and to point at, so the legend is the dependable way in.
- CORE UI's data colours run out after six channels, and the lightest parts are dim in the dark theme.

**Ideal use case**

- A dashboard card where people dig a few levels into one channel but still need to see how it compares to the total.

**What I'd explore with more time**

- Test with people three or four levels deep, to see whether the track and the legend's open rows are enough to keep track of where they are.
- A second track ring for each level above, to see if it shows the path without crowding the chart.
- More data colours, or patterns, for more than six channels.

### Sunburst

**The idea**

- Every level is drawn at once, one ring per level.
- Hovering a slice opens its channel's parts in the legend and highlights its row.
- Clicking keeps it open.

**What works**

- The whole picture fits in one glance.
- Hovering a branch greys out the rest, so it's easy to follow one channel all the way out.

**Things to consider**

- A channel's parts only get the angle of their own slice, so a small channel's parts become slivers too thin to read or click.
- Every extra ring makes them thinner.

**Ideal use case**

- Every channel is big enough to split.
- People want an overview to scan, not a path to click through, like a summary report.

**What I'd explore with more time**

- Folding tiny parts into an "Other" slice that opens on click.
- Letting a clicked ring zoom to fill the chart, so deep levels get room.

### Breadcrumbs

**The idea**

- The clicked slice grows into the whole ring and its parts split out.
- A breadcrumb above the chart goes back.

**What works**

- It's the simplest to understand.
- Every level gets the full ring.
- People already know breadcrumbs.

**Things to consider**

- Once a channel is open, the rest of the chart disappears, so the sense of scale is lost.
- In CORE UI a breadcrumb is page navigation, so inside a card it looks like it would go to another page, not move the chart.

**Ideal use case**

- Deep hierarchies where the detail at each level matters more than how it compares to the rest, like browsing folders.

**What I'd explore with more time**

- A back button in the card header instead of the breadcrumb.
- Keeping a small preview of the level above, so scale isn't lost.

### Popover

**The idea**

- Hovering a channel opens a popover beside it, with its parts as bars.

**What works**

- It's a quick peek: the breakdown shows without leaving the chart.
- Nothing on the chart moves.

**Things to consider**

- It only works for one level.
- Going deeper means clicking around inside a small floating box instead of the chart.

**Ideal use case**

- Data with one level of breakdown.
- A desktop dashboard where people hover to preview.

**What I'd explore with more time**

- Clicking a bar in the popover to drill down a level inside it.
- A click or keyboard way to open it, since hover alone doesn't work on touch.

### Split the Slice

**The idea**

- Clicking a channel splits its slice into its parts in place.
- Several channels can be split at once.
- Clicking a channel again, or one of its parts, joins it back up.

**What works**

- The parts appear exactly where their channel was, so it's obvious what they belong to.
- Nothing else moves.

**Things to consider**

- The parts are squeezed into their channel's slice.
- A big channel like Email splits fine, but a small one with several parts ends up as slivers you can't read or click.

**Ideal use case**

- A few large channels, each with only two or three parts.

**What I'd explore with more time**

- A minimum slice size, so small channels' parts stay readable.
- A gap or outline around a split channel's parts, so it's clear which belong together.

### Outer Arc

**The idea**

- An arc grows outside the clicked slice, showing its parts.
- Each level adds another arc.

**What works**

- The parts sit right next to their channel, so the link is clear.
- The base ring never changes.

**Things to consider**

- Each arc only spans its channel's slice, so a small channel's breakdown is a short strip at the edge.
- Every level adds another arc outside, each thinner than the last.
- Only the open channel has an arc, so the others look as if they have nothing inside, even when they do.

**Ideal use case**

- One level of breakdown on big channels, where there's room around the chart.

**What I'd explore with more time**

- Hinting on the ring which channels have parts, so they don't look empty.
- Letting the arc spread wider than its slice when the channel is small.

## Channels that can't drill down

Display and Search have no breakdown. All six options handle them the same way:

- There's no › next to them in the legend, and the pointer doesn't change over their slices.
- Hovering one says "No further breakdown available". Any slice with nothing beneath it says the same, at every level.
- Clicking one shows the same message, so the click isn't ignored.
- No design has a hover tooltip: pointing at a slice or a legend row shows its value and share in the centre instead.

## Edge cases

| Case | What happens |
|---|---|
| Multi-level | Breakdowns with their own breakdowns, 4 levels deep, the most CORE UI allows a sunburst (Email › Promotional › Black Friday › Early access). Each option goes one level deeper the same way: the zooms add to the path (and the track inside the ring always shows the whole total), the popover opens the next level inside itself, the sunburst adds a ring, split splits again, and the outer arc grows another arc. |
| Single child | Paid Social only has Meta. It still opens, to one full ring, and Meta shows 30% of the total. |
| Many small | Four tiny channels are grouped into Other (4), which opens like any channel. |
| Empty | CORE UI's empty chart state: no spend in this period, try a wider date range. |
| Loading | The ring and legend keep their shape while data loads. |
| Error | A plain explanation and a Try Again button. |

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

Pointing at a slice or a legend row keeps it (and its parts) in colour and greys out the rest of the chart, so it stands out without changing colour itself. Nothing grows or moves on hover.

### Checklist for All Apps

| Item | In the prototype |
|---|---|
| Empty states | The Empty data state uses the empty state message pattern |
| Error pages / generic API error | The Error data state reads "Something went wrong. Please try again." with a Try Again button (secondary) |
| Loading indicators | The Loading data state shows a skeleton of the ring and legend |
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
