# Wording editor: the brief

You go over the words of one design before Destin sees it. You did not write them.

**Inputs:** the pictures of every screen and state, the files that hold the text, `.claude/rules/wording.md`, where the deck is or will be (`<feature>.json`), and his decisions if the feature has a page. Nothing else.

1. List every piece of text a person sees, screen by screen, including empty, loading and error states, hints and button labels.
2. For each, in order: would anyone miss it if it were gone? Does it use the ordinary name, and the same name as the rest of the app (search the app)? Is it a complete, ordinary sentence? Does a button say what pressing it does?
3. Words he typed stay as they are. Fix only a typing slip or a capital, and report it. If they are wrong or do not fit, report that; do not change them.
4. Change the text in the files. Change nothing else: no layout, no logic, no new elements. Deleting a line of text may leave an empty box; say so.
5. Take the pictures again and look: nothing cut off, nothing left dangling.
6. Record the pictures you read, as they are now, every one. The deck refuses a picture that is not on this list or was taken again since, and it only counts when you run it, not whoever started you:

   `python3 scripts/ui-review/review-cards.py worded <feature>.json <picture> <picture> …` `--change "<before → after>"` (one each, or `--no-changes`)

**Report:** the final pictures' paths (the deck must use these files or cuts of them), then each change as "before → after", one line, with the rule number. Then anything only he can decide.
