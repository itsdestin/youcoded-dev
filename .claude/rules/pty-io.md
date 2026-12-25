---
paths:
  - "**/desktop/src/main/pty-worker.js"
  - "**/desktop/src/main/session-manager.ts"
  - "**/desktop/src/renderer/hooks/useSubmitConfirmation.ts"
  - "**/desktop/src/renderer/state/pty-input-gate.ts"
  - "**/desktop/src/renderer/state/prompt-input.ts"
  - "**/desktop/src/shared/ink-select-parser.ts"
  - "**/desktop/src/renderer/components/outgoing-message.ts"
  - "**/desktop/test-conpty/**"
  - "**/desktop/src/renderer/components/TerminalView.tsx"
  - "**/desktop/src/renderer/hooks/terminal-*.ts"
  - "**/desktop/src/renderer/state/ink-menu-driver.ts"
  - "**/desktop/src/renderer/state/plan-menu-driver.ts"
  - "**/desktop/src/renderer/parser/plan-menu-parser.ts"
  - "**/desktop/src/renderer/parser/kept-card-binding.ts"
  - "**/desktop/src/main/menu-answer-lock.ts"
  - "**/desktop/src/renderer/state/submit-outgoing.ts"
  - "**/desktop/src/main/claude-queue-*.ts"
  - "**/desktop/src/shared/terminal-widths.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/pty-worker.js
  - path: youcoded/desktop/src/main/session-manager.ts
    contains: "prepareRunInTerminal"
  - test: youcoded/desktop/test-engine/probe-shell-command.mjs
  - path: youcoded/desktop/src/renderer/state/pty-input-gate.ts
    contains: "canRetrySubmit"
  - path: youcoded/desktop/src/renderer/components/TerminalView.tsx
    contains: "disableStdin"
  - test: youcoded/desktop/test-conpty/README.md
  - test: youcoded/desktop/test-conpty/cc-snapshot.mjs
  - test: youcoded/desktop/test-conpty/test-worker-submit.mjs
  - path: youcoded/desktop/src/renderer/state/prompt-input.ts
    contains: "PROMPT_SUBMIT_DELAY_MS"
  - test: youcoded/desktop/tests/terminal-questions-become-buttons.test.tsx
  - test: youcoded/desktop/tests/startup-dialogs.test.ts
  - test: youcoded/desktop/tests/plan-menu-driver.test.ts
  - test: youcoded/desktop/tests/menu-answer-lock.test.ts
  - test: youcoded/desktop/tests/terminal-output-flow.test.ts
  - test: youcoded/desktop/tests/terminal-feeder.test.ts
  - test: youcoded/desktop/tests/terminal-window-braking.test.ts
  - test: youcoded/desktop/tests/terminal-pane.test.tsx
  - path: youcoded/desktop/src/main/menu-answer-lock.ts
    contains: "MENU_ANSWER_LEASE_MS"
---
# PTY I/O: submit, menus, flow control, ESC, launch env

Depth: `youcoded/docs/pty-io.md`, `youcoded/desktop/test-conpty/README.md`. Constants depend on the Claude Code version: re-run `test-conpty/cc-snapshot.mjs` on each bump. Android runs the same `pty-worker.js`.

## "Run in terminal" (the `'shell'` provider)
- The command is typed onto the prompt, never run: `prepareRunInTerminal` refuses every character that would submit the line. Guard: `test-engine/probe-shell-command.mjs`.

## Submit protocol (`pty-worker.js`, case `'input'`; guard `test-conpty/test-worker-submit.mjs`)
- A `\r` inside a 64-byte-or-larger write is taken as pasted text. With `\r` and at most 56 bytes, write atomically; longer, chunk the body and send `\r` alone once the body tail echoes back.
- No echo means a live menu has focus: suppress the `\r` and let `useSubmitConfirmation` retry. Never add a blind fallback CR, a timed enter-split, larger atomic writes or bracketed paste (ConPTY mangles it).
- Chat sends go queue-first (`state/submit-outgoing.ts`, `main/claude-queue-transport.ts`); direct PTY send is only the fallback, and the retry `\r` is skipped for both.
- The optimistic bubble and the PTY send derive from ONE sanitized string (`outgoing-message.ts`; newlines and tabs become spaces), or bubbles stay `pending` forever.

## Never write while a card or menu is pending
- Claude Code's menu is LIVE in the PTY under a hook permission card: a bare `\r` answers it. Every automated writer consults `hasPendingInteraction`/`canRetrySubmit` (main: `HookRelay.hasPendingPermission`). Unreported pop-ups block too (`sendBlock`, `shared/cc-input-focus.ts`; drift: `test-conpty/check-popup-drift.mjs`). Only deliberate menu drivers bypass.
- `useSubmitConfirmation` sends a bare `\r` only after 8 s pending AND `canRetrySubmit()`. `attentionState==='ok'` or `!isThinking` alone is not idle.
- A numbered menu is answered by typing the DIGIT, never arrows plus `\r` in one write (CC drops the arrows and confirms the highlighted row). Guard: `terminal-questions-become-buttons.test.tsx`.
- Unnumbered menus go only through `state/ink-menu-driver.ts` (one confirmed arrow per write, Enter alone, under the one-device lease in `main/menu-answer-lock.ts`). Guards: `startup-dialogs.test.ts`, `menu-answer-lock.test.ts`, `plan-menu-driver.test.ts`.

## Output flow control
- Never forward PTY output without the brake: the terminal silently discards input past ~50 M pending characters.
- Only a desktop terminal that can answer acks. Phones, remote browsers and buddy windows never do, and the phone door refuses `session:terminal-ack`/`-repaint`, so a slow phone cannot stall the desktop. With no consumer, credit is released and output is buffered.
- Never hold a paused PTY through the child's exit: node-pty drops unread bytes.
- Never slice a PTY stream at a chunk boundary (cut with `shared/pty-trim.ts`), never drop output to a hidden terminal (delay it), and keep layout work out of xterm's scroll event.
- The repaint nudge has one owner, the worker (`bounce`); the renderer only asks, and never resizes the PTY itself.
- Guards: `terminal-output-flow.test.ts`, `terminal-window-braking.test.ts` (pins the real `SessionManager` surface), `terminal-feeder.test.ts`, `pty-trim.test.ts`, `terminal-pane.test.tsx`.

## ESC and resize
- ESC goes through the `useEscClose` stack, which `preventDefault`s; App reads `defaultPrevented` before forwarding `\x1b`. Never add another ESC listener. Chat interrupt is that single byte, never paste-split.
- `[Request interrupted by user]` must stay a `user-interrupt` event that ends the turn.
- `TerminalView.fitAndSync` skips unchanged cols/rows: ConPTY re-emits its buffer on every resize.

## Launch environment (`main/inherited-session-env.ts`)
- A spawned `claude` must not inherit `CLAUDECODE`/`CLAUDE_CODE_*`: it thinks it is nested, writes no transcript, and chat view stays empty. Every new start site calls `withoutInheritedSession()`.
