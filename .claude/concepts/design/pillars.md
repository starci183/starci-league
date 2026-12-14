# Hero design pillars (locked by the owner)

> Every new kit and every rework obeys these. Each line is an owner decision (date); change only with the owner's OK.
> Long rules: `docs/ENGINE.md` (engine, roles, chain), `docs/heroes/AUDIT.md` (decided questions), `docs/BALANCE.md`.

## Identity
- **Passive-first** (2026-12-02): Q/E/R grow out of the passive; the passive alone, with no skill cast, already gives the
  hero its own feel. Example: Malus's apple breaks crowd control; Q roots, E blossom shield and R guardian tree are all
  the orchard.
- **One USP per hero**: one thing no other hero does. Two heroes that feel alike get one of them changed.
- **Theme matches complexity**: a simple brute gets a simple kit, a schemer gets a tricky one.

## Role rules
- **Tank**: no extra damage in the kit (2026-12-02); tanks protect, pull single-target skills ("câu chiêu"), shield, taunt.
  Tank skills SCALE with the tank's own HP, Armor or Magic Resist (owner 2026-12-05: "tank ráng scale theo máu giáp để còn
  gắn đồ"), so tank items matter; flat-only tank numbers are not allowed. Orrund scales with his physical Armor.
- **Fighter (đấu sĩ)**: basic attacks and ALL skills target only the opposite enemy (2026-12-02); grows stronger the more
  it hits the same target in a chain.
- **Assassin**: every kit has one jump/dive skill (2026-12-02).
- **Support**: no stacks (2026-12-02); flat numbers. Only growth-USP heroes stack.
- **Mage / Marksman**: role privileges in `docs/ENGINE.md` (temporary cards).
- **Summon slot**: has no "opposite"; a token that attacks hits a RANDOM enemy hero and its text says so (2026-12-02).

- **Defensive skills are Quick by default** (owner 2026-12-05: "nói chung mấy chiêu tăng giáp hay phòng ngự tốt hơn auto
  quick"): a skill that raises Armor/MR, shields, negates, reduces or blocks damage, or silences/stuns to protect is
  `speed: "quick"` so it can answer on the chain. A normal-speed defensive skill needs a reason written in the kit doc.

## Numbers and wording
- **Q and E are equal in power** (2026-12-02; replaces "Q weaker than E").
- **No stack caps** (owner): no ceiling on any stack, mark or stored pool; balance the number per stack instead.
- **X,Y units**: counts per tier as X,Y: the whole part is certain, the fraction is the chance of +1 (1,3 stuns = 1 sure +
  30% of a second).
- **Start at 1 (certain), nerf later** (2026-12-02): too strong -> lower the coefficient to a probability (1 -> 0,7 -> 0,5)
  or raise the mana cost. Never change the mechanic to nerf.
- **Three crowd controls** (owner 2026-12-05: "choáng/cấm đánh/câm lặng ... nếu apply câm lặng trc khi tung chiêu thì cũng bị
  ngắt chiêu", "bị choáng thì ngắt cả chiêu lẫn đánh thường, bị cấm đánh thì ngắt đánh thường"). Each one cancels the
  unit's pending links of its kind when they resolve, even if the link was put on the chain before the CC landed:
  **Stun** = skills AND basic attacks; **Root / cấm đánh** = basic attacks only; **Silence / câm lặng** = skills only.
  Chain: links resolve last-in first-out, so a Quick CC answered on top resolves first and the earlier link then fizzles.
  Engine: `docs/ENGINE.md` chain resolution.

## Basic attacks, 2026-12-13

Owner: "với đấu sĩ sửa thành 50% đánh free 1 đòn vào đầu lượt nhé, thay vì có lượt đánh free"

Owner: "50% cơ hội đánh 1 lần, gây 100% Công"

Owner: "và chỉ có xạ thủ mới phải select đối phương còn lại tất cả đều đánh trc mặt r."

Every eligible fighter rolls once on its own turn for one automatic full-strength hit.
Remove the manual free attack. Only marksmen select an enemy for ordinary attacks.
Other roles automatically lock the opposing hero. Targeted skills keep their own rules.

## Look (feeds art)
- Female heroes are genuinely beautiful; villains beautiful in a villain way.
- Every skill must be drawable as ONE literal moment with the hero's own objects (`.claude/concepts/art/thinking.md`).
