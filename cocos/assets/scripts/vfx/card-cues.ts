// Reuse the painted studies from match-v4. One sheet, one shared texture.
import {gfx, JsonAsset, Node, Rect, resources, Size, Sprite, SpriteFrame, UIOpacity, UITransform} from "cc";
import {box,frameOf} from "../ui/kit";
type Entry = {blend:string;frames:{x:number;y:number;w:number;h:number}[]};
type Layer = {add:boolean; frames:SpriteFrame[]};
const cache = new Map<string,Layer>();
const path="vfx/match/interaction-1-spritesheet";
let pending:Promise<void>|undefined;
export const warmCues = ():Promise<void> => pending ??= Promise.all([
  frameOf(path), new Promise<JsonAsset|null>(resolve=>resources.load(path,JsonAsset,(e,j)=>resolve(e?null:j))),
]).then(([page,atlas])=>{
  if(!page || !atlas?.json){pending=undefined;return;}
  for(const [key,item] of Object.entries(atlas.json.items as Record<string,Entry>)){
    cache.set(key,{add:item.blend==="add",frames:item.frames.map(({x,y,w,h})=>{
      const f=new SpriteFrame();
      f.texture=page.texture;
      f.rect=new Rect(x,y,w,h);
      f.originalSize=new Size(w,h);
      f.packable=false;
      return f;
    })});
  }
});
export const cue = (parent:Node,key:string) => {
  const n=box("cue-"+key,parent,1,1);
  const sp=n.addComponent(Sprite);
  sp.sizeMode=Sprite.SizeMode.CUSTOM;
  const op=n.addComponent(UIOpacity);
  op.opacity=0;
  return (x:number,y:number,size:number,opacity:number,t=0,angle=0):void=>{
    if(!n.isValid)return;
    const cell=cache.get(key);
    if(!cell)return;
    const frame=cell.frames[Math.round(Math.min(1,Math.max(0,t))*(cell.frames.length-1))];
    if(sp.spriteFrame!==frame){
      sp.spriteFrame=frame;
      const blend=sp as unknown as {srcBlendFactor:number;dstBlendFactor:number;_updateBlendFunc?:()=>void};
      blend.srcBlendFactor=gfx.BlendFactor.SRC_ALPHA;
      blend.dstBlendFactor=cell.add?gfx.BlendFactor.ONE:gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
      blend._updateBlendFunc?.();
    }
    n.getComponent(UITransform)!.setContentSize(size,size);
    n.setPosition(x,y);
    n.angle=angle;
    op.opacity=Math.round(Math.min(1,Math.max(0,opacity))*255);
  };
};
