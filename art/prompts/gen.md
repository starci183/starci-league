# How to generate hero and skill art

Read [../STYLE.md](../STYLE.md) first. This file is the procedure on Leonardo, and the mistakes the owner has already corrected.

## Model (owner, 2026-11-29)

- **Skill icons and new cards: `gpt-image-2.5-sunburst`** via `art/tools/final_icons.py` (`IMAGE_MODEL=gpt-image-2.5-sunburst NO_STYLE=1`), with the approved card as image 1 and an approved icon as a style reference. It follows counts and layout first time; Seedream 5.5 drew Ravessa's R five times and still added ghost blades. About $0.03-0.035 per image at medium quality with two references; the script prints the token usage.
- Seedream 5.5 on Leonardo stays for cards the owner already approved there.

## Setup (Leonardo)

- Leonardo, Image mode, **model Seedream 5.5** (the owner's choice; never Auto Image, which picks Seedream 5.0 Flash), 1:1, **1 generation per image** (the owner picks, we do not
  spend credits on variants).
- Image guidance:
  - card art: the four style refs `art/refs/1.webp` to `4.webp`;
  - skills: **the hero's approved card art** (for Mirri `art/mirri/final/card.jpg`) as the character reference, so every skill
    shows the same body, fur, outfit and colors.
- Every prompt starts with which image is what, for example: `Image 1 is the CHARACTER reference: keep her exact body, fur,
  outfit and colors. Images 2-5 are ART STYLE references only.`

## Sketch first, then generate

Sketches are made with Codex imagegen, one image per skill, the hero cards attached as references:
`codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write -C <dir> -i <card>.jpg -- "<prompt>"`
(the config default model is refused on a ChatGPT account). The images land in `~/.codex/generated_images/<session>/`; copy them to `art/sketches/`.

Before any generation, draw a layout sketch of every image (where the body, each hand and the prop are, and where each
limb enters the frame) and get the owner's approval. Generate only the approved layouts. Why: a generated image that is not
logical (a hand floating off the body, a ghost hand with six fingers) costs credits and the owner's time.

Before showing any sketch, critique it: the skill's key mechanic must be the biggest, clearest thing in the image (a reflect skill shows a large incoming hit and an equally large bounced-back hit; the hero is secondary). Then check it is logical: every hand is attached to an arm that goes to the body or out of the frame
edge, every hand (ghost copies too) has five fingers with one claw each, nothing floats. A failing image is regenerated, not
shown.

## The character lock

Each hero has a character lock: one block of words, copied unchanged into every prompt of that hero. Write it from the
approved card art, never from memory.

Mirri:

```
Mirri, an anthropomorphic cat girl witch: silver-grey fur with violet tiger stripes on her arms, bare furry arms with no
sleeves, humanoid hands with five furry fingers and short dark claws, cat ears, amber eyes, wide violet witch hat with mirror
shards, dark corset and violet cloak, ornate silver hand mirror
```

## Card art

Three-quarter crop from the hips up, the hero fills the card, face three-quarter to the viewer, the prop pointed at the
viewer and breaking the frame edge, clean dark background with a soft glow of the hero's color and a little mist, at most a few small pieces of the hero's magic (no rune circles, no letters, no heavy aura: they blur the hero at thumbnail size), rim light,
the hero's palette. No frame, no border, no text.

## Skill art

- **Read at a glance.** One subject, nothing else in the square, so the player understands the skill instantly. Keep the
  hero's real look (Mirri's fur and stripes stay); simple means few elements, not flat.
- **Simple.** One subject, one idea: say exactly what happens and nothing else ("grabs", "drains", "copies").
- **The hand, not the arm.** A hand skill shows the hand, at most a little of the wrist.
- **The hero in full is fine** when the skill is about the hero (the ultimate): the whole silhouette, as long as it is the hero.
- **Exactly the hero.** A hand is the hero's own hand as in the card art (Mirri: bare striped furry arm, no sleeve). A
  silhouette is the hero's own silhouette (Mirri: cat ears through the hat, tail), never a generic girl.
