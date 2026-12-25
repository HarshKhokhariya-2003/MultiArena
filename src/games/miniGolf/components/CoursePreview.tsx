import React, { useEffect, useMemo } from 'react';
import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { Painter } from '../../shared/rendering/Painter';
import { Gfx } from '../../shared/rendering/premium/Gfx';
import { drawHoleStatic, golfLayout } from '../GolfRender';
import type { CourseDef } from '../courses/CourseRegistry';

/** A real render of the course's first hole, used on the course-selection screen. */
export const CoursePreview = React.memo(function CoursePreview({ course, hole = 0, w, h }: { course: CourseDef; hole?: number; w: number; h: number }) {
  const { painter, gfx, pic } = useMemo(() => {
    const painter = new Painter(); const gfx = new Gfx(); const def = course.holes[hole] ?? course.holes[0];
    const layout = golfLayout(w, h, def);
    const pic = createPicture(c => drawHoleStatic(c, painter, gfx, layout, def, course.theme, true), Skia.XYWHRect(0, 0, w, h));
    return { painter, gfx, pic };
  }, [course, hole, w, h]);
  useEffect(() => () => { painter.dispose(); gfx.dispose(); }, [painter, gfx]);
  return <Canvas style={{ width: w, height: h }} pointerEvents="none"><Picture picture={pic} /></Canvas>;
});
