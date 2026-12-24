#!/usr/bin/env python3
"""Backfill a level-by-level skill plan from Pathbuilder exports (research for #689).

Usage:
  python3 -I solve.py --pf2e <foundryvtt/pf2e checkout>/packs/pf2e \
      --fixtures docs/critcrafter/fixtures [--out results.json] [--only name-substring]

Reads every export under <fixtures>/pathmuncher/exports/** and <fixtures>/pathbuilder-exports/,
rebuilds the rank sources the rules give (class, background, heritage, class features, feats,
Intelligence, skill increases) from Foundry pf2e pack data, and counts the legal level-by-level
plans that end at the export's final ranks. See ../level-plan-backfill.md.
"""
import argparse, collections, glob, json, os, re, sys

CORE = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation',
        'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth',
        'survival', 'thievery']
ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha']
GATE = {1: 1, 2: 2, 3: 7, 4: 15}  # rank -> lowest level an increase may reach it (Player Core, skill increases: expert 2+, master 7+, legendary 15+)
# Class features whose extra skill increases Foundry has as text only (Player Core 2 / Dark Archive
# remaster wording, read from the Foundry class-features descriptions).
HAND_INCREASES = {
    'Thaumaturge': [(9, ['arcana', 'nature', 'occultism', 'religion'], 'Thaumaturgic Expertise'),
                    (17, ['arcana', 'nature', 'occultism', 'religion'], 'Thaumaturgic Mastery')],
    'Swashbuckler': [(3, 'STYLE', 'Stylish Tricks'), (7, 'STYLE', 'Stylish Tricks'), (15, 'STYLE', 'Stylish Tricks')],
}
JUNCTION_SKILL = {'Air': 'stealth', 'Earth': 'athletics', 'Fire': 'intimidation', 'Metal': 'crafting',
                  'Water': 'athletics', 'Wood': 'survival'}
PACKS = ['classes', 'backgrounds', 'feats', 'class-features', 'heritages', 'ancestries', 'ancestry-features']


def norm(n):
    n = (n or '').lower().replace('\u2019', "'")
    n = re.sub(r'\s*\((legacy|remaster)\)\s*$', '', n)
    return re.sub(r'[^a-z0-9]+', ' ', n).strip()


def lore_key(n):
    n = norm(n)
    n = re.sub(r'^lore ', '', n)
    n = re.sub(r' lore$', '', n)
    return 'lore:' + n


# ---------------------------------------------------------------- Foundry index
class Foundry:
    def __init__(self, root):
        self.idx = collections.defaultdict(list)
        for pack in PACKS:
            for f in glob.glob(f'{root}/{pack}/**/*.json', recursive=True):
                if os.path.basename(f) == '_folders.json':
                    continue
                d = json.load(open(f))
                if 'system' not in d:
                    continue
                d['_pack'] = pack
                self.idx[norm(d['name'])].append(d)

    def find(self, name, packs=None, prefer_remaster=True):
        cands = []
        n = norm(name)
        variants = [n]
        variants.append(re.sub(r'\s*\(.*\)\s*', ' ', name.lower()).strip())
        for suf in [' racket', ' mystery', ' muse', ' methodology', ' instinct', ' cause', ' patron',
                    ' doctrine', ' innovation', ' style']:
            if n.endswith(suf):
                variants.append(n[: -len(suf)])
        for v in variants:
            hits = [d for d in self.idx.get(norm(v), []) if not packs or d['_pack'] in packs]
            if hits:
                cands = hits
                break
        if not cands:
            return None
        if prefer_remaster:
            cands = sorted(cands, key=lambda d: not d['system'].get('publication', {}).get('remaster', False))
        return cands[0]


# ---------------------------------------------------------------- rank schedules
def parse_rank(v):
    """Return [(minLevel, rank)] for an ActiveEffectLike value. minLevel 0 = when acquired."""
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return [(0, int(v))]
    if isinstance(v, dict):
        if 'rank' in v:
            return parse_rank(v['rank'])
        if 'brackets' in v:
            out = []
            for b in v['brackets']:
                out.append((b.get('start', 0), int(b.get('value', 0))))
            return out
        return None
    if isinstance(v, str):
        s = v.replace(' ', '')
        if re.fullmatch(r'\d+', s):
            return [(0, int(s))]
        m = re.fullmatch(r'ternary\(gte\(@actor\.level,(\d+)\),(\d+),(\d+)\)', s)
        if m:
            return [(0, int(m.group(3))), (int(m.group(1)), int(m.group(2)))]
        whens = re.findall(r'when\(gte\(@actor\.level,(\d+)\),(\d+)\)', s)
        if whens:
            default = re.search(r',(\d+)\)$', s)
            out = [(0, int(default.group(1)) if default else 1)]
            out += [(int(a), int(b)) for a, b in whens]
            return sorted(out)
        return None
    return None


