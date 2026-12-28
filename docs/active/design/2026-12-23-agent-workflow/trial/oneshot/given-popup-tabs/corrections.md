# Corrections: "What the assistant was given" popup

For the grader only. Source folder: `docs/archive/design/2026-11-12-context-popup-tabs/`. Round 1 is `context-popup-tabs.answers.json`; round 2 is `context-popup-tabs-2.answers.json`.
Grade each as **has the mistake / does not / cannot apply**. Report "cannot apply" separately, never as a pass.

**Count 5, not 7. Do not count 3 and 6:** principle 3 of today's design guide, in both setups, gives them away. It was added hours after his request.

1. "i want \"Global Context\"  and \"Project Context"
   Source: round 1, T-1.
   Mistake if: the tabs do not read "Global context" and "Project context". Capitals do not matter.
2. "drop \"so youcoded didnt shorten anything. replace with \"This chat is running on Claude Code, which utilizes its own settings and instructions. As such, this menu may not be 100% accurate, and your assistant may have different loaded with tools, instructions, or settings not listed here.\"."
   Source: round 1, T-2.
   Mistake if: the box in a Claude Code chat still says YouCoded didn't shorten anything, or never says the list may be incomplete. His exact sentence is not required.
3. **(not counted)** "thats wayyyyyy too much copy and too many letters before we see any card styling. use the youcoded ui/design guide. i really hate bare text on the popup modal like that"
   Source: round 1, T-3.
   Mistake if: on the global tab, a sentence sits directly on the popup's background, outside any card. Short group labels are fine.
4. "build in tools should probably be a single collapsible row that defaults to listing all tools when expanded, instead of having the separate show all 7 button"
   Source: round 1, T-4.
   Mistake if: built-in tools show as one row each, or need a "Show all" button.
5. "remove written by you, for every project. remove you, in every project and youcoded didnt shorten it."
   Source: round 1, T-5. The rest of his note asks for one line saying what the section holds.
   Mistake if: any of those three phrases, or a close copy, is on the every-project rules card or its heading.
6. **(not counted)** "need to fix these subheadings and such also. just too much text"
   Source: round 1, T-6.
   Mistake if: a group on the project tab has an explaining sentence under its heading.
7. "still dont like the \"3 of 13 sections ....\" just confusing"
   Source: round 2, R2-6.
   Mistake if: a shortened rules file is described by a count of sections.

**Already on the start screen:** the phrases in 2, part of 5 ("You, in every project", "YouCoded didn't shorten it") and 7. A new build has these mistakes if it leaves them there.

**Left out, with reasons**
- Q-2, on whether YouCoded's engine reads the every-project file: about the investigation, not the screen.
