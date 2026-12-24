#!/usr/bin/env python3
"""Level-plan solver with the hand-authored skill grants added (research for #690).

A copy of ../level-plan-backfill/solve.py (#689) with these changes:
  - the text-only skill grants in hand-grants.json (next to this file) are applied to every item
    the solver reads (class, class features, subclass features, background, heritage, feats and
    the items they grant), replacing #689's hard-coded Thaumaturge, Swashbuckler and Kineticist rules;
  - deity skills come from Foundry's deities pack (system.skill) instead of a free pick;
  - Animist: the Nature-or-Occultism choice and the apparition Lores;
  - Skill Junction is dated by the junction's skill feat in the export (Awarded Feat level);
  - names go through aliases.json and a suffix rule (heritage '<name> <Ancestry>', feat
    '<name> (<Ancestry>|<Class>)'); class features resolve by the class table's uuid;
  - rule-element paths that read an actor flag ({actor|flags.system.magiphage.skill}) and rank
    formulas that depend on another skill's rank (Bardic Lore) are understood;
  - impossible exports report which rules-given trainings the export lacks.

Usage:
  python3 -I solve.py --pf2e <foundryvtt/pf2e checkout>/packs/pf2e \
      --fixtures docs/critcrafter/fixtures [--out results.json] [--only name-substring]

The pf2e checkout needs the packs classes, backgrounds, feats, class-features, heritages,
ancestries, ancestry-features and deities. See ../skill-grant-gaps.md.
"""
import argparse, collections, glob, itertools, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
HAND = json.load(open(os.path.join(HERE, 'hand-grants.json')))
ALIASES = json.load(open(os.path.join(HERE, 'aliases.json')))
HAND_BY_ID = collections.defaultdict(list)
for _e in HAND['grants']:
    HAND_BY_ID[_e['id']].append(_e)
SUPPRESS = collections.defaultdict(set)  # content id -> rule-element paths a hand entry replaces
for _e in HAND['grants']:
    SUPPRESS[_e['id']].update(_e.get('suppress', []))
LORE_ALIAS = {re.sub(r' lore$', '', a['name'].lower()): a['id'][5:].lower() for a in ALIASES['lore']}
TRADITION_SKILL = {'arcane': 'arcana', 'divine': 'religion', 'occult': 'occultism', 'primal': 'nature'}
CTX = {}  # the export being solved: build, notes, deity skill
OPTS = {'deity_as_choice': False}  # --deity-as-choice: ignore the deities pack (#660 bars shipping it)

CORE = ['acrobatics', 'arcana', 'athletics', 'crafting', 'deception', 'diplomacy', 'intimidation',
        'medicine', 'nature', 'occultism', 'performance', 'religion', 'society', 'stealth',
        'survival', 'thievery']
ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha']
GATE = {1: 1, 2: 2, 3: 7, 4: 15}  # rank -> lowest level an increase may reach it (Player Core, skill increases: expert 2+, master 7+, legendary 15+)
PACKS = ['classes', 'backgrounds', 'feats', 'class-features', 'heritages', 'ancestries', 'ancestry-features']


def norm(n):
    n = (n or '').lower().replace('\u2019', "'")
    n = re.sub(r'\s*\((legacy|remaster)\)\s*$', '', n)
    return re.sub(r'[^a-z0-9]+', ' ', n).strip()


def lore_key(n):
    n = norm(n)
    n = re.sub(r'^lore ', '', n)
    n = re.sub(r' lore$', '', n)
    return 'lore:' + LORE_ALIAS.get(n, n)


