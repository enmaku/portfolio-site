"""Survey of spellCasters / focus in Pathbuilder exports. Usage:
python3 -I survey.py <pathmuncher>/tests/fixtures/pathbuilder docs/critcrafter/fixtures/pathbuilder-exports <foundry-pf2e>/packs/pf2e/spells
"""
import collections as C, json, pathlib, sys

base = {}
for p in pathlib.Path(sys.argv[3]).rglob('*.json'):
    if not p.name.startswith('_'):
        s = json.loads(p.read_text())
        base[s['name'].lower()] = 0 if 'cantrip' in s['system']['traits']['value'] else s['system']['level']['value']

def groups(gs):
    out = C.defaultdict(list)
    for g in gs or []: out[g['spellLevel']] += g['list']
    return out

def survey(root):
    n, ex = C.Counter(), C.defaultdict(set)
    def hit(key, name): n[key] += 1; ex[key].add(name)
    for p in sorted(pathlib.Path(root).rglob('*.json')):
        d = json.loads(p.read_text()); b = d.get('build', d)
        if not isinstance(b, dict) or 'spellCasters' not in b: continue
        name = str(p.relative_to(root))[:-5]; hit('exports', name)
        if b['spellCasters']: hit('exports with casters', name)
        for c in b['spellCasters']:
            hit('casters', name)
            kind = 'innate' if c.get('innate') else c['name'] if c['name'] in ('Cleric Font', 'Eidolon', 'Other Spells (Staves etc)') else 'archetype' if c['name'].startswith('Archetype') else c['spellcastingType'] or 'type ""'
            S, P = groups(c['spells']), groups(c.get('prepared'))
            state = lambda g: 'filled' if any(g.values()) else 'empty groups' if g else '[]'
            hit(f'{kind}: spells {state(S)}, prepared {state(P)}', name)
            if c.get('blendedSpells'): hit('blendedSpells used', name)
            if c['focusPoints']: hit('caster focusPoints != 0', name)
            if kind == 'innate':
                hit(f"innate ability {c['ability']}", name)
                if b['level'] >= 12: hit(f"innate proficiency {c['proficiency']} at level 12+", name)
            for r, names in P.items():
                if len(set(names)) < len(names): hit('prepared: a spell repeated in a rank', name)
                for x in names:
                    if any(S.values()) and not any(x in v for v in S.values()): hit('prepared: spell missing from a filled spellbook', name)
                    if 0 < base.get(x.split(' (')[0].lower(), 0) < r: hit('prepared: heightened spell', name)
            for r, names in S.items():
                for x in names:
                    if 0 < base.get(x.split(' (')[0].lower(), 0) < r: hit(f'{kind}: spells entry above base rank', name)
        entries = [(t, a, e) for t, v in (b.get('focus') or {}).items() for a, e in v.items()]
        for t, a, e in entries:
            hit('focus entries', name)
            if t == 'Unassigned': hit('focus Unassigned', name)
            if e['itemBonus']: hit('focus itemBonus != 0', name)
        if b.get('focusPoints') and not entries: hit('focus pool without a focus entry', name)
    for k in sorted(n): print(f'{n[k]:5} in {len(ex[k]):3} exports  {k}  e.g. {", ".join(sorted(ex[k])[:3])}')

for r in sys.argv[1:3]: print('\n#', r.split('/')[-1]); survey(r)