- Anime cel shading, the hero's 1-2 colors, bright core, dark corners, full bleed. No frame, no border, no text.
- Add a negative line to every skill prompt: `no animal, no real cat, no human girl, no sleeves, no other character`.

## Corrections the owner made (never repeat)

| Wrong | Right |
|---|---|
| Frame or border around the art | Full bleed, the game draws the frame |
| Painterly, many colors, complex scenes | Simple anime, 1-2 hero colors |
| Full body on the card | Three-quarter crop, hips up |
| Empty or flat background on the card | Magic background, mysterious mood |
| Q drawn as claw slashes, then as a bright white grab | Mirri's Q is a magic palm strike (Hex Palm) |
| One skill brighter or lighter than the others | Every skill on the same dark background of the hero's color |
| A real cat in a skill | Only Mirri's own hand or silhouette |
| Hands in violet sleeves | Mirri has bare furry arms |
| R shows a human girl with long hair | R shows Mirri's cat silhouette (ears, hat, tail) |
| Two or more variants per prompt | One generation per image |
| A whole arm in a hand skill | The hand, at most a little of the wrist |
| Flat minimalist motif without fur | Keep the hero's fur; simple means one subject, readable at a glance |
| A hand with two claws per finger, a missing or sixth finger, or no claws at all; a hand floating off the body | Exactly five fingers (four and a thumb), one short dark claw at each fingertip, the same hand in every skill as on the card; count fingers and claws on every hand before keeping it |
| A curled clawed hand "fixed" into a flat, spread, human-looking hand | Keep the hero's hand form (Mirri: curled, clawed, cat-like); fix only the finger count, never the pose |
| Rune circles and sigils around an open-palm skill | One plain shockwave from the palm; nothing else around the hand |
| A mage holding a shield or a weapon | A hero holds only what their kit and role allow; a mage casts: Lirien controls floating crystals with her hands |
| A hero with empty hands and no weapon | Every hero holds a signature weapon that fits the role: a mage a wand, staff, scepter or tome (never a shield); Mirri the hand mirror |

## OpenAI image API (tested 2026-11-29)