# ---------------------------------------------------------------- Foundry index
class Foundry:
    def __init__(self, root):
        self.idx = collections.defaultdict(list)
        self.by_id, self.by_ref = {}, {}
        for pack in PACKS:
            for f in glob.glob(f'{root}/{pack}/**/*.json', recursive=True):
                if os.path.basename(f) == '_folders.json':
                    continue
                d = json.load(open(f))
                if 'system' not in d:
                    continue
                d['_pack'] = pack
                d['_ref'] = pack + ':' + os.path.basename(f)[:-5]
                self.idx[norm(d['name'])].append(d)
                self.by_id[d['_id']] = d
                self.by_ref[d['_ref']] = d
        self.deities = {}
        for f in glob.glob(f'{root}/deities/**/*.json', recursive=True):
            if os.path.basename(f) == '_folders.json':
                continue
            d = json.load(open(f))
            self.deities.setdefault(norm(d['name']), d)
        self.alias = {(a['kind'], norm(a['name'])): a for a in ALIASES['pathbuilder']}
        self.common_bgs = None

    def find(self, name, packs=None, prefer_remaster=True, kind=None):
        """Find by name; then the alias list; then the suffix rule with the export's ancestry/class."""
        d = self._find(name, packs, prefer_remaster)
        if d is not None or not name:
            return d
        a = self.alias.get((kind, norm(name))) if kind else None
        if a and a['id'] in self.by_ref:
            CTX.get('notes', []).append('alias:' + name)
            return self.by_ref[a['id']]
        b = CTX.get('build') or {}
        tries = []
        if kind == 'heritage':
            tries = [f"{name} {b.get('ancestry', '')}"]
        elif kind == 'feat':
            tries = [f"{name} ({b.get('ancestry', '')})", f"{name} ({b.get('class', '')})"]
        for t in tries:
            d = self._find(t, packs, prefer_remaster, strip=False)
            if d is not None:
                CTX.get('notes', []).append('suffix:' + name)
                return d
        return None

    def _find(self, name, packs=None, prefer_remaster=True, strip=True):
        cands = []
        n = norm(name)
        variants = [n]
        if strip:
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
def _expr(s, env):
    """Evaluate a Foundry rank formula (ternary, gte, gt, lt, lte, eq, max, min, match, when,
    numbers, @actor.level, @actor.system.skills.<x>.rank) without eval(). Returns an int."""
    s = s.replace(' ', '')
    pos = [0]

    def atom():
        m = re.match(r'-?\d+|@[\w.\-]+|[a-z]+', s[pos[0]:])
        if not m:
            raise ValueError(s)
        tok = m.group(0)
        pos[0] += len(tok)
        if re.fullmatch(r'-?\d+', tok):
            return int(tok)
        if tok.startswith('@'):
            if tok not in env:
                raise KeyError(tok)
            return env[tok]
        assert s[pos[0]] == '('
        pos[0] += 1
        args = []
        while s[pos[0]] != ')':
            args.append(atom())
            if s[pos[0]] == ',':
                pos[0] += 1
        pos[0] += 1
        f = {'ternary': lambda c, a, b: a if c else b, 'gte': lambda a, b: a >= b, 'gt': lambda a, b: a > b,
             'lt': lambda a, b: a < b, 'lte': lambda a, b: a <= b, 'eq': lambda a, b: a == b,
             'max': lambda *a: max(a), 'min': lambda *a: min(a)}
        if tok == 'when':
            return ('when',) + tuple(args)
        if tok == 'match':
            for a in args[:-1]:
                if a[1]:
                    return a[2]
            return args[-1]
        return f[tok](*args)
    v = atom()
    if pos[0] != len(s):
        raise ValueError(s)
    return int(v)


