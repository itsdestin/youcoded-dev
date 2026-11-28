"""ears_calibrate: do the ears agree with the owner? (`ears.sh --calibrate`)

Runs every clip in ears/labels.json, then for each measure asks:
- rank agreement (Spearman's rho) between the measure and his label (2 liked, 1 mixed,
  0 disliked), over the finished pieces, and over pieces plus the one-setting element clips;
- the direct A-vs-B verdicts: in how many of his pairs does the measure point the same way he did
  (the direction is fixed once from the whole set, never chosen per pair);
- the honest test, "before he heard them": choose measures and build a combined score WITHOUT any
  round-11 clip, then see where round 11's clips land.

Writes ears/calibration.md (for people) and ears/calibration.json (the measures that track him,
with the range his liked clips span, which the report and the dashboard read). The data is small
(about 25 finished pieces): a measure that "tracks" here is a lead to keep watching, not a law.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.stats import spearmanr

import ears as E

MIN_RHO = 0.45        # how strongly a measure must follow his labels over the pieces to "track"
MIN_PAIRS = 0.7       # and the share of his A/B verdicts it must agree with
STRONG_PAIRS = 0.8    # OR: agree with at least this share of his A/B verdicts (with rho the same way)
# WHY two routes in: the A/B pairs are the cleanest evidence we have (same film, same week, one
# thing changed), while the rank over all pieces mixes four rounds of different engines and
# sounds, so a measure can follow him perfectly within films and still rank old clips oddly.


def _tracks(rho, pair_share, n_pairs):
    if not np.isfinite(rho):
        return False
    if abs(rho) >= MIN_RHO and (not np.isfinite(pair_share) or pair_share >= MIN_PAIRS):
        return True
    return n_pairs >= 5 and np.isfinite(pair_share) and pair_share >= STRONG_PAIRS and abs(rho) >= 0.1


def _pair_dir(table, m, pairs, ids=None):
    """Direction the measure takes in his A-vs-B verdicts: (+1/-1, pairs agreeing, pairs usable).
    WHY a separate direction from the pairs: across rounds the engine and sound changed, so the
    rank over all pieces can point one way while every same-film choice he made points the other
    (Audiobox enjoyment did exactly this). The pairs hold everything else still."""
    d = [np.sign(table[a][m] - table[b][m]) for a, b in pairs
         if (ids is None or (a in ids and b in ids)) and m in table.get(a, {}) and m in table.get(b, {})
         and table[a][m] != table[b][m]]
    if not d:
        return 0.0, 0, 0
    up = sum(1 for x in d if x > 0)
    return (1.0, up, len(d)) if up >= len(d) - up else (-1.0, len(d) - up, len(d))


def _binom_p(k, n):
    """Chance of k or more of n pairs agreeing by coin-flip (one-sided)."""
    from math import comb
    return sum(comb(n, i) for i in range(k, n + 1)) / 2 ** n if n else float("nan")


def _rho(xs, ys):
    if len(xs) < 5 or len(set(xs)) < 3:
        return float("nan"), float("nan")
    r, p = spearmanr(xs, ys)
    return float(r), float(p)


def _score(table, measures, signs, stats):
    """Combined score: the mean of z-scored measures, each turned so higher = more like his likes."""
    out = {}
    for cid, f in table.items():
        zs = [signs[m] * (f[m] - stats[m][0]) / stats[m][1] for m in measures if m in f]
        out[cid] = float(np.mean(zs)) if zs else float("nan")
    return out


def _select(table, labels_by_id, ids, pairs, pair_ids=None):
    """Pick measures that track his label: rank agreement over `ids` (pieces), pairs among
    `pair_ids` (pieces and element clips). Returns {measure: (rho, pair share)}."""
    pair_ids = set(pair_ids or ids)
    keys = sorted({k for i in ids for k in table[i]})
    chosen = {}
    for k in keys:
        xs = [table[i][k] for i in ids if k in table[i]]
        ys = [labels_by_id[i] for i in ids if k in table[i]]
        r, p = _rho(xs, ys)
        if not np.isfinite(r):
            continue
        agree, n = 0, 0
        for a, b in pairs:
            if a in pair_ids and b in pair_ids and k in table[a] and k in table[b] and table[a][k] != table[b][k]:
                n += 1
                agree += int(np.sign(table[a][k] - table[b][k]) == np.sign(r))
        if not _tracks(r, agree / n if n else float("nan"), n):
            continue
        chosen[k] = (r, agree / n if n else float("nan"))
    return chosen


def run(argv):
    labels = E.load_labels()
    by_id = E._results_for_labels(labels)
    clips = {c["id"]: c for c in labels["clips"]}
    lab = {c["id"]: c["label"] for c in labels["clips"]}
    # references with leave-one-out: each clip's closeness to liked/disliked excludes itself
    for cid, r in by_id.items():
        r["ref"] = E.references(r, labels, by_id, exclude=(cid,))
    table = {cid: E.flat(by_id[cid]) for cid in clips}
    pieces = [c for c in clips if clips[c]["kind"] == "piece"]
    allc = [c for c in clips if clips[c]["kind"] in ("piece", "element")]
    pairs = [tuple(p) for p in labels["pairs"]]

    rows = []
    for k, (grp, plain) in E.MEASURES.items():
        xp = [table[i][k] for i in pieces if k in table[i]]
        yp = [lab[i] for i in pieces if k in table[i]]
        xa = [table[i][k] for i in allc if k in table[i]]
        ya = [lab[i] for i in allc if k in table[i]]
        rp, pp = _rho(xp, yp)
        ra, pa = _rho(xa, ya)
        sign = np.sign(rp) if np.isfinite(rp) else 0
        agree, n, misses = 0, 0, []
        for a, b in pairs:
            if k in table.get(a, {}) and k in table.get(b, {}) and table[a][k] != table[b][k]:
                n += 1
                ok = np.sign(table[a][k] - table[b][k]) == sign
                agree += int(ok)
                if not ok:
                    misses.append(f"{a}>{b}")
        liked = [table[i][k] for i in allc if lab[i] == 2 and k in table[i]]
        dis = [table[i][k] for i in allc if lab[i] == 0 and k in table[i]]
        pdir, pag, pn = _pair_dir(table, k, pairs)
        rows.append(dict(measure=k, group=grp, plain=plain, rho_pieces=rp, p_pieces=pp, rho_all=ra,
                         pairs=f"{agree}/{n}", pair_share=agree / n if n else float("nan"), misses=misses,
                         n_pairs=n, pair_p=_binom_p(agree, n), pair_dir=pdir, pair_dir_agree=pag,
                         pair_dir_n=pn, pair_dir_p=_binom_p(pag, pn),
                         liked_range=[min(liked), max(liked)] if liked else None,
                         liked_median=float(np.median(liked)) if liked else None,
                         disliked_median=float(np.median(dis)) if dis else None, n=len(xp)))
    rows.sort(key=lambda d: -abs(d["rho_pieces"]) if np.isfinite(d["rho_pieces"]) else 0)

    for d in rows:
        rank_route = (np.isfinite(d["rho_pieces"]) and abs(d["rho_pieces"]) >= MIN_RHO
                      and (not np.isfinite(d["pair_share"]) or d["pair_share"] >= MIN_PAIRS))
        pair_route = d["pair_dir_n"] >= 8 and d["pair_dir_agree"] / d["pair_dir_n"] >= STRONG_PAIRS
        d["route"] = "pairs and rank" if rank_route and pair_route else "rank" if rank_route else \
            "pairs" if pair_route else ""
        d["dir"] = d["pair_dir"] if pair_route else float(np.sign(d["rho_pieces"]))
        lv = d["liked_range"]
        d["liked_range"] = lv
    tracks = [d for d in rows if d["route"]]

    # --- leave-one-out combined score over the pieces
    loo = {}
    for held in allc:
        rest = [i for i in allc if i != held]
        rest_p = [i for i in rest if clips[i]["kind"] == "piece"]
        ch = _select(table, lab, rest_p, pairs, rest + [i for i in clips if clips[i]['kind'] == 'dup'])
        if not ch:
            continue
        stats = {m: (np.mean([table[i][m] for i in rest if m in table[i]]),
                     np.std([table[i][m] for i in rest if m in table[i]]) + 1e-9) for m in ch}
        signs = {m: np.sign(ch[m][0]) for m in ch}
        loo[held] = _score({held: table[held]}, list(ch), signs, stats)[held]
    lp = [i for i in pieces if i in loo and np.isfinite(loo[i])]
    loo_rho = _rho([loo[i] for i in lp], [lab[i] for i in lp])[0]

    # --- the honest test: nothing from round 11 used to choose or scale
    train = [i for i in allc if not i.startswith("r11-")]
    train_p = [i for i in train if clips[i]["kind"] == "piece"]
    by_id_train = {i: by_id[i] for i in train}
    t11 = {}
    for cid in [c for c in clips if c.startswith("r11-")]:
        rr = dict(by_id[cid])
        rr["ref"] = E.references(rr, labels, by_id_train, exclude=(cid,))
        t11[cid] = E.flat(rr)
    table_tr = {}
    for i in train:
        rr = dict(by_id[i])
        rr["ref"] = E.references(rr, labels, by_id_train, exclude=(i,))
        table_tr[i] = E.flat(rr)
    pairs_tr = [pp for pp in pairs if not (pp[0].startswith("r11-") or pp[1].startswith("r11-"))]
    # WHY chosen by the pairs: see _pair_dir. 6 of 7 is weak alone (a coin does it 6 % of the
    # time, and ~47 measures are tried), which is exactly why round 11 is held out to check them.
    ch = {}
    for m in E.MEASURES:
        sgn, ag, n = _pair_dir(table_tr, m, pairs_tr)
        if n >= 6 and ag >= n - 1:
            ch[m] = (sgn, ag / n)
    stats = {m: (np.mean([table_tr[i][m] for i in train if m in table_tr[i]]),
                 np.std([table_tr[i][m] for i in train if m in table_tr[i]]) + 1e-9) for m in ch}
    signs = {m: ch[m][0] for m in ch}
    sc_tr = _score(table_tr, list(ch), signs, stats)
    sc_11 = _score(t11, list(ch), signs, stats)
    liked_tr = sorted(sc_tr[i] for i in train_p if lab[i] == 2)
    dis_tr = sorted(sc_tr[i] for i in train_p if lab[i] == 0)
    flag_line = liked_tr[0] if liked_tr else float("nan")
    # per-measure view of round 11 against the training liked range
    per11 = {}
    for m in ch:
        lv = [table_tr[i][m] for i in train if lab[i] == 2 and m in table_tr[i]]
        lo, hi = min(lv), max(lv)
        # WHY only the disliked side: being smoother or clearer than every liked clip is not a fault
        bad = (lambda v: v < lo) if signs[m] > 0 else (lambda v: v > hi)
        per11[m] = {cid: (t11[cid].get(m), m in t11[cid] and bad(t11[cid][m])) for cid in t11}

    # the same honest test, as his A-vs-B choices in round 11: does each measure chosen without
    # round 11 point the way he did? WHY: this is how ears is used, ranking sketches of one film
    pairs_11 = [pp for pp in pairs if pp not in pairs_tr]
    pair11 = {}
    for m in ch:
        res = []
        for a, b in pairs_11:
            va, vb = t11.get(a, {}).get(m), t11.get(b, {}).get(m)
            if va is None or vb is None or va == vb:
                continue
            res.append((f"{a}>{b}", bool(np.sign(va - vb) == signs[m])))
        pair11[m] = res
    comb = [(f"{a}>{b}", bool(sc_11[a] > sc_11[b])) for a, b in pairs_11 if a in sc_11 and b in sc_11]
    pair11["combined score"] = comb
    out = {"version": E.VERSION, "n_pieces": len(pieces), "n_elements": len(allc) - len(pieces),
           "n_pairs": len(pairs), "min_rho": MIN_RHO, "min_pairs": MIN_PAIRS,
           "loo_combined_rho": loo_rho, "loo_scores": loo,
           "tracks": [dict(measure=d["measure"], plain=d["plain"], rho=round(d["rho_pieces"], 3),
                           dir=d["dir"], route=d["route"],
                           pairs=f"{d['pair_dir_agree']}/{d['pair_dir_n']}" if d["route"].startswith("pairs")
                           else d["pairs"], liked_range=d["liked_range"]) for d in tracks],
           "holdout": {"measures": {m: [round(v[0], 3), v[1]] for m, v in ch.items()},
                       "train_liked": liked_tr, "train_disliked": dis_tr, "flag_line": flag_line,
                       "round11": sc_11, "per_measure": per11, "pairs_11": pair11},
           "rows": rows}
    E.CALIB.write_text(json.dumps(out, indent=1, default=float))
    md = render_md(out, labels, table, by_id)
    (E.SONGBOOK / "ears" / "calibration.md").write_text(md)
    print(md)
    return 0


def _f(v, nd=2):
    return "-" if v is None or (isinstance(v, float) and not np.isfinite(v)) else f"{v:.{nd}f}"


def render_md(out, labels, table, by_id):
    L = ["# Do the ears agree with him?", "",
         f"Generated by `ears.sh --calibrate` ({out['version']}). {out['n_pieces']} finished pieces, "
         f"{out['n_elements']} one-setting element clips, {out['n_pairs']} direct A-vs-B verdicts. "
         "**Small data**: with ~25 pieces, a rank agreement of 0.4 can appear by chance about one time in "
         "twenty; dozens of measures were tried, so a few will look good by luck. Treat 'tracks' as a lead.", "",
         "Label: 2 liked, 1 mixed, 0 disliked. rho = rank agreement with his label (+1 perfect, 0 none, "
         "-1 perfectly backwards). Pairs = how many of his A-vs-B verdicts the measure points the same way as him.", "",
         "## Every measure", "",
         "| measure | what it is | rho (pieces) | rho (+elements) | pairs (rho's way) | pairs (best way) | chance by luck | liked median | disliked median | missed pairs (rho's way) |",
         "|---|---|---|---|---|---|---|---|---|---|"]
    for d in out["rows"]:
        L.append(f"| {d['measure']} | {d['plain']} | {_f(d['rho_pieces'])} | {_f(d['rho_all'])} | {d['pairs']} | {d['pair_dir_agree']}/{d['pair_dir_n']} {'up' if d['pair_dir'] > 0 else 'down'} | {_f(d['pair_dir_p'], 3)} | "
                 f"{_f(d['liked_median'], 3)} | {_f(d['disliked_median'], 3)} | {', '.join(d['misses'][:4])} |")
    L += ["", "## Measures that track him (rank: |rho| >= %.2f over pieces and >= %d %% of pairs; or pairs: >= 80 %% of "
          "8+ A-vs-B verdicts, direction taken from the pairs)" % (out["min_rho"], out["min_pairs"] * 100), "",
          "About %d measures were tried; by luck alone about one in twenty would pass a 5 %% test, so expect one or "
          "two of these to be flukes." % len(out["rows"]), ""]
    for t in out["tracks"]:
        L.append(f"- **{t['measure']}** ({t['plain']}): via {t['route']}; {'higher' if t['dir'] > 0 else 'lower'} = "
                 f"more like what he liked; rho {t['rho']:+.2f}, pairs {t['pairs']}, "
                 f"liked clips span {_f(t['liked_range'][0], 3)} to {_f(t['liked_range'][1], 3)}")
    L += ["", f"Leave-one-out combined score (measures chosen without the clip being scored): rank agreement "
          f"{_f(out['loo_combined_rho'])} over the pieces.", "",
          "## The honest test: would the ears have flagged round 11 before he heard it?", "",
          "Measures chosen and scaled using ONLY clips from before round 11:", ""]
    h = out["holdout"]
    L.append("(chosen because they agreed with at least 6 of his 7 earlier A-vs-B verdicts)")
    for m, (r, ps) in h["measures"].items():
        L.append(f"- {m}: {'higher' if r > 0 else 'lower'} = better in his earlier pairs ({_f(ps * 100, 0)} % agreed)")
    L += ["", f"Combined score on that basis: liked pieces before round 11 range {_f(min(h['train_liked']))} to "
          f"{_f(max(h['train_liked']))}; disliked {_f(min(h['train_disliked']))} to {_f(max(h['train_disliked']))}. "
          f"Flag line (the lowest liked piece): {_f(h['flag_line'])}.", "",
          "| round 11 clip | his verdict | combined score | below the flag line? | measures past the liked range, on the disliked side |",
          "|---|---|---|---|---|"]
    words = {c["id"]: c["words"] for c in labels["clips"]}
    for cid, s in sorted(h["round11"].items(), key=lambda x: x[1]):
        outside = [m.split(".")[1] for m, d in h["per_measure"].items() if d[cid][1]]
        L.append(f"| {cid} | {words.get(cid, '')[:70]} | {_f(s)} | {'YES' if s < h['flag_line'] else 'no'} | "
                 f"{', '.join(outside) or '-'} |")
    L += ["", "His round-11 choices, predicted by the measures chosen without round 11:", ""]
    for m, res in h.get("pairs_11", {}).items():
        L.append(f"- {m}: " + ", ".join(f"{p} {'agrees' if ok else 'WRONG'}" for p, ok in res)
                 + f" ({sum(ok for _, ok in res)}/{len(res)})")
    L += ["", "## The labelled clips", "", "| clip | label | his words | combined (LOO) |", "|---|---|---|---|"]
    for c in labels["clips"]:
        L.append(f"| {c['id']} | {c['label']} | {c['words'][:110]} | {_f(out['loo_scores'].get(c['id']))} |")
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    sys.exit(run(sys.argv[1:]))
