import sys, json, collections
sys.path.insert(0, sys.argv[1])
import solve
fd = solve.Foundry('/private/tmp/claude-501/s/268792068869/scratchpad/level-plan/repos/pf2e/packs/pf2e')
for f in sys.argv[2:]:
    b = json.load(open(f))['build']; notes=[]
    ev, tgt = solve.build_events(fd, b, notes)
    print('==', f.split('/')[-1], {k:v for k,v in tgt.items() if v}, sorted(set(notes)))
    for v in solve.expand_oneof(ev, tgt)[:1]:
        for e in v:
            if e['kind'] in('fixed','choice','free','inc'): print('  L%-2d %-6s %-28s r%s %s'%(e['level'],e['kind'],str(e.get('target') or e.get('options') or e.get('n') or '')[:28],e.get('rank',''),str(e.get('src'))[:50]))
    print('  untrained', solve.CTX.get('untrained'))
