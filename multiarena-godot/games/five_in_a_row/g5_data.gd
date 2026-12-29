class_name G5Data
extends RefCounted
## Five in a Row boards, rule variants, themes and stone styles (ported from the React Native version).

const BOARDS: Array[Dictionary] = [
	{"id": "compact", "name": "Compact: 9 x 9, quick games", "size": 9},
	{"id": "standard", "name": "Standard: 15 x 15, the usual board", "size": 15},
	{"id": "extended", "name": "Extended: 19 x 19, a long fight", "size": 19},
]
const VARIANTS: Array[Dictionary] = [
	{"id": "freestyle", "name": "Freestyle: five or more wins"},
	{"id": "exact", "name": "Exact five: six or more does not win"},
]
const THEMES: Array[Dictionary] = [
	{"id": "traditionalBamboo", "name": "Traditional Bamboo", "bg": ["#5E7B4B", "#34502B"], "surface": "#E2C27D", "surface2": "#D8B76B", "edge": "#A57C34", "grid": "#4A3416", "p1": "#1B1B1D", "p2": "#F7F4EC", "accent": "#E04B3A", "text": "#F4EDD2", "glow": false, "flat": false},
	{"id": "premiumWalnut", "name": "Premium Walnut", "bg": ["#3B2416", "#21130B"], "surface": "#9A6A3E", "surface2": "#8B5E36", "edge": "#5E3A1D", "grid": "#2D1A0D", "p1": "#14100E", "p2": "#F1E8D3", "accent": "#FFC25A", "text": "#F8E9CF", "glow": false, "flat": false},
	{"id": "marbleMaster", "name": "Marble Master", "bg": ["#2C3038", "#16181D"], "surface": "#E9E7E2", "surface2": "#DFDCD5", "edge": "#9A9588", "grid": "#555A63", "p1": "#23272F", "p2": "#F9F9F6", "accent": "#3B82F6", "text": "#EEF0F4", "glow": false, "flat": false},
	{"id": "zenGarden", "name": "Zen Garden", "bg": ["#7A8F82", "#4C5F54"], "surface": "#EADFC6", "surface2": "#E1D4B6", "edge": "#BFAE86", "grid": "#7C6F55", "p1": "#3B3F46", "p2": "#F3EFE4", "accent": "#C0504D", "text": "#F5F1E4", "glow": false, "flat": false},
	{"id": "neonStrategy", "name": "Neon Strategy", "bg": ["#0D0A24", "#05030F"], "surface": "#120E31", "surface2": "#18124A", "edge": "#4B33C9", "grid": "#4A3DB8", "p1": "#2DF5FF", "p2": "#FF3DB5", "accent": "#F9F871", "text": "#E8E4FF", "glow": true, "flat": false},
]
const STYLES: Array[Dictionary] = [
	{"id": "traditional", "name": "Traditional"},
	{"id": "marble", "name": "Polished Marble"},
	{"id": "metallic", "name": "Metallic"},
	{"id": "wooden", "name": "Wooden"},
	{"id": "crystal", "name": "Crystal"},
	{"id": "neon", "name": "Neon"},
]

static func board(id: String) -> Dictionary:
	for b in BOARDS:
		if b["id"] == id:
			return b
	return BOARDS[1]

static func theme(id: String) -> Dictionary:
	for t in THEMES:
		if t["id"] == id:
			return t
	return THEMES[0]
