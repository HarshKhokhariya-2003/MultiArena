class_name RpsAI
extends RefCounted
## The computer opponent. Player 1 is the human and player 2 the computer in every history entry.
## decide() receives COMPLETED rounds only: it has no parameter that could carry the human's choice for the round being
## decided, so the computer cannot see it, by construction.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
const NOTES := {
	"beginner": "Picks at random.",
	"easy": "Sometimes counters your last move.",
	"medium": "Watches your recent favourites.",
	"hard": "Spots repeats and patterns after a choice.",
	"expert": "Blends several pattern readers and stays unpredictable.",
}
const EXPERT_VIEW := 90
const EXPERT_EVAL := 28
const EXPERT_SET := ["freq6", "freq14", "freq0", "repeat2", "trans", "trans2", "wsls", "counter"]

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return "easy" if difficulty == "easy" else ("hard" if difficulty == "hard" else "medium")

static func _idx(variant: String, c: String) -> int:
	return RpsRules.choices(variant).find(c)

static func _uniform(n: int) -> Array:
	var d := []
	d.resize(n)
	d.fill(1.0 / n)
	return d

static func _filled(n: int, v: float) -> Array:
	var d := []
	d.resize(n)
	d.fill(v)
	return d

static func _normalize(d: Array) -> Array:
	var s := 0.0
	for v in d:
		s += float(v)
	if s <= 0.0:
		return _uniform(d.size())
	var out := []
	for v in d:
		out.append(float(v) / s)
	return out

## Strategies return a probability for each choice of the variant, or [] when they have no opinion.
static func _strategy(id: String, h: Array, v: String) -> Array:
	var n := RpsRules.choices(v).size()
	match id:
		"freq6": return _frequency(h, v, 6)
		"freq14": return _frequency(h, v, 14)
		"freq0": return _frequency(h, v, 0)
		"repeat2": return _repeat(h, v, 2)
		"trans":
			if h.size() < 3:
				return []
			var row := _filled(n, 0.3)
			var last := str(h[h.size() - 1]["p1"])
			var seen := 0
			for i in h.size() - 1:
				if str(h[i]["p1"]) == last:
					row[_idx(v, str(h[i + 1]["p1"]))] += 1.0
					seen += 1
			return [] if seen == 0 else _normalize(row)
		"trans2":
			if h.size() < 4:
				return []
			var row2 := _filled(n, 0.3)
			var a := str(h[h.size() - 2]["p1"])
			var b := str(h[h.size() - 1]["p1"])
			var seen2 := 0
			for i in h.size() - 2:
				if str(h[i]["p1"]) == a and str(h[i + 1]["p1"]) == b:
					row2[_idx(v, str(h[i + 2]["p1"]))] += 1.0
					seen2 += 1
			return [] if seen2 == 0 else _normalize(row2)
		"wsls": return _win_stay_lose_shift(h, v)
		"counter":
			if h.is_empty():
				return []
			var list := RpsRules.choices(v)
			var d := _filled(n, 0.4 / n)
			var last_round: Dictionary = h[h.size() - 1]
			var winners: Array = []
			for c in list:
				if RpsRules.outcome(str(c), str(last_round["p2"])) > 0:
					winners.append(c)
			for w in winners:
				d[_idx(v, str(w))] += 0.6 / winners.size()
			return d
	return []

static func _frequency(h: Array, v: String, window: int) -> Array:
	if h.is_empty():
		return []
	var d := _filled(RpsRules.choices(v).size(), 0.4)
	var from := maxi(0, h.size() - window) if window > 0 else 0
	for i in range(from, h.size()):
		d[_idx(v, str(h[i]["p1"]))] += 1.0
	return _normalize(d)

static func _repeat(h: Array, v: String, minimum: int) -> Array:
	if h.size() < minimum:
		return []
	var last := str(h[h.size() - 1]["p1"])
	for i in range(1, minimum + 1):
		if str(h[h.size() - i]["p1"]) != last:
			return []
	var n := RpsRules.choices(v).size()
	var d := _filled(n, 0.12 / (n - 1))
	d[_idx(v, last)] = 0.88
	return d

## Learns, per previous result, how the human's next choice relates to their last one (stay or step through the list).
static func _win_stay_lose_shift(h: Array, v: String) -> Array:
	if h.size() < 4:
		return []
	var n := RpsRules.choices(v).size()
	var table := {1: _filled(n, 0.3), -1: _filled(n, 0.3), 0: _filled(n, 0.3)}
	for i in h.size() - 1:
		var res := RpsRules.outcome(str(h[i]["p1"]), str(h[i]["p2"]))
		var step := (_idx(v, str(h[i + 1]["p1"])) - _idx(v, str(h[i]["p1"])) + n) % n
		table[res][step] += 1.0
	var last: Dictionary = h[h.size() - 1]
	var steps := _normalize(table[RpsRules.outcome(str(last["p1"]), str(last["p2"]))])
	var d := _filled(n, 0.0)
	for s in n:
		d[(_idx(v, str(last["p1"])) + s) % n] += steps[s]
	return d

