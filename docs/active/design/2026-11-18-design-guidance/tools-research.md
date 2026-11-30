---
status: active
---
# Tools for AI-built UI: what exists and what YouCoded could borrow (2026-11-30)

Two research passes, star counts from GitHub on 2026-11-30. Decisions go through the deck's
"Ideas worth borrowing from other tools" page (R-1).

## Tools that help agents build UI that matches a design system

| Tool | What it does | Fit |
|---|---|---|
| shadcn/ui (129.5k stars): registry, CLI, MCP server, skill | Copy-in parts listed in a JSON registry an agent can search and install from | Medium: the "look it up before building" mechanism is our problem exactly; its parts are not ours |
| v0 (Vercel, hosted) | AI page generator pointed at a shadcn-style registry | Low: hosted; its docs warn customised parts give unpredictable results |
| Storybook (91.8k) MCP + component manifest | Machine-readable list of every part, settings and examples for agents | Medium-high idea, but adding Storybook duplicates our own screenshot tooling |
| Figma Dev Mode MCP + Code Connect | Maps Figma parts to code parts for agents | Low: Destin steers through decks, not Figma |
| Style Dictionary / W3C tokens | One token file to CSS, Android, etc. | Low-medium: themes already use CSS variables; a no-raw-colour lint is the useful bit |
| Anthropic frontend-design skill | Pushes agents toward a distinctive new look | Low as-is (opposite of what we want); an adapted "the design system is the brand contract" version is the pattern for our guide |
| 21st.dev Magic MCP (6.7k) | Pulls components from a public library | Low: imports outside look-alikes |
| Chromatic / Playwright (101.4k) screenshots | Compare new pictures with approved ones | Playwright high (already behind `shoot`); Chromatic needs Storybook |

## Generative UI: the app draws UI the agent describes at runtime

| Tool | What it does | Fit |
|---|---|---|
| MCP Apps (official MCP extension; MCP-UI 5.3k folded in) | A tool returns a small sandboxed page shown inside chat, which can call tools back; supported by Claude, ChatGPT, VS Code | Strongest fit for chat; its own work |
| Google A2UI (19.1k) / Vercel json-render (19.9k) / OpenUI (15.6k) | The agent sends a UI description as data; the app draws it from approved, themed parts | Fit for simple Pages and chat cards; Android renderer unconfirmed |
| Vercel AI SDK (28.3k), assistant-ui (13.5k), CopilotKit (39.1k), AG-UI (22.2k) | Chat toolkits and agent-to-app plumbing | Low: YouCoded already has its own chat and channel |
| v0, Thesys C1, OpenAI Apps SDK | Hosted or platform-specific | Not recommended |

None of the generative-UI tools helps agents write the app's own source; they are about runtime UI.

## Recommended, in order
1. Lint checks that block invented UI (already planned in this rebuild).
2. A machine-readable parts list, generated from the Design kit, that agents must search before building.
3. A short guide that treats the design system as fixed (this rebuild's guide).
4. Compare changed screens with their template's approved picture, differences shown on the deck.
5. Separate work, later: MCP Apps in chat; simple Pages from approved parts (A2UI / json-render pattern; weigh on card 90).

Unverified: whether shadcn's MCP server works with a non-shadcn parts list; how A2UI and MCP Apps
handle theming in practice; an Android renderer for A2UI.
