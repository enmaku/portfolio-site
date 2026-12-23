"""Second pass over the widened boundary: closure, legacy grants, prerequisites, focus links,
feat-effect heuristic (#655), proper nouns (#660). Usage: python3 -I detail.py <packs/pf2e> <out>"""
import json, glob, os, sys, re, collections
ROOT, OUT = sys.argv[1], sys.argv[2]
added = json.load(open(os.path.join(OUT, "added.json")))   # "pack|id" -> [cat, path]
meas = json.load(open(os.path.join(OUT, "measure.json")))
PC_BOOKS = {"Pathfinder Player Core", "Pathfinder Player Core 2", "Pathfinder GM Core", "Pathfinder Monster Core"}
SHEET = {"ActiveEffectLike", "FlatModifier", "BaseSpeed", "MartialProficiency", "Sense", "Resistance", "Weakness",
         "Immunity", "DexterityModifierCap", "CreatureSize", "TempHP", "SpecialResource", "CraftingAbility", "ActorTraits"}
CHOICE = {"ChoiceSet", "GrantItem"}

def load(path):
    return json.load(open(os.path.join(ROOT, path)))

def tier(d):
    kinds = {r.get("key") for r in d["system"].get("rules") or [] if isinstance(r, dict)}
    if kinds & SHEET: return "sheet-number"
    if kinds & CHOICE: return "choice/grant only"
    sf = d["system"].get("subfeatures") or {}
    if any(sf.get(x) for x in sf): return "subfeatures only"
    if kinds: return "play-time only"
    return "none"

docs = {k: load(v[1]) for k, v in added.items()}
cat = {k: v[0] for k, v in added.items()}
res = {}

# 1. closure summary
clo = meas["closure"]
res["closure_n"] = len(clo)
res["closure_by_pack_lic"] = collections.Counter(f"{c[4]} {c[0]} {'rem' if c[1] else 'LEGACY'}" for c in clo).most_common()
res["closure_legacy"] = [c for c in clo if not c[1] or c[0] == "OGL"]

# 2. legacy / OGL entries that remastered classes grant directly (items map)
cf_by_name = {}
for f in glob.glob(os.path.join(ROOT, "class-features", "**", "*.json"), recursive=True):
    d = json.load(open(f))
    if isinstance(d, dict) and "system" in d:
        cf_by_name[d["name"]] = d
grant_issues = []
for f in sorted(glob.glob(os.path.join(ROOT, "classes", "*.json"))):
    c = json.load(open(f))
    if not c["system"]["publication"].get("remaster"):
        continue
    for it in c["system"]["items"].values():
        n = it["uuid"].split("Item.", 1)[1]
        d = cf_by_name.get(n)
        p = d["system"]["publication"] if d else {}
        if d and (not p.get("remaster") or p.get("license") != "ORC" or not p.get("title")):
            grant_issues.append((c["name"], it["level"], n, p.get("title"), p.get("license"), p.get("remaster")))
res["class_grant_issues"] = grant_issues

# 3. prerequisites on added feats
feats = [k for k in docs if cat[k].startswith("Feats")]
pre = [k for k in feats if [p for p in (docs[k]["system"].get("prerequisites") or {}).get("value") or [] if (p.get("value") or "").strip()]]
res["feats"] = len(feats); res["feats_with_prereq"] = len(pre)
res["prereq_by_cat"] = {c: (sum(1 for k in pre if cat[k] == c), sum(1 for k in feats if cat[k] == c)) for c in sorted({cat[k] for k in feats})}
# same loose classifier shape as #655 (heuristic)
pats = [("skill/save/perception rank", r"\b(trained|expert|master|legendary) in\b|\bperception\b"),
        ("ability", r"\b(strength|dexterity|constitution|intelligence|wisdom|charisma)\b \+?\d"),
        ("spellcasting/focus", r"spell|focus pool|cantrip"),
        ("ancestry/heritage/class feature", r"heritage|ancestry|implement|innovation|eidolon|gate|ikon|apparition|subconscious|conscious mind|hybrid study|way of|tactic|fatal method|grim fascination|esoteric|patron|muse|doctrine|bloodline|mystery|order|school|instinct|racket|methodology|research field|cause|style")]
