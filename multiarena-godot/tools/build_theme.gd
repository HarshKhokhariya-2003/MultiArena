extends SceneTree
func _init() -> void:
	var err := ResourceSaver.save(ArenaTheme.build(), ArenaTheme.THEME_PATH)
	print("THEME_SAVED err=", err)
	quit(0 if err == OK else 1)
