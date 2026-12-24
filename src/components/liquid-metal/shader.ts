/** Rings that can cross one surface at the same time. */
export const RINGS = 4;

/** One triangle that covers the whole viewport. */
export const TRIANGLE = [-1, -1, 3, -1, -1, 3];

export const VERTEX = `#version 300 es
layout(location = 0) in vec2 corner;
void main() {
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/**
 * Liquid steel. The surface is a height map: a rounded edge like the one on a
 * drop of mercury, slow folds, a dent under the pointer and rings from a
 * press. Its slope says which part of the workshop each point reflects.
 *
 * Lengths are CSS pixels with y up; the origin is the middle of the element.
 */
export const FRAGMENT = `#version 300 es
precision highp float;

const int FILL = 0;
const int RIM = 1;
const int TEXT = 2;
const int POOL = 3;

uniform int uKind;
uniform vec2 uOrigin;   // this surface's corner on the sheet, device pixels
uniform float uScale;   // device pixels per CSS pixel
uniform vec2 uCanvas;
uniform vec2 uHalf;
uniform float uRadius;
uniform float uEdge;    // how far the rounding reaches in from the edge
uniform float uFlow;
uniform float uSeed;
uniform vec2 uView;     // where in the window the element is, -1..1
uniform vec3 uPointer;  // x, y, strength
uniform vec4 uRing[${RINGS}]; // x, y, age in seconds, strength
uniform vec2 uTone;     // darkest and lightest the metal gets
uniform sampler2D uField;

out vec4 color;

float rings(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 r = uRing[i];
    if (r.w <= 0.0) continue;
    float front = length(p - r.xy) - r.z * 210.0;
    h += r.w * exp(-r.z * 3.2 - front * front / 420.0) * cos(front * 0.24);
  }
  return h;
}

float pull(vec2 p, float reach) {
  vec2 away = p - uPointer.xy;
  return uPointer.z * exp(-dot(away, away) / (reach * reach));
}

float box(vec2 p) {
  vec2 q = abs(p) - uHalf + uRadius;
  return uRadius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
}

/** Depth inside the element: 0 on its outline, positive within. */
float inside(vec2 p) {
  // The outline is liquid too: it swells towards the pointer.
  return box(p) + pull(p, 34.0) * 1.8 + rings(p) * 0.35;
}

/**
 * Depth for the rounding of a button. Plain distances would meet in its nearly
 * square corners in a crease, like the corners of a picture frame. Here the
 * corner radius changes by so much for every pixel of depth: the squarer the
 * corner, the more it rounds off on the way in, as liquid would have it. At -1,
 * for a pill or a circle, that is the plain distance again.
 *
 * A point lies on the corner arc of exactly one such outline, so its depth is
 * the root of that circle's equation.
 */
float melted(vec2 p) {
  float grow = min((min(uHalf.x, uHalf.y) - uRadius) / uEdge - 1.0, 1.2);
  float k = 1.0 + grow;
  vec2 side = uHalf - abs(p);
  float near = min(side.x, side.y);
  if (max(side.x, side.y) >= uRadius + k * near) return near;
  vec2 v = uRadius - side;
  float a = 2.0 * k * k - grow * grow;
  float b = k * (v.x + v.y) - grow * uRadius;
  float c = dot(v, v) - uRadius * uRadius;
  float s = sqrt(max(b * b - a * c, 0.0));
  // The same root written two ways: each divides by zero where the other is used.
  return b > 0.0 ? -c / (b + s) : (s - b) / a;
}

/** A quarter circle that rises over the first w pixels and stays level after. */
float bead(float d, float w) {
  float x = clamp(d / w, 0.0, 1.0);
  return w * sqrt(x * (2.0 - x));
}

/** Slow folds: waves bent by one another, so no repeat shows. */
float folds(vec2 p) {
  float t = uFlow;
  vec2 q = p + uSeed * 17.0;
  q += vec2(sin(q.y * 1.3 + t * 0.9), cos(q.x * 1.1 - t * 0.7)) * 0.7;
  q += vec2(sin(q.y * 2.1 - t * 0.6), cos(q.x * 1.7 + t * 0.8)) * 0.35;
  return sin(q.x + t * 0.4) * cos(q.y * 0.9 - t * 0.3);
}

float letters(vec2 p) {
  vec2 uv = p / uCanvas + 0.5;
  return texture(uField, vec2(uv.x, 1.0 - uv.y)).r;
}

float rimWidth(vec2 p) { return 1.0 + pull(p, 44.0) * 1.1; }

float surface(vec2 p) {
  if (uKind == RIM) {
    float w = rimWidth(p);
    float d = inside(p);
    return bead(min(d, 2.0 * w - d), w) + folds(p * 0.03) * 3.0;
  }
  if (uKind == POOL) return folds(p * vec2(0.0052, 0.0088)) * 44.0 + folds(p * 0.0125 + 4.0) * 7.0 - pull(p, 74.0) * 26.0 + rings(p * 0.42) * 7.0;
  if (uKind == TEXT) {
    // Strokes are thin: a full bead would leave more edge than letter.
    float x = clamp(letters(p) / uEdge, 0.0, 1.0);
    return uEdge * x * (2.0 - x) * 0.28 + folds(p * 0.03) * 2.6 - pull(p, 30.0) * 4.0 + rings(p) * 1.6;
  }
  return bead(melted(p), uEdge) + folds(p * 0.022) * 4.0 - pull(p, 27.0) * 5.0 + rings(p) * 2.2;
}

