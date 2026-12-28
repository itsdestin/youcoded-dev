---
status: active
---
# Ready-made examples: what Destin approved, what is open, what to copy from

Ids are on `docs/active/design/2026-11-18-design-guidance/decisions.md`; his exact words are there, not here. Checked 2026-12-25 against app `origin/master` (b7c826d93) and `origin/session/polish-campaign` (94972d624). Except where noted, the pictures named below were taken from `origin/master`, light theme, and looked at; the campaign's screens were compared in code only.

## Approved
- **First, before the page (D42).** This chat builds the wording guide, the checks and the examples. The Work board page waits.
- **Kinds (D11).** Twelve rows, all ticked: the table below. "Failed action" is a component, not a surface (D28).
- **Form.** Each has a short name, an approved picture, a "don't" picture and the screens that use it; each needs his approval once (D44, which he was only "broadly okay with"). Per-kind contents: D11.
- **Names (D26, D25).** Components, surface templates, surfaces. He disliked "piece" and "example"; the guide may use only these three.
- **Where.** Shown on a Design kit tab on the Work board, later (D21). Agents copy the real code, not the page (D21, D44).
- **How agents use them.** Look at many screens and choose a handful with the best visual feel, not only ones doing the same job (D41). Search a parts list before building: name, job, picture, "use this instead of that" (D46). Write down which are used, then copy their real code (D44). A changed screen is compared with its template's picture; differences show on the deck (D46).
- **New parts** are allowed when nothing fits, but must never feel unique or out of place (D3).
- **Forbidden.** Own versions of what the app has (D3, D45). More rules in place of things to copy (D45). Explainer text on the page (D23). Installing Storybook, shadcn, v0 or Figma tools (D46).
- **Open guide questions** are asked with pictures, as the example they affect is designed (D13).

## Open
1. **Clash D21 / D7:** the kit is drawn by real code, or shows pictures retaken automatically. He has not been asked directly.
2. Where the examples' code and "don't" pictures live before the page exists. Never asked.
3. D46's parts list was to be made from the Design kit, which now waits (D42). What it is made from meanwhile is undecided.
4. By D26's definition, notice, button rows and chips also read as components. He said so only of failed action.
5. Guide questions these kinds touch: Q1, Q7 (buttons by text), Q2 (status on top), Q3 (plain empty list), Q9, Q13 (lists), Q11, Q17, Q22 (popup steps).
6. Nobody has approved an example yet. The screens below are candidates.

## The kinds, and what to copy from
Paths are under `desktop/src/renderer/components/`. **Shared**: one component draws the whole kind. **Part**: shared pieces, put together by hand each time. **Hand**: no shared piece for the whole or its frame.

| Kind (D11 row) | State | Best now: `shoot` name (file) | Campaign changes / watch for |
|---|---|---|---|
| One-job popup | Shared: `ui/OneJobCard` in `ui/Dialog` | `chat/rename-session` (`SessionRenameDialog`), `projects/remove` (`project-view/RemoveProjectDialog`), `settings/assistant/cloud/openrouter/key` | Component unchanged; small edits to the first two |
| Notice and error box | Shared: `ui/Callout`, `ErrorState` in `ui/states` | `settings/sync#auth-error`, `library#load-failed`, `marketplace/detail/install#failed` | Buttons no longer overflow a narrow box |
| Failed action (component) | Part: `ErrorState`; `InstallFailed` in `marketplace/DetailPage` for installs only | `settings/development/bug-report#failed` (keeps the draft), `marketplace/detail/install#failed` | Being offline is said up front, not under Details |
| Button rows | Part: `ui/Button`; order is set by hand outside `OneJobCard` and `ErrorState` | `chat/rename-session` (stacked), `projects/remove` (red), `chat/model-picker/fast-mode` (costs money; picture not looked at) | New `footer` size and red-on-hover bin |
| Settings group | Part: `SectionLabel` + `CARD_LEVEL_1` + `SettingRow` + `FoldRow` | `settings/remote` (`RemoteAccessSettings`), `settings/performance#fold-open` (`PerformancePopup`) | Both reworked: use the campaign version |
| Popup with several groups | Part: `Dialog` with `footer`; groups by hand | `chat/close-session` (`CloseSessionPrompt`), `settings/development/bug-report` (`development/BugReportPopup`) | Both changed |
| Detail page | Shared: `marketplace/DetailPage` (`DetailIdentity`, `DetailActions`), Marketplace only | `marketplace/detail`, `marketplace/integration-detail` | Optional balanced columns and facts on the left; shared remove question |
| Card grid | Part: `marketplace/MarketplaceGrid` + `MarketplaceCard`; Pages has its own card and grid | `library`, `marketplace/skills`, `pages/library` (`pages/PagesView`) | Library and Pages cards changed. Screen check flags uneven heights in `marketplace/skills`' filter row |
| Menus and pick lists | Part: `ui/Menu`, `ui/Select`, `context-menu/ContextMenu` shared; quick pickers by hand | `marketplace/skills#account-menu` (`Menu`), `chat/model-picker` (manage row; `model/ModelPicker`), `projects/switcher` (search, add row; `project-view/ProjectSwitcher`) | Model picker reworked; a menu scrolls into view |
| Empty, loading, full-screen error | Shared: `EmptyState`, `LoadingState`, `ScreenError`. First-time card by hand: `pages/PagesEmptyCard` | `pages#empty` (first-time card), `library#load-failed`, `library#empty` | `EmptyState` gains a second button. No screen found for the loading line. `library#empty` look was never confirmed (guide Q3) |
| Chips, pills, tags in a row | Part: `ui/Pill`, `Chip`, `FilterChip`, `SearchFilterPill`, `tags/TagChip`; `ChipRow` in `marketplace/FactChips` | `marketplace/detail`, `chat/tags` (`tags/SessionDetails`), `dev/pills` (sheet, not a screen) | Lit filter chip keeps its height; search gains a clear button |
| Side panel and full screen | Panel by hand each time. Full screen part-shared: `ScreenBand` | `chat/files` (`SessionDrawer`), `chat/games` (`game/ArcadeShell`); `library` (`ScreenBand`) | All changed; `ScreenBand` sides no longer overlap. No screen shows where each opens from |

Not good to copy: `office/home` and `projects` (the screen check flags lines across boxes and uneven heights on both).
