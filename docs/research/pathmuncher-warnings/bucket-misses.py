"""Research script for #683: sorts the name_unmatched warnings of a run (warnings.json or
warnings-fresh.json) into buckets against the Foundry pf2e clone at the corpus SHA.
  python3 -I docs/research/pathmuncher-warnings/bucket-misses.py ~/code/foundry-pf2e warnings-fresh.json
Buckets (first that applies):
  in_corpus       the exact name exists in Foundry (should have matched; see cache-eviction.cjs)
  pb_suffix       the export adds a decoration Foundry lacks: "(Amped)", "(Archetype)", "[Reaction]",
                  "(Land)", "(Aquatic)", " - Melee" ...; the base name exists
  foundry_suffix  Foundry adds a disambiguating "(Rogue)", "(Orc)", "(Spontaneous)" ...; the export's bare
                  name equals a Foundry name with that suffix stripped
  other           everything else, sorted by hand in the findings
"""
import collections, glob, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
packs = os.path.join(sys.argv[1], 'packs', 'pf2e')
SKIP = re.compile(r'(bestiary|npc|hazard|effects?$|campaign|pfs-|adventure|journals|macros|rollable|-bestiary)')
key = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower().replace("'", '').replace('\u2019', '')).strip()
exact, stripped = collections.defaultdict(list), collections.defaultdict(list)
for f in glob.glob(os.path.join(packs, '**', '*.json'), recursive=True):
    top = os.path.relpath(f, packs).split(os.sep)[0]
    if SKIP.search(top):
        continue
    try:
        d = json.load(open(f))
    except Exception:
        continue
    if not isinstance(d, dict) or 'name' not in d:
        continue
    exact[key(d['name'])].append(d['name'])
    m = re.match(r'^(.*?)\s*\(([^)]*)\)$', d['name'])
    if m:
        stripped[key(m.group(1))].append(d['name'])
w = json.load(open(os.path.join(here, sys.argv[2])))
rows = collections.defaultdict(lambda: {'count': 0, 'files': set(), 'path': None})
for x in w['warnings']:
    if x['code'] != 'name_unmatched':
        continue
    n = re.search(r'"(.*)"', x['detail']).group(1)
    r = rows[n]; r['count'] += 1; r['files'].add(x['file']); r['path'] = x['path'].split('[')[0]
buckets = collections.defaultdict(list)
for n, r in rows.items():
    base = re.sub(r'\s*(\[[^\]]*\]|\([^)]*\)|\s-\s.*)$', '', n)
    if key(n) in exact:
        b, why = 'in_corpus', exact[key(n)][0]
    elif base != n and key(base) in exact:
        b, why = 'pb_suffix', exact[key(base)][0]
    elif key(n) in stripped:
        b, why = 'foundry_suffix', ', '.join(sorted(set(stripped[key(n)])))
    else:
        b, why = 'other', ''
    buckets[b].append((n, r['count'], r['path'], sorted(r['files'])[0], why))
summary = {b: {'names': len(v), 'warnings': sum(x[1] for x in v)} for b, v in buckets.items()}
print(json.dumps(summary))
for b, v in buckets.items():
    print(f'\n## {b}')
    for n, c, p, f, why in sorted(v):
        print(f'{c:3}  {n}  [{p}; {f}]  -> {why}')