/** A row of strip lamps over the workshop: a wide bright one with a soft side and a hard side, a gap, a thin one. */
float lamps(float a, float blur) {
  float x = fract(a);
  float w = 0.012 + blur;
  float c = 1.0;
  c = mix(c, 0.42, smoothstep(0.16, 0.50, x));
  c = mix(c, 0.0, smoothstep(0.50 - w, 0.56 + w, x));
  c = mix(c, 0.95, smoothstep(0.60 - w, 0.63 + w, x));
  c = mix(c, 0.30, smoothstep(0.63, 0.74, x));
  c = mix(c, 1.0, smoothstep(0.80, 0.98, x));
  return c;
}

/**
 * The same hall at night, for the open pool: dark steel, one white lamp, and
 * the forge and the laser glowing at their own ends of it.
 */
vec3 night(float a, float b, float blur) {
  float x = fract(a);
  float w = 0.005 + blur;
  float forge = smoothstep(0.0, 0.8, sin(b * 6.283));
  float laser = smoothstep(0.0, 0.8, sin(b * 6.283 + 2.7));
  float lamp = 0.8 + 0.2 * sin(b * 6.283 + 1.2);
  vec3 c = vec3(0.02);
  c = mix(c, vec3(0.30, 0.30, 0.295) * lamp, smoothstep(0.02, 0.33, x));
  c = mix(c, vec3(1.0) * lamp, smoothstep(0.33 - w, 0.345 + w, x));
  c = mix(c, vec3(0.36, 0.36, 0.37), smoothstep(0.35, 0.50, x));
  c = mix(c, vec3(0.015), smoothstep(0.50 - w, 0.515 + w, x));
  c = mix(c, vec3(0.17, 0.155, 0.145), smoothstep(0.52, 0.655, x));
  c = mix(c, mix(vec3(0.34), vec3(1.0, 0.56, 0.26), forge), smoothstep(0.655 - w, 0.665 + w, x));
  c = mix(c, vec3(0.03), smoothstep(0.67, 0.72 + 0.03 * forge, x));
  c = mix(c, vec3(0.15, 0.165, 0.18), smoothstep(0.74, 0.865, x));
  c = mix(c, mix(vec3(0.42), vec3(0.42, 0.74, 1.0), laser), smoothstep(0.865 - w, 0.875 + w, x));
  c = mix(c, vec3(0.02), smoothstep(0.88, 0.93 + 0.05 * laser, x));
  return c;
}

void main() {
  vec2 p = (gl_FragCoord.xy - uOrigin) / uScale - uCanvas * 0.5;
  float d = 0.0;
  float alpha;
  if (uKind == POOL) {
    alpha = 1.0;
  } else if (uKind == TEXT) {
    vec2 uv = p / uCanvas + 0.5;
    alpha = texture(uField, vec2(uv.x, 1.0 - uv.y)).g;
  } else {
    d = inside(p);
    if (uKind == RIM) d = min(d, 2.0 * rimWidth(p) - d);
    alpha = clamp(d * uScale + 0.5, 0.0, 1.0);
  }

  float e = 0.5;
  float h = surface(p);
  vec3 n = normalize(vec3(h - surface(p + vec2(e, 0.0)), h - surface(p + vec2(0.0, e)), e));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);

  // Which lamp this point sees. They hang close, so moving along counts as well as leaning.
  float period = uKind == POOL ? 360.0 : uKind == TEXT ? 110.0 : 150.0;
  float a = dot(p, vec2(0.94, -0.34)) / period + dot(r.xy, vec2(0.62, -0.5)) * (uKind == POOL ? 0.7 : 0.55) + uFlow * 0.05 + uSeed + dot(uView, vec2(0.1, 0.35));
  float blur = min(fwidth(a) * 0.7, 0.2);
  float split = uKind == POOL ? 0.0035 : 0.010 + 0.02 * (1.0 - n.z);
  if (uKind == POOL) {
    float b = dot(p, vec2(0.34, 0.94)) / 620.0 + dot(r.xy, vec2(0.5, 0.62)) * 0.45 + uSeed * 3.0;
    color = vec4(night(a - split, b, blur).r, night(a, b, blur).g, night(a + split, b, blur).b, 1.0);
    return;
  }
  vec3 c = vec3(lamps(a - split, blur), lamps(a, blur), lamps(a + split, blur));

  float back = 1.0 - n.z;
  // Leaning up it sees the pale ceiling, leaning down the dark floor.
  c = mix(c, vec3(0.5 + 0.5 * r.y), smoothstep(0.25, 0.8, back) * 0.75);
  // The forge glows on the left and the laser on the right, as in the shop's own pictures.
  c += vec3(1.0, 0.42, 0.14) * back * smoothstep(0.2, 0.95, -r.x) * 0.5;
  c += vec3(0.16, 0.50, 1.0) * back * smoothstep(0.2, 0.95, r.x) * 0.5;

  vec2 tone = uTone;
  // Behind a label the metal stays light enough to read on. In something small the label comes closer to the edge.
  if (uKind == FILL) tone.x = mix(0.18, 0.60, smoothstep(1.0, min(uEdge, 0.4 * uHalf.y), melted(p)));
  c = tone.x + (tone.y - tone.x) * clamp(c, 0.0, 1.0);
  // A thin contour, so a bright patch still ends somewhere on a white page.
  if (uKind == FILL) c *= mix(0.5, 1.0, smoothstep(0.0, 1.3, d));
  color = vec4(c * alpha, alpha);
}`;
