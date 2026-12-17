// SKSL for the band fill. Kept free of SDK imports so it can be compiled
// outside Owlbear: a shader that fails to compile draws nothing and reports
// nothing.

export const MAX_SHADER_BANDS = 4;

/**
 * Tints up to four concentric bands. Each band fades from faint at its inner
 * edge to strong at its outer edge, so the edge of every range reads clearly
 * even where the dashed outline is off screen.
 *
 * `model` is supplied by Owlbear for viewport effects and maps a screen pixel
 * to a position relative to the item, i.e. to the centre of the bands.
 * Edges are radii in scene pixels: edgesA = (innermost edge, band 1 outer,
 * band 2 outer), edgesB = (band 3 outer, band 4 outer). An unused band repeats
 * the previous edge, giving it no width.
 */
export const BAND_FILL_SKSL = `
uniform mat3 model;
uniform vec3 edgesA;
uniform vec2 edgesB;
uniform vec3 color1;
uniform vec3 color2;
uniform vec3 color3;
uniform vec3 color4;
uniform float minStrength;
uniform float maxStrength;

vec4 band(vec3 tint, float inner, float outer, float dist) {
  if (outer <= inner || dist < inner || dist >= outer) {
    return vec4(0.0);
  }
  float strength = mix(minStrength, maxStrength, (dist - inner) / (outer - inner));
  // Premultiplied alpha, as Owlbear requires.
  return vec4(mix(vec3(1.0), tint, strength) * strength, strength);
}

half4 main(float2 coord) {
  float dist = length((model * vec3(coord, 1.0)).xy);
  vec4 result = band(color1, edgesA.x, edgesA.y, dist)
    + band(color2, edgesA.y, edgesA.z, dist)
    + band(color3, edgesA.z, edgesB.x, dist)
    + band(color4, edgesB.x, edgesB.y, dist);
  return half4(result);
}
`;

/** Multiplies the whole view slightly darker so the tints stand out. */
export const DIM_SKSL = `
half4 main(float2 coord) {
  return half4(0.85, 0.85, 0.85, 1.0);
}
`;
