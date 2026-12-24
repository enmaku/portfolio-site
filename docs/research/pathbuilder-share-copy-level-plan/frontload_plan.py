#!/usr/bin/env python3
"""Print the front-load-with-lookahead plan #689's solver picks for one export (research for #691).

Usage: python3 -I frontload_plan.py <dir holding #689's solve.py> <export.json> <pf2e>/packs/pf2e
solve.py is on branch research/level-plan-backfill (docs/research/level-plan-backfill/solve.py).
Pin Foundry pf2e at 909e0d08: at a70593f7 Additional Lore has no rule elements and the export
comes out "impossible".
"""
import sys, json
sys.path.insert(0, sys.argv[1])
import solve
fd = solve.Foundry(sys.argv[3])
b = json.load(open(sys.argv[2]))['build']
ev, tgt = solve.build_events(fd, b, [])
for vi, v in enumerate(solve.expand_scheduled(ev, tgt)):
    p = solve.Problem(v, tgt)
    n = p.solve()
    print('variant', vi, 'plans', n)
    if n:
        p.options_per_event()
        ok, plan = p.greedy(solve.rule_frontload, True)
        print(' front-load + lookahead legal:', ok)
        for step in plan:
            print('  ', step)
