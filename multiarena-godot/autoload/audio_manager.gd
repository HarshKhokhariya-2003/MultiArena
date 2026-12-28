extends Node
## Audio buses (Music, UI, Gameplay, Ambience under Master), a pooled player set, per-sound concurrency and rate limits,
## pitch variation, and per-game sound packs loaded on demand from assets/audio/<pack>/ and freed when the game ends.

const BUSES: Array[String] = ["Music", "UI", "Gameplay", "Ambience"]
const POOL_SIZE := 14
const MAX_SAME := 3
const MIN_GAP_MS := 35

var _players: Array[AudioStreamPlayer] = []
var _streams: Dictionary = {}   # "pack/name" -> AudioStream
var _packs: Dictionary = {}     # pack -> Array[String] ids
var _last_ms: Dictionary = {}
var _playing_id: Dictionary = {}  # player -> id
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rng.randomize()
	for b in BUSES:
		if AudioServer.get_bus_index(b) == -1:
			AudioServer.add_bus()
			var i := AudioServer.get_bus_count() - 1
			AudioServer.set_bus_name(i, b)
			AudioServer.set_bus_send(i, "Master")
	for i in POOL_SIZE:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_players.append(p)
	apply_settings()

## Applies the saved sound/music switches to the buses.
func apply_settings() -> void:
	var save := get_node_or_null("/root/Save")
	if save == null:
		return
	AudioServer.set_bus_mute(AudioServer.get_bus_index("Music"), not bool(save.setting("music")))
	var sfx_on := bool(save.setting("sound"))
	for b in ["UI", "Gameplay", "Ambience"]:
		AudioServer.set_bus_mute(AudioServer.get_bus_index(b), not sfx_on)

func set_bus_volume(bus: String, linear: float) -> void:
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index(bus), linear_to_db(clampf(linear, 0.0001, 1.0)))

## Loads every .wav in assets/audio/<pack>. Ids become "<pack>/<name>". Returns how many streams loaded.
func load_pack(pack: String) -> int:
	if _packs.has(pack):
		return (_packs[pack] as Array).size()
	var dir := "res://assets/audio/%s" % pack
	var ids: Array[String] = []
	for f in ResourceLoader.list_directory(dir):
		if not f.ends_with(".wav"):
			continue
		var s := load("%s/%s" % [dir, f]) as AudioStream
		if s != null:
			var id := "%s/%s" % [pack, f.get_basename()]
			_streams[id] = s
			ids.append(id)
	_packs[pack] = ids
	return ids.size()

func unload_pack(pack: String) -> void:
	for id in _packs.get(pack, []):
		for p in _players:
			if _playing_id.get(p) == id:
				p.stop()
		_streams.erase(id)
	_packs.erase(pack)

## A loaded stream by id (for games that run their own looping players), or null.
func stream_for(id: String) -> AudioStream:
	return _streams.get(id)

func loaded_ids() -> Array:
	return _streams.keys()

## Plays a sound. Returns false when it was skipped (unknown id, muted, rate-limited or too many copies already playing).
func play(id: String, bus: String = "Gameplay", volume_db: float = 0.0, pitch_variation: float = 0.0) -> bool:
	var s: AudioStream = _streams.get(id)
	if s == null:
		return false
	var now := Time.get_ticks_msec()
	if now - int(_last_ms.get(id, -100000)) < MIN_GAP_MS:
		return false
	var same := 0
	var free: AudioStreamPlayer = null
	for p in _players:
		if p.playing:
			if _playing_id.get(p) == id:
				same += 1
		elif free == null:
			free = p
	if same >= MAX_SAME or free == null:
		return false
	_last_ms[id] = now
	free.stream = s
	free.bus = bus
	free.volume_db = volume_db
	free.pitch_scale = 1.0 + _rng.randf_range(-pitch_variation, pitch_variation)
	_playing_id[free] = id
	free.play()
	return true

func stop_all() -> void:
	for p in _players:
		p.stop()

func is_any_playing() -> bool:
	for p in _players:
		if p.playing:
			return true
	return false
