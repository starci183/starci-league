import { UITransform } from "cc";
import { over } from "../helpers";
import { boardCardAt } from "../swap";
import { registerSkillVfx } from "../registry";
import type { Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { centreOf, draw, jolt, kill, lay, loadPage } from "./sangrath";

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const envelope = (t: number) => smooth(t * 5) * smooth((1 - t) * 3);
const names = { a: "Huyết ấn", b: "Hồng ngọc vỡ", c: "Hỏa mạch" };
for (const [style, name] of Object.entries(names)) {
  defineVariant("sangrath-" + style, "sangrath", name, () => {
    const pages = new Map<string, ReturnType<typeof loadPage>>();
    function page(slot: string) {
      const cached = pages.get(slot);
      if (cached) return cached;
      const result = slot === "r"
        ? Promise.all([loadPage("flight-r-1"),loadPage("flight-r-2")])
            .then(([poses,lights]) => poses && lights ? { ...poses, ...lights } : null)
        : loadPage(slot === "p" ? "flight-p-1" : "moon-"+style+"-"+slot+"-1");
      pages.set(slot,result);
      return result;
    }
    // Warm a selected kit once. Time the strike only after its page is ready.
    for (const slot of ["p", "basic", "q", "e", "ebreak", "r"]) void page(slot);
    function effect(key: string, slot: string, seconds: number, impact: number, label: string) {
      registerSkillVfx(key, async (ctx: VfxCtx) => {
        const kit = await page(slot);
        if (!kit || !ctx.layer.isValid) return;
        const src = centreOf(ctx, ctx.from);
        const target = ctx.to[0] ?? ctx.from;
        const dst = centreOf(ctx, target);
        const w = boardCardAt(ctx.layer, ctx.from)?.getComponent(UITransform)?.width || 186;
        const scale = w / (171 * 210 / 298.7);
        const dir = src.y < dst.y ? 1 : -1;
        const turn = style === "b" ? -1 : 1;
        const offset = (p: Pt, x: number, y: number) => ({ x: p.x + x*w, y: p.y + y*w });
        const layers = new Map<string, ReturnType<typeof lay>>();
        // The same painted frames can run at different points on a trail.
        function show(name: string, p: Pt, a: number, k: number, rot = 0, f = 0, mir = false) {
          if (!layers.has(name)) layers.set(name, lay(ctx, kit!, name.split(":")[0]));
          draw(layers.get(name)!, p, { a, k: k*scale, rot, f, mir });
        }
        function stages(id: string, p: Pt, a: number, k: number, t: number, rot = 0) {
          for (let i = 0; i < 4; ++i)
            show(id + ":" + i, p, a * clamp(1 - Math.abs(3*clamp(t) - i)), k, rot, i);
        }
        const melee = slot === "basic" || slot === "q";
        const heavy = slot === "q";
        let reported = false;
        try {
          await over(ctx.layer, seconds, t => {
            const rise = smooth(t / impact);
            const post = clamp((t - impact) / (1 - impact));
            const fade = 1 - smooth(post);
            const burst = smooth((t - impact + .08) / .08);
            const pulse = burst * (1 - smooth(post * 2.45));
            if (key === "sangrath_return") {
              // Two sides of the same axis. They never exchange sides, even
              // on a reflected cast. Leave the middle open until chest contact.
              const heart = offset(dst,0,-.175);
              const dx = heart.x-src.x, dy = heart.y-src.y;
              const span = Math.hypot(dx,dy) || 1;
              const path = (time: number, side: number) => {
                const u = clamp(time);
                const p = u*(.78+.22*u);
                const spread = .175 + .255*smooth(p/.38) + .055*Math.sin(p*Math.PI);
                const closing = 1-smooth((p-.76)/.24);
                const arc = side * spread * closing;
                return {x:src.x+dx*p-dy/span*arc*w, y:src.y+dy*p+dx/span*arc*w};
              };
              const fly = t/impact;
              for (const side of [-1,1]) {
                const time = fly - (side===turn ? .052*(1-rise) : 0);
                // Aim each painted tail back along its own path. A tangent
                // extended past a bend would put its light across the gap.
                for(let i=5;i>=0;i--) {
                  const u = time-i*.062;
                  const head = path(u,side), tail = path(u-.18,side);
                  const a = Math.atan2(head.y-tail.y,head.x-tail.x);
                  const life = smooth(u*9)*(1-smooth((u-1)/.045))*(1-smooth(post*3.8));
                  const k = (1-.097*i)*(.57+.43*smooth(u/.28))*(1-.26*smooth((u-.77)/.23));
                  const d = (i<3 ? .345 : .24)*k;
                  const pt = offset(head,-Math.cos(a)*d,-Math.sin(a)*d);
                  show((i<3?"comet:":"ribbon:")+side+":"+i,pt,life*(1-.156*i),k,a-Math.PI/2);
                  if(i===0) {
                    const core = k*(1-.31*smooth((u-.88)/.12));
                    show("p-glow:head"+side,head,.68*life,.54*core);
                    show("spark:head"+side,head,.96*life,.42*core,a);
                  }
                }
              }
              // No shared light before the actual positive heal event.
              const contact = t>=impact ? 1 : 0;
              const catchLight = contact*(1-smooth(post*2.1));
              show("p-glow:join",heart,.98*catchLight,1.42-.65*post);
              show("crown",offset(heart,0,.19+.12*post),contact*fade,1.19+.36*smooth(post*2));
              for (const side of [-1,1]) {
                const curl = smooth(post*1.28);
                show("talon:"+side,offset(heart,side*(.13+.18*curl),.04+.21*curl),
                  .92*contact*fade,.74+.09*post,.48-1.18*curl,0,side<0);
              }
              show("spark:catch",heart,catchLight,1.02+.16*post,.27+post*.74);
            } else if (slot === "p") {
              // A brief contraction, then the breastplate splits outward. The
              // payment stays local and the number is emitted only at the break.
              const crack = offset(src,0,-.06);
              const open = 1-(1-post)**3;
              const focus = smooth(t*7);
              show("p-glow",crack,.74*pulse,.84+.35*open);
              show("fissure",crack,focus*(1-smooth(post*3.6)),1.13-.20*rise);
              for (const side of [-1,1]) {
                show(side<0?"left":"right",offset(crack,side*.245*open,-.17*post),
                  burst*fade,.85+.14*open,-side*.38*open);
                show("talon:"+side,offset(crack,side*(.15+.24*(1-rise)+.26*open),-.03-.12*post),
                  focus*fade*.86,.58+.27*open,-.68+.24*rise+.26*open,0,side<0);
                for (let i=0;i<3;i++) {
                  const u=clamp(post*1.17-i*.07);
                  const rad=(.41+.10*i)*(1-(1-u)**3);
                  const angle=(i-1)*.64-.12;
                  const tip=offset(crack,side*rad*Math.cos(angle),rad*Math.sin(angle)-.22*u*u);
                  show("splinter:"+side+":"+i,tip,.93*envelope(u),.32-.17*u,angle-.66-.31*u,0,side<0);
                }
              }
            } else if (melee) {
              // Local melee. Accelerate through contact, hold the edge, then let the tip clear the portrait.
              const sweep = smooth((t - impact + .24) / .24);
              const release = smooth((post-.14)/.64);
              const angle = heavy ? .56 : -.86;
              const d = (sweep - 1)*.37 + release*.27;
              const pt = offset(dst,d*dir,angle*d*dir);
              const a = smooth((t - impact + .235)/.15) * (1-smooth((post-.18)*1.45));
              if (heavy) {
                const pull = rise*(1-smooth(post*1.75));
                show("q-swirl",dst,.87*pull,.8+.17*post, .2+.52*sweep,0);
                show("q-swirl:back",dst,.55*pull,.87,-.12+.38*sweep,1);
                show("cleave:echo",offset(pt,-dir*.09,-dir*.09),.46*a,.84,-.54+.41*sweep);
                show("cleave",offset(pt,-.055,.08),a,.74+.14*sweep,-.57+.59*sweep+.33*release);
              } else {
                show("cut:edge",pt,.56*a,1.56,-1.96+.38*sweep+.17*release);
                show("cut",pt,a,1.56,-1.88+.38*sweep+.14*release);
              }
              const strength = heavy ? 1.44 : 1.06;
              stages("b-hit",dst,burst*fade,strength,post*1.17,angle);
              show("spark",dst,.97*pulse,strength*(.82+post*.72),heavy ? .06 : -1.4);
              show("spark:centre",dst,.84*pulse,strength*.7,heavy ? -.6 : -.15);
              if(heavy) for(let i=0;i<6;i++){
                const r=(i%3-1)*.36+.58+(i>=3?Math.PI:0);
                const len=(.63+.13*(i%3))*(1-(1-post)**3);
                show("q-spray:"+i,offset(dst,Math.cos(r)*len,Math.sin(r)*len),burst*fade,.42+.14*fade,r,i);
              }
              else show("b-burst",dst,burst*fade,1+post*.42,angle);
            } else if (slot === "e") {
              const size = .55+.46*rise+.025*Math.sin(post*5);
              for(let i=0;i<2;i++) show("e-ribbon:"+i,offset(src,(i-.5)*.77,(rise-.66)*.48),
                envelope(t)*(1-smooth(post*1.5)),1,(i-.5)*.7,i);
              stages("e-bubble",src,.96*envelope(t),size,smooth(t*1.45));
              show("shell",src,.76*rise*fade,.84*size,.26*(1-rise));
              const r=.05+rise*.76+post*.69;
              show("e-glint",offset(src,Math.cos(r)*.66,Math.sin(r)*.66),rise*fade,1.08);
            } else if (slot === "ebreak") {
              stages("x-burst",src,envelope(t),.62+.21*smooth(t),t);
              show("x-flash",offset(src,0,.45),pulse,.58);
            } else {
              const end = key.endsWith("expire");
              const revive = key.endsWith("consume");
              const live = smooth(t*9)*(1-smooth((t-.79)/.21));
              // Timing is baked into the rig. Play it forward once, including
              // recovery. The short expiry uses only the final folding motion.
              const pose = Math.round(end ? 44+19*t : 63*t);
              const beat = smooth((t-.31)*9)*(1-smooth((t-.59)*5));
              const heart = offset(src,0,-.045);
              const wingK = 1.30;
              const shoulder = .205;
              for (const side of [-1,1]) {
                // Registered root (32,118) from top left. Counter the atlas
                // offset so the root stays on the same joint through the fold.
                const centre = offset(src,side*(shoulder+96/256*wingK),.125-10/256*wingK);
                show("wing:"+side,centre,live,wingK,0,pose,side<0);
              }
              for (const side of [-1,1]) {
                const q=clamp((t-.08)*1.24);
                stages("r-flame:"+side,offset(heart,side*(.27+.24*q),-.09+.32*q),
                  .62*live,.37+.1*beat,q,-side*.29);
                show("talon:"+side,offset(heart,side*.238,.048),live*.94,.53,-.45,0,side<0);
              }
              show("p-glow",heart,(revive?1:.86)*live*(.48+.52*beat),1.02+.33*pulse);
              show("crown",offset(heart,0,.052),live*(.61+.39*beat),.88+.28*beat);
              for(let i=0;i<8;i++) {
                const u=clamp((t-.28-.026*i)*1.93);
                const side=i%2 ? 1 : -1;
                const v=1-(1-u)**2;
                const p=offset(heart,side*v*(.49+.12*i),(.27+.26*(i%3))*v-.4*u*u);
                show("r-ember:"+i,p,envelope(u)*live,.39+.42*(1-u),.59*i,i%6);
              }
            }
            if (!reported && t >= impact) {
              reported = true;
              ctx.onBeat?.(0);
              if (slot === "p" && key !== "sangrath_return") jolt(ctx.layer,ctx.from,2.3,-Math.PI/2,.145);
              if (melee) jolt(ctx.layer,target,heavy?5:3,(heavy ? .6 : -.78) + (dir < 0 ? Math.PI : 0),heavy ? .2 : .15);
            }
          });
        } finally {
          kill(...layers.values());
        }
      }, label);
    }
    effect("sangrath_price", "p", .46, .33, "Trả Máu");
    effect("sangrath_p", "p", .46, .33, "Blood Price");
    effect("sangrath_return", "p", .86, .64, "Hút Máu");
    effect("basic_sangrath", "basic", .51, .42, "Đánh thường");
    effect("sangrath_q", "q", .74, .44, "Blood Slash");
    effect("sangrath_e", "e", .78, .51, "Sanguine Guard");
    effect("sangrath_shield_break", "ebreak", .46, .31, "Vỡ khiên");
    effect("sangrath_r", "r", 1.48, .41, "Demon Reborn");
    effect("sangrath_demon_expire", "r", .55, .6, "Hết Dạng Quỷ");
    effect("sangrath_demon_consume", "r", .92, .45, "Thoát chết");
  });
}
