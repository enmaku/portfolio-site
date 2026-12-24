"""Writes docs/research/skill-grant-gaps/hand-grants.json (run once; the JSON is the committed artefact)."""
import json, glob, os, re, sys
ROOT, OUT = sys.argv[1], sys.argv[2]
def doc(p): return json.load(open(f'{ROOT}/{p}'))
def ref(p): return p.split('/')[0] + ':' + os.path.basename(p)[:-5]
def title(p): return doc(p)['system']['publication']['title'].replace('Pathfinder ', '')
E = []
def add(path, grants, cover, note=None, level=None, name=None):
    d = doc(path)
    e = {'id': ref(path), 'name': name or d['name'], 'source': title(path)}
    lv = level if level is not None else (d['system'].get('level') or {}).get('value')
    if lv is not None: e['level'] = lv
    e['grants'] = grants
    e['foundry'] = cover
    if note: e['note'] = note
    E.append(e)
L = lambda n: 'lore:' + n
# ---- classes and class features
add('classes/animist.json', [{'train': {'choose': ['nature', 'occultism']}}], 'trainedSkills lists Religion only; the Nature-or-Occultism choice is only in the class journal page', level=1)
add('class-features/apparition-attunement.json', [{'apparitionLores': {'attuned': {'1': 2, '7': 3, '15': 4}, 'rank': {'1': 1, '8': 2, '16': 3}}}], 'none: apparitions name their Lores in text ("Apparition Skills"); the rank rule is not in Foundry at all', note='Ranks from War of Immortals, "Reading an apparition entry" (trained, expert at 8th, master at 16th); counts from Third and Fourth Apparition. Attunement is daily, so the Lores are not plan picks.')
add('class-features/deity-cleric.json', [{'train': {'from': 'deity.skill'}}], 'deity ChoiceSet + GrantItem; the deity item has system.skill, but nothing sets the rank')
add('class-features/deity-champion.json', [{'train': {'from': 'deity.skill'}}], 'as Deity (Cleric)')
add('class-features/thaumaturgic-expertise.json', [{'increase': {'choose': ['arcana', 'nature', 'occultism', 'religion']}}], 'none')
add('class-features/thaumaturgic-mastery.json', [{'increase': {'choose': ['arcana', 'nature', 'occultism', 'religion']}}], 'none')
add('class-features/stylish-tricks.json', [{'increase': {'choose': ['acrobatics', {'from': 'class:style.skill'}]}, 'levels': [3, 7, 15]}], 'none')
add('class-features/gate-junction.json', [{'train': {'from': 'gate.junctionSkill'}, 'level': {'from': 'junction'}}], 'junction-type ChoiceSet only; the skill is in each gate\'s text', note='Taken at Gate\'s Threshold (5, 9, 13, 17). Pathbuilder lists the junction\'s skill feat as an Awarded Feat at the threshold level, which dates the junction.')
add('class-features/lore.json', [{'train': {'choose': 'lore'}}], 'Occultism has a rule element; the "one Lore skill of your choice" has none', name='Lore (oracle mystery)')
add('class-features/avenger.json', [{'train': 'stealth'}, {'train': {'from': 'deity.skill'}}, {'initialFreeSkills': 3}], 'Intimidation and Religion have rule elements', note='Replaces the rogue\'s starting skills (3 + Int instead of 7 + Int).')
add('class-features/bloodrager.json', [{'train': 'athletics'}, {'train': 'medicine'}, {'initialFreeSkills': 2}], 'none for the skills', note='Replaces the sorcerer\'s starting skills.')
add('class-features/vindicator.json', [{'removeTrain': 'nature'}], 'Religion has a rule element; dropping the ranger\'s Nature is text only', note='"Trained in Religion instead of Nature".')
add('class-features/warrior-of-legend.json', [{'train': 'acrobatics'}, {'train': 'athletics'}], 'none', note='"Both Acrobatics and Athletics, rather than one or the other" (fighter class choice).')
# ---- backgrounds (Player Core 1 and 2)
for b in ['animal-whisperer', 'bandit', 'courier', 'emissary', 'hermit', 'nomad', 'refugee', 'scavenger', 'scout', 'street-urchin', 'tax-collector']:
    add(f'backgrounds/{b}.json', [{'train': {'choose': 'lore'}}], 'the core skill is in trainedSkills; the Lore is named by the player in text only', level=1)
for b, ls in [('guard', ['Legal', 'Warfare']), ('noble', ['Genealogy', 'Heraldry']), ('squire', ['Heraldry', 'Warfare'])]:
    add(f'backgrounds/{b}.json', [{'train': {'choose': [L(x) for x in ls]}}], 'trainedSkills.lore is empty; the two Lores are named in text', level=1)
for b in ['blessed', 'cultist', 'pilgrim']:
    add(f'backgrounds/{b}.json', [{'train': {'from': 'deity.lore'}}], 'trainedSkills.lore is empty; a Lore named after the deity (or cult)', level=1)
