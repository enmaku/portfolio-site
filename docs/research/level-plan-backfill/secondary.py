#!/usr/bin/env python3
"""The other inferred level-plan choices (research for #689): background restricted vs free boost,
whether the boost breakdown rebuilds the final scores, levels for class choices in `specials`,
and the granter (or slot) of each "Awarded Feat".

Usage: python3 -I secondary.py --pf2e <pf2e>/packs/pf2e --fixtures docs/critcrafter/fixtures [--out x.json]
"""
import argparse, collections, glob, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from solve import Foundry, norm, ABIL, CORE  # noqa: E402

UUID = re.compile(r'@UUID\[Compendium\.pf2e\.[a-z-]+\.Item\.([^\]]+)\]')


def cap(a):
    return a.lower()[:3]


def bg_boosts(fd, b):
    name = re.sub(r'\s*\(.*\)\s*$', '', b['background'])
    bg = fd.find(name, packs=['backgrounds'])
    got = [cap(a) for a in (b['abilities'].get('breakdown') or {}).get('backgroundBoosts', []) or []]
    if bg is None:
        return 'unmodelled', 'background not in Foundry'
    bo = bg['system'].get('boosts', {})
    sets = [set(v.get('value', [])) for k, v in sorted(bo.items())]
    if len(got) != 2:
        return 'unfinished', f'{len(got)} background boost(s) chosen'
    if got[0] == got[1]:
        return 'impossible', 'the same attribute boosted twice'
    if len(sets) != 2:
        return 'unmodelled', f'{len(sets)} boost groups'
    ways = 0
    for a, c in [(got[0], got[1]), (got[1], got[0])]:
        if a in sets[0] and c in sets[1]:
            ways += 1
    if len(sets[0]) == 6:
        return 'unique', 'both boosts free'
    if ways == 0:
        return 'impossible', f'neither boost is one of {sorted(sets[0])}'
    return ('unique' if ways == 1 else 'ambiguous'), f'{ways} way(s)'


def ability_rebuild(b):
    br = b['abilities'].get('breakdown') or {}
    sc = {a: 10 for a in ABIL}
    for key in ['ancestryFree', 'ancestryBoosts', 'backgroundBoosts', 'classBoosts']:
        for a in br.get(key, []) or []:
            sc[cap(a)] += 2
    for a in br.get('ancestryFlaws', []) or []:
        sc[cap(a)] -= 2
    lv = br.get('mapLevelledBoosts') or {}
    bad_levels = []
    for L in sorted(lv, key=int):
        if int(L) > b['level']:
            bad_levels.append(f'boosts at {L} above level {b["level"]}')
        picks = [cap(a) for a in lv[L]]
        if len(set(picks)) != len(picks):
            bad_levels.append(f'repeat at {L}')
        for a in picks:
            sc[a] += 1 if (sc[a] >= 18 and int(L) > 1) else 2
    final = {a: b['abilities'][a] for a in ABIL}
    expected_levels = [L for L in (1, 5, 10, 15, 20) if L <= b['level']]
    missing = [L for L in expected_levels if len(lv.get(str(L), []) or []) < 4]
    diff = {a: final[a] - sc[a] for a in ABIL if final[a] != sc[a]}
    if not diff and not missing and not bad_levels:
        return 'rebuilds', ''
    if not diff:
        return 'rebuilds, levels unfilled' if missing else 'rebuilds, rule issue', f'missing {missing} {bad_levels}'
    if not lv:
        return 'no levelled boosts, scores differ', str(diff)
    return 'differs', f'{diff} missing {missing} {bad_levels}'


def class_choice_levels(fd, b):
    """For each special that is a class feature: the level it comes from, and how many levels fit."""
    cls = fd.find(b['class'], packs=['classes'])
    feats = {}
    if cls:
        for it in cls['system'].get('items', {}).values():
            feats[norm(it['name'])] = it['level']
    out = collections.Counter()
    multi = []
    for sp in sorted(set(b['specials'])):
        fam = repeated_family(sp)
        if fam:
            out['option of a repeated choice: level ambiguous'] += 1
            multi.append((sp, fam))
            continue
        if norm(sp) in feats:
            out['class feature, level from class table'] += 1
            continue
        it = fd.find(sp, packs=['class-features'])
        if it is None:
            out['not a class feature (label, skill, sense, spell or unmatched)'] += 1
            continue
        lvl = (it['system'].get('level') or {}).get('value', 1) if isinstance(it['system'].get('level'), dict) else 1
        out['subclass or option, level from its parent feature'] += 1
    return out, multi


FAMILIES = [
    (r'Gate Junction|Impulse Junction', 'Kineticist Gate\'s Threshold junctions (5, 9, 13, 17)'),
    (r'^Studious Spell', 'Magus Studious Spells'),
    (r'(Initiate|Adept|Paragon) Benefit|Intensify Vulnerability', 'Thaumaturge implements (1, 5, 7/15, 17)'),
    (r'^Arcane Thesis', 'Wizard thesis (one pick at 1: not repeated, listed to check)'),
    (r'Apparition$', 'Animist apparitions (1, 7, 15)'),
]


