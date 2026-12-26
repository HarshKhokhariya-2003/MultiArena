extends SceneTree
## Runs every tests/unit/test_*.gd. Usage: godot --headless --path . --script tests/run_all.gd [-- filter]
func _init() -> void:
	await process_frame
	var filter := ""
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		filter = args[0]
	var files: Array[String] = []
	for f in DirAccess.get_files_at("res://tests/unit"):
		if f.begins_with("test_") and f.ends_with(".gd") and (filter == "" or filter in f):
			files.append(f)
	files.sort()
	var total := 0
	var failed := 0
	for f in files:
		var script := load("res://tests/unit/" + f) as GDScript
		if script == null or not script.can_instantiate():
			print("FAIL ", f, " does not load")
			failed += 1
			continue
		var t = script.new()
		t.tree = self
		for m in script.get_script_method_list():
			var name: String = m["name"]
			if not name.begins_with("test_"):
				continue
			var before: int = t.failures.size()
			var checks_before: int = t.checks
			await t.call(name)
			total += 1
			var bad: int = t.failures.size() - before
			if t.checks == checks_before:
				t.failures.append("test ran no checks (script error or early abort)")
				bad += 1
			if bad > 0:
				failed += 1
				print("FAIL ", f, "::", name)
				for i in range(before, t.failures.size()):
					print("     ", t.failures[i])
		print("ran ", f, " (", t.checks, " checks)")
	print("TESTS_DONE tests=", total, " failed=", failed)
	quit(failed)