def parse_rank(v):
    """Return [(minLevel, rank)] for an ActiveEffectLike value. minLevel 0 = when acquired.
    A formula that also reads another skill's rank (Bardic Lore) returns its rank with that
    skill untrained, plus (skill, rank needed, rank given) as a third element."""
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return [(0, int(v))]
    if isinstance(v, dict):
        if 'rank' in v:
            return parse_rank(v['rank'])
        if 'brackets' in v:
            return [(b.get('start', 0), int(b.get('value', 0))) for b in v['brackets']]
        return None
    if not isinstance(v, str):
        return None
    s = v.replace(' ', '')
    skills = sorted(set(re.findall(r'@actor\.system\.skills\.([a-z-]+)\.rank', s)))
    if [x for x in re.findall(r'@[\w.\-]+', s) if x != '@actor.level' and not re.fullmatch(r'@actor\.system\.skills\.[a-z-]+\.rank', x)]:
        return None
    if len(skills) > 1:
        return None
    try:
        out, prev = [], None
        for L in range(1, 21):
            env = {'@actor.level': L}
            if skills:
                env['@actor.system.skills.%s.rank' % skills[0]] = 0
            r = _expr(s, env)
            if r != prev:
                out.append((0 if L == 1 else L, r))
                prev = r
        if skills:
            if len(out) > 1:
                return None
            for need in range(1, 5):
                env = {'@actor.level': 20, '@actor.system.skills.%s.rank' % skills[0]: need}
                r = _expr(s, env)
                if r != out[0][1]:
                    return [(0, out[0][1], (skills[0], need, r))]
        return out
    except (ValueError, KeyError, IndexError, AssertionError, TypeError):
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
    "Awarded Feat" entry is not counted twice. Hand-authored grants (hand-grants.json) for the
    item, and for every item it grants, are added too."""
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
    out = hand_grants(fd, item, level)
    pick_skills = {}
    for r in rules:
        if r.get('key') == 'GrantItem':
            m = re.search(r'Item\.(.+)$', r.get('uuid', ''))
            if m and '{' not in m.group(1):
                sub = fd.by_id.get(m.group(1)) or fd._find(m.group(1), strip=False) or fd.find(m.group(1))
                if granted is not None:
                    granted[norm(sub['name'] if sub else m.group(1))] += 1
                out += item_grants(fd, sub, level, r.get('preselectChoices'), depth + 1, seen, granted)
            continue
        if r.get('key') != 'ActiveEffectLike' or r.get('mode') not in ('upgrade', 'override'):
            continue
        path = r.get('path', '')
        if path in SUPPRESS.get(item.get('_ref'), ()):
            continue  # hand-grants.json replaces this rule element (Foundry simplified a choice)
        cpreds = [x for x in (r.get('predicate') or []) if isinstance(x, str) and not x.startswith('class:')] \
            if 'skills' in path else []
        known = [x for x in cpreds if re.fullmatch(r'(feat|feature):[a-z0-9-]+', x)]
        if known and len(known) == len(cpreds):
            # Tome adept and paragon benefits: the export lists the feature or feat by name
            # word sets, because Pathbuilder writes 'Tome Adept Benefit' for Foundry's 'Adept Benefit (Tome)'
            have = {frozenset(norm(x).split()) for x in CTX['build']['specials']} | {frozenset(norm(t[0]).split()) for t in CTX['build']['feats']}
            if not all(frozenset(x.split(':', 1)[1].split('-')) in have for x in known):
                continue
            cpreds = []
        if cpreds:
            mp = re.fullmatch(r'[a-z-]+:([a-z]+)-(trained|expert)', cpreds[0]) if len(cpreds) == 1 else None
            if mp and mp.group(1) in CORE:
                pick_skills.setdefault(item['name'], set()).add(mp.group(1))  # Marshal, Captivator, Guerrilla
            else:
                CTX['notes'].append('conditional-skipped:' + item['name'] + '|' + path + '|' + ','.join(cpreds))  # Automaton Lore enhancement, Brevic Noble lineage ...
            continue
        if not isinstance(path, str) or 'skills' not in path and 'rulesSelections' not in path:
            continue
        sched = parse_rank(r.get('value'))
        step_up = False
        mv = re.fullmatch(r'@item\.flags\.system\.rulesSelections\.(\w+)', str(r.get('value')))
        if mv:
            # Linguist Dedication: a ChoiceSet picks rank 1 if untrained, 2 if already trained
            cs = [x for x in rules if x.get('key') == 'ChoiceSet' and x.get('flag') == mv.group(1)]
            vals = [c.get('value') for c in (cs[0].get('choices') if cs and isinstance(cs[0].get('choices'), list) else [])]
            if sorted(vals) == [1, 2] and 'skill:' in json.dumps(cs[0]):
                sched, step_up = [(0, 1)], True
        if not sched:
            continue
        start = max(level, level_pred(r))
        cond = sched[0][2] if len(sched[0]) > 2 else None
        sched = [(max(start, x[0]), x[1]) for x in sched]
        m = re.fullmatch(r'system\.skills\.([a-z-]+)(\.rank)?', path)
        mflag = re.search(r'rulesSelections\.([A-Za-z]+)', path)
        mactor = re.fullmatch(r'system\.skills\.\{actor\|flags\.system\.([a-z-]+)\.skill\}(\.rank)?', path)
        if m:
            key = m.group(1)
            key = key if key in CORE else lore_key(key.replace('-', ' '))
            g = dict(kind='fixed', target=key, sched=sched, src=item['name'])
            if cond:
                g['cond'] = cond
            if step_up:
                g['step_up'] = True
            out.append(g)
        elif mactor:
            # Surki Lore reads the tradition skill the Magiphage ancestry feature stored as an actor flag
            opts, pick = actor_flag_skill(fd, mactor.group(1))
            if pick:
                out.append(dict(kind='fixed', target=pick, sched=sched, src=item['name'] + ' (' + mactor.group(1) + ')'))
            elif opts:
                out.append(dict(kind='choice', options=opts, sched=sched, src=item['name'] + ' (' + mactor.group(1) + ')'))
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
    for name, sk in pick_skills.items():
        # "Choose X or Y: trained, or expert if already trained": modelled as a trained pick only
        out.append(dict(kind='choice', options=sorted(sk), sched=[(level, 1)], src=name))
    return out


def actor_flag_skill(fd, flag):
    """Options of an actor-flag ChoiceSet whose values carry a skill (Magiphage), and the export's
    pick if a special names it ('Magiphage Tradition: Arcane')."""
    for d in fd.idx.get(norm(flag), []):
        for r in d['system'].get('rules') or []:
            if r.get('key') == 'ChoiceSet' and r.get('actorFlag') and isinstance(r.get('choices'), list):
                opts = [c['value']['skill'] for c in r['choices'] if isinstance(c.get('value'), dict) and c['value'].get('skill') in CORE]
                for sp in CTX['build']['specials']:
                    m = re.match(re.escape(d['name']) + r'\b.*?:\s*(\w+)$', sp)
                    if m and TRADITION_SKILL.get(m.group(1).lower()) in opts:
                        return opts, TRADITION_SKILL[m.group(1).lower()]
                return opts, None
    return None, None


def deity():
    """The export's deity as Foundry has it, or None (Pathbuilder writes 'Not set')."""
    if OPTS['deity_as_choice']:
        return None
    name = (CTX['build'].get('deity') or '').strip()
    return CTX['fd'].deities.get(norm(name)) if name and name != 'Not set' else None


