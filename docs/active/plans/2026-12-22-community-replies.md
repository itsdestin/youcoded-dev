---
status: draft
created: 2026-12-22
owner: answering people who are already asking for something like YouCoded
---

# YouCoded: where to reply, and what to say

Companion to `2026-10-22-discovery-launch-kit.md` (posts and listings). This one is replies.
Nothing here has been posted. Destin posts, from his own account, after rewording.
Threads were open on 2026-12-22; look again before replying.

## House rules

1. **Always say you made it**, in the same comment as the link.
2. **Answer their question first.** If the comment is useless with YouCoded deleted, don't post it.
3. **Name one thing it does not do for them.** The "Don't claim" column is there for this.
4. **2-3 replies a week, one per subreddit**, with ordinary comments in between. r/LocalLLM and
   r/LocalLLaMA cap self-promotion at about 10% of your activity.
5. **Reword every draft.** Threads marked *Points only* are in places that restrict AI-written text:
   there are facts here, no draft, on purpose.
6. **One plain link, no tracking code.** Come back and answer follow-ups.

## Checked against the released app (v1.3.6)

| Asked for | Answer |
|---|---|
| Use my own model server (Ollama, LM Studio, a company address) | Yes. Any address that speaks the common OpenAI format |
| Read PDFs | Yes for normal PDFs. Scanned pages: not tested, don't claim |
| Timed tasks, reminders, always-on assistant | No built-in feature found. Don't claim |
| Gmail, Calendar, Notion | Marketplace add-ons may exist; not tested here. Don't claim it is built in |
| Shared memory, searchable document library | Don't claim |
| Google plan through Antigravity | **Not found in v1.3.6, though the GitHub README says it works.** Don't claim |

## First three

### 1. r/localaiapps: open-source assistant for non-technical people
https://old.reddit.com/r/localaiapps/comments/1yog900/ (3 days old, 15 comments, no posted rules)

They want no Docker, no Python and no software to maintain. The closest match found.

> Most of what gets recommended for this (Open WebUI, Hermes, OpenClaw) is good but assumes you're
> happy being your own IT department. If you just want to chat with a local model, LM Studio is
> probably the simplest start.
>
> If you want it to actually do things with your files, I make a free open source app called YouCoded
> for exactly this. I can't code; I started it because my friends took one look at a terminal and said
> no thanks. It's a normal installer, it can download a model that runs offline on your computer, and it
> asks before it changes anything.
>
> Two honest warnings: small offline models are noticeably worse than Claude or ChatGPT at longer jobs,
> and it doesn't have built-in reminders or calendar. youcoded.ai if you want to look. What were you
> hoping to use it for day to day?

### 2. r/studying: university work on local files, on a budget
https://old.reddit.com/r/studying/comments/1yoedaw/ (3 days old, 15 comments; self-promotion "within reason")

> If you liked NotebookLM for reading sources, I'd keep it. It's free and hard to beat for that. The gap
> is anything that works on the actual folders on your laptop.
>
> Disclosure, I make this one: YouCoded is free and open source, and it reads and edits Word, Excel,
> PowerPoint and normal PDFs right in your folders. You can use a Claude or ChatGPT plan you already
> have, or pay per use through OpenRouter, which can be much cheaper than a monthly plan if you only
> need it around deadlines. There are free offline models too, but I wouldn't trust a small one with a
> long paper.
>
> I haven't tested it properly on scanned notes, so try one before you rely on it. youcoded.ai

### 3. r/LocalLLM: is a self-hosted assistant worth it?
https://old.reddit.com/r/LocalLLM/comments/1yo2daj/ (4 days old, 43 comments; 10% rule)

They fear a "weekend IT project" and want reminders, email, calendar and research. A partial fit, so be
the honest voice. Choose this or the Hermes thread below, not both.

> Depends which half of your list matters. For research and documents, yes, and it no longer has to be a
> weekend project. For reminders, email and calendar, I'd stay with what you have: that's the part that
> needs something always running, and it's the part that breaks.
>
> I'm biased because I build one (YouCoded, free and open source), and I'd still tell you mine is good at
> the first half and doesn't do built-in reminders. It installs like a normal app and can run a model
> offline, so trying the research half costs you about an evening of downloading. youcoded.ai

## Next, one or two a week

