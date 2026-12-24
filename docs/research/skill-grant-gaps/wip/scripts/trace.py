import sys, json, collections
sys.path.insert(0, sys.argv[1])
import solve
fd = solve.Foundry('/private/tmp/claude-501/s/268792068869/scratchpad/level-plan/repos/pf2e/packs/pf2e')
for f in sys.argv[2:]:
    b = json.load(open(f))['build']; notes=[]
    ev, tgt = solve.build_events(fd, b, notes)
    print('==', f.split('/')[-1], b['class'], '|', b['background'], '|', b['heritage'], '| deity', b.get('deity'))
    print('  targets', {k:v for k,v in tgt.items() if v})
    for e in ev:
        if e['kind']=='fixed': print('  L%-2d fixed  %-22s r%d  %s'%(e['level'],e['target'],e['rank'],e['src']))
        elif e['kind']=='choice': print('  L%-2d choice %-22s r%d  %s'%(e['level'],str(e['options'])[:22],e['rank'],e['src']))
        elif e['kind']=='free': print('  L%-2d free x%d  %s'%(e['level'],e['n'],e['src']))
    incs=[e['level'] for e in ev if e['kind']=='inc']
    print('  incs', len(incs), incs, ' notes', sorted(set(notes)))
