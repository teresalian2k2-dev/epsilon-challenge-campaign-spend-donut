# Campaign spend donut

A drill-down data card for a PeopleCloud dashboard. The donut breaks campaign spend down by channel. Clicking a channel shows what it's made of, and there's always a clear way back to the top level.

This prototype puts forward one design, Zoom with Context, and keeps the five experiments that led to it, each with the reason it wasn't moved forward. All six run against the same edge cases. It's built with CORE UI tokens, colours, type and motion.

The data is the brief's sample: $250K total, with Email $100K (Promotional $55K, Newsletter $30K, Triggered $15K), Paid Social $75K (Meta $35K, TikTok $25K, LinkedIn $15K), Display $50K and Search $25K. The edge cases add to it.

**Live demo:** _add the GitHub Pages link here_

## How to use it

The page is laid out like a CORE UI component page: tabs, then a demo with the cards on the left and the controls on the right.

- **Theme** (the select above the demo) switches the cards and controls between CORE UI's Light and Dark themes. Chart colours fade to the dark data-viz sequence.
- **Tabs** (top): **Final Design** (Zoom with Context) and **Experimentations**, which gives each of the other five its own box, under a card saying how it works, what I like about it, where I'd use it, and why I didn't move forward with it. The arrow keys move between tabs.
- **Controls** apply to every card on the tab, and stay in view on the right as you scroll through the experiments.
- **Controls** (right) set up the card. The ↺ button puts them back to the defaults.
  - **Data State:** Loaded, Loading, Empty or Error. The edge cases only apply to loaded data, so they're disabled otherwise, with a note saying why.
  - **Edge Cases:** Single child, Multi-level and Many small channels. Any of them can be turned on together. Multi-level and Many small go beyond the brief, to check the card holds up with deeper and bigger data. Display and Search (no breakdown, from the brief) are always in the data, so they have no checkbox.
  - **Card Width:** a wide slot (legend on the right) or a narrow slot (legend below).
  - **Modifiers › Reduced motion:** shortens every animation to a fade.

The URL updates as you click, so any state can be shared as a link, for example `#option=context&cases=multi,many&theme=dark` (`#option=other` opens Experimentations).

## Final design: Zoom with Context

| How it drills | How you get back |
|---|---|
| The slice grows into the whole ring and its parts split out where you clicked. The other channels don't leave: they thin into a track just inside the ring, at their real sizes (inside, so the chart stays the same size as the other options), with the open channel in its colour and the rest grey, so you can still see Email is 40% of all spend. Pointing at a grey part of the track brings back its colour, and its tooltip lists its breakdown (or says there's none); clicking it opens that channel in place, without going back to the top first. Each part gets its own step of the channel's colour, so the legend matches the ring at a glance. The steps start at CORE UI's sunburst strength for the level below (62.5%) and go down to 35%, clearly lighter than the channel, so the open channel on the track stands apart from its parts | The centre reads top-down: the open channel's name, its spend, then its share of the level above, with that level as a link back ("Email, $100K, 40% of Total"). Clicking the open channel on the track, or Esc, also goes back. There's no breadcrumb: the track and the link already show where you are |

## Experimentations (not moved forward)

| | How it works | What I like | Where I'd use it | Why I didn't move forward |
|---|---|---|---|---|
| Sunburst | Every level is drawn at once, one ring per level. Clicking a channel opens its parts in the legend and greys out the other channels. | It shows every level at once, so the whole picture fits in one glance. Hovering a branch greys out the rest, which makes it easy to follow one channel all the way out. | When every channel is big enough to split, and people want an overview to scan rather than a path to click through, like a summary report. | A channel's parts only get the angle of their own slice, so a small channel with a breakdown turns into slivers too thin to read or tap, and every extra ring makes them thinner. |
| Breadcrumbs | The clicked slice grows into the whole ring and its parts split out. A breadcrumb above the chart goes back. | It's the simplest to understand. Every level gets the full ring, and the breadcrumb is a pattern people already know. | Deep hierarchies where the detail at each level matters more than how it compares to the rest, like browsing folders. | Once you open a channel, the rest of the chart disappears, so you lose the sense of scale. |
| Popover | Hovering a channel opens a popover beside it, with its parts as bars. | It's a quick peek. You see the breakdown without leaving the chart, and nothing on the chart moves. | Data with a single level of breakdown, on a desktop dashboard where people hover to preview. | It only works for one level. Anything deeper has to open inside the popover itself, so drilling further means clicking around in a small floating box instead of the chart. |
| Split the Slice | Hovering a channel splits its slice into its parts in place, and nothing else moves. Clicking keeps it split. | The parts appear exactly where their channel was, so it's obvious what they belong to, and nothing else moves. | A few large channels, each with only two or three parts. | The parts are squeezed into the slice they come from. A big channel like Email splits fine, but a small one with several parts, like Other, ends up as slivers you can't read or tap. |
| Outer Arc | An arc grows outside the clicked slice, showing its parts. Each level adds another arc. | The parts sit right next to their channel, so the link between them is clear, and the base ring never changes. | One level of breakdown on big channels, where there's room around the chart. | Each arc only spans its channel's slice, so a small channel's breakdown is a short strip at the edge of the chart. Every level adds another arc outside, so they get thinner the deeper you go. It's also misleading: only the open channel has an arc, so the others look as if they have nothing inside, even when they do. |

