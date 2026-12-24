import sys, json, re, glob, collections
sys.path.insert(0, sys.argv[1])
import solve
fd = solve.Foundry('/private/tmp/claude-501/s/268792068869/scratchpad/level-plan/repos/pf2e/packs/pf2e')
F = '/Users/enmaku/code/portfolio-site/docs/critcrafter/fixtures'
files = sorted(glob.glob(F + '/pathmuncher/exports/**/*.json', recursive=True)) + sorted(f for f in glob.glob(F + '/pathbuilder-exports/*.json') if not f.endswith('.answers.json'))
c = collections.defaultdict(list)
for f in files:
    b = json.load(open(f))['build']
    n = f.split('/')[-1]
    if fd.find(b['heritage'], packs=['heritages']) is None: c[('heritage', b['heritage'], b['ancestry'])].append(n)
    m = re.match(r'^(.*?)\s*\((.*)\)\s*$', b['background'])
    if fd.find(m.group(1) if m else b['background'], packs=['backgrounds']) is None: c[('background', b['background'])].append(n)
    for t in b['feats']:
        if len(t) > 2 and t[2] != 'Heritage' and fd.find(t[0], packs=['feats', 'heritages', 'class-features']) is None:
            c[('feat', t[0], t[2])].append(n)
for k, v in sorted(c.items(), key=lambda kv: (kv[0][0], -len(kv[1]))):
    print(len(v), k, v[:3])
print(len(files))
