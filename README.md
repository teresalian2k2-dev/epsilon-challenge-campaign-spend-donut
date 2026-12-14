# Campaign spend donut

A drill-down data card for a PeopleCloud dashboard. The donut breaks campaign spend down by channel. Clicking a channel shows what it's made of, and there's always a clear way back to the top level.

This prototype puts forward one design, Zoom with Context, and keeps the five experiments that led to it, each with the reason it wasn't moved forward. All six run against the same edge cases. It's built with CORE UI tokens, colours, type and motion.

The data is the brief's sample: $250K total, with Email $100K (Promotional $55K, Newsletter $30K, Triggered $15K), Paid Social $75K (Meta $35K, TikTok $25K, LinkedIn $15K), Display $50K and Search $25K. The edge cases add to it.

**Live demo:** _add the GitHub Pages link here_

## How to use it

The page is laid out like a CORE UI component page: tabs, then demo boxes, each with a theme select, the card on the left and its own controls on the right.

- **Theme** (the select above each demo box) switches that box's card and controls between CORE UI's Light and Dark themes. Chart colours fade to the dark data-viz sequence.
- **Tabs** (top): **Final Design** (Zoom with Context) and **Experimentations**, which gives each of the other five its own demo box, under a card saying how it works, what it breaks, the edge cases it breaks, and why the final design does it better. The arrow keys move between tabs.
- **Each demo box has its own controls**, so one experiment can be set up without changing the others.
- **Controls** (right) set up the card. The ↺ button puts them back to the defaults.
  - **Data State:** Loaded, Loading, Empty or Error. The edge cases only apply to loaded data, so they're disabled otherwise, with a note saying why.
  - **Edge Cases:** Single child, Multi-level and Many small channels. Any of them can be turned on together. Multi-level and Many small go beyond the brief, to check the card holds up with deeper and bigger data. Display and Search (no breakdown, from the brief) are always in the data, so they have no checkbox.
  - **Card Width:** a wide slot (legend on the right) or a narrow slot (legend below).
  - **Modifiers › Reduced motion:** shortens every animation to a fade.

The URL updates as you click (for the first box on the tab), so a state can be shared as a link, for example `#option=context&cases=multi,many&theme=dark` (`#option=other` opens Experimentations).

## Final design: Zoom with Context

| How it drills | How you get back |
|---|---|
| The slice grows into the whole ring and its parts split out where you clicked. The other channels don't leave: they thin into a track just inside the ring, at their real sizes (inside, so the chart stays the same size as the other options), with the open channel in its colour and the rest grey, so you can still see Email is 40% of all spend. Pointing at a grey part of the track brings back its colour, and its tooltip lists its breakdown (or says there's none); clicking it opens that channel in place, without going back to the top first. Each part gets its own step of the channel's colour, so the legend matches the ring at a glance. The steps start at CORE UI's sunburst strength for the level below (62.5%) and go down to 35%, clearly lighter than the channel, so the open channel on the track stands apart from its parts | The centre reads top-down: the open channel's name, its spend, then its share of the level above, with that level as a link back ("Email, $100K, 40% of Total"). Clicking the open channel on the track, or Esc, also goes back. There's no breadcrumb: the track and the link already show where you are |

## Experimentations (not moved forward)

| | How it drills | Why it wasn't moved forward |
|---|---|---|
| Sunburst | Every channel and its parts are always on screen in the rings. Clicking a channel (in the chart or the legend) opens it: its parts open under it in the legend, and the other channels grey out so its rings stand out (CORE UI's selectable radial marks the clicked segment but keeps the rest in colour; drilling is a bigger change, so this goes further). There's no hover tooltip: hovering a slice keeps it and its own parts in colour, greys out everything else in the rings (its parents included) while the legend keeps its colours, highlights its row, and shows its value, share and name in the centre, so nothing covers the rings. Like CORE UI's sunburst, every percentage is of the total, so all the rings are out of the same $250K (the other options show a share of the channel you opened). CORE UI allows a sunburst at most 4 levels; Multi-level uses all 4, and the card never draws more than 4 | Clicking a channel doesn't take you anywhere: the rings already show every level, so the click only opens the legend, which reads more like a highlight than the drill-down the brief asks for. With four levels the outer rings get thin, and small slices are hard to point at, especially on touch. |
| Zoom in Place | The slice grows into the whole ring and its parts split out where you clicked. The breadcrumb or Esc goes back | Once a channel opens, the other channels leave the chart. Nothing on the card shows how big the open channel is next to the rest, so people lose the whole picture. Zoom with Context keeps the rest as a thin track inside the ring. |
| Popover | Hovering the slice opens a popover beside it with the breakdown, no click needed | It opens on hover, so it pops up as people move across the chart and covers the legend. Touch screens have no hover, so it needs a second way in. |
| Split the Slice | Hovering the slice divides it into its parts in place, and nothing else moves. Click to keep it split | The parts have to fit inside the slice's own angle, so a small channel splits into slivers too thin to read or point at. |
| Outer Arc | An arc grows out of the slice showing its parts | Each level adds another arc outside the ring, so the chart needs empty space around it, and by the third level the arcs are thin and hard to point at. The sunburst shows the same layers more clearly. |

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
- **Components:** Data Viz Card, Data Viz Legend, Modal, Tab, Select, Breadcrumb (secondary style, shown only below the top level, with the active level as a label), Card, Radio, Checkbox, Button (secondary and icon-only), Menu, Tooltip, Table, Empty State and Page Notification (the information ribbon, for the reasons in Not Moved Forward). The class names and values (sizes, borders, focus, hover, the check mark and its animation) come from CORE UI's component CSS.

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