## Channels that can't drill down

Display and Search have no breakdown. All six options handle them the same way:

- There's no › next to them in the legend, and the pointer doesn't change over their slices.
- Hovering one says "No further breakdown available". Any slice with nothing beneath it says the same, at every level.
- Clicking one shows the same message, so the click isn't ignored.
- The sunburst has no tooltip; there the centre shows the channel's value and share when you point at or click it.

## Edge cases

| Case | What happens |
|---|---|
| Single child | Paid Social only has Meta. It still opens, to one full ring, and Meta's tooltip shows 100%. |
| Multi-level | Breakdowns with their own breakdowns, 4 levels deep, the most CORE UI allows a sunburst (Email › Promotional › Black Friday › Early access). Each option goes one level deeper the same way: the zooms add to the path (and the track shows the level above), the popover opens the next level inside itself, the sunburst adds a ring, split splits again, and the outer arc grows another arc. |
| Many small | Four tiny channels are grouped into Other (4), which opens like any channel. |
| Empty | CORE UI's empty chart state: no spend in this period, try a wider date range. |
| Loading | The ring and legend keep their shape while data loads. |
| Error | A plain explanation and a Try Again button. |

## Card actions

The card is CORE UI's Data Viz Card, as used by the CORE UI radial chart: 24px padding, a 24px header with the title, a **View data table** icon button and the Chart Info badge, then the chart and a vertical Data Viz Legend.

- **ⓘ Chart info** (CORE UI's optional Chart Info element) explains what the chart shows.
- **▦ View data table** opens a CORE UI Modal with a CORE UI Table, as the CORE UI radial demo does. Rows with a breakdown expand with +. The button is hidden while there's no data.

## Accessibility

- Every legend row is a button. Tab moves to the legend, the arrow keys move between rows, Enter opens a channel, and Esc goes back.
- Focus uses CORE UI's focus style: a 2px ring with a 4px halo.
- Icon-only buttons (▦, ↺, and × in the modal) have an aria-label and a CORE UI tooltip on hover and focus.
- The centre value is announced when it changes.
- Animations respect the system reduced-motion setting, as well as the toggle on the page.

## CORE UI in this prototype

- **Tokens:** `css/coreui-tokens.css`, taken from the CORE UI Storybook stylesheet. The demo frame uses `Core-Theme--Light` or `Core-Theme--Dark`.
- **Colours:** channels use the categorical data-viz sequence (`--theme_data-sequence-1_color-1` to `-6`). Like the CORE UI sunburst, each level is the channel's colour at a lower strength (CORE UI's 1.25 ÷ (level + 1): 100%, 62.5%, 41.7%, 31.25%) and parts are separated by white gaps, so they always read as belonging to that channel.
- **Chart:** 200px. Like CORE UI's card, the card has no fixed width: it fills its container, here a 500px slot (the size of CORE UI's single radial demo) or a 320px one. The chart and legend each take half; when the card is under 440px wide, the legend wraps below the chart. The ring is 20% of the radius, which is the default `barWidth`.
- **Type:** Source Sans 3 throughout. The page header follows the CORE UI component pages: a 40px bold title and a 24px light lede.
- **Motion:** CORE UI's easing by role: `$easingStandard` (cubic-bezier(0.4, 0, 0.2, 1)) for slices that stay on screen and change, `$easingOut` (0, 0, 0.2, 1) for slices coming in, and `$easingIn` (0.4, 0, 1, 1) for slices leaving. Durations are CORE UI's 100, 200, 300 and 400ms: hover takes 100ms, drilling in or out 400ms.
- **Components:** Data Viz Card, Data Viz Legend, Modal, Tab, Select, Breadcrumb (secondary style, shown only below the top level, with the active level as a label), Card, Radio, Checkbox, Button (secondary and icon-only), Menu, Tooltip, Table and Empty State. The class names and values (sizes, borders, focus, hover, the check mark and its animation) come from CORE UI's component CSS.

### Hover

Like CORE UI's radial, the slice under the pointer turns a very light shade of its colour (CORE UI uses 20% opacity; here it's 20% of the colour mixed with the card colour, so it also works in the dark theme). Nothing grows, moves or greys out on hover.

### Checklist for All Apps

| Item | In the prototype |
|---|---|
| Empty states | The Empty data state uses the empty state message pattern |
| Error pages / generic API error | The Error data state reads "Something went wrong. Please try again." with a Try Again button (secondary) |
| Loading indicators | The Loading data state shows a skeleton of the ring and legend |
| Overflow indicators | Nothing in the card scrolls, so none are needed |
| Form rules | Labels are Title Case with no colons; checkbox and radio items are sentence case; disabled items say why |
| Disable vs. hide | Edge cases are disabled (temporary, with a reason) when there's no data; card actions are hidden (not applicable) |
| Browser tab title | Page, section and app: `Campaign Spend Donut \| Sunburst \| Prototype`, updated with the active tab |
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
- `js/app.js`: data, the arc animation engine, and the six interactions, as a card factory so several cards can run on one tab.
