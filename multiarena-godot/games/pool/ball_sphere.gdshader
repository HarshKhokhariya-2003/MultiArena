shader_type canvas_item;
// Orthographic sphere with a body-fixed equirectangular skin. `rot` is the ball's orientation from the physics (body -> world).
// World frame: x = up the table (screen -y), y = across (screen +x), z = towards the viewer.
uniform sampler2D skin : source_color, filter_linear_mipmap, repeat_disable;
uniform mat3 rot = mat3(1.0);
uniform float alpha = 1.0;

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float r2 = dot(p, p);
	if (r2 > 1.0) { COLOR = vec4(0.0); }
	else {
		vec3 w = vec3(-p.y, p.x, sqrt(1.0 - r2));      // world-space surface normal
		vec3 v = transpose(rot) * w;                   // same point in the ball's own frame
		float u = 0.5 - atan(v.z, v.y) / 6.28318530718;
		float t = acos(clamp(v.x, -1.0, 1.0)) / 3.14159265359;
		vec3 albedo = texture(skin, vec2(u, t)).rgb;
		vec3 L = normalize(vec3(0.5, -0.5, 0.75));
		float diff = max(dot(w, L), 0.0);
		vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
		float nh = max(dot(w, H), 0.0);
		float spec = pow(nh, 70.0) * 0.95 + pow(nh, 14.0) * 0.12;
		float rim = pow(1.0 - w.z, 2.5);
		vec3 col = albedo * (0.34 + 0.72 * diff) * (1.0 - 0.38 * rim) + vec3(spec);
		col += vec3(0.05, 0.07, 0.09) * rim;           // faint cool bounce from the cloth edge
		float edge = smoothstep(1.0, 0.965, sqrt(r2));
		COLOR = vec4(col, edge * alpha);
	}
}
