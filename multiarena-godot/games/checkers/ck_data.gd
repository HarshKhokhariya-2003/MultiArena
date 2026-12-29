class_name CkData
extends RefCounted
## Checkers variants, board themes and piece styles (ported from the React Native version; the perspective camera is not ported).

const VARIANTS: Array[Dictionary] = [
	{"id": "american", "name": "American Checkers (8x8)"},
	{"id": "international", "name": "International Draughts (10x10)"},
]
const THEMES: Array[Dictionary] = [
	{"id": "classicWood", "name": "Classic Wood", "bg": ["#2A1B12", "#150D08"], "frame": "#6F4524", "frame2": "#9A6B3C", "light": "#E9C894", "dark": "#7B4A28", "ink": "#F1DDB4", "accent": "#FFD25A"},
	{"id": "walnut", "name": "Royal Walnut", "bg": ["#2B1A14", "#140B08"], "frame": "#4A2A1A", "frame2": "#7A4A2E", "light": "#D9B98A", "dark": "#5A3322", "ink": "#F4E3C4", "accent": "#F2B84B"},
	{"id": "marble", "name": "Black Marble", "bg": ["#1A1C22", "#0B0C10"], "frame": "#2B2E36", "frame2": "#4A4E5A", "light": "#D8D6D0", "dark": "#34363E", "ink": "#E8E6E0", "accent": "#C9B26A"},
	{"id": "championship", "name": "Championship Board", "bg": ["#1B3A2A", "#0C1F16"], "frame": "#14281D", "frame2": "#2E5A41", "light": "#F1EAD2", "dark": "#2F6B4A", "ink": "#E9F3E4", "accent": "#FFE066"},
	{"id": "metal", "name": "Metallic Arena", "bg": ["#2A3038", "#12161B"], "frame": "#4A5360", "frame2": "#8C98A8", "light": "#C4CBD6", "dark": "#586272", "ink": "#EEF2F8", "accent": "#5CC8FF"},
	{"id": "neon", "name": "Neon Arcade", "bg": ["#0D0A24", "#05030F"], "frame": "#1B1450", "frame2": "#4B33C9", "light": "#1B1650", "dark": "#0B0830", "ink": "#E8E4FF", "accent": "#F9F871"},
]
const STYLES: Array[Dictionary] = [
	{"id": "wooden", "name": "Traditional Wooden", "finish": "wood", "t1": "#C8553A", "h1": "#E88E6E", "s1": "#7C2C1A", "t2": "#3A2E2A", "h2": "#6B5A52", "s2": "#17100E"},
	{"id": "gloss", "name": "Polished Red and Black", "finish": "gloss", "t1": "#E23B34", "h1": "#FF9A8F", "s1": "#8E1511", "t2": "#23232B", "h2": "#6E6E80", "s2": "#0B0B0F"},
	{"id": "metal", "name": "Metallic Coins", "finish": "metal", "t1": "#E7BE4E", "h1": "#FFF2B5", "s1": "#9B7416", "t2": "#8C98A8", "h2": "#E2E9F2", "s2": "#4A5360"},
	{"id": "marble", "name": "Marble Stones", "finish": "marble", "t1": "#EDEAE4", "h1": "#FFFFFF", "s1": "#AEA89E", "t2": "#2D2D36", "h2": "#666676", "s2": "#101015"},
	{"id": "crystal", "name": "Crystal Tokens", "finish": "crystal", "t1": "#FF8FA0", "h1": "#FFE3E8", "s1": "#C24A60", "t2": "#6FB6FF", "h2": "#E1F1FF", "s2": "#2F6DB8"},
	{"id": "champion", "name": "Championship Pieces", "finish": "champion", "t1": "#F2F0EA", "h1": "#FFFFFF", "s1": "#B9B4A8", "t2": "#2B3A55", "h2": "#6C84B0", "s2": "#121B2C"},
]

static func find(list: Array[Dictionary], id: String) -> Dictionary:
	for e in list:
		if e["id"] == id:
			return e
	return list[0]
