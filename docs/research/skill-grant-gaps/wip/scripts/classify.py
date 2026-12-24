import json,re,collections,sys
rows=json.load(open(sys.argv[1]))
CORE=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']
SKRE=r'\b('+'|'.join(CORE)+r')\b'
EXCL=re.compile(r"if you(?:'re| are)( an?)? (expert|master|legendary|trained) in|even if you(?:'re| are)n'?t trained|aren't trained|animal companion|familiar|construct|eidolon|minion|mount\b|bonus|whichever you|for which you|you(?:'re| are) at least|instead of your normal starting skill|circumstance|if you are legendary|when you become (an )?(expert|master|legendary)|Prerequisite|Recall Knowledge check|you can use|can attempt", re.I)
out=[]
for r in rows:
    ss=[s for s in r['text'] if (re.search(SKRE+r'|\bskill|\bLore\b',s,re.I)) and not EXCL.search(s)]
    if not ss: continue
    named=sorted({k for s in ss for k in CORE if re.search(r'\b'+k+r'\b',s,re.I)})
    cov=set(r['covered'])
    gap=[k for k in named if k not in cov and not ({'choice','choiceset'}&cov)]
    lore=any(re.search(r'\bLore\b',s) for s in ss) and not ({'lore','choice','choiceset'}&cov)
    choice=any(re.search(r"of your choice|choose|either|your choice|additional skill|skill increase|another skill|(deity|bloodline|order|mystery|patron|style|racket|way)'s|divine skill|associated skill",s,re.I) for s in ss) and not ({'choice','choiceset'}&cov)
    inc=any(re.search(r'skill increase|increases? to (expert|master|legendary)|becomes? (an )?(expert|master|legendary)|you(?:\'re| are| become) an? (expert|master|legendary)',s,re.I) for s in ss)
    if gap or lore or choice or (inc and not cov):
        r.update(gap=gap,gaplore=lore,gapchoice=choice,inc=inc,ss=ss); out.append(r)
json.dump(out,open(sys.argv[2],'w'),indent=1)
print(len(out),collections.Counter(r['pack'] for r in out))
for r in out:
    print('##',r['pack'][:5],r['boundary'],r['name'],'L',r['level'],r['title'].replace('Pathfinder ','')[:22],'cov',r['covered'],'gap',r['gap'],'L' if r['gaplore'] else '','C' if r['gapchoice'] else '','I' if r['inc'] else '')
    for s in r['ss'][:3]: print('    ',s[:200])
