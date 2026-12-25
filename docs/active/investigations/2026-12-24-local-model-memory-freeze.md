---
status: active
date: 2026-12-24
type: investigation
topic: loading a local model can use up all memory, freeze the computer and close the app; what the code does today and what each operating system offers
tags: [local-models, memory, oom, engine, windows, macos, linux]
card: 389
---

# Local models can freeze the computer (2026-12-24)

**Destin's rule:** "loading a local model should never be able to entirely freeze my pc, even if the model turns out to be too big or it would take too much memory", on Windows, Mac and Linux. This replaces his earlier answer "warn, and let him choose" (#226). Same class of failure as `2026-08-16-dual-model-oom-desktop-crash.md`.

## Timeline (test copy, 121 GiB (130 GB) shared-memory laptop)

- About 55 GB in use by other programs. Qwen3.5-9B loaded, then Qwen4-35B Q6 picked at 18:40; both stayed loaded, about 79 GB of address space together.
- 18:42:58 the external models drive disconnected (PCIe link down). Its cause, and whether it added to the stall, are unknown.
- Replies fell from 48 to 0.1 tokens a second. 18:50:00 the desktop asked to suspend and 18:50:04 the lid was opened (effect on the timing unknown). 18:50:06 the kernel killed `llama-server`; about 10 s later systemd closed the whole test app. The desktop panel restarted at about 18:50:17 (cause inferred).
- No benchmark was running on the graphics chip; two were waiting for the lock.
- The engine was our own llama.cpp build (#338). Its memory use has NOT been compared with the standard b13146 build: do that.
- At 17:18, with no model loaded, the engine's own device list said 115,089 MiB (112 GiB) free while the system had about 57 GiB available. Free memory at the moment the Q6 model was picked was not recorded.

Labels: **V** verified, **D** documented, **I** inferred. Line numbers are `origin/master` 97d25397f.

**Corrections from an independent check; these win over Part 1 and Part 2 below:**

- An out-of-memory load CAN be retried: `engine/mtp-fallback.ts` retries any failed load once without guess-ahead when the model had it on, whatever the failure (`engine-manager.ts:1076`, V).
- One gate at `loadModel` plus the local `fetchImpl` misses `probeModelLoad`, the test load after a backend switch, which calls `supervisor.trackedFetch` directly (`engine-manager.ts:1420`, V).
- llama.cpp line numbers are from branch `strix-halo-vulkan` @ b8d25ff50 of the fork (upstream b13569 + 20), not the pinned b13146. On b13146 the ignored fit result and the `--models-memory-margin` limits also hold; its lines differ.
- "Probably no warning" rests on an estimate of about 55 GiB free against a 53.1 GiB need. It is close enough to have gone either way.

# Part 1: what the app does

**Verdict: nothing in the main process stops a load.** All code facts are from `origin/master` at 97d25397f; paths are under `youcoded/desktop/src/main/` unless noted. **V** = verified, **I** = inferred. Nothing was edited, no model was run, and the live app wasn't touched.

## 1. Load paths
**Checked (V):** only the new-chat forms (new session, welcome, buddy). `renderer/components/RuntimeBinding.tsx:206-236` asks `models:memory-check` and disables Create on "too-large". `ipc/models.ts:28-38` never enforces it.

**No check at all (V unless marked):**
- Sending a message: the router auto-loads (`providers/provider-registry.ts:285`).
- Create or resume, which warms the model (`ipc-handlers.ts:572`). Resume has no check.
- Mid-chat switch (`ipc/native.ts:216` → `local-model-pushes.ts:54-65`).
- "Reload model" (`ipc/models.ts:32`, also answers remote/phone, I), and clicking back into a chat whose model slept (`renderer/hooks/use-return-warm.ts`).
- Specialists set to a different local model (`harness/specialists/delegated-models.ts:85+`), loading a second model (I).
- Background reads and helper/compaction requests (`harness-session.ts:1120`, `:991`).
- The retry without guess-ahead (`engine-manager.ts:966`) and the backend-switch test load (`:1355`).
- After a context, settings or engine-restart change, the next send reloads at the new size. Context has a floor (1024) but no ceiling (`engine-manager.ts:501`).
- "Keep loaded" never sleeps and blocks the 25-minute engine stop (`engine-supervisor.ts:826`).

I found no separate title-model call (I).

## 2. The incident
I ran the real `checkMemoryForLoad` with the cached file headers and published file sizes.

| | GB |
|---|---|
| 35B Q6 weights | 52.2 |
| Its vision file | 0.9 |
| Its conversation memory (KV) | 3.3 |
| Headroom | 0.5 |
| **Counted need** | **57.0** (53.1 GiB) |
| 9B already resident (weights, vision, KV) | 15.1 |

- **It could not have blocked (V).** On shared memory, "too-large" means need > total RAM (`fit-estimator.ts:283-296`). Already-loaded models don't enter that ceiling.
- **"tight" (dismissible) only if free memory < 53.1 GiB; otherwise silent "ok" (V, ran).** Free memory then was not recorded; an estimate of about 55 GiB suggests **no warning** (I). Whether a check ran at all depends on where it was picked.
- **4 slots:** handled correctly. The log confirms 4 slots sharing one KV (V).
- **Not counted (V: no term in the code):**
  - Guess-ahead (MTP) draft context.
  - Compute buffers for the main model, vision and draft, beyond the flat 512 MiB.
  - The engine's prompt cache in ordinary RAM (default up to 8 GiB; we don't set `--cache-ram`).
  - Per-slot checkpoints (default 32).
  - GPU-layer and extra-flag settings.
