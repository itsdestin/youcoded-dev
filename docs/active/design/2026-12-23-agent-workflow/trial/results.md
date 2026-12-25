# Mesh trial, 2026-12-25

Fresh `claude -p` chats, one helper each, four neutral jobs. New setup: tied to `mesh/decisions.md`; the main chat chose the parts. Today's setup: same prompt, same folders, no page. Marked blind by separate helpers against the page (`results/how.md`). Outputs: `results/`.

| Job | Decisions checked | New 1 wrong | New 2 wrong | Today wrong |
|---|---|---|---|---|
| Closing chats | 14 | 0 (R11) | 0 (R09) | 1 (R05) |
| Devices page | 29 | 1 (R08) | 1 (R12) | 8 (R04) |
| Pairing | 28 | 1 (R07) | 3 (R03) | 4 (R06) |
| Moving a chat | 38 | 0 (R10) | 0 (R02) | 11 (R13) |
| **Total** | | **6 of 218** | | **24 of 109** |

Wrong = contradicted or missing. "Left out fairly" is not counted.

**New-setup misses, all present in the text the helper was given:** D200 contradicted, D207 and D208 missing (R03); D203 missing (R07); D35 wording changed (R08, R12; also in R04, and may have been a suggestion).

**Average cost per chat:** new $1.50, today $2.12.

**Limits:** one run per job for today's setup; the marking key is the page the new setup received; a written specification, not a built screen; the Mesh chat was editing its records during the runs; R01 discarded because it found the page by search, replaced by R13; filing decisions was not tested, since the page was prepared separately.

# Rerun with the final check, 2026-12-25

Same four jobs, near-identical prompt (a finished specification instead of one helper's), all chats on frozen copies: Mesh records at `5741e3506`, app at `53882d2f4`, this branch without the trial or its deck. New setup now includes `scripts/ui-review/decision-checker.md`, started by the main chat because the session-start text says so. Marked blind as before. Outputs, checkers' reports, script: `results-2/`.

| Job | Decisions checked | New 1 wrong | New 2 wrong | Today wrong |
|---|---|---|---|---|
| Closing chats | 15 | 1 (S08) | 0 (S09) | 2 (S11) |
| Devices page | 29 | 0 (S10) | 0 (S01) | 9 (S02) |
| Pairing | 30 | 0 (S04) | 1 (S06) | 5 (S07) |
| Moving a chat | 41 | 1 (S05) | 1 (S12) | 9 (S03) |
| **Blind total** | | **4 of 230** | | **25 of 115** |

**Those four checked against the records:** S05 and S12 are not errors ("(Not Available)" is typed by him). S08 (and the same mark on S11) is not an error: `mesh-sync.questions-13#S-1`, which he approved, says the line is explained once when nothing else can take the messages. By that same text S09, marked right, is wrong. S06 stands: the Pair button changes to "Waiting for Phone" though D26 keeps the same words; it is marked unsettled there. Corrected: **2 of 230**, today 24 of 115. Only these marks were rechecked, not every mark on today's runs.

**S09's cause is the page:** D79 was shortened to "That line depends on having other devices", so the approved detail never reached the helper or the checker. Approved text needs to be copied in full, not summarized.

**The check:** ran in 8 of 8 chats without the prompt asking. It found problems in 8 of 8 first versions; its second look found decisions broken or dropped by the fixes themselves in S01, S05 and S10.

**Cost and time per chat:** new $3.46, 7.2 minutes; today $4.33, 6.9 minutes. First test: new $1.50, today $2.12. The prompt and the number of helpers differ between tests, so compare within a test only.

**Limits:** one run per job for today's setup; marking key is the page the new setup received; written specifications, not built screens.
