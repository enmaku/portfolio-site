#!/usr/bin/env python3
"""Compare #689's results with this solver's.  python3 -I compare.py <old results.json> <new results.json>

Prints the status counts side by side, the status changes, and every export that is still
impossible, unmodelled or unfinished with its cause and the notes that explain it."""
import collections, json, sys

old = {r['file']: r for r in json.load(open(sys.argv[1]))}
new = {r['file']: r for r in json.load(open(sys.argv[2]))}
order = ['unique', 'ambiguous', 'unfinished', 'impossible', 'unmodelled']
co = collections.Counter(r['status'] for r in old.values())
cn = collections.Counter(r['status'] for r in new.values())
print('| Status | #689 | #690 |')
print('| --- | ---: | ---: |')
for s in order:
    print(f'| {s} | {co[s]} | {cn[s]} |')
print(f'| all | {sum(co.values())} | {sum(cn.values())} |')
print('\nchanges:')
moves = collections.Counter((old[f]['status'], new[f]['status']) for f in new if f in old)
for (a, b), n in sorted(moves.items()):
    if a != b:
        print(f'  {a} -> {b}: {n}')
for f in sorted(new):
    a, b = old.get(f, {}).get('status'), new[f]['status']
    if a != b:
        print(f'  {f}: {a} -> {b}  {new[f].get("cause", "")}  [{" ".join(sorted(set(n for n in new[f]["notes"] if n.startswith(("hand", "alias", "suffix")))))}]')
print('\nstill not solved:')
for f in sorted(new):
    r = new[f]
    if r['status'] in ('impossible', 'unmodelled'):
        print(f'  {r["status"]:10} {f} {r.get("cause", "")} untrained={r.get("untrained_grants")} notes={sorted(set(r["notes"]))}')
plans = [(f, old[f].get('plans'), new[f].get('plans')) for f in new if f in old and old[f].get('plans') and new[f].get('plans')]
lower = sum(1 for f, a, b in plans if b < a)
higher = sum(1 for f, a, b in plans if b > a)
print(f'\nsolved in both: {len(plans)}; fewer plans now {lower}, more {higher}, same {len(plans) - lower - higher}')