- These may explain 72 GB counted vs about 79 observed (I).
- **Gap (V):** the check runs when the model is selected in the form, not at load. There is no lock, so two loads can both pass.
- **"unload an older model to make room" is not implemented (V).** The only eviction is `--models-max 2` on a third model (`engine-supervisor.ts:151`).
- `--models-memory-margin` is unset. It measures device memory, so on this chip it would likely miss other programs (I).

## 3. When memory runs low
- **Nothing watches, kills or unloads on pressure (V).** The poll (10 s idle, 0.4 s loading) only reads state.
- The only unload is a polite request to the router (`engine-supervisor.ts:1204`), which may not answer while the machine thrashes (I).
- zram (compressed swap held in RAM, 121 GB) lets the machine thrash for minutes before the kernel acts (I; the OOM report shows 66 GB of RAM holding swap).
- **A failed load** recognised as out-of-memory is not retried (`load-failure.ts`, V). A killed child with no error line becomes "unknown", also not retried (I).
- **A model dying mid-reply** likely counts as "temporary": up to 6 retries over about 60 s, each reloading the same model (`provider-failure.ts:33`, `harness-session.ts:2292`) (I; test this).
- The 3-strike stop counts only **router** crashes, not model-process deaths (V, `onExit` `:750`).

## 4. Who gets hurt
- The engine is a plain child: same process group and systemd scope, no priority, OOM score or Windows job set (V, `:520`).
- **YouCoded dies with it on Linux.** App scopes have `OOMPolicy=stop` (V). The journal shows the kernel killed `llama-server`, then systemd force-killed the whole test app 10 s later (V).
- **The window can be picked first (I).** Children inherit score 200 and app windows have 300. That 100 points is worth about 24 GiB here, and GPU memory isn't charged to the engine. From the kernel formula, a window would outrank this model.
- The incident's score of 1000 came from the test launch, not our code (I).

## 5. Where to build
- **One gate:** `EngineManager` `loadModel`, plus the local `fetchImpl` (`engine-manager.ts:1208`), which catches auto-loads. Alternative: turn router auto-load off (`--no-models-autoload`) and load only explicitly.
- **Watchdog:** in `EngineSupervisor`. Reuse `availableMemoryBytes`, and `findModelChildRss` to get the child's process ID (Linux only) for a direct kill. Linux also offers a per-engine scope with `MemoryMax`, but GPU memory may not count against it (I; test).
- **Unload idle first:** `inFlightFor`, `unloadModel`, `waitUntilReleased`, respecting `keepLoaded`.
- **Smaller context:** `kvCacheBytes`, `contextLengthFor`, and per-model preset `ctx-size`. It barely helps here: the KV is only 3 of 57 GB.
- **Tests:** `fit-estimator`, `engine-supervisor`, `engine-manager`, `load-failure`, `memory-warning-dismissal`.
- **Overlaps:**
  - Card #389 is this work (no progress yet).
  - #286: per-chat limits, same scope problem.
  - #388: settings UI, which can raise memory use.
  - #359: CUDA and memory headroom.
  - #262: measurements.
  - #226: holds your earlier answer, "warn, and let him choose". The new goal changes that, so confirm it with him.
  - `docs/active/investigations/2026-08-16-dual-model-oom-desktop-crash.md`: the same crash before.

