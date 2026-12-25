/** Eight cosmetic cues. They never change physics (multiplayer fairness). */
export interface CueDesign { id: string; name: string; shaft: [string, string]; butt: [string, string]; grip: string; ring: string; tip: string; inlay: string }

export const CUES: readonly CueDesign[] = [
  { id: 'maple', name: 'Classic Maple', shaft: ['#F1D9A8', '#D9B676'], butt: ['#B88445', '#8A5C2B'], grip: '#2A2018', ring: '#C8A04A', tip: '#3E86C8', inlay: '#5A3A1E' },
  { id: 'walnut', name: 'Dark Walnut', shaft: ['#E8CFA0', '#CBA56A'], butt: ['#4A2C1A', '#2C170B'], grip: '#14100D', ring: '#B58A4A', tip: '#2F72B0', inlay: '#D8B576' },
  { id: 'gold', name: 'Royal Gold', shaft: ['#F5E6B8', '#D9BF7A'], butt: ['#E8BD4A', '#A8791B'], grip: '#3A1220', ring: '#FFF0B0', tip: '#2F72B0', inlay: '#7A1530' },
  { id: 'carbon', name: 'Carbon Fiber', shaft: ['#4A4F57', '#23262B'], butt: ['#2B2E33', '#111317'], grip: '#0B0C0E', ring: '#8E96A1', tip: '#E8EEF5', inlay: '#59DDF7' },
  { id: 'black', name: 'Professional Black', shaft: ['#EADCC0', '#C9B28A'], butt: ['#1C1C1F', '#08080A'], grip: '#0E0E10', ring: '#D5D9DE', tip: '#4C8FD6', inlay: '#B8BEC7' },
  { id: 'emerald', name: 'Emerald Elite', shaft: ['#F0E1BC', '#D2B97F'], butt: ['#1F8A5C', '#0E5236'], grip: '#0B1A12', ring: '#D9C27A', tip: '#2F72B0', inlay: '#B8F0D0' },
  { id: 'crimson', name: 'Crimson Strike', shaft: ['#EFD6AA', '#D1AB70'], butt: ['#C8263E', '#7A1022'], grip: '#1A0A0E', ring: '#F1D8A0', tip: '#2F72B0', inlay: '#FFC9D0' },
  { id: 'diamond', name: 'Diamond Edition', shaft: ['#F4F8FF', '#C5D6EC'], butt: ['#8FD2F5', '#3C86C8'], grip: '#1E2B3E', ring: '#FFFFFF', tip: '#FFFFFF', inlay: '#E6F6FF' },
];
export const findCue = (id: unknown): CueDesign => CUES.find(c => c.id === id) ?? CUES[0];
