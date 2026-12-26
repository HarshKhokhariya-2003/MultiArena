extends TestCase

func test_buses_exist() -> void:
	for b in ["Music", "UI", "Gameplay", "Ambience"]:
		ok(AudioServer.get_bus_index(b) != -1, "bus " + b)

func test_pack_load_play_limits_unload() -> void:
	var a := node("Audio")
	var n: int = a.load_pack("pingPong")
	eq(n, 6, "pingPong pack has 6 sounds (3 paddle variants, wall, serve, score)")
	ok(a.loaded_ids().has("pingPong/paddleHit"), "id naming")
	ok(a.play("pingPong/paddleHit"), "first play works")
	ok(not a.play("pingPong/paddleHit"), "second play inside the rate limit is skipped")
	ok(not a.play("nope/missing"), "unknown id is skipped")
	await wait_ms(80)
	ok(a.play("pingPong/paddleHit", "Gameplay", 0.0, 0.1), "plays again after the gap, with pitch variation")
	a.stop_all()
	a.unload_pack("pingPong")
	ok(not a.loaded_ids().has("pingPong/paddleHit"), "unload frees the streams")
	ok(not a.play("pingPong/paddleHit"), "unloaded sound is skipped")

func test_sound_setting_mutes_buses() -> void:
	var save := node("Save")
	save.set_setting("sound", false)
	ok(AudioServer.is_bus_mute(AudioServer.get_bus_index("Gameplay")), "sound off mutes Gameplay")
	ok(not AudioServer.is_bus_mute(AudioServer.get_bus_index("Music")), "music unaffected")
	save.set_setting("music", false)
	ok(AudioServer.is_bus_mute(AudioServer.get_bus_index("Music")), "music off mutes Music")
	save.set_setting("sound", true); save.set_setting("music", true)
	ok(not AudioServer.is_bus_mute(AudioServer.get_bus_index("UI")), "restored")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))
