# Campaign spend donut

A drill-down data card for a PeopleCloud dashboard. The donut breaks campaign spend down by channel. Clicking a channel shows what it's made of, and there's always a clear way back to the top level.

This prototype compares five ways to drill down, each tested against the same edge cases. It's built with CORE UI tokens, colours, type and motion.

**Live demo:** _add the GitHub Pages link here_

## How to use it

- **Interaction** (top) switches between the five ideas.
- **Controls** (right) set up the card:
  - **Data State:** Loaded, Loading, Empty or Error.
  - **Edge Cases:** can be combined. Channels without a breakdown (Display and Search, from the brief) are always on.
  - **Scalability Checks:** go beyond the brief to test bigger, deeper data. Multi-level and Many small channels can be turned on together, and with the edge cases.
  - **Card Width:** a wide slot (legend on the right) or a narrow slot (legend below).
  - **Reduced motion:** shortens every animation to a fade.

The URL updates as you click, so any state can be shared as a link, for example `#option=sunburst&cases=multi,many`.

## The five interactions

| | How it drills | How you get back |
|---|---|---|
| 1 · Zoom in place | The slice grows into the whole ring and its parts split out where you clicked | The path above the legend (All channels › Email), or Esc |
| 2 · Popover | Hovering the slice lifts it and opens a popover beside it with the breakdown, no click needed | Move the pointer away, or Esc |
| 3 · Sunburst | Every channel and its parts are always on screen. Hovering a channel shows its parts in the tooltip and legend | Click the channel again, or Esc |
| 4 · Split the slice | Hovering the slice divides it into its parts in place, and nothing else moves. Click to keep it split | Move the pointer away, or Esc |
| 5 · Outer arc | An arc grows out of the slice showing its parts | Click it again, click another channel, or Esc |

## Channels that can't drill down

Display and Search have no breakdown. All five ideas handle them the same way:

- There's no › next to them in the legend, and the pointer doesn't change over their slices.
- Hovering one says "No breakdown for this channel".
- Clicking one gives the slice a short shake and shows the same message, so the click isn't ignored.

## Edge cases and scalability checks

| Case | What happens |
|---|---|
| Single child | Paid Social only has Meta. It still opens, and the centre and legend say it's 100% Meta. |
| Multi-level | A breakdown with its own breakdown (Email › Promotions › Black Friday). Each option goes one level deeper the same way: the zoom adds to the path, the popover opens the next level inside itself, the sunburst adds a ring, split splits again, and the outer arc grows another arc. |
| Unattributed | Only part of Email is tagged to a type. The rest shows as Unattributed, in the same tint as Email's other parts, instead of stretching the tagged parts to 100%. |
| Many small | Four tiny channels are grouped into Other (4), which opens like any channel. |
| Empty | CORE UI's empty chart state: no spend in this period, try a wider date range. |
| Loading | The ring and legend keep their shape while data loads. |
| Error | A plain explanation and a Try Again button. |

## Card actions

- **ⓘ Chart info** (CORE UI's optional Chart Info element) explains what the chart shows.
- **⋮ menu** offers View as Table (an expandable table, like CORE UI's table view), Download CSV, and Reset View when something is open.

## Accessibility

- Every legend row is a button. Tab moves to the legend, the arrow keys move between rows, Enter opens a channel, and Esc goes back.
- Focus uses CORE UI's 3px focus outline.
- The centre value is announced when it changes.
- Animations respect the system reduced-motion setting, as well as the toggle on the page.

## CORE UI in this prototype

- **Tokens:** `css/coreui-tokens.css`, taken from the CORE UI Storybook stylesheet. The page uses the `Core-Theme--Light` theme.
- **Colours:** channels use the categorical data-viz sequence (`--theme_data-sequence-1_color-1` to `-6`). Like the CORE UI sunburst, a channel's parts all share one lighter tint of the channel's colour and are separated by white gaps, so they always read as belonging to that channel.
- **Chart:** the ring is 20% of the radius, which is CORE UI radial's default `barWidth`.
- **Type:** Source Sans 3 for the UI and Montserrat for the page title.
- **Motion:** `$easingStandard` (cubic-bezier(0.4, 0, 0.2, 1)), with durations of 100, 200, 300 and 400ms.
- **Components:** card, tooltip, segmented control, button, menu and empty state all use CORE UI's spacing, 4px radius and tokens.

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
- `js/app.js`: data, the arc animation engine, and the five interactions.
