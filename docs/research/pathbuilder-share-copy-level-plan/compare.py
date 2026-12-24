#!/usr/bin/env python3
"""Compare a Pathbuilder Share Copy (fetch_emailed.php) with the same character's Export JSON.

Research for #691 (map #639). Prints, level by level, what the share copy records and what the
export says about the same choice, so a reader can see which choices only the share copy has.

Usage, from the repo root:
  python3 -I docs/research/pathbuilder-share-copy-level-plan/compare.py \
      docs/research/pathbuilder-share-copy-level-plan/share-copy-a.json \
      docs/research/pathbuilder-share-copy-level-plan/export-a.json
"""
import json, sys

ABIL = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']  # Pathbuilder's ability index order
RANK = {0: 'untrained', 2: 'trained', 4: 'expert', 6: 'master', 8: 'legendary'}


def main(share_path, export_path):
    share = json.load(open(share_path))
    cd = share['build']['characterData']
    ex = json.load(open(export_path))['build']
    bd = ex['abilities']['breakdown']

    print(f"{ex['name']}: {ex['ancestry']} {ex['background']} {ex['class']} {ex['level']}")
    print(f"share copy keys ({len(cd)}): {', '.join(cd)}")
    missing = [k for k in ('ancestry', 'background', 'className') if k not in cd]
    if missing:
        print(f"  absent from the share copy (Pathbuilder omits default values): {missing}")

    print('\n== Ability boosts')
    afs = cd.get('hashMapAncestryFreeBoostSelections', {})
    print(f"ancestry free: share {[ABIL[v] for _, v in sorted(afs.items())]} | export {bd['ancestryFree']}")
    lim = cd.get('backgroundBoostLimitedSelection')
    free = cd.get('getBackgroundBoostFreeSelection')
    print(f"background: share restricted={ABIL[lim] if lim is not None else '(absent: default)'} "
          f"free={ABIL[free] if free is not None else '(absent: default)'} | export {bd['backgroundBoosts']}")
    print(f"class key: share {ABIL[cd['classKeyAbility']] if 'classKeyAbility' in cd else '(absent)'} | export {bd['classBoosts']}")
    for lv, picks in sorted(cd.get('hashMapAbilityBoosts', {}).items(), key=lambda kv: int(kv[0])):
        if picks:
            print(f"level {lv}: share {[ABIL[i] for i in picks]} | export {bd['mapLevelledBoosts'].get(lv)}")

    print('\n== Trained skills chosen (not in the export: it has final ranks only)')
    for slot, skills in cd.get('hashMapTrainedOnlySkillChoices', {}).items():
        print(f"{slot}: {skills}")

    print('\n== Skill increases by level (not in the export)')
    for lv, skills in sorted(cd.get('hashMapSkillIncreases', {}).items(), key=lambda kv: int(kv[0])):
        if skills:
            print(f"level {lv}: {skills}")
    inc = {s for v in cd.get('hashMapSkillIncreases', {}).values() for s in v}
    print('export final ranks of those skills: ' +
          ', '.join(f"{s} {RANK[ex['proficiencies'][s.lower()]]}" for s in sorted(inc)))

    print('\n== Feat slots')
    tuples = {t[4]: t for t in ex['feats'] if len(t) > 4}
    extra = cd.get('hashMapFeatExtraSelections', {})
    for slot, fid in cd.get('hashMapFeatSelections', {}).items():
        t = tuples.get(slot)
        note = f" extra={extra[slot]!r}" if slot in extra else ''
        print(f"{slot}: share {fid}{note} | export {t[0] + ' (' + str(t[1]) + ') level ' + str(t[3]) if t else 'MISSING'}")
    print(f"export lores: {ex['lores']}")

    print('\n== Class choices (hashMapSpecialSelections)')
    for special, choice in cd.get('hashMapSpecialSelections', {}).items():
        print(f"{special}: {choice}")
    print(f"export specials (order as written): {ex['specials']}")


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
