class_name MmAI
extends RefCounted
## The computer opponent. It only knows cards that were turned face up (observe) and which positions are still face down;
## it never receives the hidden layout.

var profile: Dictionary
var turn := 0
var rng := RandomNumberGenerator.new()
var _mem: Dictionary = {}     # index -> {identity, seen}

func _init(level: String, seed_: int = 1) -> void:
	profile = MmConfig.AI_PROFILES[level]
	rng.seed = seed_

func observe(index: int, identity: int) -> void:
	_mem[index] = {"identity": identity, "seen": turn}
	while _mem.size() > int(profile["capacity"]):
		var oldest := -1
		var o_seen := 1 << 30
		for k in _mem:
			var s: int = _mem[k]["seen"]
			if s < o_seen or (s == o_seen and int(k) < oldest):
				o_seen = s
				oldest = int(k)
		_mem.erase(oldest)

func discard(indices: Array) -> void:
	for i in indices:
		_mem.erase(i)

func end_turn() -> void:
	turn += 1
	var f := float(profile["forget"])
	if f <= 0.0:
		return
	for k in _mem.keys():
		if rng.randf() < f:
			_mem.erase(k)

func remembers(index: int) -> bool:
	return _mem.has(index)

func size() -> int:
	return _mem.size()

func _sorted() -> Array:
	var ks: Array = _mem.keys()
	ks.sort()
	return ks

func known_pair(avail: Dictionary) -> Array:
	var by_id := {}
	for k in _sorted():
		if not avail.has(k):
			continue
		var id: int = _mem[k]["identity"]
		if by_id.has(id):
			return [int(by_id[id]), int(k)]
		by_id[id] = k
	return []

func partner_of(identity: int, except: int, avail: Dictionary) -> int:
	for k in _sorted():
		if int(k) != except and avail.has(k) and int(_mem[k]["identity"]) == identity:
			return int(k)
	return -1

func _pick(a: Array) -> int:
	return int(a[rng.randi_range(0, a.size() - 1)])

func choose_first(available: Array) -> int:
	var avail := {}
	for i in available:
		avail[i] = true
	var pair := known_pair(avail)
	if not pair.is_empty() and rng.randf() < float(profile["use_pair"]):
		return int(pair[0])
	if rng.randf() < float(profile["smart"]):
		var unseen: Array = []
		for i in available:
			if not _mem.has(i):
				unseen.append(i)
		if not unseen.is_empty():
			return _pick(unseen)
	return _pick(available)

func choose_second(available: Array, first: int, first_identity: int) -> int:
	var rest: Array = []
	var avail := {}
	for i in available:
		if int(i) != first:
			rest.append(i)
			avail[i] = true
	var partner := partner_of(first_identity, first, avail)
	if partner >= 0 and rng.randf() < float(profile["use_pair"]):
		return partner
	if rng.randf() < float(profile["smart"]):
		var unseen: Array = []
		for i in rest:
			if not _mem.has(i):
				unseen.append(i)
		if not unseen.is_empty():
			return _pick(unseen)
	return _pick(rest)

func think_ms() -> float:
	var t: Array = profile["think"]
	return rng.randf_range(float(t[0]), float(t[1]))
