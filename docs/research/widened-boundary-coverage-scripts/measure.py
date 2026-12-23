"""Measure the widened CritCrafter editor boundary against Foundry pf2e packs.

Usage: python3 -I measure.py <foundry packs/pf2e dir> <out dir>
Reads pack JSON only (untrusted data, parsed with json, nothing executed).
Tier definitions copied from research/foundry-rule-element-coverage (#655) so numbers compare.
"""
import json, glob, os, sys, re, collections

ROOT, OUT = sys.argv[1], sys.argv[2]
PC_BOOKS = {"Pathfinder Player Core", "Pathfinder Player Core 2", "Pathfinder GM Core", "Pathfinder Monster Core"}
PACKS = {  # pack id -> folder
    "ancestries": "ancestries", "ancestryfeatures": "ancestry-features", "classes": "classes",
    "classfeatures": "class-features", "feats-srd": "feats", "heritages": "heritages",
    "spells-srd": "spells", "actionspf2e": "actions", "familiar-abilities": "familiar-abilities",
    "equipment-srd": "equipment", "conditionitems": "conditions", "deities": "deities",
    "feat-effects": "feat-effects", "spell-effects": "spell-effects", "other-effects": "other-effects",
}
SHEET = {"ActiveEffectLike", "FlatModifier", "BaseSpeed", "MartialProficiency", "Sense", "Resistance", "Weakness",
         "Immunity", "DexterityModifierCap", "CreatureSize", "TempHP", "SpecialResource", "CraftingAbility", "ActorTraits"}
CHOICE = {"ChoiceSet", "GrantItem"}

docs = {}            # (pack, _id) -> doc
by_name = collections.defaultdict(dict)  # pack -> name -> key
paths = {}
for pid, folder in PACKS.items():
    for f in glob.glob(os.path.join(ROOT, folder, "**", "*.json"), recursive=True):
        if os.path.basename(f) == "_folders.json":
            continue
        d = json.load(open(f))
        if "system" not in d:
            continue
        k = (pid, d["_id"])
        docs[k] = d
        by_name[pid][d["name"]] = k
        by_name[pid][d["_id"]] = k
        paths[k] = os.path.relpath(f, ROOT)

def pub(d):
    return d["system"].get("publication") or {}

def title(d):
    return pub(d).get("title")

def traits(d):
    return set((d["system"].get("traits") or {}).get("value") or [])

def tier(d):
    rules = d["system"].get("rules") or []
    kinds = {r.get("key") for r in rules if isinstance(r, dict)}
    if kinds & SHEET:
        return "sheet-number"
    if kinds & CHOICE:
        return "choice/grant only"
    sf = d["system"].get("subfeatures") or {}
    if any(sf.get(x) for x in sf):
        return "subfeatures only"
    if kinds:
        return "play-time only"
    return "none"

def resolve(uuid):
    m = re.match(r"Compendium\.pf2e\.([\w-]+)\.(?:Item\.)?(.+)$", uuid or "")
    if not m:
        return None, uuid
    pid, ref = m.group(1), m.group(2)
    if pid in by_name and ref in by_name[pid]:
        return by_name[pid][ref], uuid
    return None, uuid

# ---- the classes and ancestries ----
classes = {k: d for k, d in docs.items() if k[0] == "classes"}
rem_classes = {k: d for k, d in classes.items() if pub(d).get("remaster")}
class_slugs = {d["system"].get("slug") or d["name"].lower(): k for k, d in rem_classes.items()}
# Foundry class slug from file name
class_slugs = {os.path.splitext(os.path.basename(paths[k]))[0]: k for k in rem_classes}
new_classes = {s: k for s, k in class_slugs.items() if title(docs[k]) not in PC_BOOKS}
ancs = {k: d for k, d in docs.items() if k[0] == "ancestries"}
rem_ancs = {os.path.splitext(os.path.basename(paths[k]))[0]: k for k, d in ancs.items() if pub(d).get("remaster")}
new_ancs = {s: k for s, k in rem_ancs.items() if title(docs[k]) not in PC_BOOKS}
legacy_ancs = {os.path.splitext(os.path.basename(paths[k]))[0]: k for k, d in ancs.items() if not pub(d).get("remaster")}

