#!/usr/bin/env python3
"""Tables for ../skill-grant-gaps.md (copied from #689) from solve.py's --out JSON.  python3 -I summarise.py results.json"""
import collections, json, statistics, sys

rows = json.load(open(sys.argv[1]))


def folder(f):
    if f.startswith('pathbuilder-exports/'):
        return 'pathbuilder-exports'
    p = f.split('/')
    return 'pathmuncher/' + (p[2] if len(p) > 3 else 'root')


order = ['unique', 'ambiguous', 'unfinished', 'impossible', 'unmodelled']
tab = collections.defaultdict(collections.Counter)
for r in rows:
    tab[folder(r['file'])][r['status']] += 1
    tab['all'][r['status']] += 1
print('| Set | Exports | ' + ' | '.join(order) + ' |')
print('| --- | ---: | ' + ' | '.join('---:' for _ in order) + ' |')
for k in ['pathmuncher/root', 'pathmuncher/edge', 'pathmuncher/generated', 'pathbuilder-exports', 'all']:
    c = tab[k]
    print(f'| {k} | {sum(c.values())} | ' + ' | '.join(str(c[o]) for o in order) + ' |')

solved = [r for r in rows if r['status'] in ('unique', 'ambiguous')]
print('\nsolved', len(solved))
seq_unique = sum(1 for r in solved if r.get('increase_sequences') == 1)
print('increase sequence forced (exactly one):', seq_unique)
for r in solved:
    if r.get('increase_sequences') == 1:
        print('   ', r['file'], r['level'], 'plans', r['plans'])
lv20 = [r for r in solved if r['level'] == 20]
if lv20:
    seqs = sorted(r['increase_sequences'] for r in lv20)
    print('level 20: n', len(lv20), 'increase sequences min/median/max', seqs[0], seqs[len(seqs) // 2], seqs[-1])
    fr = [r['forced_increases'] / max(1, r['increase_slots']) for r in lv20]
    print('level 20: share of increase slots forced, mean', round(statistics.mean(fr), 3), 'max', round(max(fr), 3))
    print('level 20: increase slots with exactly one option, total', sum(r['forced_increases'] for r in lv20), 'of', sum(r['increase_slots'] for r in lv20))
low = [r for r in solved if r['level'] < 20]
for r in low:
    print('   low', r['file'], 'lvl', r['level'], 'plans', r['plans'], 'inc seqs', r['increase_sequences'], 'forced inc', r['forced_increases'], '/', r['increase_slots'])
tb = collections.Counter()
for r in solved:
    for k, v in r['tiebreak'].items():
        tb[(k, 'naive')] += v['naive_legal']
        tb[(k, 'lookahead')] += v['lookahead_legal']
print('\ntie-break legal (of', len(solved), '):')
for k in ['front-load', 'breadth-first', 'alphabetical']:
    print(f'  {k}: naive {tb[(k, "naive")]}  with lookahead {tb[(k, "lookahead")]}')
# agreement between rules on increases
agree = collections.Counter()
for r in solved:
    a = r['tiebreak']['front-load']['increases']
    b = r['tiebreak']['breadth-first']['increases']
    agree['same'] += a == b
    agree['slots differ'] += sum(1 for x, y in zip(a, b) if x != y)
    agree['slots'] += len(a)
print('front-load vs breadth-first:', dict(agree))
notes = collections.Counter(n.split(':')[0] if not n.startswith('hand') else n for r in rows for n in set(r.get('notes', [])))
print('\nnotes:', dict(notes))
print('\nimpossible / unmodelled:')
for r in rows:
    if r['status'] in ('impossible', 'unmodelled'):
        print(f"| `{r['file']}` | {r['cls']} {r['level']} | {r['status']} | {r.get('cause', '')} |")
