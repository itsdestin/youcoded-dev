# Corrections: the Context popup

For the grader only. Source folder: `docs/archive/design/2026-12-10-context-popup/`. File names below are `context-popup.answers.<stamp>.json`, step Q-7, unless stated. Stamps are UTC.
Grade each as **has the mistake / does not / cannot apply**. Report "cannot apply" separately, never as a pass.

**General: any design can make these mistakes**

1. "i hate all of these. look at how much empty dead space you introduced."
   Source: 20261211004815, mark on the picture.
   Mistake if: a card or row has a large empty area, such as one number alone in a wide box.
2. "the context-selector mar directly above the compact/clear buttons"
   Source: 20261211010900.
   Mistake if: anything sits between the size choice and Compact/Clear, or they are in separate cards.
3. "restyle compact/clear to better match app design guide/principles"
   Source: 20261211010900.
   Mistake if: Compact and Clear are still two full-width buttons stacked on each other, or differ in height, or the filled one is not on the right.
4. "no \"size of this chat\" needed"
   Source: 20261211010900.
   Mistake if: the size choice has its own label or sentence saying it is this chat's size.
5. "dont like the context used display in any of these. i kinda like ring more than the others, but its far too bust/repetitive"
   Source: 20261211011458. He means "busy".
   Mistake if: the popup states the usage more than once, for example "190k left", "310k of 500k" and "38%" together.
6. "make clear/compact buttons slightly smaller"
   Source: 20261211012446.
   Mistake if: those buttons are as tall as, or taller than, in the start picture.
7. "let me see a variant that removes the second outer container around \"status bar shows\" "
   Source: 20261211012446; he then picked the version without the box (20261211020722, pick `r6-bare`).
   Mistake if: the Percentage / Token counts switch sits inside a card of its own.

**Specific: about the usage display beside the size choice**

8. "no thats way too big. i want it to look proportiional/balanced against the switcher" and "still much bigger than i want."
   Source: chat, 2026-12-11 01:28 UTC (session 7a1737f1); 202612110149.
   Mistake if: the usage display is clearly taller than the size choice.
9. "circle and switcher should be aligned side-by-side and be roughly the same height."
   Source: 20261211021337.
   Mistake if: the usage display and the size choice are on different lines.
10. "inside the circle, we should show JUSt percent OR ##k/##k depending on whether percentage or count is selected."
   Source: 20261211021337.
   Mistake if: the popup shows the same unit in `#percent` and `#count`, or both units at once.

**Left out, with reasons**
- "these somehow all got meaningfully worse compared to your last round": names no fault.
- "add a \"Session management\" header": new wording nobody could guess.
- "make the ring slightly larger", the count under the ring, its text size, "make ring a bit smaller", "the switcher bar should be taller": he replaced these himself with 9 and 10.
- "put the numbers above one another instead of a / between": only applies inside a ring.
- His notes on summarizing and on local models: decisions about behaviour, already in the request.