add('backgrounds/raised-by-belief.json', [{'train': {'from': 'deity.skill'}}, {'train': {'from': 'deity.lore'}}], 'Assurance is in system.items (its skill is the deity\'s); no skill or Lore data', level=1)
add('backgrounds/haunted.json', [{'train': {'choose': 'skill'}}], 'Occultism is in trainedSkills; the second skill is "determined by the GM"', level=1)
# ---- feats
add('feats/class/sorcerer/level-4/arcane-evolution.json', [{'train': {'choose': 'skill'}}], 'none')
add('feats/class/sorcerer/level-4/occult-evolution.json', [{'train': {'choose': 'skill'}}], 'none')
add('feats/class/investigator/level-1/underworld-investigator.json', [{'train': L('Underworld')}], 'none')
add('feats/archetype/investigator/investigator-dedication.json', [{'train': {'choose': 'skill'}}], 'Society has a rule element; "another skill of your choice" has none')
add('feats/archetype/rogue/rogue-dedication.json', [{'train': {'choose': 'skill'}}], 'Stealth-or-Thievery ChoiceSet; "plus one skill of your choice" has none')
add('feats/archetype/champion/champion-dedication.json', [{'train': {'from': 'deity.skill'}}], 'Religion has a rule element; the deity\'s skill has none')
add('feats/archetype/gladiator/gladiator-dedication.json', [{'additionalLore': L('Gladiatorial')}], 'none (no GrantItem for Additional Lore)')
add('feats/archetype/viking/viking-dedication.json', [{'additionalLore': L('Sailing')}, {'additionalLore': L('Warfare')}], 'none (no GrantItem for Additional Lore)')
p = glob.glob(f'{ROOT}/feats/**/hellspawn.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': L('Legal')}], 'Deception has a rule element; Legal Lore has none')
p = glob.glob(f'{ROOT}/feats/**/progenitor-lore.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': {'choose': 'lore'}}], 'Deception and Occultism have rule elements; the ancestry Lore has none')
p = glob.glob(f'{ROOT}/feats/**/avowed-insight.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': {'choose': 'lore'}}], 'none')
p = glob.glob(f'{ROOT}/feats/**/spiritual-echo.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': {'choose': 'lore'}}], 'none')
p = glob.glob(f'{ROOT}/feats/**/free-heart.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': {'from': 'background:common'}}], 'none', note='The second background\'s skills; Pathbuilder exports only its skill feat (as a level-1 Skill Feat), not its name.')
# ---- heritages
add('heritages/sarangay/half-moon-sarangay.json', [{'train': {'choose': 'lore'}}, {'train': {'choose': 'lore'}}], 'none', level=1)
p = glob.glob(f'{ROOT}/heritages/**/respite-of-a-thousand-roofs.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': L('Cooking')}], 'Crafting has a rule element; Cooking Lore has none', level=1)
p = glob.glob(f'{ROOT}/heritages/**/born-of-item.json', recursive=True)[0][len(ROOT) + 1:]
add(p, [{'train': {'choose': 'lore'}}], 'none', level=1)
# ---- tables
app = {}
for f in sorted(glob.glob(f'{ROOT}/class-features/**/*.json', recursive=True)):
    if f.endswith('_folders.json'): continue
    d = json.load(open(f))
    if 'animist-apparition' not in ((d['system'].get('traits') or {}).get('otherTags') or []): continue
    t = re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', d['system']['description']['value']))
    m = re.search(r'Apparition Skills?\s*(.*?)\s*Apparition Spells', t)
    app[ref(f[len(ROOT) + 1:])] = {'name': d['name'], 'source': d['system']['publication']['title'].replace('Pathfinder ', ''),
                                   'skills': [L(x.strip()[:-5]) for x in m.group(1).split(',')]}
gates = {}
for g in ['air', 'earth', 'fire', 'metal', 'water', 'wood']:
    d = doc(f'class-features/{g}-gate.json')
    t = re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', re.sub(r'@UUID\[[^\]]*\]\{([^}]*)\}', r'\1', re.sub(r'@UUID\[[^\]]*\.([^\].]*)\]', r'\1', d['system']['description']['value']))))
    m = re.search(r'Skill Junction ([A-Z][a-z]+), ([A-Z][\w\' ]+?)(?:\{| [A-Z][a-z]+ [A-Z]|$)', t)
    gates[f'class-features:{g}-gate'] = {'skill': m.group(1).lower(), 'feat': m.group(2).strip()}
json.dump({'about': 'Hand-authored skill grants Foundry pf2e ships as text only (research #690). Skill ids: the 16 slugs or lore:<Name> (#681). Content ids: <category>:<slug> (#681), category = Foundry pack folder.',
           'foundry': '909e0d084efa09a58c66da24c75f85d2fcc7ced1', 'grants': E, 'apparitions': app, 'gateJunctions': gates},
          open(OUT, 'w'), indent=1)
print(len(E), 'grants;', len(app), 'apparitions;', gates)