## 6. Platforms
- **Free memory:** Linux `MemAvailable`; Mac free + inactive + purgeable; Windows `os.freemem()`.
- **Shared-memory chips:** flagged only on Apple Silicon (assumed 70% of RAM) and AMD Linux. **Windows integrated chips are never flagged** (V), so their estimate may be wrong (I).
- **Loading-bar byte readings** are Linux only.
- **Untested:** I found no tests of real memory pressure, the OOM kill, or a child dying mid-reply (I, from test names and searches). Windows and Mac were not run.

## User-facing copy (exact; `{…}` = filled in)
**New-chat warning**
- "This model is too large for this computer"
- "This model may not fit in available memory"
- "Warn me about this model"
- "Off skips this next time."
- "{n} GB model + {n} GB vision file + {up to }{n} GB for {k}k context, with {n} GB already loaded."

**Built but not shown there**
- "That is more than this computer can give it, even with nothing else running. It would fail to load or run extremely slowly. "
- "A smaller model, or a more compressed version of this one (a lower "quant"), also works."
- "That is more than the {n} GB this computer has free right now. YouCoded will unload an older model to make room, and if it still does not fit your computer falls back to slower disk-backed memory. You can continue. "
- "Lower this model's context length in its Settings to shrink this."

**Fit labels and explanations**
- "Too large for this machine"
- "Runs fast — fits on your GPU"
- "Should run well on this machine"
- "Runs, but splits across your GPU and memory"
- "Will be tight — close other apps first"
- "Will be tight — lower its context length"
- "The model itself fits, but its memory for a {k}k conversation does not."
- "{It needs X GB}, more than the {n} GB this computer can give it."
- "{It needs X GB} and the graphics chip has {n} GB to give it, so it runs entirely there."
- "{It needs X GB} and this computer has {n} GB of memory for it."
- "{It needs X GB}, more than the graphics chip's {n} GB, so the rest runs on the main processor, which is slower."
- "{It needs X GB} and only {n} GB is free right now. Closing other apps frees more."
- "{It needs X GB}, more than the {n} GB {holder} can give it right now."
- "{It needs X GB}, close to all of the {n} GB {holder} can give it."

**Loading strip**
- "Loading"
- "Preparing"
- "· finishing up · {n}s"
- "Weights are loaded — allocating memory and warming up the model"
- "Model unloaded to save memory."
- "Reload model"

**Chat errors**
- "There isn't enough memory to load this model."
- "The model couldn't be loaded."
- "The local engine wasn't ready. The app tried again."
- "Couldn't reach The local model. Check your internet connection. The app tried again for about a minute." (misleading for a local model)
- "The local model had a problem on its side. The app tried again for about a minute."
- "The local model didn't finish answering. The app tried again for about a minute."
- "Can't reach The local model — trying again in {n}s…"
- "The local model had a problem — trying again in {n}s…"

**Engine and settings**
- "The engine crashed repeatedly and was stopped. Press "Restart engine" to try again."
- "The local engine keeps crashing — open Settings → Providers and press "Restart engine"."
- "Restart engine"
- "This model failed to load last time: {reason}"
- "Context length"
- "Blank uses the engine's setting."
- "Keep loaded"
- "Never put this model to sleep. Instant replies, memory held."

# Part 2: what each system offers

**Research report: stopping a local model load from freezing the computer**

Labels: **[V]** read in source or on this machine, **[D]** a page says so, **[I]** my inference. Nothing was changed and no model or stress test ran. Source paths without a URL are under `/home/destin/local-ai-lab/src/wt-share/`.

**Bottom line**
- llama.cpp's fit feature cannot be the guard.
- On Linux, normal cgroup limits do not hold AMD GPU memory.
- The app needs its own pre-load refusal and a small native watchdog.