def hand_grants(fd, item, level):
    """Solver grants for the hand-authored entries of one item (hand-grants.json)."""
    out = []
    for e in HAND_BY_ID.get(item.get('_ref'), []):
        src = 'hand:' + e['name']
        CTX['notes'].append(src)
        for g in e['grants']:
            lv = level
            if 'train' in g:
                t = g['train']
                if isinstance(g.get('level'), dict):
                    continue  # Skill Junction: dated from the export in build_events
                if isinstance(t, str):
                    out.append(dict(kind='fixed', target=t if t in CORE else lore_key(t[5:]), sched=[(lv, 1)], src=src))
                elif 'choose' in t:
                    c = t['choose']
                    opts = {'skill': 'ANY', 'lore': 'LORE', 'skill-or-lore': 'ANYL'}.get(c) if isinstance(c, str) else \
                        [x if x in CORE else lore_key(x[5:]) for x in c]
                    out.append(dict(kind='choice', options=opts, sched=[(lv, 1)], src=src))
                elif t.get('from') == 'deity.skill':
                    d = deity()
                    sk = [x for x in (d['system'].get('skill') or []) if x in CORE] if d else []
                    if len(sk) == 1:
                        out.append(dict(kind='fixed', target=sk[0], sched=[(lv, 1)], src=src + ' (' + d['name'] + ')'))
                    else:
                        out.append(dict(kind='choice', options=sk or 'ANY', sched=[(lv, 1)], src=src + ' (deity not set)'))
                        CTX['notes'].append('deity-unknown')
                elif t.get('from') == 'deity.lore':
                    d = deity()
                    k = lore_key(d['name']) if d else None
                    if k and k in CTX['tgt']:
                        out.append(dict(kind='fixed', target=k, sched=[(lv, 1)], src=src))
                    else:
                        out.append(dict(kind='choice', options='LORE', sched=[(lv, 1)], src=src))
                elif t.get('from') == 'background:common':
                    out.append(dict(kind='oneof', sets=common_background_sets(fd), level=lv, src=src))
            elif 'additionalLore' in g:
                k = lore_key(g['additionalLore'][5:])
                out.append(dict(kind='fixed', target=k, sched=[(lv, 1), (max(lv, 3), 2), (max(lv, 7), 3), (max(lv, 15), 4)], src=src))
            elif 'increase' in g:
                for L in g.get('levels', [lv]):
                    out.append(dict(kind='hand-inc', level=L, choose=g['increase']['choose'], src=src))
            elif 'apparitionLores' in g:
                out.append(dict(kind='apparitions', rule=g['apparitionLores'], src=src))
            else:
                CTX['notes'].append('unmodelled-hand:' + e['name'] + ':' + ','.join(g))
    return out