static func _payoff(own: String, theirs: String) -> float:
	return float(RpsRules.outcome(own, theirs))

## Samples an own choice from softmax(expected payoff / temperature) against a predicted distribution.
static func _best_response(dist: Array, v: String, rng: RandomNumberGenerator, temperature: float) -> String:
	var list := RpsRules.choices(v)
	var ev: Array[float] = []
	for own in list:
		var e := 0.0
		for j in list.size():
			e += float(dist[j]) * _payoff(str(own), str(list[j]))
		ev.append(e)
	var mx: float = ev.max()
	var w: Array[float] = []
	var total := 0.0
	for e in ev:
		var x := exp((e - mx) / temperature)
		w.append(x)
		total += x
	var r := rng.randf() * total
	for i in list.size():
		r -= w[i]
		if r <= 0.0:
			return str(list[i])
	return str(list[list.size() - 1])

static func _blend(parts: Array, n: int) -> Array:
	var out := _filled(n, 0.0)
	var tw := 0.0
	for p in parts:
		var d: Array = p["d"]
		if d.is_empty():
			continue
		tw += float(p["w"])
		for i in n:
			out[i] += float(d[i]) * float(p["w"])
	if tw <= 0.0:
		return _uniform(n)
	for i in n:
		out[i] /= tw
	return out

static func _expert_distribution(history: Array, v: String, rng: RandomNumberGenerator) -> Array:
	var n := RpsRules.choices(v).size()
	var h := history.slice(history.size() - EXPERT_VIEW) if history.size() > EXPERT_VIEW else history
	if h.size() < 3:
		var f := _frequency(h, v, 0)
		return f if not f.is_empty() else _uniform(n)
	var scores := []
	var start := maxi(2, h.size() - EXPERT_EVAL)
	for sid in EXPERT_SET:
		var weight := 1.0
		var s := 0.0
		var wsum := 0.0
		for t in range(h.size() - 1, start - 1, -1):
			var d := _strategy(sid, h.slice(0, t), v)
			var p := float(d[_idx(v, str(h[t]["p1"]))]) if not d.is_empty() else 1.0 / n
			s += weight * log(p * n)
			wsum += weight
			weight *= 0.92
		scores.append(s / wsum if wsum > 0.0 else 0.0)
	var mx: float = scores.max()
	var parts := []
	for k in EXPERT_SET.size():
		var wk := exp(5.0 * (float(scores[k]) - mx)) + 0.03 + rng.randf_range(0.0, 0.05)
		parts.append({"d": _strategy(EXPERT_SET[k], h, v), "w": wk})
	return _blend(parts, n)

static func decide(history: Array, rng: RandomNumberGenerator, level: String, variant: String) -> String:
	var list := RpsRules.choices(variant)
	var n := list.size()
	match level:
		"beginner":
			return str(list[rng.randi_range(0, n - 1)])
		"easy":
			if history.is_empty() or rng.randf() >= 0.38:
				return str(list[rng.randi_range(0, n - 1)])
			var d := _filled(n, 0.0)
			d[_idx(variant, str(history[history.size() - 1]["p1"]))] = 1.0
			return _best_response(d, variant, rng, 0.2)
		"medium":
			var dm := _blend([{"d": _frequency(history, variant, 7), "w": 0.6}, {"d": _frequency(history, variant, 0), "w": 0.4}], n)
			return str(list[rng.randi_range(0, n - 1)]) if rng.randf() < 0.18 else _best_response(dm, variant, rng, 0.3)
		"hard":
			var dh := _blend([
				{"d": _repeat(history, variant, 2), "w": 1.4}, {"d": _strategy("trans", history, variant), "w": 1.0},
				{"d": _frequency(history, variant, 10), "w": 0.7}, {"d": _win_stay_lose_shift(history, variant), "w": 0.6}], n)
			return str(list[rng.randi_range(0, n - 1)]) if rng.randf() < 0.1 else _best_response(dh, variant, rng, 0.22)
	return str(list[rng.randi_range(0, n - 1)]) if rng.randf() < 0.06 else _best_response(_expert_distribution(history, variant, rng), variant, rng, 0.2)
