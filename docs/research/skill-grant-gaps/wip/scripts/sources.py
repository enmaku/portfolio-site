import sys, json, re
sys.path.insert(0, sys.argv[1])
import solve
fd = solve.Foundry('/private/tmp/claude-501/s/268792068869/scratchpad/level-plan/repos/pf2e/packs/pf2e')
SK = '|'.join(solve.CORE)
PAT = re.compile(r'[^.]*\b(trained|expert|master|legendary|skill increase|skill of your choice|Lore)\b[^.]*\.', re.I)
want = set(a.lower() for a in sys.argv[3].split(',')) if len(sys.argv) > 3 and sys.argv[3] else None
f = sys.argv[2]
b = json.load(open(f))['build']
names = [('heritage', b['heritage']), ('background', b['background'])] + [(t[2] + '@' + str(t[3]), t[0]) for t in b['feats'] if len(t) > 3] + [('special', s) for s in dict.fromkeys(b['specials'])]
for ty, n in names:
    it = fd.find(re.sub(r'\s*\(.*\)$', '', n)) if ty != 'heritage' else fd.find(n, packs=['heritages'])
    if it is None:
        print('  UNRESOLVED', ty, n); continue
    t = re.sub('<[^>]+>', ' ', it['system'].get('description', {}).get('value', ''))
    t = re.sub(r'@UUID\[[^\]]*\]\{([^}]*)\}', r'\1', t)
    t = re.sub(r'@UUID\[[^\]]*\.([^\].]*)\]', r'\1', t)
    hits = [m.group(0).strip() for m in PAT.finditer(t) if re.search(SK + '|lore|skill', m.group(0), re.I)]
    hits = [h for h in hits if not want or any(w in h.lower() for w in want)]
    g = solve.item_grants(fd, it, 1)
    if hits:
        print('  %s %s [%s] RE=%s' % (ty, n, it['name'], [(x.get('target') or x.get('options')) for x in g]))
        for h in hits[:4]: print('      -', h[:260])
