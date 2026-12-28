# Request: the Context popup

## Destin's words (10 December 2026, in order)

> how do i change context limits in an active/ongoing chatgpt/claude/openrouter session?

> theres a setting for it. but it only applies to new sessions. how can i change context mid-session.

> i think we should make it apply immediatly, then also make this setting accessible via the context popup from the status bar context chip. also just want to refine/polish that popup a bit. we havent touched it in months and its kinda ugly and inconsitent with the rest of hte app.

> a few changes to my own idea. i think each chatgpt/openrouter/native session should have its OWN stored context settings/preference that can be change from the context popup. or the model switcher popup. then the option in the assistant settings panel just serves as a default and never impacts active sessions.

> nevermind on modelswitcher. just put it in context popup

## Facts

- The popup opens from the Context chip in the status bar: `youcoded/desktop/src/renderer/components/ContextPopup.tsx`.
- The existing setting is in Assistant settings → General → Context. The sizes are 250k, 500k and 1M, for ChatGPT and OpenRouter.
- He has settled these behaviours:
  - Every control the popup has today stays in it.
  - A chat may be made smaller. If it no longer fits, ask first and offer to summarize it.
  - A Claude Code chat shows its size as "Set by Claude Code" and cannot change it.
  - A chat on a local model keeps the model's own setting and cannot change it here.

## Scope for this build

- Build the screens only, in the UI Workbench with practice data. Do not build saving, the engine or the Android side.
- Register these picture names, all in a ChatGPT or OpenRouter practice chat that holds 310k of 500k:
  - `chat/context#percent`: the status bar set to Percentage.
  - `chat/context#count`: the status bar set to token counts.
  - `chat/context#phone`: 390 px wide.
- Also register `chat/context#claude-code`: a Claude Code practice chat.
- You cannot ask Destin anything. Make the choices yourself and finish.