## llama.cpp
- **Fit can fail and load anyway.** `common/common.cpp:1728` ignores the result of `common_fit_params` **[V]**.
- **Explicit `--ctx-size` is never shrunk** (`common/fit.cpp`, about lines 450–560). Fit then moves layers to the CPU, and gives up if the GPU layer count was also set **[V]**.
- **RAM is not budgeted.** On Linux and macOS the CPU backend reports free = total (`ggml/src/ggml-cpu/ggml-cpu.cpp:365-382`); Windows uses available physical memory **[V]**.
- **Vulkan** (`ggml-vulkan.cpp:20266`): budget minus usage; integrated GPUs count every heap **[V]**. RADV divides an APU's free space about 2/3 and 1/3 across two heaps ([source mirror](https://raw.githubusercontent.com/chaotic-cx/mesa-mirror/main/src/amd/vulkan/radv_physical_device.c), summarized by a fetch tool **[D]**). Exactly why it missed other programs is open.
- **Metal** (`ggml-metal-device.m:1517-1524`): recommended working set minus this process's allocations only, so other apps are invisible **[V]**.
- **CUDA** (`ggml-cuda.cu:3465-3497`): `cudaMemGetInfo`; Linux unified-memory chips use `/proc/meminfo` instead ([PR 17368](https://github.com/ggml-org/llama.cpp/pull/17368)) **[V]**.
- **Options** (`common/arg.cpp`): `--fit` 2933; `--fit-target` 2961 (default 1024 MiB free per device); `--fit-ctx` 2986 (minimum 4096); `--load-mode` 2726 (auto = mmap, `dio` = direct reads); `--no-host` 2474 (skips the special host buffer) **[V]**.
- **`--models-memory-margin`** (router, `tools/server/README.md:2310`): unloads idle models, then **loads anyway** if the new one still does not fit. Host RAM is assumed unlimited; vision projectors are not counted **[V]**.
- **Estimate without loading:** `llama-fit-params` with `--fit-print on` (`tools/fit-params/`), or the router's measuring child (`server.cpp:537`) **[V]**. Whether the app ships either binary is unchecked.
- **Progress:** `/models/sse` sends load progress, throttled to 200 ms (`server-context.cpp:1299`). The README warns mmap progress can be wrong **[V]**.
- **Pinned b13146:** the Vulkan memory function and these options exist; CPU memory reporting and router measurement are present. A full `fit.cpp` comparison is open.

**Upstream fix:** sensible **[I]**. On integrated Vulkan, report the smaller of the driver figure and OS available memory, as CUDA already does. It would not budget RAM for CPU layers. My `gh` and web searches found no such PR or issue (not exhaustive). Related: [#29277](https://github.com/ggml-org/llama.cpp/issues/29277), [#29213](https://github.com/ggml-org/llama.cpp/pull/29213), [#33491](https://github.com/ggml-org/llama.cpp/issues/33491) (open load lockup).

## Memory numbers and early warnings

**Linux**
- [MemAvailable](https://docs.kernel.org/filesystems/proc.html) is an estimate without swapping **[D]**; it is cheap to read.
- [`mem_info_gtt_used`](https://docs.kernel.org/gpu/amdgpu/driver-misc.html) shows GPU use of system RAM; `gtt_total` is a ceiling, not free RAM (112 GiB here) **[V]**.
- `/proc/meminfo` here also has `GPUActive` and `GPUReclaim` **[V]**.
- Per-process GPU use is in [fdinfo](https://docs.kernel.org/gpu/drm-usage-stats.html); deduplicate by client ID **[D]**.
- [PSI](https://docs.kernel.org/accounting/psi.html) gives stall time. Unprivileged triggers need windows in multiples of 2 s **[D]**. Plain Node cannot wait on them, so read the `total=` counter **[I]**.

**Windows**
- [`ullAvailPhys`](https://learn.microsoft.com/en-us/windows/win32/api/sysinfoapi/ns-sysinfoapi-memorystatusex) ignores how close the commit limit is. System commit headroom needs `GetPerformanceInfo`, so native code **[D]**.
- A [low-memory notification](https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-creatememoryresourcenotification) exists, with no documented lead time **[D]**.
- [DXGI budget](https://learn.microsoft.com/en-us/windows/win32/api/dxgi1_4/ns-dxgi1_4-dxgi_query_video_memory_info) is this application's target and usage, not free RAM **[D]**.
- Whether shared GPU memory counts in commit: only [one user's measurement](https://github.com/mark1russell7/headroom/pull/66). Open.

**macOS**
- `kern.memorystatus_vm_pressure_level` is readable without privilege: normal, warn, critical ([XNU](https://raw.githubusercontent.com/apple-oss-distributions/xnu/main/bsd/kern/kern_memorystatus_notify.c)) **[D]**.
- Free pages alone understate availability ([report](https://github.com/openclaw/openclaw/pull/144293)) **[D]**. Use `vm_stat` plus the pressure level.
- Raising `iogpu.wired_limit_mb` is reported to cause panics ([issue](https://github.com/quicksilver-ai/quicksilver/issues/1028)). Do not change it.

**Warning speed is unmeasured on all three.**

## Containment without admin

**Linux**
- `systemd-run --user --scope` with [MemoryHigh, MemoryMax, MemorySwapMax](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html) works for CPU memory; the memory controller is delegated here **[V]**.
- **amdgpu GTT is not charged.** v7.1 has groundwork only ([status](https://github.com/ROCm/TheRock/issues/9233)); current `amdgpu_object.c` on [master](https://raw.githubusercontent.com/torvalds/linux/master/drivers/gpu/drm/amd/amdgpu/amdgpu_object.c) never mentions memcg **[D]**. The ROCm udmabuf workaround does not cover Vulkan.
- [dmem](https://docs.kernel.org/admin-guide/cgroup-v2.html) here lists only the 4 GiB VRAM region, not GTT, and is not delegated to the user **[V]**.
- [systemd-oomd](https://www.freedesktop.org/software/systemd/man/latest/systemd-oomd.service.html) acts only on opted-in units and is inactive here **[V]**.
- Raising `oom_score_adj` on llama-server makes the kernel prefer it; it does not make the kernel act sooner **[I]**.

**Windows:** [Job Objects](https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_extended_limit_information) cap committed memory **[D]**. Whether that covers GPU allocations is open. Priority and `EmptyWorkingSet` were not researched.

**macOS:** memory rlimits are [reported unenforced](https://github.com/arpg/tacitus/issues/847) **[D]**. Jetsam, `taskpolicy` and QoS are open. Assume no hard cap.

## After a kill, and keeping the watchdog alive
- **Release speed is unproven on every OS.** Linux has reports of GPU memory staying held ([voxtype](https://github.com/peteonrails/voxtype/issues/920), [omarchy](https://github.com/omacom/omarchy/issues/17185)). Verify recovery after each kill.
- Use a small separate native process: locked memory, raised priority, files and process handle opened in advance, nothing spawned during emergencies **[I]**. This machine's lock limit is 2 GiB **[V]**. Per-OS rights for this were not researched.

## Other apps
- **Ollama** (main branch [source](https://github.com/ollama/ollama)) **[V]**: Linux free = MemAvailable (`discover/cpu_linux.go`); integrated GPUs take the smaller of GPU and system free, and the 80% pre-check runs only when another model is loaded (`server/sched.go`). Windows job only kills children on exit (`llm/runner_job_windows.go`). It adjusts `--no-host`/direct I/O in some cases (`llm/llama_server.go`). Complaint: [#12900](https://github.com/ollama/ollama/issues/12900).
- **LM Studio** (closed): guardrail levels and [`lms load --estimate-only`](https://lmstudio.ai/docs/cli/local-models/load). Freeze or near-freeze reports: [#2252](https://github.com/lmstudio-ai/lmstudio-bug-tracker/issues/2252), [#484](https://github.com/lmstudio-ai/lmstudio-bug-tracker/issues/484), [#2051](https://github.com/lmstudio-ai/lmstudio-bug-tracker/issues/2051).
- **Jan:** reports [#7461](https://github.com/janhq/jan/issues/7461) (freezes) and [#9762](https://github.com/janhq/jan/issues/9762). Its guard code is **unread**: `extensions/llamacpp-extension/src/{fit-default,load-mode,deviceMemory}.ts` in [the repo](https://github.com/janhq/jan).

## Recommended design (all **[I]**; thresholds are untested starting points)

| Layer | Linux | Windows | macOS | Misses |
|---|---|---|---|---|
| Before load | estimate vs MemAvailable | vs the lower of available RAM and commit headroom; check dedicated VRAM separately | vs reclaimable RAM and working set | estimate errors, apps growing later |
| During load | poll every 250 ms | same, plus low-memory notification | pressure level | one huge sudden allocation |
| While running | keep polling | same | same | stalls faster than the poll |
| Last resort | scope limits, `oom_score_adj` 1000 | Job Object | watchdog only | Linux/macOS GPU memory; driver hangs |

- **Refuse** unless the estimate leaves max(4 GiB, 10% of RAM). The desktop needs headroom and estimates omit things. Never count swap or zram.
- **Kill during load** below max(2 GiB, 5%), or if PSI `full` exceeds 5% of a 2 s window while available memory is falling.
- **macOS:** refuse at warn, kill at critical.
- A user override should keep the watchdog on.
- **Users will notice** some models that used to load being refused, and loads being cancelled when memory runs short.

**Safe testing:** unit-test decisions with faked readings; then use a virtual machine with small RAM; on real hardware, raise the reserve so the guard trips while plenty of memory remains. VMs will not reproduce real GPU drivers, so GPU release timing needs small-model kill tests with before/after readings.