fall = []
cls = collections.Counter()
featnames = {d["name"].lower() for d in docs.values()}
allfeat = set()
for f in glob.glob(os.path.join(ROOT, "feats", "**", "*.json"), recursive=True):
    d = json.load(open(f))
    if isinstance(d, dict) and "name" in d: allfeat.add(d["name"].lower())
allfeat |= {n.lower() for n in cf_by_name}
for k in pre:
    for p in docs[k]["system"]["prerequisites"]["value"]:
        v = (p.get("value") or "").strip()
        if not v: continue
        vl = v.lower()
        if any(part.strip() in allfeat for part in re.split(r",| or | and |;", vl)) or vl.rstrip(".") in allfeat or "dedication" in vl:
            cls["feat or feature name"] += 1; continue
        for nm, rx in pats:
            if re.search(rx, vl):
                cls[nm] += 1; break
        else:
            cls["falls through"] += 1; fall.append(v)
res["prereq_clauses"] = cls
res["prereq_fallthrough_sample"] = fall[:60]

# 4. focus spell linkage
focus = [k for k in docs if cat[k] == "Spells: focus"]
fnames = {docs[k]["name"]: k for k in focus}
fids = {docs[k]["_id"]: k for k in focus}
linked_desc, linked_grant = set(), set()
# scan every feat/class-feature/ancestry-feature in the packs (descriptions and rules)
for folder in ("feats", "class-features", "ancestry-features", "heritages", "actions"):
    for f in glob.glob(os.path.join(ROOT, folder, "**", "*.json"), recursive=True):
        d = json.load(open(f))
        if not isinstance(d, dict) or "system" not in d: continue
        txt = (d["system"].get("description") or {}).get("value") or ""
        for m in re.findall(r"@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]", txt):
            if m in fnames: linked_desc.add(fnames[m])
            if m in fids: linked_desc.add(fids[m])
        for r in d["system"].get("rules") or []:
            if isinstance(r, dict) and r.get("key") == "GrantItem" and isinstance(r.get("uuid"), str):
                m = r["uuid"].split("Item.", 1)[-1]
                if m in fnames: linked_grant.add(fnames[m])
                if m in fids: linked_grant.add(fids[m])
res["focus_n"] = len(focus); res["focus_linked_desc"] = len(linked_desc); res["focus_granted"] = len(linked_grant)
res["focus_unlinked"] = len(set(focus) - linked_desc - linked_grant)
res["focus_by_class"] = collections.Counter(t for k in focus for t in docs[k]["system"]["traits"]["value"] if t in meas["per_class"]).most_common()

# 5. #655 feat-effect heuristic for tier none
KW = re.compile(r"proficien|\bspeed\b|hit points|language|darkvision|low-light|scent|tremorsense|resistance|spell slot|focus point|\+\d+ (item|status|circumstance) bonus|increase your|you become trained|you gain .* trained|AC\b", re.I)
grid = collections.defaultdict(collections.Counter)
for k, d in docs.items():
    if cat[k] in ("Classes", "Ancestries") or cat[k].startswith("Spells"): continue
    if tier(d) != "none": continue
    at = (d["system"].get("actionType") or {}).get("value")
    if at in ("action", "reaction", "free"):
        grid[cat[k]]["activity"] += 1
    elif KW.search((d["system"].get("description") or {}).get("value") or ""):
        grid[cat[k]]["passive keyword"] += 1
    else:
        grid[cat[k]]["passive plain"] += 1
res["none_grid"] = grid

# 6. level dependence (heuristic, as #655)
lv = collections.Counter()
for k, d in docs.items():
    s = json.dumps(d["system"].get("rules") or [])
    if re.search(r"@actor\.level|@item\.level|self:level|\"actor:level\"|\{actor\|level\}", s):
        lv[cat[k]] += 1