def repeated_family(sp):
    for pat, fam in FAMILIES:
        if re.search(pat, sp):
            return fam
    return None


def awarded(fd, b):
    """Who grants each Awarded Feat: a fixed grant (no slot), a granter's choice (its own slot), or unknown."""
    granters = collections.defaultdict(list)  # feat name -> [(granter, level, fixed?)]

    def add_from(item, level, label):
        if item is None:
            return
        for r in item['system'].get('rules', []) or []:
            if r.get('key') == 'GrantItem':
                m = re.search(r'Item\.(.+)$', r.get('uuid', ''))
                if m and '{' not in m.group(1):
                    granters[norm(m.group(1))].append((label, level, 'fixed'))
                elif m:
                    granters['*choice*'].append((label, level, 'choice'))
        for it in (item['system'].get('items') or {}).values():
            granters[norm(it['name'])].append((label, max(level, it.get('level', level) or level), 'fixed'))
        for n in UUID.findall(item['system'].get('description', {}).get('value', '')):
            granters[norm(n)].append((label, level, 'text'))
    bgn = re.sub(r'\s*\(.*\)\s*$', '', b['background'])
    add_from(fd.find(bgn, packs=['backgrounds']), 1, 'background ' + bgn)
    add_from(fd.find(b['heritage'], packs=['heritages']), 1, 'heritage')
    add_from(fd.find(b['ancestry'], packs=['ancestries']), 1, 'ancestry')
    cls = fd.find(b['class'], packs=['classes'])
    add_from(cls, 1, 'class')
    if cls:
        for it in cls['system'].get('items', {}).values():
            add_from(fd.find(it['name'], packs=['class-features']), it['level'], 'class feature ' + it['name'])
    for sp in set(b['specials']):
        add_from(fd.find(sp, packs=['class-features']), 1, 'special ' + sp)
    for t in b['feats']:
        if len(t) > 3 and t[2] != 'Awarded Feat':
            add_from(fd.find(t[0], packs=['feats']), t[3] or 1, 'feat ' + t[0])
    res = collections.Counter()
    detail = []
    for t in b['feats']:
        if len(t) < 3 or t[2] != 'Awarded Feat':
            continue
        n = norm(re.sub(r'\s*\(.*\)\s*$', '', t[0]))
        g = [x for x in granters.get(n, []) if (x[1] or 1) <= (t[3] or 1) or True]
        kinds = {x[2] for x in g}
        if not g:
            res['granter not found'] += 1
            detail.append(t[0])
        elif 'fixed' in kinds:
            res['fixed grant: no slot of its own'] += 1
        else:
            res['named in a granter\'s text only (choice or prose grant)'] += 1
    return res, detail


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pf2e', required=True)
    ap.add_argument('--fixtures', required=True)
    ap.add_argument('--out')
    a = ap.parse_args()
    fd = Foundry(a.pf2e)
    files = sorted(glob.glob(a.fixtures + '/pathmuncher/exports/**/*.json', recursive=True))
    files += sorted(f for f in glob.glob(a.fixtures + '/pathbuilder-exports/*.json') if not f.endswith('.answers.json'))
    bgc, abc, ccl, awc = collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()
    multi_fams, notfound = collections.Counter(), collections.Counter()
    rows = []
    for f in files:
        b = json.load(open(f))['build']
        rel = os.path.relpath(f, a.fixtures)
        s1, w1 = bg_boosts(fd, b)
        s2, w2 = ability_rebuild(b)
        c3, m3 = class_choice_levels(fd, b)
        c4, d4 = awarded(fd, b)
        bgc[s1] += 1
        abc[s2] += 1
        ccl.update(c3)
        awc.update(c4)
        for sp, fam in m3:
            multi_fams[fam] += 1
        for n in d4:
            notfound[n] += 1
        rows.append(dict(file=rel, background_boost=[s1, w1], abilities=[s2, w2]))
    print('background boost:', dict(bgc))
    print('ability rebuild:', dict(abc))
    print('specials:', dict(ccl))
    print('repeated families:', dict(multi_fams))
    print('awarded feats:', dict(awc))
    print('awarded, granter not found:', notfound.most_common(40))
    for r in rows:
        if r['background_boost'][0] in ('impossible',) or r['abilities'][0] not in ('rebuilds', 'rebuilds, levels unfilled'):
            print('  ', r['file'], r['background_boost'], r['abilities'])
    if a.out:
        json.dump(dict(rows=rows, background=bgc, abilities=abc, specials=ccl, families=multi_fams, awarded=awc,
                       awarded_not_found=notfound), open(a.out, 'w'), indent=1)


if __name__ == '__main__':
    main()