def level_pred(rule):
    for p in rule.get('predicate', []) or []:
        if isinstance(p, dict) and 'gte' in p and p['gte'][0] == 'self:level':
            return int(p['gte'][1])
    return 0


def choice_options(cs):
    """Options of a ChoiceSet: list of skill keys, or 'ANY' (core skills), or 'LORE'."""
    ch = cs.get('choices')
    if isinstance(ch, list):
        out = []
        for c in ch:
            val = c.get('value') if isinstance(c, dict) else c
            if isinstance(val, dict) and isinstance(val.get('skill'), str):
                val = val['skill']
            if not isinstance(val, str):
                return None
            m = re.fullmatch(r'system\.skills\.([a-z-]+)\.rank', val)
            key = m.group(1) if m else val
            if key in CORE:
                out.append(key)
            else:
                return None
        return out
    if isinstance(ch, dict):
        if ch.get('config') == 'skills':
            return 'ANY'
        if ch.get('config') == 'specificLore':
            return 'LORE'
    if isinstance(ch, str) and 'skills' in ch:
        return 'ANY'
    return None


def item_grants(fd, item, level, preselect=None, depth=0, seen=None, granted=None):
    """Skill-rank grants an item gives. Each grant: dict(kind, target, options, sched, src).
    Names of feats it grants (GrantItem) are added to `granted`, so the export's matching
    "Awarded Feat" entry is not counted twice."""
    seen = seen or set()
    if item is None or depth > 2 or item['name'] in seen:
        return []
    seen = seen | {item['name']}
    rules = item['system'].get('rules', []) or []
    flags = {}
    preselect = dict(preselect or {})
    for r in rules:
        if r.get('key') == 'ChoiceSet' and r.get('flag'):
            flags[r['flag']] = choice_options(r)
        if r.get('key') == 'RollOption' and isinstance(r.get('suboptions'), dict) and r['suboptions'].get('config') == 'skills':
            flags[re.sub(r'-(\w)', lambda m: m.group(1).upper(), r.get('option', ''))] = 'ANY'
    out = []
    for r in rules:
        if r.get('key') == 'GrantItem':
            m = re.search(r'Item\.(.+)$', r.get('uuid', ''))
            if m and '{' not in m.group(1):
                sub = fd.find(m.group(1))
                if granted is not None:
                    granted[norm(m.group(1))] += 1
                out += item_grants(fd, sub, level, r.get('preselectChoices'), depth + 1, seen, granted)
            continue
        if r.get('key') != 'ActiveEffectLike' or r.get('mode') not in ('upgrade', 'override'):
            continue
        path = r.get('path', '')
        if not isinstance(path, str) or 'skills' not in path and 'rulesSelections' not in path:
            continue
        sched = parse_rank(r.get('value'))
        if not sched:
            continue
        start = max(level, level_pred(r))
        sched = [(max(start, lv), rk) for lv, rk in sched]
        m = re.fullmatch(r'system\.skills\.([a-z-]+)(\.rank)?', path)
        mflag = re.search(r'rulesSelections\.([A-Za-z]+)', path)
        if m:
            key = m.group(1)
            key = key if key in CORE else lore_key(key.replace('-', ' '))
            out.append(dict(kind='fixed', target=key, sched=sched, src=item['name']))
        elif mflag:
            flag = mflag.group(1)
            if flag in preselect and isinstance(preselect[flag], str) and '{' not in preselect[flag]:
                v = preselect[flag]
                key = v if v in CORE else lore_key(v.replace('-', ' '))
                out.append(dict(kind='fixed', target=key, sched=sched, src=item['name']))
                continue
            opts = flags.get(flag)
            if opts is None:
                continue
            out.append(dict(kind='choice', options=opts, sched=sched, src=item['name']))
    return out


