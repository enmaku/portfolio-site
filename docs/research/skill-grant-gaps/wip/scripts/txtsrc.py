import sys, json, re
sys.path.insert(0, '/private/tmp/claude-501/s/268792068869/scratchpad/skill-grants/wt/docs/research/level-plan-backfill')
import solve
fd = solve.Foundry('/private/tmp/claude-501/s/268792068869/scratchpad/level-plan/repos/pf2e/packs/pf2e')
PAT = re.compile(r'(become|becomes|you\'re|you are|increases? to|rank (in|for)[^.]{0,40}to) (trained|expert|master|legendary)|skill increase|trained in (an |one )?(additional|another) skill|plus one skill', re.I)
for f in sys.argv[1:]:
    b = json.load(open(f))['build']
    print('==', f.split('/')[-1], b['class'], b['background'], b['heritage'])
    names = [(t[0], t[3] if len(t) > 3 else None, t[2] if len(t)>2 else None) for t in b['feats']] + [(s, None, 'special') for s in set(b['specials'])]
    for n, lv, ty in names:
        it = fd.find(n)
        if not it: continue
        t = re.sub('<[^>]+>', '', it['system'].get('description', {}).get('value', ''))
        m = PAT.search(t)
        if m and not solve.item_grants(fd, it, 1):
            i = max(0, m.start() - 120)
            print('  ', n, lv, ty, '|', t[i:m.end() + 120].replace('\n', ' '))
