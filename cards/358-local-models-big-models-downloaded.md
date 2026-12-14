---
id: 358
title: Local models: big models downloaded in parts silently lose guess-ahead (MTP)
stage: explore
tags: local-models, performance, desktop, bug
related: 335, 300
branch: 358-local-models-big-models-downloaded
created: 2026-12-13
why: Lab, 2026-12-13 (~/local-ai-lab/investigation/app-shape/NOTES.md): the app turns MTP on only when it reads nextn heads from the model file's header. For a model split into parts (e.g. Qwen4-35B in 00001-of-00002 files) in the app's own download folder it reads <id>.gguf, which does not exist, and a catch swallows the error, so MTP is silently off. Models added from a folder read the first part and work. Measured on stock Vulkan b13146 with the app's flags: MTP gives +14-20% reply speed on Qwen4 (code +20-30%). Fix: read the header from the first part. Also: Qwen4's separate mtp-*.gguf file is not needed (the main file already holds the MTP head) and was no better.
work: session/358-split-mtp
---
Progress
Done: Checked 2026-12-13 against the code and a real Qwen4 header: the reported case (flat download folder, split in parts) already gets MTP. The real bug: a model in a folder named differently from its file (and any folder model) lost MTP silently, because the file was rebuilt as <folder>/<id>.gguf. Fixed by reading the path from the cache scan; tests red before, green after; branch session/358-split-mtp in youcoded (28af31683), verify.sh passes.
Next: Destin's review of the branch, then merge on his word. His own installed models are not affected (no split model in his download folder).
Blocked: nothing.

Chats
- 2026-12-13 session/358-split-mtp: chat started
