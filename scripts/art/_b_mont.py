from PIL import Image
ids="root taunt blind stone-form frenzy haste switcheroo net-trap".split()
M=Image.new("RGB",(4*400,2*400),"white")
for i,n in enumerate(ids):
    im=Image.open(f"art/spells/v2/{n}/guide/guide-color.png").convert("RGBA");bg=Image.new("RGBA",im.size,(235,235,235,255));bg.alpha_composite(im)
    M.paste(bg.convert("RGB").resize((400,400)),((i%4)*400,(i//4)*400))
M.save("C:/Users/Hi/AppData/Local/Temp/claude/s/714489385622/scratchpad/m.png")