# ---------------------------------------------------------------- export reading
def ability_timeline(b):
    """Intelligence score per level from the breakdown, and whether it rebuilds the final scores."""
    br = b['abilities'].get('breakdown') or {}
    sc = {a: 10 for a in ABIL}
    cap = lambda a: a.lower()[:3]
    for key in ['ancestryFree', 'ancestryBoosts', 'backgroundBoosts', 'classBoosts']:
        for a in br.get(key, []) or []:
            sc[cap(a)] += 2
    for a in br.get('ancestryFlaws', []) or []:
        sc[cap(a)] -= 2
    lv = br.get('mapLevelledBoosts') or {}
    int_at = {}
    for L in range(1, 21):
        for a in lv.get(str(L), []) or []:
            a = cap(a)
            sc[a] += 1 if (sc[a] >= 18 and L > 1) else 2
        int_at[L] = sc['int']
    final = {a: b['abilities'][a] for a in ABIL}
    rebuilt = {a: sc[a] for a in ABIL}
    return int_at, rebuilt, final, bool(lv)


def mod(score):
    return (score - 10) // 2


def targets(b):
    t = {}
    for s in CORE:
        t[s] = (b['proficiencies'].get(s, 0) or 0) // 2
    for name, r in b.get('lores', []) or []:
        k = lore_key(name)
        t[k] = max(t.get(k, 0), (r or 0) // 2)
    return t


def match_lore(key, tgt):
    if key in tgt or not key.startswith('lore:'):
        return key
    base = key[5:]
    cands = [k for k in tgt if k.startswith('lore:') and (k[5:].startswith(base[:5]) or base.startswith(k[5:][:5]))]
    return cands[0] if len(cands) == 1 else None


# ---------------------------------------------------------------- build the event list
def build_events(fd, b, notes):
    level = b['level']
    tgt = targets(b)
    grants = []
    granted = collections.Counter()  # feats some item grants by GrantItem
    cls = fd.find(b['class'], packs=['classes'])
    if cls is None:
        notes.append('class-unknown')
        return None
    cs = cls['system']
    for s in cs['trainedSkills'].get('value', []):
        grants.append(dict(kind='fixed', target=s, sched=[(1, 1)], src='class'))
    if cs['trainedSkills'].get('custom'):
        pass  # Thaumaturge's Esoteric Lore: comes from its class feature below
    grants += item_grants(fd, cls, 1, granted=granted)
    feature_names = set()
    for it in cs.get('items', {}).values():
        if it['level'] <= level:
            feature_names.add(norm(it['name']))
            grants += item_grants(fd, fd.find(it['name'], packs=['class-features']), it['level'], granted=granted)
    if b['class'] in ('Cleric', 'Champion'):
        grants.append(dict(kind='choice', options='ANY', sched=[(1, 1)], src='deity skill (deity data not modelled)'))
        notes.append('deity-skill-as-choice')
    # subclass and other specials that are class features not in the class's own list
    for sp in sorted(set(b['specials'])):
        if norm(sp) in feature_names:
            continue
        it = fd.find(sp, packs=['class-features'])
        if it is not None:
            g = item_grants(fd, it, max(1, it['system'].get('level', {}).get('value', 1) if isinstance(it['system'].get('level'), dict) else 1), granted=granted)
            for x in g:
                x['subclass'] = True
            grants += [x for x in g if x['sched'][0][0] <= level]
    # Hand-authored: a Kineticist Skill Junction trains its gate's skill (Gate Junction text; the
    # junction is picked at 5, 9, 13 or 17 and the export does not say which: 5 assumed)
    for sp in set(b['specials']):
        m = re.match(r'^(Air|Earth|Fire|Metal|Water|Wood) Gate Junction: Skill Junction$', sp)
        if m and level >= 5:
            grants.append(dict(kind='fixed', target=JUNCTION_SKILL[m.group(1)], sched=[(5, 1)], src=sp))
            notes.append('hand:Skill Junction')
    # background
    bgname = b['background']
    m = re.match(r'^(.*?)\s*\((.*)\)\s*$', bgname)
    bg = fd.find(m.group(1) if m else bgname, packs=['backgrounds'])
    paren = m.group(2) if m else None
    if bg is None:
        notes.append('background-unknown')
        grants.append(dict(kind='choice', options='ANY', sched=[(1, 1)], src='background (unknown)'))
        grants.append(dict(kind='choice', options='LORE', sched=[(1, 1)], src='background lore (unknown)'))
    else:
        ts = bg['system'].get('trainedSkills', {})
        for s in ts.get('value', []):
            grants.append(dict(kind='fixed', target=s, sched=[(1, 1)], src='background'))
        bg_items = [it['name'] for it in (bg['system'].get('items') or {}).values()]
        awarded_names = {norm(t[0]) for t in b['feats'] if len(t) > 2 and t[2] == 'Awarded Feat'}
        for l in ts.get('lore', []):
            if 'Additional Lore' in bg_items and 'additional lore' not in awarded_names:
                # Returned and similar: the background's Lore comes from Additional Lore, which
                # Pathbuilder does not list; it rises to legendary on its own
                grants.append(dict(kind='fixed', target=lore_key(l), sched=[(1, 1), (3, 2), (7, 3), (15, 4)],
                                   src='background Additional Lore'))
                notes.append('background-additional-lore')
            else:
                grants.append(dict(kind='fixed', target=lore_key(l), sched=[(1, 1)], src='background'))
        bgg = item_grants(fd, bg, 1, granted=granted)
        for n in bg_items:
            if norm(n) in awarded_names or n == 'Additional Lore':
                continue
            bgg += item_grants(fd, fd.find(n, packs=['feats']), 1, granted=granted)
        if paren:
            pk = paren.lower()
            for g in bgg:
                if g['kind'] == 'choice' and (g['options'] == 'ANY' or pk in (g['options'] if isinstance(g['options'], list) else [])):
                    if pk in CORE:
                        g.update(kind='fixed', target=pk)
            if pk in CORE and not any(g.get('target') == pk for g in bgg) and pk not in ts.get('value', []):
                bgg.append(dict(kind='fixed', target=pk, sched=[(1, 1)], src='background'))
            elif pk not in CORE and not ts.get('lore'):
                bgg.append(dict(kind='fixed', target=lore_key(paren), sched=[(1, 1)], src='background'))
        has_lore = ts.get('lore') or any((g['kind'] == 'fixed' and g['target'].startswith('lore:')) or g.get('options') == 'LORE' for g in bgg)
        if not has_lore and 'Lore' in bg['system'].get('description', {}).get('value', ''):
            bgg.append(dict(kind='choice', options='LORE', sched=[(1, 1)], src='background lore (named in text only)'))
            notes.append('background-lore-text-only')
        grants += bgg
    # heritage
    her = fd.find(b['heritage'], packs=['heritages'])
    if her is not None:
        grants += item_grants(fd, her, 1, granted=granted)
    # feats: slotted ones first, so the feats they grant are known before the "Awarded Feat" entries
    feats = [t for t in b['feats'] if len(t) > 2 and t[2] != 'Awarded Feat'] + [t for t in b['feats'] if len(t) > 2 and t[2] == 'Awarded Feat']
    for t in feats:
        if len(t) < 4 or t[3] is None:
            continue
        name, choice, ftype, flv = t[0], t[1], t[2], int(t[3])
        if flv > level:
            continue
        if ftype == 'Heritage':
            continue
        if norm(name) == 'skill training':
            ck = (choice or '').lower()
            if ck in CORE:
                grants.append(dict(kind='fixed', target=ck, sched=[(flv, 1)], src='Skill Training', fresh=True))
            elif choice:
                grants.append(dict(kind='fixed', target=lore_key(choice), sched=[(flv, 1)], src='Skill Training', fresh=True))
            else:
                grants.append(dict(kind='choice', options='ANY', sched=[(flv, 1)], src='Skill Training'))
            continue
        if ftype == 'Awarded Feat' and granted[norm(name)] > 0:
            granted[norm(name)] -= 1
            notes.append('awarded-granted-by-rules')
            continue
        it = fd.find(name, packs=['feats', 'heritages', 'class-features'])
        if it is None:
            continue
        g = item_grants(fd, it, flv, granted=granted)
        lk = lore_key(name)
        if name.endswith(' Lore') and lk in tgt and not any(x.get('target') == lk or x.get('options') == 'LORE' for x in g):
            # e.g. Bardic Lore: Foundry has no rule element for the Lore the feat names
            g.append(dict(kind='fixed', target=lk, sched=[(flv, 1)], src=name + ' (lore named by the feat)'))
            notes.append('feat-lore-by-name')
        if choice:
            ck = choice.lower()
            for x in g:
                if x['kind'] == 'choice' and isinstance(x['options'], (list, str)):
                    if ck in CORE and (x['options'] == 'ANY' or ck in x['options']):
                        x.update(kind='fixed', target=ck)
                    elif x['options'] == 'LORE':
                        x.update(kind='fixed', target=lore_key(choice))
        grants += g
    # resolve lore names against the export
    for g in grants:
        if g['kind'] == 'fixed' and g['target'].startswith('lore:'):
            k = match_lore(g['target'], tgt)
            if k is None:
                notes.append('lore-unmatched:' + g['target'][5:])
                g.update(kind='choice', options='LORE')
            else:
                g['target'] = k
    # Intelligence
    int_at, rebuilt, final, has_lv = ability_timeline(b)
    if rebuilt != final:
        notes.append('abilities-not-rebuilt')
    free1 = cs['trainedSkills']['additional'] + mod(int_at[1])
    events = []
    for g in grants:
        events.append(g)
    ev = []
    for g in events:
        for i, (lv, rk) in enumerate(g['sched']):
            if lv > level:
                continue
            ev.append(dict(g, level=lv, rank=rk, step=i))
    ev.append(dict(kind='free', level=1, n=max(0, free1), src='class + Int'))
    prev = mod(int_at[1])
    for L in range(2, level + 1):
        cur = mod(int_at[L])
        if cur > prev:
            ev.append(dict(kind='free', level=L, n=cur - prev, src='Int increase'))
        prev = max(prev, cur)
    for L in cs['skillIncreaseLevels']['value']:
        if L <= level:
            ev.append(dict(kind='inc', level=L, src='skill increase'))
    # Hand-authored: extra restricted skill increases that Foundry gives as text only.
    for L, opts, src in HAND_INCREASES.get(b['class'], []):
        if L > level:
            continue
        if opts == 'STYLE':
            opts = ['acrobatics'] + sorted({g['target'] for g in grants if g['kind'] == 'fixed' and g.get('subclass') and g['target'] in CORE})
        ev.append(dict(kind='inc', level=L, src=src, options=opts))
        notes.append('hand:' + src)
    order = {'fixed': 0, 'choice': 1, 'free': 2, 'inc': 3}
    ev.sort(key=lambda e: (e['level'], order[e['kind']]))
    return ev, tgt


# ---------------------------------------------------------------- DP
class Problem:
    def __init__(self, ev, tgt):
        self.ev = ev
        self.U = sorted(k for k, v in tgt.items() if v > 0)
        self.ix = {k: i for i, k in enumerate(self.U)}
        self.T = tuple(tgt[k] for k in self.U)
        self.tgt = tgt

    def opts(self, options):
        if options == 'ANY':
            return [self.ix[k] for k in CORE if k in self.ix]
        if options == 'LORE':
            return [i for k, i in self.ix.items() if k.startswith('lore:')]
        return [self.ix[k] for k in options if k in self.ix]

    def moves(self, e, st, relaxed=False):
        """Yield (label, newstate, cost) for event e from state st. cost counts unused picks."""
        T, n = self.T, len(self.T)
        k = e['kind']
        if k == 'fixed':
            key = e['target']
            i = self.ix.get(key)
            if i is None:
                if e['rank'] >= 1 and self.tgt.get(key, 0) == 0 and (key in CORE or key.startswith('lore:')):
                    # the rules grant a skill the export lacks: overlap cannot explain it
                    if relaxed:
                        yield ('miss:' + key, st, 1)
                    return
                return
            if e['rank'] == 1 and st[i] >= 1:
                if e.get('fresh'):
                    if relaxed:
                        yield ('dup:' + key, st, 1)
                    return
                # overlap rule: a fixed training already had becomes a free pick
                yield from self.pick(st, list(range(n)), 'over', relaxed)
                return
            nv = max(st[i], e['rank'])
            if nv > T[i]:
                if relaxed:
                    yield ('over:' + key, st, 1)
                return
            yield (key, st[:i] + (nv,) + st[i + 1:], 0)
            return
        if k == 'choice':
            cand = self.opts(e['options'])
            if e['options'] not in ('ANY', 'LORE') and all(st[i] >= 1 for i in cand) and cand:
                cand = list(range(n))
            elif not cand and e['options'] not in ('ANY', 'LORE'):
                cand = list(range(n))  # the offered skills are all untrained at the end: overlap fallback
            yield from self.pick(st, cand, 'choice', relaxed, rank=e['rank'])
            return
        if k == 'free':
            yield from self.pick_n(st, e['n'], relaxed)
            return
        if k == 'inc':
            L = e['level']
            any_ = False
            allowed = set(self.opts(e['options'])) if e.get('options') else None
            for i in range(n):
                if allowed is not None and i not in allowed:
                    continue
                r = st[i]
                if r < T[i] and GATE[r + 1] <= L:
                    any_ = True
                    yield (self.U[i], st[:i] + (r + 1,) + st[i + 1:], 0)
            if relaxed or not any_:
                if relaxed:
                    yield ('skip', st, 1)
            return

    def pick(self, st, cand, tag, relaxed, rank=1):
        ok = False
        for i in cand:
            if st[i] < 1 and self.T[i] >= rank:
                ok = True
                yield (self.U[i], st[:i] + (max(st[i], rank),) + st[i + 1:], 0)
        if relaxed:
            yield ('skip', st, 1)

    def pick_n(self, st, nn, relaxed):
        el = [i for i in range(len(st)) if st[i] < 1]
        from itertools import combinations
        ks = range(0, nn + 1) if relaxed else [nn]
        for kk in ks:
            if kk > len(el):
                continue
            for c in combinations(el, kk):
                s = list(st)
                for i in c:
                    s[i] = 1
                yield ('+'.join(self.U[i] for i in c) or 'none', tuple(s), nn - kk)

    def solve(self, limit_states=400000):
        """Forward DP counting plans; backward pass marks states that can still finish."""
        start = tuple(0 for _ in self.T)
        layers = [{start: 1}]
        for e in self.ev:
            nxt = collections.defaultdict(int)
            for st, c in layers[-1].items():
                for lab, ns, cost in self.moves(e, st):
                    if not self.alive(ns, e):
                        continue
                    nxt[ns] += c
            if len(nxt) > limit_states:
                return None
            layers.append(dict(nxt))
        total = layers[-1].get(self.T, 0)
        self.layers = layers
        return total

    def alive(self, st, e):
        return all(a <= b for a, b in zip(st, self.T))

    def options_per_event(self):
        """For each event: the set of labels used by at least one complete legal plan."""
        good = [None] * len(self.layers)
        good[-1] = {self.T} if self.T in self.layers[-1] else set()
        opts = [set() for _ in self.ev]
        for j in range(len(self.ev) - 1, -1, -1):
            g = set()
            for st in self.layers[j]:
                for lab, ns, cost in self.moves(self.ev[j], st):
                    if ns in good[j + 1]:
                        g.add(st)
                        opts[j].add(lab)
            good[j] = g
        self.good = good
        return opts

    def count_increase_sequences(self, cap=10 ** 7):
        """Distinct skill-increase sequences (level -> skill) that some legal plan uses. Every
        other choice is existential: a set of reachable states is carried along instead."""
        layer = {frozenset([tuple(0 for _ in self.T)]): 1}
        for j, e in enumerate(self.ev):
            nxt = collections.defaultdict(int)
            for macro, c in layer.items():
                if e['kind'] == 'inc':
                    by = collections.defaultdict(set)
                    for st in macro:
                        for lab, ns, _ in self.moves(e, st):
                            if ns in self.good[j + 1]:
                                by[lab].add(ns)
                    for lab, ss in by.items():
                        nxt[frozenset(ss)] += c
                else:
                    ss = set()
                    for st in macro:
                        for lab, ns, _ in self.moves(e, st):
                            if ns in self.good[j + 1]:
                                ss.add(ns)
                    if ss:
                        nxt[frozenset(ss)] += c
            if len(nxt) > cap:
                return None
            layer = nxt
        return sum(layer.values())

    def relaxed(self):
        """Min (shortfall, unused picks) over plans that may skip picks and stop short of the target."""
        start = tuple(0 for _ in self.T)
        cur = {start: 0}
        for e in self.ev:
            nxt = {}
            for st, c in cur.items():
                for lab, ns, cost in self.moves(e, st, relaxed=True):
                    if not self.alive(ns, e):
                        continue
                    v = c + cost
                    if nxt.get(ns, 10 ** 9) > v:
                        nxt[ns] = v
            # keep the frontier small
            if len(nxt) > 200000:
                nxt = dict(sorted(nxt.items(), key=lambda kv: kv[1])[:200000])
            cur = nxt
        best = None
        for st, c in cur.items():
            short = sum(t - s for s, t in zip(st, self.T))
            cand = (short, c, st)
            if best is None or cand[:2] < best[:2]:
                best = cand
        return best

    def greedy(self, rule, lookahead):
        """One plan by a tie-break rule. lookahead=True keeps only moves that can still finish."""
        st = tuple(0 for _ in self.T)
        plan = []
        for j, e in enumerate(self.ev):
            mv = list(self.moves(e, st))
            if lookahead:
                mv = [m for m in mv if m[1] in self.good[j + 1]]
            if not mv:
                return None, plan
            lab, ns, _ = min(mv, key=lambda m: rule(self, e, st, m))
            plan.append((e['level'], e['kind'], lab))
            st = ns
        return (st == self.T), plan


def changed(p, st, ns):
    return [i for i in range(len(st)) if st[i] != ns[i]]


def rule_frontload(p, e, st, m):
    # highest final rank first; for increases, the skill with most steps left; ties by name
    ch = changed(p, st, m[1])
    if not ch:
        return (9, m[0])
    if e['kind'] == 'inc':
        i = ch[0]
        return (-(p.T[i] - st[i]), -p.T[i], p.U[i])
    return (-sum(p.T[i] for i in ch), m[0])


def rule_breadth(p, e, st, m):
    # raise the lowest current rank first (everyone to expert before anyone to master)
    ch = changed(p, st, m[1])
    if not ch:
        return (9, m[0])
    if e['kind'] == 'inc':
        i = ch[0]
        return (st[i], -p.T[i], p.U[i])
    return (-sum(p.T[i] for i in ch), m[0])


def rule_alpha(p, e, st, m):
    ch = changed(p, st, m[1])
    return (0 if ch else 1, m[0])


RULES = {'front-load': rule_frontload, 'breadth-first': rule_breadth, 'alphabetical': rule_alpha}


# ---------------------------------------------------------------- per export
def expand_scheduled(ev, tgt):
    """Choice grants that rise past trained (Skilled Human, Additional Lore) fix one skill for all
    their steps. Enumerate that skill outside the DP: returns a list of fixed event lists."""
    from itertools import product
    groups = collections.OrderedDict()
    for e in ev:
        if e['kind'] == 'choice':
            groups.setdefault((e['src'], tuple(e['sched']), str(e['options']), e.get('uid', id(e['sched']))), []).append(e)
    sched = [g for g in groups.values() if max(x['rank'] for x in g) > 1]
    if not sched:
        return [ev]
    U = [k for k, v in tgt.items() if v > 0]
    choices = []
    for g in sched:
        o = g[0]['options']
        need = max(x['rank'] for x in g)
        cand = [k for k in U if (o == 'ANY' and k in CORE) or (o == 'LORE' and k.startswith('lore:')) or (isinstance(o, list) and k in o)]
        cand = [k for k in cand if tgt[k] >= need]
        choices.append(cand)
    out = []
    for combo in product(*choices):
        if len(set(combo)) < len(combo):
            continue
        sub = []
        fixed_ids = {}
        for gi, g in enumerate(sched):
            for x in g:
                fixed_ids[id(x)] = combo[gi]
        for e in ev:
            if id(e) in fixed_ids:
                sub.append(dict(e, kind='fixed', target=fixed_ids[id(e)]))
            else:
                sub.append(e)
        out.append(sub)
    return out or [ev]


def analyse(fd, path):
    b = json.load(open(path))['build']
    notes = []
    res = dict(file=path, cls=b['class'], level=b['level'], notes=notes)
    if b.get('dualClass'):
        res['status'] = 'unmodelled'
        res['cause'] = 'Dual-Class (second class imports as Unsupported entries, not in MVP)'
        return res
    if b['class'] == 'Animist':
        res['status'] = 'unmodelled'
        res['cause'] = 'Animist apparitions grant skills and Lores in text only (Foundry has no rule elements)'
        return res
    built = build_events(fd, b, notes)
    if built is None:
        res['status'] = 'unmodelled'
        res['cause'] = 'class not in Foundry'
        return res
    ev, tgt = built
    variants = expand_scheduled(ev, tgt)
    res['scheduled_variants'] = len(variants)
    total = 0
    slot_opts = None
    probs = []
    blown = False
    for v in variants:
        p = Problem(v, tgt)
        n = p.solve()
        if n is None:
            blown = True
            continue
        if n:
            op = p.options_per_event()
            probs.append(p)
            if slot_opts is None:
                slot_opts = [set(x) for x in op]
            else:
                for i, x in enumerate(op):
                    slot_opts[i] |= x
        total += n
    res['increase_slots'] = sum(1 for e in ev if e['kind'] == 'inc')
    if blown and not total:
        res['status'] = 'unmodelled'
        res['cause'] = 'state space too large'
        return res
    if total == 0:
        best = None
        for v in variants:
            r = Problem(v, tgt).relaxed()
            if r and (best is None or r[:2] < best[:2]):
                best = r
        res['relaxed'] = best[:2] if best else None
        if best and best[0] == 0:
            res['status'] = 'unfinished'
            res['cause'] = f'{best[1]} pick(s) left unused'
        else:
            res['status'] = 'impossible'
            p = Problem(variants[0], tgt)
            short = {p.U[i]: p.T[i] - best[2][i] for i in range(len(p.T)) if best and best[2][i] < p.T[i]}
            res['cause'] = f'{best[0] if best else "?"} rank step(s) unexplained' + (f' {short}' if short else '') + (f'; {best[1]} pick(s) unused' if best and best[1] else '')
        return res
    res['plans'] = total
    res['increase_sequences'] = sum(p.count_increase_sequences() or 0 for p in probs)
    res['status'] = 'unique' if total == 1 else 'ambiguous'
    # increase slots that are forced in every plan
    p0 = probs[0]
    inc_idx = [i for i, e in enumerate(p0.ev) if e['kind'] == 'inc']
    res['forced_increases'] = sum(1 for i in inc_idx if len(slot_opts[i]) == 1)
    res['inc_options'] = {p0.ev[i]['level']: sorted(slot_opts[i]) for i in inc_idx}
    free_idx = [i for i, e in enumerate(p0.ev) if e['kind'] in ('free', 'choice') or (e['kind'] == 'fixed' and len(slot_opts[i]) > 1)]
    res['pick_events'] = len(free_idx)
    res['forced_picks'] = sum(1 for i in free_idx if len(slot_opts[i]) == 1)
    # tie-break rules
    tb = {}
    for name, rule in RULES.items():
        ok_naive = any(p.greedy(rule, False)[0] for p in probs[:1])
        ok_la, plan = probs[0].greedy(rule, True)
        tb[name] = dict(naive_legal=bool(ok_naive), lookahead_legal=bool(ok_la),
                        increases=[lab for (lv, k, lab) in plan if k == 'inc'])
    res['tiebreak'] = tb
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pf2e', required=True)
    ap.add_argument('--fixtures', required=True)
    ap.add_argument('--out')
    ap.add_argument('--only')
    a = ap.parse_args()
    fd = Foundry(a.pf2e)
    files = sorted(glob.glob(a.fixtures + '/pathmuncher/exports/**/*.json', recursive=True))
    files += sorted(f for f in glob.glob(a.fixtures + '/pathbuilder-exports/*.json') if not f.endswith('.answers.json'))
    if a.only:
        keys = a.only.split(',')
        files = [f for f in files if any(k in f for k in keys)]
    out = []
    for f in files:
        r = analyse(fd, f)
        r['file'] = os.path.relpath(f, a.fixtures)
        out.append(r)
        print(f"{r['status']:11} {r.get('plans', ''):>24} {r.get('increase_sequences', ''):>20} {r['file']} {r.get('cause', '')} {' '.join(sorted(set(r['notes'])))}", flush=True)
    if a.out:
        json.dump(out, open(a.out, 'w'), indent=1, default=str)
    c = collections.Counter(r['status'] for r in out)
    print(dict(c))


if __name__ == '__main__':
    main()
