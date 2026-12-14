# .claude: map

Read order for any task: this map -> the skill -> its concepts -> the refs and tools it names.

Owner, 2026-12-13: "trò viết AGENTS.md bắt đọc kĩ .claude đi r vẽ chứ lệch concept quá, và chuyển context sang starci-league dc k"

Begin at the starci-league Git root and read AGENTS.md. For VFX, read the dated
overrides at the start of concepts/vfx/look.md before preparing a prompt or kit.
The authoritative playable review is the Cocos Creator build.

## Decide, don't wait (owner 2026-12-05: "cứ làm hướng trò thấy ổn nhất rồi thầy cần sửa thầy dạy sau")
When a choice is open (which variant, warm or dark, repaint or keep, which candidate), the lead or main picks the
direction it judges best against the concepts and the approved mockup, builds it, and tells the owner in one line what
it chose and why. Never stop work to wait for an approval, and never ask "chốt không?" (owner same evening: "đã k bảo
không chốt cứ làm đi từ từ feedback mà"): show the result and move to the next piece. The owner corrects afterwards, and each correction is written
back into the matching concept file, dated, with the owner's words. Owner-locked items (sealed heroes, locked concepts)
still change only on the owner's word. The review artifact always shows the LATEST clip of every slot (owner 2026-12-05:
"publish hết lên để thầy check"): publish each new recording at once, with a red "Chờ bạn" tag and a note on what is
still being fixed; never hold old clips back until a hero is "ready".

```
.claude/
├── README.md                 this map
├── skills/                   WHAT to do, step by step
│   ├── hero-design/          invent a hero or rework a kit
│   ├── balance/              measure and tune numbers
│   ├── card-gen/             hero card art
│   ├── vfx-gen/              in-match VFX (painted pieces + code)
│   └── skill-gen/            skill icons P/Q/E/R
├── concepts/                 HOW it must be (locked by the owner; prompts verbatim)
│   ├── design/
│   │   ├── pillars.md        owner rules for every kit (passive-first, roles, Q = E, no caps, X,Y)
│   │   └── thinking.md       idea -> kit method
│   ├── balance/
│   │   ├── rules.md          bands, stats, the two nerf levers
│   │   └── method.md         report -> bands -> bot sims -> change -> verify
│   ├── vfx/
│   │   ├── look.md           VFX look: icon object alive + code light/motion, three beats, one shot
│   │   └── split.md          painted vs code per part, the verbatim sprite prompt
│   └── art/
│       ├── checklist.md      the 12 gates every VFX, icon, card and avatar passes (owner lock)
│       ├── thinking.md       skill -> one literal picture on the hero's concept
│       ├── icon.md           icon look, art terms, the exact prompt
│       ├── card.md           card look, the exact prompt
│       ├── playbook.md       per situation: geometry, pose, props, kit changed, new hero, rejection, review
│       └── formats.md        sizes and the item rules kept from the old rules
├── refs/
│   └── external.md           outside references (Riot, GDC, LoL wiki...): every skill MUST read its section
├── tools/                    WITH what
│   ├── codex-imagegen.md     painting (gpt-6.1-sol), batch runner
│   ├── blender.md            3D shape guides, locked props
│   ├── vfx-code.md           VFX helpers, shaders, preview, recording
│   ├── frames.md             exact geometry by code (vector frames)
│   └── review.md             boards and checks
└── launch.json               dev servers
```

Rules:
- Everything the owner teaches goes into `.claude` the same turn (owner 2026-12-05: "dạy gì update .claude cả nhé"):
  the matching concept file (dated, owner's words verbatim), the skill step if it changes the flow, and a poster in
  `art/vfx-posters/` when it was explained with a diagram. Never only in chat, memory or tmp handoffs.
- A concept changes only when the owner approves; its file here is updated the same day, word for word.
- Skills never repeat concept wording; they point to `concepts/`. Concepts never describe steps.
- Every skill reads `refs/external.md` (its section) and cites what it used.
- Long project rules stay in `docs/` (ENGINE.md, BALANCE.md, VFX.md, heroes/); docs/ART.md and docs/SKILL-ICONS.md are retired; `concepts/` wins
  where they differ on a locked point.
- Reference images: `art/refs/icon-concept/`. Locked props: `art/props/`. Scripts: `scripts/art/`, `scripts/`.
  Experiments: `art/style-test/` (gitignored).

## Models (owner, 2026-12-02)

| Role | Model | Does |
|---|---|---|
| Thinker | Claude **Opus** (the main session) | strategy, concepts, briefs, split tables, review and acceptance; fixes worker output itself |
| Worker | Claude **Sonnet** subagents | code (VFX variants, engine, tools), Blender scripts, cutting, recording, docs edits from a brief |
| Painter | Codex `$imagegen`, `gpt-6.1-sol` medium | every image (icons, cards, sprites, diagrams) |
| Codex worker | Codex `gpt-6.1-sol` high | Blender guide lanes and other batch work; never Astra |

Few agents at once (at most 2 Claude workers running; resume an existing one before spawning), except VFX (owner
2026-12-04: "1 agent = 1 tướng", "duy trì 10"): one Opus lead per hero, 20 heroes at once ("thêm 10 tướng nữa"), each leading its own Sonnet
workers; when a lead finishes, the next hero in `tmp/vfx-queue.md` starts. Codex imagegen has no cap ("k limit imagegen").
Leads send files through the main session (they have no SendUserFile). Lead brief: `tmp/vfx-lead-brief.md`.