def common_background_sets(fd):
    """Skill sets of the common Player Core backgrounds (Free Heart's second background)."""
    if fd.common_bgs is None:
        sets = set()
        for d in fd.by_ref.values():
            s = d['system']
            if d['_pack'] != 'backgrounds' or s.get('traits', {}).get('rarity') != 'common':
                continue
            if s['publication'].get('title') not in ('Pathfinder Player Core', 'Pathfinder Player Core 2'):
                continue
            ts = s.get('trainedSkills', {})
            sk = tuple(sorted(ts.get('value', []))) + tuple(sorted(lore_key(l) for l in ts.get('lore', [])))
            extra = []
            for e in HAND_BY_ID.get(d['_ref'], []):
                for g in e['grants']:
                    t = g.get('train')
                    if isinstance(t, dict) and t.get('choose') == 'lore' or isinstance(t, dict) and t.get('from') == 'deity.lore':
                        extra.append('LORE')
                    elif isinstance(t, dict) and isinstance(t.get('choose'), list):
                        extra.append(tuple(x if x in CORE else lore_key(x[5:]) for x in t['choose']))
                    elif isinstance(t, dict) and t.get('choose') == 'skill':
                        extra.append('ANY')
            for r in s.get('rules') or []:
                if r.get('key') == 'ChoiceSet' and isinstance(choice_options(r), list):
                    extra.append(tuple(choice_options(r)))
            sets.add((sk, tuple(extra)))
        fd.common_bgs = sorted(sets, key=str)
    return fd.common_bgs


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
    if rebuilt['int'] > final['int']:
        # the breakdown is incomplete (custom heritage, no background boosts): Intelligence never
        # falls, so no level can have had more than the final score
        int_at = {L: min(v, final['int']) for L, v in int_at.items()}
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
    CTX.update(build=b, notes=notes, tgt=tgt, fd=fd)
    grants = []
    granted = collections.Counter()  # feats some item grants by GrantItem
    cls = fd.find(b['class'], packs=['classes'])
    if cls is None:
        notes.append('class-unknown')
        return None
    cs = cls['system']
    for s in cs['trainedSkills'].get('value', []):
        grants.append(dict(kind='fixed', target=s, sched=[(1, 1)], src='class'))
    grants += item_grants(fd, cls, 1, granted=granted)
    feature_names = set()
    for it in cs.get('items', {}).values():
        if it['level'] <= level:
            feature_names.add(norm(it['name']))
            m = re.search(r'Item\.(.+)$', it.get('uuid', ''))
            f = (fd.by_id.get(m.group(1)) or fd._find(m.group(1), ['class-features'], strip=False)) if m else None
            f = f or fd.find(it['name'], packs=['class-features'])
            if f is not None:
                feature_names.add(norm(f['name']))
            grants += item_grants(fd, f, it['level'], granted=granted)
    # subclass and other specials that are class features not in the class's own list
    for sp in sorted(set(b['specials'])):
        if norm(sp) in feature_names:
            continue
        it = fd.find(sp, packs=['class-features'])
        if it is not None:
            g = item_grants(fd, it, max(1, it['system'].get('level', {}).get('value', 1) if isinstance(it['system'].get('level'), dict) else 1), granted=granted)
            for x in g:
                x['subclass'] = True
            grants += [x for x in g if 'sched' not in x or x['sched'][0][0] <= level]
    # Order Explorer: only the druid's own order trains its skill (the feat: "You don't gain any
    # other benefits of the order"; Foundry predicates the order skill on not:feat:order-explorer).
    # The export lists every order in specials and doesn't say which is the druid's own, so the
    # order skills become one 'oneof' grant: one order's skills, whichever the export can carry.
    if any(norm(t[0]) == 'order explorer' for t in b['feats']):
        by_order = collections.OrderedDict()
        for x in grants:
            if x.get('subclass') and x['kind'] == 'fixed' and x['src'].endswith(' Order'):
                by_order.setdefault(x['src'], []).append(x)
        if len(by_order) > 1:
            drop = {id(x) for xs in by_order.values() for x in xs}
            grants = [x for x in grants if id(x) not in drop]
            sets = sorted({(tuple(sorted(x['target'] for x in xs)), ()) for xs in by_order.values()})
            grants.append(dict(kind='oneof', sets=sets, level=1, src='Order Explorer: own order'))
            notes.append('order-explorer:%d orders' % len(by_order))
    # Skill Junction (hand-grants.json, Gate Junction): the gate's skill, dated by the junction's
    # skill feat, which Pathbuilder lists as an Awarded Feat at the threshold level.
    awarded_lv = collections.defaultdict(list)
    for t in b['feats']:
        if len(t) > 3 and t[2] == 'Awarded Feat' and t[3] is not None:
            awarded_lv[norm(t[0])].append(int(t[3]))
    for sp in set(b['specials']):
        m = re.match(r'^(Air|Earth|Fire|Metal|Water|Wood) Gate Junction: Skill Junction$', sp)
        if m and level >= 5:
            gate = HAND['gateJunctions']['class-features:' + m.group(1).lower() + '-gate']
            lvs = [x for x in awarded_lv.get(norm(gate['feat']), []) if x in (5, 9, 13, 17)]
            jl = lvs[0] if lvs else 5
            notes.append('hand:Skill Junction' + ('' if lvs else ' (level assumed 5)'))
            grants.append(dict(kind='fixed', target=gate['skill'], sched=[(jl, 1)], src=sp))
    # background
    bgname = b['background']
    m = re.match(r'^(.*?)\s*\((.*)\)\s*$', bgname)
    bg = fd.find(bgname, packs=['backgrounds'], kind='background') if fd.alias.get(('background', norm(bgname))) else None
    bg = bg or fd.find(m.group(1) if m else bgname, packs=['backgrounds'], kind='background')
    paren = m.group(2) if m else None
    if bg is None:
        notes.append('background-unknown')
        grants.append(dict(kind='choice', options='ANY', sched=[(1, 1)], src='background (unknown)'))
        grants.append(dict(kind='choice', options='LORE', sched=[(1, 1)], src='background lore (unknown)'))
    else:
        al = fd.alias.get(('background', norm(bgname)))
        if al and al.get('choice'):
            paren = al['choice'].get('skill', paren)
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
        hand_lore = any(g['kind'] in ('fixed', 'choice') and str(g.get('src', '')).startswith('hand:') and
                        (g.get('options') in ('LORE', 'ANYL') or str(g.get('target', '')).startswith('lore:') or
                         (isinstance(g.get('options'), list) and any(str(o).startswith('lore:') for o in g['options'])))
                        for g in bgg)
        if paren:
            pk = paren.lower()
            for g in bgg:
                if g['kind'] == 'choice' and (g['options'] == 'ANY' or pk in (g['options'] if isinstance(g['options'], list) else [])):
                    if pk in CORE:
                        g.update(kind='fixed', target=pk)
            if pk in CORE and not any(g.get('target') == pk for g in bgg) and pk not in ts.get('value', []):
                bgg.append(dict(kind='fixed', target=pk, sched=[(1, 1)], src='background'))
            elif pk not in CORE and not ts.get('lore') and not hand_lore:
                bgg.append(dict(kind='fixed', target=lore_key(paren), sched=[(1, 1)], src='background'))
        has_lore = ts.get('lore') or hand_lore or any((g['kind'] == 'fixed' and g['target'].startswith('lore:')) or g.get('options') == 'LORE' for g in bgg)
        if not has_lore and 'Lore' in bg['system'].get('description', {}).get('value', ''):
            # out-of-boundary backgrounds: #689's heuristic, kept
            bgg.append(dict(kind='choice', options='LORE', sched=[(1, 1)], src='background lore (named in text only)'))
            notes.append('background-lore-text-only')
        grants += bgg
    # heritage
    her = fd.find(b['heritage'], packs=['heritages'], kind='heritage')
    if her is not None:
        grants += item_grants(fd, her, 1, granted=granted)
    elif b['heritage']:
        notes.append('heritage-unknown:' + b['heritage'])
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
        it = fd.find(name, packs=['feats', 'heritages', 'class-features'], kind='feat')
        if it is None:
            notes.append('feat-unknown:' + name)
            continue
        g = item_grants(fd, it, flv, granted=granted)
        lk = lore_key(name)
        if name.endswith(' Lore') and lk in tgt and not any(x.get('target') == lk or x.get('options') == 'LORE' for x in g):
            # e.g. a feat named "X Lore" with no rule element for the Lore it names
            g.append(dict(kind='fixed', target=lk, sched=[(flv, 1)], src=name + ' (lore named by the feat)'))
            notes.append('feat-lore-by-name')
        if choice:
            ck = choice.lower()
            for x in g:
                if x['kind'] == 'choice' and isinstance(x['options'], (list, str)):
                    if ck in CORE and (x['options'] in ('ANY', 'ANYL') or ck in x['options']):
                        x.update(kind='fixed', target=ck)
                    elif x['options'] in ('LORE', 'ANYL'):
                        x.update(kind='fixed', target=lore_key(choice))
        grants += g
    # rank formulas that depend on another skill (Bardic Lore expert at legendary Occultism)
    for g in grants:
        if g.get('cond'):
            sk, need, rk = g['cond']
            if tgt.get(sk, 0) >= need:
                g['sched'] = g['sched'] + [(max(g['sched'][0][0], GATE[need]), rk)]
    # Animist apparitions: the Lores of the apparitions attuned at the export's level
    variant_sets = []
    for g in [g for g in grants if g['kind'] == 'apparitions']:
        r = g['rule']
        k = max(n for L, n in r['attuned'].items() if int(L) <= level)
        rk = max(n for L, n in r['rank'].items() if int(L) <= level)
        cands = [a for a in HAND['apparitions'].values() if all(match_lore(lore_key(x[5:]), tgt) for x in a['skills'])]
        opts = []
        for combo in itertools.combinations(cands, min(k, len(cands))):
            keys = tuple(sorted({match_lore(lore_key(x[5:]), tgt) for a in combo for x in a['skills']}))
            opts.append((keys, ()))
        notes.append(f'apparitions:{len(cands)} candidates for {k}')
        variant_sets.append(dict(kind='oneof', sets=sorted(set(opts)) or [((), ())], level=level, rank=rk, src=g['src']))
    grants = [g for g in grants if g['kind'] != 'apparitions'] + variant_sets
    # resolve lore names against the export
    for g in grants:
        if g['kind'] == 'fixed' and g['target'].startswith('lore:'):
            k = match_lore(g['target'], tgt)
            if k is None:
                notes.append('lore-unmatched:' + g['target'][5:])
                g.update(kind='choice', options='LORE')
            else:
                g['target'] = k
        if g['kind'] == 'choice' and isinstance(g['options'], list):
            g['options'] = [o if o in CORE else (match_lore(o, tgt) or o) for o in g['options']]
    # Intelligence
    int_at, rebuilt, final, has_lv = ability_timeline(b)
    if rebuilt != final:
        notes.append('abilities-not-rebuilt')
    free1 = cs['trainedSkills']['additional'] + mod(int_at[1])
    ev = []
    for g in grants:
        if g['kind'] in ('hand-inc', 'oneof'):
            continue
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
    # extra restricted skill increases (hand-grants.json: Thaumaturgic Expertise, Stylish Tricks)
    style = sorted({g['target'] for g in grants if g['kind'] == 'fixed' and g.get('subclass') and g['target'] in CORE})
    for g in grants:
        if g['kind'] == 'hand-inc' and g['level'] <= level:
            opts = []
            for c in g['choose']:
                opts += style if isinstance(c, dict) and c.get('from') == 'class:style.skill' else [c]
            ev.append(dict(kind='inc', level=g['level'], src=g['src'], options=opts))
    ev += [dict(g) for g in grants if g['kind'] == 'oneof']
    order = {'fixed': 0, 'choice': 1, 'oneof': 1, 'free': 2, 'inc': 3}
    ev.sort(key=lambda e: (e['level'], order[e['kind']]))
    # trainings the rules give that the export lacks (for the impossible report)
    CTX['untrained'] = sorted({f"{e['target']}<{e['src']}" for e in ev if e['kind'] == 'fixed' and e['rank'] >= 1 and tgt.get(e['target'], 0) == 0})
    return ev, tgt