added = {}   # key -> category
legacy_attached = collections.defaultdict(list)  # category -> keys excluded because remaster false
closure_out = collections.Counter()
dangling = []

def consider(k, cat):
    d = docs[k]
    if title(d) in PC_BOOKS:
        return "old"
    if not pub(d).get("remaster"):
        legacy_attached[cat].append(k)
        return "legacy"
    added.setdefault(k, cat)
    return "added"

for s, k in new_classes.items():
    added[k] = "Classes"
for s, k in new_ancs.items():
    added[k] = "Ancestries"

# class features: items map of every remastered class + class-features traited with a remastered class slug
cf_keys = set()
for s, k in class_slugs.items():
    for it in (docs[k]["system"].get("items") or {}).values():
        rk, u = resolve(it.get("uuid"))
        if rk:
            cf_keys.add(rk)
        else:
            dangling.append((docs[k]["name"], u))
for k, d in docs.items():
    if k[0] == "classfeatures" and traits(d) & set(class_slugs):
        cf_keys.add(k)
    if k[0] == "classfeatures" and any(p in paths[k].split(os.sep) for p in class_slugs):
        cf_keys.add(k)
for k in cf_keys:
    consider(k, "Class features")

# class feats: feats/class/** (incl. shared) with a remastered class trait
for k, d in docs.items():
    if k[0] != "feats-srd":
        continue
    parts = paths[k].split(os.sep)
    if parts[1] == "class" and d["system"].get("category") == "class" and traits(d) & set(class_slugs):
        consider(k, "Feats: class")
    elif parts[1] == "ancestry" and d["system"].get("category") == "ancestry":
        tr = traits(d)
        if tr & set(rem_ancs) or parts[2] in rem_ancs or parts[2] in ("versatile-heritages", "shared-ancestry-feats"):
            consider(k, "Feats: ancestry")
    elif parts[1] == "miscellaneous" and traits(d) & set(class_slugs):
        consider(k, "Feats: misc (class-traited)")

# spells with a remastered class trait (focus spells, class cantrips)
for k, d in docs.items():
    if k[0] != "spells-srd":
        continue
    tr = traits(d)
    if tr & set(class_slugs):
        consider(k, "Spells: focus" if "focus" in tr else ("Spells: cantrip (class)" if "cantrip" in tr else "Spells: other (class-traited)"))

# heritages: linked to a remastered ancestry, or versatile (no link)
for k, d in docs.items():
    if k[0] != "heritages":
        continue
    a = (d["system"].get("ancestry") or {}).get("slug")
    if a in rem_ancs:
        consider(k, "Heritages")
    elif not a:
        consider(k, "Heritages: versatile")

# ancestry features granted by remastered ancestries
for s, k in rem_ancs.items():
    for it in (docs[k]["system"].get("items") or {}).values():
        rk, u = resolve(it.get("uuid"))
        if rk:
            consider(rk, "Ancestry features")
        else:
            dangling.append((docs[k]["name"], u))

# ---- closure over GrantItem (and ChoiceSet itemfilter tags) from added entries ----
otag_index = collections.defaultdict(set)
for k, d in docs.items():
    for t in (d["system"].get("traits") or {}).get("otherTags") or []:
        otag_index[t].add(k)

closure = {}
frontier = list(added)
seen = set(frontier)
while frontier:
    k = frontier.pop()
    for r in docs[k]["system"].get("rules") or []:
        if not isinstance(r, dict):
            continue
        targets = []
        if r.get("key") == "GrantItem":
            u = r.get("uuid")
            if isinstance(u, str) and "{" not in u:
                rk, _ = resolve(u)
                if rk:
                    targets.append(rk)
                else:
                    closure_out["unresolved"] += 1
        elif r.get("key") == "ChoiceSet":
            ch = r.get("choices")
            if isinstance(ch, dict):
                for f in json.dumps(ch.get("filter") or []):
                    pass
                for m in re.findall(r"item:tag:([\w-]+)", json.dumps(ch.get("filter") or [])):
                    targets += list(otag_index.get(m, ()))
            elif isinstance(ch, list):
                for c in ch:
                    if isinstance(c, dict) and isinstance(c.get("value"), str) and c["value"].startswith("Compendium."):
                        rk, _ = resolve(c["value"])
                        if rk:
                            targets.append(rk)
        for t in targets:
            if t in seen:
                continue
            seen.add(t)
            td = docs[t]
            if title(td) in PC_BOOKS:
                closure_out["old boundary"] += 1
                continue
            if t[0] in ("conditionitems", "feat-effects", "spell-effects", "other-effects"):
                closure_out[t[0]] += 1
                continue
            closure[t] = (pub(td).get("license"), pub(td).get("remaster"), title(td), td["name"], t[0])
            frontier.append(t)

