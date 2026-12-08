# Cinderclaw audio pilot

English voice lines and card-game SFX for Cinderclaw (magma crab-beast fighter). Made with ElevenLabs
(Voice Design, Text to Speech, Sound Effects). Not wired into Cocos yet; waits for owner approval.

## Layout (`art/cinderclaw/audio/`)
- `voice.json` - voice_id, design prompt, TTS model and voice settings (no API key).
- `lines.json` / `lines.md` - the 8 lines (json is the script input).
- `sfx.json` - the SFX prompts, durations and prompt_influence (script input).
- `voice/<event>-{a,b}.mp3` and trimmed `.ogg` (libvorbis q5, leading/trailing silence removed); `voice/_candidates/voice-{1,2,3}.mp3` plus `previews.json`.
- `sfx/<skill>-<beat>-{a,b}.mp3` and `.ogg` (leading silence trimmed only).
- `review/<skill>-sound.mp4` (clip + SFX + cast line) and `review/voices.mp3` (all take-a lines, 0.4 s gaps).

## Event names
- Voice: `pick`, `cast-q`, `cast-e`, `cast-r`, `hit-heavy`, `death`, `victory`, `taunt`.
- SFX: `<skill>-<anticipation|climax|impact>` for skill in `basic`, `p`, `q`, `e`, `r`.

## Voice
voice_id `gwvjTpjclEgcYjdZ04Sg`, design model `eleven_multilingual_ttv_v2`, picked preview 3 of 3, TTS model `eleven_multilingual_v2`, settings {"stability": 0.45, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": true}.

Design prompt:
> A weathered adult male, around 50, low gravelly baritone with a dry rasp like a furnace-worn craftsman. Laconic, deadpan and unhurried, with a quiet smoldering menace. Slightly gruff northern British working-class accent. Short clipped phrases, restrained energy that can flare into a growl on effort. Warm underneath, no villain cartoon, no theatrical boom. Clean studio recording, close mic.

Preview sample text:
> Another shell, another fire. I picked this one out of the scrap heap myself, and it has not let me down yet. Stand back from the pipe, friend. It spits when it is angry, and it is always a little angry.

## SFX prompts (duration in seconds, prompt_influence 0.6, two variants a/b each)
| key | s | prompt |
|---|---|---|
| `basic-anticipation` | 0.5 | small ember fireball igniting in a bronze pipe, quick soft crackle and hiss, light gas whoomph, short, no music |
| `basic-climax` | 0.6 | small fireball flying through air, fast rising fire whoosh with crackling embers, mid-pitch, short |
| `basic-impact` | 0.6 | small fireball hitting a stone card, sharp fiery pop and splat with scattering ember crackle, short punchy, mid pitch |
| `p-anticipation` | 0.5 | smoldering magma shell warming up, low glowing rumble with faint stone ticking, soft, short |
| `p-climax` | 0.8 | ember flare bursting upward off a hot rock shell, soft airy fire swell with sparkling ember crackle, warm, magical but earthy |
| `p-impact` | 0.6 | last embers fading and settling, quiet crackle and tick of cooling lava rock, gentle fade out |
| `q-anticipation` | 0.7 | heavy bronze pipe recoil clank, deep metallic thud with a short pressurized gas hiss, low pitch, short |
| `q-climax` | 0.9 | jet of flame blasting from a bronze cannon pipe, roaring fire whoosh splitting into three crackling streams, mid-low pitch |
| `q-impact` | 0.8 | three small fiery explosions in quick succession, sharp bursting pops with crackle and ember sizzle, mid pitch, punchy |
| `e-anticipation` | 0.6 | heavy stone and magma shell grinding shut, deep rocky scrape and glowing hiss, low pitch, short |
| `e-climax` | 0.7 | golden blade slash cutting across a rock shell, bright metallic swish with a ringing scrape, quick, mid-high pitch |
| `e-impact` | 0.9 | magma shell shattering into sparks, crunchy rock crack with a burst of hot glassy sparks and a short sizzle, mid pitch |
| `r-anticipation` | 0.8 | volcano about to erupt, deep ground rumble building with grinding rock and bubbling lava, very low pitch, tense |
| `r-climax` | 1.3 | massive lava column erupting upward, huge roaring fire and molten rock geyser surge with a deep bass boom, powerful, low pitch |
| `r-impact` | 1.5 | molten lava splashing down over stone, heavy wet fiery splatter and sizzling crackle with deep thuds, fading into low rumble and hiss |

## Regenerate (repo root, key in env `ELEVENLABS_API_KEY`; never print or store it)
```
python scripts/audio/el_voice.py design <hero> --brief "..." --text "100-1000 char sample"
python scripts/audio/el_voice.py create <hero> --pick N --name "Name"   # writes voice.json
python scripts/audio/el_voice.py lines  <hero>                          # reads lines.json, 2 takes each
python scripts/audio/el_sfx.py <hero> [--only q,r]                      # reads sfx.json
bash scripts/audio/to_ogg.sh <hero>
bash scripts/audio/mux_cinderclaw.sh                                    # per-hero hit times; copy and edit for other heroes
bash scripts/audio/voices_reel.sh <hero>
```
`mux_review.sh <hero> <skill> <clip> t_ant t_climax t_impact [voice_event t_voice]` places the three beats at
those clip times (impact transient on the hit frame), voice about 3 dB under the SFX peak, then `alimiter`.
Set `VAR=b` or `VOICE_TAKE=b` to audition the other variant.

Hit times used (clip-v3 timeline, read by eye): basic 5.12, p 2.30 (no hit, flare peak), q 7.55, e 9.65, r 7.85.
Note: clips-v3 are rendered at speed 0.6 (slow-mo), so in the review mp4 the VFX run about 1.7x longer than in the game while
the SFX play at natural length; expect the sound to look short against the video.