# ---------------------------------------------------------------- DP
class Problem:
    def __init__(self, ev, tgt):
        self.ev = ev
        self.U = sorted(k for k, v in tgt.items() if v > 0)
        self.ix = {k: i for i, k in enumerate(self.U)}
        self.T = tuple(tgt[k] for k in self.U)
        self.tgt = tgt
        # Lores of attuned apparitions are daily, not plan picks: no pick or increase goes to them
        self.locked = {self.ix[e['target']] for e in ev if e['kind'] == 'fixed' and e['src'] == 'hand:Apparition Attunement' and e['target'] in self.ix}

    def opts(self, options):
        return [i for i in self._opts(options) if i not in self.locked]

    def _opts(self, options):
        if options == 'ANY':
            return [self.ix[k] for k in CORE if k in self.ix]
        if options == 'LORE':
            return [i for k, i in self.ix.items() if k.startswith('lore:')]
        if options == 'ANYL':
            return list(range(len(self.U)))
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
            if e.get('step_up') and st[i] >= 1:
                nv = max(st[i], 2)
                if nv > T[i]:
                    if relaxed:
                        yield ('over:' + key, st, 1)
                    return
                yield (key + '+', st[:i] + (nv,) + st[i + 1:], 0)
                return
            if e['rank'] == 1 and st[i] >= 1:
                if e.get('fresh'):
                    if relaxed:
                        yield ('dup:' + key, st, 1)
                    return
                # overlap rule: a fixed training already had becomes a free pick
                yield from self.pick(st, [j for j in range(n) if j not in self.locked], 'over', relaxed)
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
            if e['options'] not in ('ANY', 'LORE', 'ANYL') and all(st[i] >= 1 for i in cand) and cand:
                cand = [j for j in range(n) if j not in self.locked]
            elif not cand and e['options'] not in ('ANY', 'LORE', 'ANYL'):
                cand = [j for j in range(n) if j not in self.locked]  # the offered skills are all untrained at the end: overlap fallback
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
                if allowed is not None and i not in allowed or i in self.locked:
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
        el = [i for i in range(len(st)) if st[i] < 1 and i not in self.locked]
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
def expand_oneof(ev, tgt):
    """'oneof' events (Free Heart's second background, the attuned apparitions) pick one set of
    trainings. Enumerate the sets outside the DP: returns a list of event lists."""
    groups = [e for e in ev if e['kind'] == 'oneof']
    if not groups:
        return [ev]
    rest = [e for e in ev if e['kind'] != 'oneof']
    choices = []
    for g in groups:
        ok = [s for s in g['sets'] if all(tgt.get(k, 0) > 0 for k in s[0])]
        choices.append(ok or g['sets'][:1])
    out = []
    for combo in itertools.product(*choices):
        sub = list(rest)
        for g, (keys, extras) in zip(groups, combo):
            for k in keys:
                sub.append(dict(kind='fixed', target=k, level=g['level'], rank=g.get('rank', 1), step=0, src=g['src'], sched=[(g['level'], g.get('rank', 1))]))
            for x in extras:
                opts = list(x) if isinstance(x, tuple) else x
                sub.append(dict(kind='choice', options=opts, level=g['level'], rank=1, step=0, src=g['src'], sched=[(g['level'], 1)]))
        order = {'fixed': 0, 'choice': 1, 'free': 2, 'inc': 3}
        sub.sort(key=lambda e: (e['level'], order[e['kind']]))
        out.append(sub)
    return out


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
        cand = [k for k in U if (o == 'ANY' and k in CORE) or (o == 'LORE' and k.startswith('lore:')) or o == 'ANYL' or (isinstance(o, list) and k in o)]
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
    built = build_events(fd, b, notes)
    if built is None:
        res['status'] = 'unmodelled'
        res['cause'] = 'class not in Foundry'
        return res
    ev, tgt = built
    variants = [v2 for v1 in expand_oneof(ev, tgt) for v2 in expand_scheduled(v1, tgt)]
    res['untrained_grants'] = CTX.get('untrained', [])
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
    ap.add_argument('--deity-as-choice', action='store_true', help='treat the deity skill as a free pick, as #689 did')
    a = ap.parse_args()
    OPTS['deity_as_choice'] = a.deity_as_choice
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