res["level_dependent"] = lv

# 7. proper nouns (#660 list reconstructed + additions; heuristic)
NOUNS = ["Golarion", "Pharasma", "Darklands", "Hell", "Asmodeus", "Elysium", "Nirvana", "Sarenrae", "Torag", "Irori", "Desna",
         "Tian Xia", "Abadar", "Shelyn", "Erastil", "Iomedae", "Avistan", "Axis", "Inner Sea", "Absalom", "Nethys", "Calistria",
         "Pathfinder Society", "Lost Omens", "Gorum", "Gozreh", "Lamashtu", "Norgorber", "Rovagug", "Urgathoa", "Zon-Kuthon",
         "Cayden Cailean", "Achaekek", "Cheliax", "Varisia", "Mwangi", "Garund", "Casmaron", "Abyss", "Arcadia"]
EXTRA = ["Baba Yaga", "Thassilon", "Aroden", "Starstone", "Jalmeray", "Vudra", "Alkenstar", "Geb", "Nex", "Osirion", "Qadira",
         "Taldor", "Andoran", "Galt", "Ustalav", "Kyonin", "Minkai", "Shokuro", "Lung Wa", "Goka", "Quain", "Tamashi", "Hermea",
         "Arclord", "Magaambya", "Hao Jin", "Gravelands", "Lastwall", "Belkzen", "Numeria", "Mana Wastes", "Grandmother Spider",
         "Nalinivati", "Ravithra", "Godsrain", "Cosmic Caravan", "Shimye-Magalla", "Gogunta", "Kofusachi", "Sangpotshi", "Tsukiyo",
         "Daikitsu", "Hei Feng", "Lady Nanbyo", "Fumeiyoshi", "Arazni", "Groetus", "Ragathiel", "Dahak", "Apsu", "Tiamat",
         "Sorshen", "Karzoug", "Runelord", "Kurgess", "Brigh", "Casandalee", "Ydersius", "Szuriel", "Eiseth", "Ashava", "Nocticula"]
def scan(words):
    hits = collections.Counter(); ent = set(); bycat = collections.Counter(); names = []
    rx = {w: re.compile(r"\b" + re.escape(w) + r"\b") for w in words}
    for k, d in docs.items():
        txt = d["name"] + " " + ((d["system"].get("description") or {}).get("value") or "")
        h = [w for w, r in rx.items() if r.search(txt)]
        if h:
            ent.add(k); bycat[cat[k]] += 1; hits.update(h)
        nh = [w for w, r in rx.items() if r.search(d["name"])]
        if nh: names.append((d["name"], cat[k], d["system"]["publication"]["title"], nh))
    return len(ent), hits.most_common(), bycat.most_common(), names
res["pn_660list"] = scan(NOUNS)
res["pn_extended"] = scan(NOUNS + EXTRA)
# deity-trait / deity-specific entries
res["deity_specific"] = sum(1 for d in docs.values() if re.search(r"follower of|worshipper of|deity is", (d["system"].get("description") or {}).get("value") or "", re.I))
res["ogl_entries_non_roe"] = [(d["name"], cat[k], d["system"]["publication"]) for k, d in docs.items() if d["system"]["publication"].get("license") != "ORC" and d["system"]["publication"]["title"] != "Pathfinder Rage of Elements"]
res["roe_by_cat"] = collections.Counter(cat[k] for k, d in docs.items() if d["system"]["publication"]["title"] == "Pathfinder Rage of Elements")
res["unique_or_rare"] = collections.Counter(cat[k] + " " + d["system"]["traits"].get("rarity") for k, d in docs.items() if d["system"]["traits"].get("rarity") in ("rare", "unique"))
res["gm_desc"] = sum(1 for d in docs.values() if ((d["system"].get("description") or {}).get("gm") or "").strip())
json.dump(res, open(os.path.join(OUT, "detail.json"), "w"), indent=1, default=list)
for k, v in res.items():
    print("==", k); print(json.dumps(v, default=list)[:3000])
