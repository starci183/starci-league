# .claude: map

Read order for any art work: this map -> the skill -> its concepts -> the tools it names.

```
.claude/
├── README.md              this map
├── skills/                WHAT to do, step by step (workflows Claude runs)
│   ├── skill-gen/         skill icons P/Q/E/R for a hero
│   └── card-gen/          hero card art
├── concepts/              HOW it must look and how it is generated (locked by the owner, verbatim prompts)
│   ├── thinking.md        how to turn a skill into a picture: literal + on the hero's concept
│   ├── icon.md            icon look, art terms, the exact prompt
│   ├── card.md            card look, the exact prompt
│   └── playbook.md        per-situation table: geometry, pose, props, kit changed, new hero, rejection, review
├── tools/                 WITH what (each tool, its command and when to use it)
│   ├── codex-imagegen.md  painting (gpt-6.1-sol), batch runner
│   ├── blender.md         3D shape guides, locked props
│   ├── frames.md          exact geometry by code (vector frames)
│   └── review.md          boards and checks
└── launch.json            dev servers
```

Rules:
- A concept changes only when the owner approves; then its file here is updated the same day, word for word.
- Skills never repeat concept wording; they point to `concepts/`. Concept files never describe steps.
- Long project rules stay in `docs/` (ART.md, SKILL-ICONS.md, VFX.md, BALANCE.md, ENGINE.md); `concepts/` wins on look.
- Reference images: `art/refs/icon-concept/` (approved Malus set + its run script). Locked props: `art/props/`.
- Scripts: `scripts/art/`. Experiments: `art/style-test/` (gitignored, old runs in `art/style-test/_archive-*`).