def row(cat, keys):
    c = collections.Counter(tier(docs[k]) for k in keys)
    anyre = sum(1 for k in keys if docs[k]["system"].get("rules"))
    return {"cat": cat, "n": len(keys), "any": anyre, **c}

cats = collections.defaultdict(list)
for k, c in added.items():
    cats[c].append(k)

res = {"rows": [row(c, ks) for c, ks in sorted(cats.items())]}
res["total"] = row("Total", list(added))
res["new_classes"] = {s: title(docs[k]) for s, k in sorted(new_classes.items())}
res["new_ancestries"] = {s: title(docs[k]) for s, k in sorted(new_ancs.items())}
res["legacy_ancestries"] = {s: (title(docs[k]), pub(docs[k]).get("license")) for s, k in sorted(legacy_ancs.items())}
res["legacy_attached"] = {c: len(v) for c, v in legacy_attached.items()}
res["legacy_attached_titles"] = {c: collections.Counter(title(docs[k]) for k in v).most_common() for c, v in legacy_attached.items()}
res["by_book"] = collections.Counter(title(docs[k]) for k in added).most_common()
res["by_book_cat"] = {b: collections.Counter(added[k] for k in added if title(docs[k]) == b) for b, _ in res["by_book"]}
res["licence"] = collections.Counter((pub(docs[k]).get("license"), pub(docs[k]).get("remaster")) for k in added).most_common()
res["licence_by_book"] = collections.Counter((title(docs[k]), pub(docs[k]).get("license")) for k in added).most_common()
res["closure_out"] = closure_out
res["closure"] = sorted(set(closure.values()), key=str)
res["dangling"] = dangling
# per class: counts of added features/feats/spells and tiers
per = {}
for s in class_slugs:
    ks = [k for k in added if (s in traits(docs[k]) or s in paths[k].split(os.sep)) and added[k] in ("Class features", "Feats: class", "Spells: focus", "Spells: cantrip (class)", "Feats: misc (class-traited)")]
    per[s] = {"new": s in new_classes, "n": len(ks), "sheet": sum(tier(docs[k]) == "sheet-number" for k in ks),
              "any": sum(1 for k in ks if docs[k]["system"].get("rules")),
              "cf": sum(added[k] == "Class features" for k in ks), "feats": sum(added[k] == "Feats: class" for k in ks),
              "spells": sum(added[k].startswith("Spells") for k in ks)}
res["per_class"] = per
pera = {}
for s in rem_ancs:
    ks = [k for k in added if added[k] in ("Heritages", "Feats: ancestry", "Ancestry features") and
          (s in traits(docs[k]) or s in paths[k].split(os.sep) or (docs[k]["system"].get("ancestry") or {}).get("slug") == s)]
    pera[s] = {"new": s in new_ancs, "n": len(ks), "sheet": sum(tier(docs[k]) == "sheet-number" for k in ks)}
res["per_ancestry"] = pera
# rule kinds
kc = collections.Counter(); ki = collections.Counter()
for k in added:
    kinds = [r.get("key") for r in docs[k]["system"].get("rules") or [] if isinstance(r, dict)]
    ki.update(kinds); kc.update(set(kinds))
res["kinds"] = [(x, kc[x], ki[x]) for x, _ in kc.most_common()]
json.dump(res, open(os.path.join(OUT, "measure.json"), "w"), indent=1, default=list)
# dump keys for later scripts
json.dump({"|".join(k): [c, paths[k]] for k, c in added.items()}, open(os.path.join(OUT, "added.json"), "w"))
json.dump({c: [paths[k] for k in v] for c, v in legacy_attached.items()}, open(os.path.join(OUT, "legacy.json"), "w"), indent=0)
print(json.dumps({x: res[x] for x in ("rows", "total", "licence", "legacy_attached", "closure_out")}, indent=1, default=list))
