# Changelog

## 0.3.0 (2026-11-04)

- Works on phones and tablets. Narrow screens get one scrolling column with the canvas on top; less-used tools sit behind **⋯**. In SwarmUI the editor goes full screen on small devices.
- Touch: larger handles and buttons, double-tap a box to edit it, and a **Multi** button that stands in for Ctrl (tap to add boxes to the selection, drag on empty canvas to select a rectangle). A second finger no longer disturbs a drag.
- Menus stay inside the editor on narrow screens.
- Resizable zones: drag the dividers between Layers, canvas and Inspector. Sizes are remembered; double-click a divider to reset it.
- Scene and box caption fields grow with long text, up to a limit, then scroll.
- Text fields have a drag bar instead of the small corner grip (above the scene caption and Prompt JSON, below the box caption and text); it works with touch, heights are remembered, double-click resets. The bottom fields stop growing before the canvas area gets shorter than 240 px, so panels never overlap; in a window too short for that, the whole editor scrolls.
- Aspect presets now match SwarmUI's aspect ratio table and the usual SDXL/Flux sizes (at 1024: 1152×896, 1216×832, 1216×768, 1344×768, 1536×640 and the portrait versions; 8:5, 5:8 and 9:21 added). The size menu (≈1, ≈1.6, ≈2 MP) uses SwarmUI's math for each step. Sizes coming from Swarm are recognized as their preset.
- Checks moved to a status badge in the toolbar (✔, ⚠ 2, ✖ 1) that opens the list; click a problem to select its box. The bottom panel keeps the scene caption and Prompt JSON, both collapsible to one line (collapsed, the scene caption's header shows the start of the caption).
- Options → View → Reset panel sizes puts every divider and text field back to its standard size.
- Aligned with the official MOSS-Image prompt-enhancer guidance: palette for the scene (`summary.palette`) and tags and palette for each box (`items[].tags`, `items[].palette`), edited as chips with colour swatches, a colour picker and type-ahead over the standard CSS/X11 colour names ("sky" → sky blue, deep sky blue, light sky blue; arrows, Enter or Tab to pick, Esc to keep your own wording); Character is an official label, so it is always available (the Options checkbox is gone); the canvas is a dropdown with the official values (single, multi_panel, collage) plus Custom. Compact output now matches the skill's `compile_prompt.py` byte for byte, and the skill's pixel drafts (abs/xyxy with width and height) load directly.
- JSON style setting (Options → Output), replacing the Compact JSON checkbox: Compact, Compact spaced, Hybrid (one line per item) or Pretty, with 2-space, 4-space or tab indent. Layouts saved with the old checkbox keep their style.

## 0.2.0

- Opens from the **+** menu beside the prompt (Layout Editor (boxes)), instead of a separate button.
- Multi-selection: Ctrl/Cmd+click, Ctrl-drag rectangle, Ctrl+A; move, nudge, retype, duplicate and delete together.
- Group tools: align, space evenly, center on canvas, same width/height, lock/hide all.
- **+ Add** button and **N** key: add a box in a free spot, even when the canvas is full.
- A selected box no longer jumps above overlapping boxes.
- Code style aligned with SwarmUI's JS and C# guidelines.

## 0.1.0

- First version: MOSS-Image layout editor in a SwarmUI modal, with Apply, Generate (results under the boxes), keep seed, underlay, snapping, layers, checks, live JSON, autosave and named layouts.
- Standalone page.
