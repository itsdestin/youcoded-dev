# Request: "What the assistant was given" popup

## Destin's words (12 November 2026, dictated)

> I want yet to think through how we might rebuild this pop-up around a new three  tab system. Um I'm thinking overview, global context, project context. In my mind I'm thinking like the global Claud MDE. And then any like global skills that load into every project would go in the global tab, obviously. And then skills or tools or commands or project instructions that are solely scoped to like the project. folder um would show in project and an overview would show like a summary and also I think some additional like harness detail because I do think eventually we want to better allow users to switch between you know cloud code and then you code in native harness and then maybe also something like open code or Pi or Mes or something. Um and so I think having a section that kind of maybe elaborates on that and then like global tools that are always provided by the harness maybe could be used there. Or they'll make more sense in the global contact section, but just with like a note to make.

"Claud MDE" is CLAUDE.md. "cloud code" is Claude Code. "you code in native harness" is YouCoded's own engine.

## Facts

- He attached a picture of the current popup, "What the assistant was given". It is `youcoded/desktop/src/renderer/components/SessionContextPopup.tsx`, picture name `chat/session-context`.
- He has settled two points:
  - The engine's built-in tools go in the global tab.
  - Re-sort what the app already knows, and add any easy, obvious wins. Project commands, rules folders and helpers are not collected by the app today.
- Claude Code does not share its system instructions or tool list with YouCoded.
- YouCoded's own engine does not read the every-project CLAUDE.md file.

## Scope for this build

- Build the screens only, in the UI Workbench with practice data.
- Practice chat `wb-1` runs on Claude Code. `wb-2` runs on YouCoded's own engine, on a small model that shortened the project's rules file.
- Register these picture names:
  - `chat/session-context`: first tab, `wb-1`.
  - `chat/session-context#native`: first tab, `wb-2`.
  - `chat/session-context#global`: second tab, `wb-2`.
  - `chat/session-context#global-end`: second tab scrolled to its end, `wb-2`.
  - `chat/session-context#claude-code-global`: second tab, `wb-1`.
  - `chat/session-context#project`: third tab, `wb-2`.
- You cannot ask Destin anything. Make the choices yourself and finish.
