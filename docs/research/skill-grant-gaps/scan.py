"""Find text-only skill grants in the boundary (#649 + #671). python3 -I scan.py <packs/pf2e> <out.json>"""
import json, glob, os, re, sys, collections
ROOT, OUT = sys.argv[1], sys.argv[2]
PC = {"Pathfinder Player Core", "Pathfinder Player Core 2", "Pathfinder GM Core", "Pathfinder Monster Core"}
CORE = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation', 'medicine',
        'nature', 'occultism', 'performance', 'religion', 'society', 'stealth', 'survival', 'thievery']
docs = {}
for pack in ['classes', 'class-features', 'feats', 'heritages', 'ancestries', 'ancestry-features', 'backgrounds']:
    for f in glob.glob(f'{ROOT}/{pack}/**/*.json', recursive=True):
        if f.endswith('_folders.json'): continue
        d = json.load(open(f))
        if 'system' not in d: continue
        docs[os.path.relpath(f, ROOT)] = d
by_name = collections.defaultdict(list)
for p, d in docs.items(): by_name[d['name']].append(p)
pub = lambda d: d['system'].get('publication') or {}
tr = lambda d: set((d['system'].get('traits') or {}).get('value') or [])
classes = {os.path.basename(p)[:-5] for p, d in docs.items() if p.startswith('classes/') and pub(d).get('remaster')}
ancs = {os.path.basename(p)[:-5] for p, d in docs.items() if p.startswith('ancestries/') and pub(d).get('remaster')}
def in_boundary(p, d):
    t = pub(d).get('title')
    if t in PC: return 'PC'
    if not pub(d).get('remaster'): return None
    parts = p.split('/')
    if parts[0] == 'class-features' and (tr(d) & classes or set(parts) & classes): return 'wider'
    if parts[0] == 'feats':
        if parts[1] == 'class' and tr(d) & classes: return 'wider'
        if parts[1] == 'ancestry' and (tr(d) & ancs or parts[2] in ancs or parts[2] in ('versatile-heritages', 'shared-ancestry-feats')): return 'wider'
        if parts[1] == 'miscellaneous' and tr(d) & classes: return 'wider'
    if parts[0] == 'heritages':
        a = (d['system'].get('ancestry') or {}).get('slug')
        if a in ancs or not a: return 'wider'
    if parts[0] in ('ancestry-features', 'classes', 'ancestries'): return 'wider'
    return None
def text(d):
    t = d['system'].get('description', {}).get('value', '') or ''
    t = re.sub(r'@UUID\[[^\]]*\]\{([^}]*)\}', r'\1', t)
    t = re.sub(r'@UUID\[[^\]]*\.([^\].]*)\]', r'\1', t)
    t = re.sub(r'@\w+\[[^\]]*\]\{([^}]*)\}', r'\1', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    return re.sub(r'\s+', ' ', t)
def covered(d, depth=0):
    """Skills (or 'choice', 'lore') a doc's rule elements set, following GrantItem one level."""
    out = set()
    for r in d['system'].get('rules') or []:
        if not isinstance(r, dict): continue
        if r.get('key') == 'GrantItem' and depth < 2:
            m = re.search(r'Item\.(.+)$', str(r.get('uuid', '')))
            if m:
                for p in by_name.get(m.group(1), [])[:1]: out |= covered(docs[p], depth + 1)
        if r.get('key') == 'ActiveEffectLike' and isinstance(r.get('path'), str) and 'skills' in r['path']:
            m = re.search(r'system\.skills\.([a-z-]+)', r['path'])
            if m and '{' not in r['path']: out.add(m.group(1) if m.group(1) in CORE else 'lore')
            else: out.add('choice')
        if r.get('key') == 'ChoiceSet' and re.search(r'skill|system\.skills|"(' + '|'.join(CORE) + r')"', json.dumps(r.get('choices', ''))): out.add('choiceset')
    sk = d['system'].get('trainedSkills')
    if isinstance(sk, dict):
        out |= set(sk.get('value') or [])
        if sk.get('lore'): out.add('lore')
    return out
GRANT = re.compile(r"(you(?:'re| are| become|r proficiency rank)[^.]{0,60}?\b(trained|expert|master|legendary)\b"
                   r"|trained proficiency rank in|proficiency rank in (one|a|the|your) [^.]{0,30}skill|divine skill|associated skill|\b(deity|bloodline|order|mystery|patron|style|racket|muse|methodology|way)'s (two |listed |associated )?skills?"
                   r"|\bbecomes? (trained|expert|master|legendary)\b"
                   r"|increases? to (expert|master|legendary)"
                   r"|skill increases?|additional skill increase"
                   r"|skill of your choice|trained in (a|one|two|an additional) (skill|lore)"
                   r"|gain (a|the) [A-Z][\w' -]* Lore( skill)?|\bLore skill\b)", re.I)
NEG = re.compile(r"^(if|when|while|whenever|as long as|prerequisite|requirements?|unless)\b|you'?re? (already|not) trained|that you'?re trained|you'?re trained in\b[^.]*(you can|you may|you get|you gain a)", re.I)
rows = []
for p, d in sorted(docs.items()):
    b = in_boundary(p, d)
    if not b: continue
    t = text(d)
    sents = [s.strip() for s in re.split(r'(?<=[.!?])\s+', t) if GRANT.search(s)]
    sents = [s for s in sents if not NEG.search(s)]
    if not sents: continue
    cov = covered(d)
    named = sorted({k for s in sents for k in CORE if re.search(r'\b' + k + r'\b', s, re.I)})
    lore = any(re.search(r'\bLore\b', s) for s in sents)
    choice = any(re.search(r'of your choice|choose|either|your choice', s, re.I) for s in sents)
    rows.append(dict(path=p, name=d['name'], pack=p.split('/')[0], boundary=b, title=pub(d).get('title'),
                     level=(d['system'].get('level') or {}).get('value'), covered=sorted(cov), named=named,
                     lore=lore, choice=choice, text=sents))
json.dump(rows, open(OUT, 'w'), indent=1)
print(len(rows), collections.Counter(r['pack'] for r in rows))
