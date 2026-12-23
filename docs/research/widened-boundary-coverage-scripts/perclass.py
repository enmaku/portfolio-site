import json,glob,os,sys,re
root=sys.argv[1]
SHEET={"ActiveEffectLike","FlatModifier","BaseSpeed","MartialProficiency","Sense","Resistance","Weakness","Immunity","DexterityModifierCap","CreatureSize","TempHP","SpecialResource","CraftingAbility","ActorTraits"}
cf={}
for f in glob.glob(root+"/class-features/**/*.json",recursive=True):
  d=json.load(open(f))
  if isinstance(d,dict) and "name" in d: cf[d["name"]]=d
for slug in sys.argv[2:]:
  c=json.load(open(f"{root}/classes/{slug}.json"));s=c["system"]
  print("=====",c["name"],"spellcasting",s["spellcasting"],"hp",s["hp"],"key",s["keyAbility"]["value"])
  for it in sorted(s["items"].values(),key=lambda i:i["level"]):
    n=it["uuid"].split("Item.",1)[1]; d=cf.get(n)
    if not d: print("  ?",n); continue
    ks=sorted({r.get("key") for r in d["system"].get("rules",[])})
    sf=[k for k,v in (d["system"].get("subfeatures") or {}).items() if v]
    p=d["system"]["publication"]
    print(f"  {it['level']:>2} {n} [{','.join(ks)}] sf={sf} {p['license']}{'' if p['remaster'] else ' LEGACY'}")
