import json,sys
for p in sys.argv[1:]:
    b=json.load(open(p))['build']
    print('=====',p.split('fixtures/')[-1])
    print(b['class'],b['level'],'|',b.get('ancestry'),'/',b.get('heritage'),'| bg:',b.get('background'),'| deity:',b.get('deity'),'| dual:',b.get('dualClass'))
    print('profs:',{k:v for k,v in b['proficiencies'].items() if k in ['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'] and v})
    print('lores:',b.get('lores'))
    print('abil:',{a:b['abilities'][a] for a in ['str','dex','con','int','wis','cha']}, 'bd:',b['abilities'].get('breakdown'))
    print('feats:',[tuple(t[:4]) for t in b['feats']])
    print('specials:',b['specials'])
