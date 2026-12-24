"""Research script for #683: for every name_unmatched in warnings.json, list the Foundry pf2e entries
(clone at the corpus SHA) whose name is closest, to help sort misses by hand.
  python3 -I docs/research/pathmuncher-warnings/classify-candidates.py ~/code/foundry-pf2e
"""
import difflib, glob, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
packs = os.path.join(sys.argv[1], 'packs', 'pf2e')
key = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower().replace("'", '').replace('\u2019', '')).strip()
index = {}
for f in glob.glob(os.path.join(packs, '**', '*.json'), recursive=True):
    try:
        d = json.load(open(f))
    except Exception:
        continue
    if not isinstance(d, dict) or 'name' not in d:
        continue
    pub = (d.get('system') or {}).get('publication') or {}
    rel = os.path.relpath(f, packs)
    index.setdefault(key(d['name']), []).append(f"{d['name']} [{d.get('type')}; {rel.split('/')[0]}; {pub.get('title','?')}; remaster={pub.get('remaster')}]")
keys = list(index)
w = json.load(open(os.path.join(here, 'warnings.json')))
seen = set()
for x in w['warnings']:
    if x['code'] != 'name_unmatched':
        continue
    name = re.search(r'"(.*)"', x['detail']).group(1)
    if name in seen:
        continue
    seen.add(name)
    base = re.sub(r'\s*[\(\[].*$', '', name)
    hits = index.get(key(name)) or index.get(key(base))
    close = difflib.get_close_matches(key(base), keys, n=3, cutoff=0.75)
    print(f"{name!r}: exact={hits} close={[index[c][0] for c in close]}")
