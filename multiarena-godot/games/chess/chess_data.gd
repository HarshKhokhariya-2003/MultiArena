class_name ChessData
extends RefCounted
## Chess clocks, board themes and piece styles (ported from the React Native version; perspective camera and lessons are not ported).

const CLOCKS: Array[Dictionary] = [
	{"id": "none", "name": "Casual (no clock)", "ms": 0, "inc": 0},
	{"id": "1+0", "name": "Bullet 1 min", "ms": 60000, "inc": 0},
	{"id": "3+2", "name": "Blitz 3 min + 2 s", "ms": 180000, "inc": 2000},
	{"id": "5+0", "name": "Blitz 5 min", "ms": 300000, "inc": 0},
	{"id": "10+0", "name": "Rapid 10 min", "ms": 600000, "inc": 0},
	{"id": "15+10", "name": "Rapid 15 min + 10 s", "ms": 900000, "inc": 10000},
	{"id": "30+0", "name": "Classical 30 min", "ms": 1800000, "inc": 0},
]
const THEMES: Array[Dictionary] = [
	{"id": "walnut", "name": "Classic Walnut", "bg": ["#2B1A12", "#170E09"], "frame": "#5E3720", "frame2": "#8A5632", "light": "#EBCB97", "dark": "#A9703E", "ink": "#F3DFB8", "accent": "#FFD25A", "check": "#E0483C"},
	{"id": "marble", "name": "Royal Marble", "bg": ["#1B1B22", "#0E0E12"], "frame": "#B8923A", "frame2": "#E3C46A", "light": "#F1EEE8", "dark": "#4B4B55", "ink": "#F6E7B0", "accent": "#E3C46A", "check": "#E0483C"},
	{"id": "championship", "name": "Championship", "bg": ["#1F2A24", "#121915"], "frame": "#2C4435", "frame2": "#3E5C48", "light": "#EEEED2", "dark": "#769656", "ink": "#EEEED2", "accent": "#F6F669", "check": "#E0483C"},
	{"id": "glass", "name": "Modern Glass", "bg": ["#16283A", "#0B1520"], "frame": "#8FB0CC", "frame2": "#BFD6EA", "light": "#DCEBF7", "dark": "#6E97BB", "ink": "#EAF4FC", "accent": "#FFD25A", "check": "#E0483C"},
	{"id": "kingdom", "name": "Ancient Kingdom", "bg": ["#262019", "#14110D"], "frame": "#5A5349", "frame2": "#7C7468", "light": "#CFC6B2", "dark": "#6C6556", "ink": "#E9DFC6", "accent": "#FFD25A", "check": "#E0483C"},
	{"id": "neon", "name": "Neon Strategy", "bg": ["#0C0A1E", "#05040F"], "frame": "#1B1640", "frame2": "#2A2358", "light": "#3A3A66", "dark": "#14142B", "ink": "#7DF9FF", "accent": "#FF4FD8", "check": "#FF4D6D"},
]
const STYLES: Array[Dictionary] = [
	{"id": "staunton", "name": "Classic Staunton", "finish": "satin", "lb": "#F1E6CF", "lh": "#FFFBF0", "ll": "#B79F78", "le": "#6A5636", "db": "#3A2E2A", "dh": "#6D5C54", "dl": "#150F0D", "de": "#0A0605"},
	{"id": "wooden", "name": "Polished Wooden", "finish": "wood", "lb": "#E2B878", "lh": "#F8DDA6", "ll": "#A8763B", "le": "#5E3C17", "db": "#6B3A24", "dh": "#9A5E3E", "dl": "#341808", "de": "#1D0C03"},
	{"id": "metallic", "name": "Royal Metallic", "finish": "metal", "lb": "#E8C255", "lh": "#FFF1B0", "ll": "#9C7418", "le": "#5A410A", "db": "#5C6674", "dh": "#C3CCD8", "dl": "#252B34", "de": "#10141A"},
	{"id": "marble", "name": "Marble", "finish": "marble", "lb": "#EDEAE4", "lh": "#FFFFFF", "ll": "#B3AEA6", "le": "#6E6A63", "db": "#2B2B33", "dh": "#5C5C69", "dl": "#0E0E12", "de": "#050507"},
	{"id": "medieval", "name": "Medieval Kingdom", "finish": "carved", "lb": "#C9BFA6", "lh": "#EBE3CE", "ll": "#8B8068", "le": "#4A422F", "db": "#6A4A33", "dh": "#A07652", "dl": "#2F1D10", "de": "#170C04"},
	{"id": "crystal", "name": "Crystal", "finish": "crystal", "lb": "#CFEFFF", "lh": "#FFFFFF", "ll": "#7DB4D6", "le": "#386F93", "db": "#4A3E7A", "dh": "#9B8EE0", "dl": "#1B1438", "de": "#0B0720"},
]

static func find(list: Array[Dictionary], id: String) -> Dictionary:
	for e in list:
		if e["id"] == id:
			return e
	return list[0]
