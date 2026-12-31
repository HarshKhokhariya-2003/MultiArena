extends Node
## Optional frame-time probe for profiling on a device. Inactive unless the file user://perf_on exists
## (create it with: adb shell run-as com.multiarena.godot touch files/perf_on). Prints one "PERF" line per second
## (visible in `adb logcat -s godot`) with fps, frame-time percentiles, slow-frame count and Godot's own monitors.

var _on := false
var _times: PackedFloat32Array = PackedFloat32Array()
var _acc := 0.0
var _scene_t0 := 0
var _last_scene := ""

func _ready() -> void:
	_on = FileAccess.file_exists("user://perf_on")
	set_process(_on)
	process_priority = 1000
	if OS.is_debug_build() and FileAccess.file_exists("user://autostart.json"):
		_autostart()

## Debug-only test hook: user://autostart.json = {"game": "racingCars", "args": {...}} opens that game straight from Home
## (adb: run-as com.multiarena.godot sh -c 'echo ... > files/autostart.json'). The file is consumed once.
func _autostart() -> void:
	var cfg: Variant = JSON.parse_string(FileAccess.get_file_as_string("user://autostart.json"))
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://autostart.json"))
	if typeof(cfg) != TYPE_DICTIONARY:
		print("AUTOSTART bad json")
		return
	for _i in 200:
		await get_tree().create_timer(0.25).timeout
		var cur := get_tree().current_scene
		if cur != null and cur.scene_file_path.contains("home"):
			break
	await get_tree().create_timer(1.0).timeout
	while bool(Router._busy):
		await get_tree().create_timer(0.25).timeout
	var id := str(cfg.get("game", ""))
	print("AUTOSTART game=", id)
	var g: Dictionary = Games.by_id.get(id, {})
	var scene := str(g.get("scene", ""))
	if bool(cfg.get("setup", false)):
		Router.go("res://scenes/setup/setup.tscn", {"game": id})
		return
	if scene == "":
		print("AUTOSTART no scene")
		return
	print("AUTOSTART go ", scene)
	var args: Dictionary = {"game": id, "mode": "ai", "difficulty": "medium", "points": 3, "rounds": 1}
	args.merge(cfg.get("args", {}), true)
	Router.go(scene, args)

func _process(delta: float) -> void:
	_times.append(delta * 1000.0)
	_acc += delta
	var cur := get_tree().current_scene
	var sp := cur.scene_file_path.get_file() if cur != null else "-"
	if sp != _last_scene:
		_last_scene = sp
		_scene_t0 = Time.get_ticks_msec()
		print("PERF scene_change %s t=%d" % [sp, _scene_t0])
	if _acc < 1.0:
		return
	_acc = 0.0
	var a := _times.duplicate()
	a.sort()
	var n := a.size()
	var sum := 0.0
	var slow := 0
	var very := 0
	for v in a:
		sum += v
		if v > 20.0:
			slow += 1
		if v > 33.4:
			very += 1
	print("PERF scene=%s fps=%.1f avg_ms=%.2f p50=%.2f p95=%.2f p99=%.2f max=%.2f slow>20ms=%d slow>33ms=%d frames=%d proc_ms=%.2f phys_ms=%.2f mem_static_mb=%.1f tex_mb=%.1f buf_mb=%.1f draw_calls=%d nodes=%d objects=%d" % [
		sp, n / (sum / 1000.0), sum / n, a[n / 2], a[mini(n - 1, int(n * 0.95))], a[mini(n - 1, int(n * 0.99))], a[n - 1], slow, very, n,
		Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0, Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0,
		Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0, Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576.0,
		Performance.get_monitor(Performance.RENDER_BUFFER_MEM_USED) / 1048576.0, int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)),
		int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)), int(Performance.get_monitor(Performance.OBJECT_COUNT))])
	_times.clear()