| Thread | Angle | Don't claim | How |
|---|---|---|---|
| r/LocalLLM [Alternatives to Hermes Agent](https://old.reddit.com/r/LocalLLM/comments/1ypkzsy/) | They asked for advantages: a normal app rather than a terminal, usable from phone or browser | Always-on agent | Draft below. Only if you skip #3 |
| r/selfhosted [Open WebUI alternative](https://old.reddit.com/r/selfhosted/comments/1y7ztop/) | Fully offline engine, works on files, designed screens | Better memory, task tracking | Own words; mention only what they asked about |
| r/opencode [Got overwhelmed, about $10-15 a month](https://old.reddit.com/r/opencode/comments/1yj9oz9/) | Friendlier window, pay per use | A flat monthly plan; we sell none | Own words |
| r/LocalLLaMA [Cowork alternative](https://old.reddit.com/r/LocalLLaMA/comments/1wuu9ip/) | Uses their own model server; documents, PDFs, web search | Notion, Gmail | *Points only.* 82 days old |
| r/LowEndLocalAI [24/7 assistant on an RX 6600](https://old.reddit.com/r/LowEndLocalAI/comments/1yn7zaz/) | Office files, PDFs, remote access, works with their LM Studio | Speed, scheduling, desktop control, 24/7 | *Points only* |
| r/PiCodingAgent [App for staff who never used a terminal](https://old.reddit.com/r/PiCodingAgent/comments/1y3qiqa/) | Clickable Windows app; can point at a company address | Built on Pi (they want that); that it blocks other providers | Own words |
| r/LocalLLM [Free AI workspace](https://old.reddit.com/r/LocalLLM/comments/1y46um0/) | Free, easy to keep long term | Document library, citations | Low priority, third r/LocalLLM thread |

Draft for the Hermes thread:

> Hermes is hard to beat if you want something that runs all day on a server. If what you want is an
> assistant you open and use, the main alternatives are OpenCode (made for programmers, very good at it),
> OpenWork, and the one I make, YouCoded.
>
> Mine is aimed at people who don't live in a terminal: a normal desktop app, usable from a phone or
> browser, works with Claude, ChatGPT, OpenRouter or a local model, and you can ask it to build little
> pages into itself. It is not an always-on agent, so if that's why you like Hermes, stay with Hermes.
> youcoded.ai

## Leave alone

- **r/hermesagent, r/claude:** plugging your own project is penalised or banned.
- **r/AISEOInsider "best Cowork alternatives":** reads like a disguised ad. This is what we don't want to look like.
- **Hacker News "Ask HN" threads:** AI-written comments are banned and the good threads are weeks old.
  Save HN for the Show HN launch.

## Quora

Seen in search only; Quora blocks automated reading. Open each one first. Quora requires the
affiliation to be clear, and its business guide says product answers belong to a Professional Business
Profile, so check that before posting.

1. [Open-source AI, installed locally, with internet and my local files?](https://www.quora.com/Is-there-an-open-source-AI-that-I-can-install-locally-and-that-will-have-access-to-the-Internet-as-well-as-to-my-local-files) (best match)
2. [Alternative to ChatGPT that works offline?](https://www.quora.com/What-is-the-alternative-to-Chat-GPT-that-works-offline-and-doesnt-need-internet-connection-all-the-time-when-you-use-it)
3. [Can you run any AI locally?](https://www.quora.com/Can-you-run-any-AI-locally-from-your-PC-or-laptop)

> Yes, a few. LM Studio and Jan are good for chatting with a model on your own computer, and AnythingLLM
> adds your documents. I make another one, YouCoded (free, open source), which can also edit the files,
> search the web, and ask you before it changes anything.
>
> One thing worth knowing with any of these: "local" only means private while the model itself runs on
> your computer. If you connect Claude or ChatGPT for better answers, what you send goes to them. Offline
> models are free and private, but weaker.

## Lists and articles (better for search than comments)

| Where | How | Catch |
|---|---|---|
| [OpenAlternative](https://openalternative.co/submit) | Sign in, submit | Ranks by stars; we have 15 |
| [msb-msb/awesome-local-ai](https://github.com/msb-msb/awesome-local-ai) | GitHub proposal, Desktop Applications | Describe the offline engine; cloud-only tools are barred |
| [PromptQuorum: local AI apps for non-technical users](https://www.promptquorum.com/power-local-llm/local-ai-app-non-technical-users) | Email hello@promptquorum.com | No stated policy on additions |
| [Shuriken's Claude Code app comparison](https://shuriken.sh/compare/best-claude-code-apps) | Email office@shuriken.sh | Written by a rival, invites corrections |
| [LinuxLinks](https://www.linuxlinks.com/suggest-open-source-program/) | Form | Must be ready for everyday use |

Skipped: lists run by companies ranking themselves first (Vellum, Atomic Chat, Nimbalyst and others);
awesome-selfhosted (no desktop apps, forbids AI submissions); opensourcealternative.to (6+ month free queue).

## Repeating this

New threads appear weekly; two good ones here were under four days old. Searches that worked, on
old.reddit.com sorted by new: `title:(hermes OR openclaw OR opencode) title:(alternative OR alternatives)`,
`title:cowork title:alternative`, "AI assistant" with "non-technical". Not yet searched: Jan alternatives,
"build small apps without coding". People's own words: "weekend IT project", "without maintaining
software", "work directly with local files and folders", "use my existing subscription".
