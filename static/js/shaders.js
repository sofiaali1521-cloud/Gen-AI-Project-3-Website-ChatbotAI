// static/js/shaders.js
// Custom GLSL shaders for NOVA AI GPU particle morphing, nebula clouds, and starfield.

export const PARTICLE_VERTEX_SHADER = `
  uniform float uMorph;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform float uReducedMotion;
  uniform float uPulse;

  attribute vec3 aPositionTarget;
  attribute vec3 aColorA;
  attribute vec3 aColorB;
  attribute float aSizeA;
  attribute float aSizeB;
  attribute vec3 aRandom;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vMorphGlow;

  mat2 rot2D(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float phase = aRandom.x;
    float stagger = aRandom.y;
    float speed = aRandom.z;

    float t = smoothstep(stagger * 0.34, stagger * 0.34 + 0.66, clamp(uMorph, 0.0, 1.0));
    float arc = sin(t * 3.14159265);

    vec3 morphedPos = mix(position, aPositionTarget, t);

    float swirlAngle = arc * (1.55 - stagger * 0.9) * (1.0 - uReducedMotion * 0.6);
    morphedPos.xz = rot2D(swirlAngle) * morphedPos.xz;
    morphedPos.y += sin(phase + uTime * 0.6 * (1.0 - uReducedMotion) + t * 6.2831) * arc * 0.65;
    morphedPos *= 1.0 + arc * (0.16 + stagger * 0.14);

    float motionFactor = 1.0 - uReducedMotion;
    float radial = length(morphedPos.xz);
    float orbitDrift = (uTime * 0.045 * motionFactor) / (1.0 + radial * 0.25);
    morphedPos.xz = rot2D(orbitDrift) * morphedPos.xz;

    vec2 pointerDelta = morphedPos.xy - uPointer * 6.5;
    float pointerDist = length(pointerDelta);
    float lensForce = smoothstep(3.2, 0.0, pointerDist) * 0.35 * motionFactor;
    morphedPos.xy += normalize(pointerDelta + vec2(0.0001)) * lensForce;

    float wave = sin(radial * 1.4 - uTime * 3.5) * uPulse * 0.14 * motionFactor;
    morphedPos.y += wave;

    vec3 baseColor = mix(aColorA, aColorB, t);
    vec3 ionizationColor = mix(vec3(0.13, 0.83, 0.93), vec3(0.55, 0.36, 0.96), stagger);
    vColor = mix(baseColor, ionizationColor, arc * 0.42);
    vColor += vec3(0.12, 0.25, 0.45) * uPulse * 0.35;

    float twinkle = 0.82 + 0.18 * sin(uTime * speed * motionFactor + phase);
    vAlpha = twinkle * (0.85 + arc * 0.15);
    vMorphGlow = arc;

    vec4 mvPosition = modelViewMatrix * vec4(morphedPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = mix(aSizeA, aSizeB, t) * (1.0 + arc * 0.45);
    float pointSize = size * uPixelRatio * (34.0 / max(1.2, -mvPosition.z));
    gl_PointSize = clamp(pointSize, 1.2, 36.0);
  }
`;

export const PARTICLE_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vMorphGlow;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    float core = exp(-dist * dist * 28.0);
    float halo = pow(max(0.0, 1.0 - dist * 2.0), 2.4) * 0.55;
    float intensity = core + halo;

    vec3 finalColor = vColor + vec3(0.35, 0.45, 0.65) * core * (0.55 + vMorphGlow * 0.35);
    gl_FragColor = vec4(finalColor, intensity * vAlpha);
  }
`;

export const NEBULA_VERTEX_SHADER = `
  uniform float uMorph;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  attribute vec3 aPositionTarget;
  attribute vec3 aColorA;
  attribute vec3 aColorB;
  attribute float aSizeA;
  attribute float aSizeB;
  attribute vec3 aRandom;

  varying vec3 vColor;
  varying float vAlpha;

  mat2 rot2D(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float phase = aRandom.x;
    float stagger = aRandom.y;
    float t = smoothstep(stagger * 0.3, stagger * 0.3 + 0.7, clamp(uMorph, 0.0, 1.0));
    float arc = sin(t * 3.14159265);

    vec3 pos = mix(position, aPositionTarget, t);
    float motionFactor = 1.0 - uReducedMotion;
    pos.xz = rot2D(arc * 1.15 * (1.0 - uReducedMotion * 0.5)) * pos.xz;
    pos.xy += vec2(
      sin(uTime * 0.18 * motionFactor + phase),
      cos(uTime * 0.15 * motionFactor + phase)
    ) * 0.12 * motionFactor;

    vColor = mix(aColorA, aColorB, t);
    vAlpha = 0.055 + arc * 0.035;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = mix(aSizeA, aSizeB, t);
    gl_PointSize = clamp(size * uPixelRatio * (38.0 / max(2.0, -mvPosition.z)), 4.0, 210.0);
  }
`;

export const NEBULA_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;
    float cloud = exp(-dist * dist * 9.0) * (1.0 - smoothstep(0.32, 0.5, dist));
    gl_FragColor = vec4(vColor, cloud * vAlpha);
  }
`;

export const STARFIELD_VERTEX_SHADER = `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float motion = 1.0 - uReducedMotion;
    vAlpha = 0.55 + 0.45 * sin(uTime * 1.1 * motion + aPhase);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (55.0 / max(10.0, -mvPosition.z)), 1.0, 8.0);
  }
`;

export const STARFIELD_FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = exp(-d * d * 24.0);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;
