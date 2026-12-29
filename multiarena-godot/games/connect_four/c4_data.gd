class_name C4Data
extends RefCounted
## Connect Four boards, themes and disc styles (ported from the React Native version).

const BOARDS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic: 7 x 6, connect four", "w": 7, "h": 6, "win": 4},
	{"id": "compact", "name": "Compact: 6 x 5, connect four", "w": 6, "h": 5, "win": 4},
	{"id": "advanced", "name": "Advanced: 9 x 7, connect five", "w": 9, "h": 7, "win": 5},
]
const THEMES: Array[Dictionary] = [
	{"id": "classicBlue", "name": "Classic Blue", "bg": ["#1B3A8C", "#0E2260"], "surface": "#2456D6", "edge": "#143A9A", "grid": "#0C2B7A", "p1": "#F4C20D", "p2": "#E53935", "accent": "#FFFFFF", "text": "#FFFFFF", "glow": false, "flat": false},
	{"id": "woodenDeluxe", "name": "Wooden Deluxe", "bg": ["#4A2F1A", "#2E1C0F"], "surface": "#8A5A33", "edge": "#5C3A1E", "grid": "#3A2312", "p1": "#F1E3C4", "p2": "#2A1B12", "accent": "#FFD27A", "text": "#FFF1D8", "glow": false, "flat": false},
	{"id": "neonGrid", "name": "Neon Grid", "bg": ["#0F0B26", "#06040F"], "surface": "#14103A", "edge": "#5B3BFF", "grid": "#3A2A9E", "p1": "#2DF5FF", "p2": "#FF3DB5", "accent": "#F9F871", "text": "#E8E4FF", "glow": true, "flat": false},
	{"id": "metallicChampionship", "name": "Metallic Championship", "bg": ["#2B3038", "#15181D"], "surface": "#58606E", "edge": "#8A93A3", "grid": "#2B3038", "p1": "#E8C65A", "p2": "#C9D1DB", "accent": "#FFFFFF", "text": "#F2F4F8", "glow": false, "flat": false},
	{"id": "candyArcade", "name": "Candy Arcade", "bg": ["#FF8CC8", "#B06BFF"], "surface": "#FFE3F2", "edge": "#FF5FAE", "grid": "#E985C0", "p1": "#00C2A8", "p2": "#FF7A1A", "accent": "#5B2A86", "text": "#4A1D70", "glow": false, "flat": false},
]
const STYLES: Array[Dictionary] = [
	{"id": "classicSolid", "name": "Classic Solid"},
	{"id": "metallicCoin", "name": "Metallic Coin"},
	{"id": "neonRing", "name": "Neon Ring"},
	{"id": "woodenToken", "name": "Wooden Token"},
	{"id": "crystalDisc", "name": "Crystal Disc"},
	{"id": "championshipMedal", "name": "Championship Medal"},
]

static func board(id: String) -> Dictionary:
	for b in BOARDS:
		if b["id"] == id:
			return b
	return BOARDS[0]

static func theme(id: String) -> Dictionary:
	for t in THEMES:
		if t["id"] == id:
			return t
	return THEMES[0]
