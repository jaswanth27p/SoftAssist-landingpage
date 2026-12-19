# SoftAssist landing: art direction (draft for approval)

Thesis: **one assistant, four worlds.** The two-orb mark is the only constant. Everything else is rebuilt for each act, so the visitor never knows what comes next.

## Acts and worlds

| Act | World | Mood | Palette | Material | Camera |
|---|---|---|---|---|---|
| 1 (hero, computer, voice) | **Dusk Glass**: an indigo void, light and dust | calm, intimate, alive | #12132b, #5ec1ff, #3a5bff, white | glowing glass, additive light | slow drift and orbit, no stops |
| 2 (build at scale) | **The Foundry**: a dark industrial plain, towers assembling | heavy, powerful, relentless | #0d0d10, #1c1c22, molten #ff7a1a, #ffd9a0 | machined metal, hot edges | crane up, dive between towers |
| 3 (workflows) | **The Blueprint**: a pale drafting-paper world, ink lines | precise, quiet, clever | #eef1f6, #1b2340, #3a5bff | ink and paper, flat lit | fly along a pipeline, orthographic feel |
| 4 (finale) | **Dusk Glass again** | resolved, warm | as Act 1 + one warm highlight | glowing glass | pull back to the mark |

Exclusions (clichés to avoid): generic gradient blobs, glass applied to everything, floating stock "dashboards".

## Transitions (one grammar per act boundary)

| From → to | Kind | What the visitor sees |
|---|---|---|
| hero → computer → voice | **soft morph** | One particle cloud (~100k) reforms: orbs → windows → waveform ring. Turbulence between shapes, never a cut. |
| Dusk Glass → Foundry | **heavy: shatter** | The orbs shatter into glass shards that fly at the camera; the shards wipe the screen and the molten world is behind them. |
| Foundry → Blueprint | **heavy: warp and invert** | Speed-line warp tunnel, colours invert from dark to paper; towers collapse into ink lines. |
| Blueprint → finale | **heavy: collapse** | The ink graph is pulled into a point, a flash, then the two orbs reappear in a calm Dusk Glass. |

Scroll speed also drives chromatic aberration and streaking in every act.

## Beat ledger

| Beat | Scene | Eyebrow | Headline | Body | Weight (vh) |
|---|---|---|---|---|---|
| Hook | orbs condense from dust | Intelligence layer | Say it. It's done. | Talk or type. SoftAssist uses your computer, runs your projects and builds software, with a fraction of the back-and-forth. | 1.2 |
| Computer use | particles form scattered windows, then snap into order | Computer use | It works the way you do. | Opens apps, clicks, types, drives your browser. Previews before batches, reversible by default, one key to stop. | 1.4 |
| Voice and text | windows dissolve into a waveform ring | Voice and text | Talk. Or type. Same brain. | Hold a key to speak, tap to type. Everything works from text; you choose the models. | 1.2 |
| Build at scale (in development) | towers rise as role agents orbit | Build at scale | One request. A whole team. | CEO, architect, designer, developer and reviewer agents split the work and hand coding to Claude Code, Codex or OpenCode. | 1.6 |
| Workflows (coming soon) | nodes and signals along a pipeline | Workflows | Teach it once. Let it run. | Turn what you did into an automation: triggers, steps, approvals. | 1.4 |
| Action | collapse into the mark | Early access | Meet your assist. | macOS first. Around 90 MB idle. Bring your own providers. | 1.0 |

Only claims in the SoftAssist plan; factory and workflows stay labelled as unfinished. Copy is placeholder until you edit it.

## Build notes

- One WebGL scene; each world is a group with its own lights and fog. A full-screen transition pass blends two world render targets only while a heavy transition runs.
- Type is huge, split by letter, and sits in front of and behind the 3D, not in a side column.
- Static first frame, reduced-motion fallback, capped pixel ratio, low-quality mode for weak GPUs.
