class_name AHThemes
extends RefCounted
## Table looks. Presentation only: size, friction and rules are identical on every table.

const LIST := [
	{"id": "classic", "name": "Arcade", "backdrop": "17325A", "surface": "EAF3F7", "surface2": "D3E4EC", "rail": "1B2430", "rail_hi": "47566B", "line": "E0B23A", "p1": "E5583B", "p2": "2F7CC1", "puck": "1B1F26", "puck_rim": "FFFFFF", "glow": "FFC93C", "neon": false},
	{"id": "neon", "name": "Neon", "backdrop": "05050F", "surface": "0E1230", "surface2": "151B45", "rail": "10163A", "rail_hi": "27F0FF", "line": "3D4BFF", "p1": "FF3D6E", "p2": "27C9FF", "puck": "F2F6FF", "puck_rim": "FFE14D", "glow": "FF3D6E", "neon": true},
	{"id": "galaxy", "name": "Galaxy", "backdrop": "07041A", "surface": "1A1245", "surface2": "23185C", "rail": "2A1D6B", "rail_hi": "A99BFF", "line": "4D3FA8", "p1": "FF5C8A", "p2": "38D6FF", "puck": "FFFFFF", "puck_rim": "FFD76A", "glow": "A99BFF", "neon": false},
	{"id": "championship", "name": "Gold", "backdrop": "0C0F14", "surface": "16233A", "surface2": "1E3150", "rail": "6E5624", "rail_hi": "F3D98B", "line": "C9A24A", "p1": "E5383B", "p2": "3B82F6", "puck": "F5F1E6", "puck_rim": "C9A24A", "glow": "F3D98B", "neon": false},
]

static func get_theme(id: String) -> Dictionary:
	for t in LIST:
		if t["id"] == id:
			return t
	return LIST[0]
