import { analyzeSwipe, newSwipeResult, SwipeRecorder, type SwipeResult } from '../gestures/SwipeAnalyzer';
import { swipePoints } from './ScriptedInput';

const rec = new SwipeRecorder(200);

/** What the game's own swipe analyser would measure for a scripted swipe. The AI uses it to pick swipes that produce the shot it wants. */
export function measureSwipe(sx: number, sy: number, ex: number, ey: number, dur: number, bulge = 0, ease = 1.25): SwipeResult {
  const pts = swipePoints(sx, sy, ex, ey, dur, bulge, ease);
  rec.begin(pts[0].x, pts[0].y, 0);
  for (let i = 1; i < pts.length; i++) rec.add(pts[i].x, pts[i].y, pts[i].t);
  const out = analyzeSwipe(rec, newSwipeResult());
  rec.clear();
  return out;
}