The owner's OpenAI key (user env `OPENAI_API_KEY`) reaches `gpt-image-2.6-sunburst` (also `2.6-flare`, `2.5-*`, `gpt-image-2`). Call
`POST /v1/images/edits` with `model=gpt-image-2.6-sunburst`, the hero card as `image[]`, `size=1024x1024`, `quality=medium`; the result is
`data[0].b64_json`. It follows layout and character well. Billed per call on the API, not the ChatGPT plan. Female heroes: say "camera at
shoulder height, modest, no low angle, no upskirt" or it may frame from below.
| Skill art as a scene with the hero and targets | Skill art is a LoL-style icon: only the effect itself (beam, orb, shard, burst), one bold subject, glowing core, dark corners; no character, no scene |
| A reflect skill with a tiny reflected bolt and a huge hero | The incoming and reflected hits dominate the frame; the hero sits smaller in the middle |
| Reflect icon with the object floating mid-frame and both beams leaving the same way | A V: the reflecting object sits at the bottom (the vertex); the incoming beam comes down from one upper corner with its head pointing at the object; the reflected beam leaves up to the opposite upper corner with its head pointing out |
| Icons with several elements, runes or characters | Like Lirien's Q: one single eye-catching element on a plain dark background |
| An icon that is only a bare crystal on an empty background (too plain) | Keep one subject but give it energy around it: mist swirls, splinters, light rays, orbiting pieces |
| Filigree, engraving or fine patterns on the subject | Never draw patterns on skill art: an icon shows at about 40-64 px, so fine detail turns to noise; the subject stays big clean shapes and light |
| Small extra bits around the subject (orbiting shards, scattered pieces, decorative specks) | Avoid every small detail that adds nothing at icon size. Small bits are fine only when they tell the skill (splinters breaking off a flying shard, shards bursting from an impact); decorative bits are not |
| Card background with rune circles, magic letters, light beams and a heavy aura | The card shrinks to a thumbnail, so the background stays clean: dark hero-color glow and a little mist, at most a few small pieces of the hero's magic near the hands; the character must read sharp at about 96 px |
| A weapon drawn shorter or stubbier in one icon (many kunai squeezed into a ring) | The hero's weapon keeps the same proportions in every icon; draw fewer copies at full length |
| A hero holding two weapons in a skill when the card shows one | Count the weapons: the hero holds exactly what the card shows |
| An effect built from layered swirls, ghost copies and glow on glow | One clean effect shape (one slash ring, one trail); if the icon needs explaining at 64 px it is too busy |
| A staff or wand whose head sits off the line of the shaft (looks broken) | A staff is one straight rigid line: the shaft runs straight through the fist and the head sits on the same line at its tip; check it before showing |
| New heroes drawn from the owner's reference alone: effects everywhere, busy background, heavy 3D-like render ("more powerful" read as more effects) | Always send an approved card of the set as a STYLE reference (image 2) next to the design reference; power comes from pose and camera angle, effects stay small at the weapon or mouth |
| Every hero drawn firing an effect, or none of them | Only heroes whose power is a shot fire one big effect on the card (Velothur's beam, Krillmaw's full water torrent, Cinderclaw's flame); heroes with a blade or staff just hold it, the weapon says it cuts |
| A batch of new heroes all in the same standing low-angle pose | Give every hero a different pose and camera (charging, crawling, floating seen from above, side profile, leaping from above); never repeat one angle phrase across a batch |
| A demon drawn handsome and muscular | Monsters look like monsters: gaunt, skull face, teeth, horns (owner: like Moloch) |
| Two skills of a sword-and-shield hero both drawn as the shield | Spread a hero's icons over all their gear: one shield skill, one sword skill |
| A new hero that resembles an existing one (round brass golem with a chain hook = Blitzcrank; white-haired silver sylph = Lirien) | Check every new design against well-known champions and against our own roster: different silhouette, species and palette |
| A flirty pose pushed to bare buttocks, or covered up completely | Flirty but tasteful: bare shoulders, back, hip line and thighs are fine; keep it suggestive, not explicit |
| A gun icon with muzzle, shell, a big explosion, smoke and scattered sparks (three focal points, orange on orange) | One clean subject on a dark backdrop with strong contrast; beauty first: a shell drawn bigger than the muzzle is fine (owner: "chỉ cần đẹp, không cần logic" for sizes) |
| A gun skill icon drawn from the card, so the gun differs from the gun picture | Draw a gun skill from the approved gun picture, and show only the muzzle and the shot (owner: "in ra đầu súng và đạn thôi") |
| Restyle with a heavily blurred content image (96 px): creatures got human hands, a mirror became a crystal, a breastplate became a heart | Blur the content image less (about 200 px) and name the subject in the prompt ("a crab pincer, not a hand"), with the card as an extra reference |
| Every icon of the set restyled except the reference hero, so its odd icon stayed (Lirien P in grey smoke while Q has light streaks) | Check the reference hero's own icons against each other too |
| Icons restyled toward a shared icon reference: painterly heroes stayed painterly, or poses changed | Restyle each icon with its own hero card as the ART STYLE reference and the icon itself as layout (keep pose exactly), `gpt-image-2.6-sunburst`; compare icons against their card, not against another hero |
| Two skills of one hero drawn as the same picture (Mordrek Q and E both a spade in dirt) | Every skill of a hero must read differently at a glance; draw each from its kit effect (E Bury: soul shield blocking + spade strike back) |
| Blood drawn as a faceted gem | Liquid stays liquid: glossy wet drop, drips, no facets |
| A hand gripping a weapon drawn by gpt-image (fist like holding a stick, wrist bent oddly, sword redrawn differently each time) | Draw hands holding weapons with Seedream 5.5 on Leonardo, with the card and the master weapon image as references; keep one master weapon image per hero and reuse it in every icon |
