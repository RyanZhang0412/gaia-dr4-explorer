export const STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDr4Mix;     // 0.0 = DR3, 1.0 = DR4
  uniform float uLayerMode;  // 0 = all, 1 = variable, 2 = nss, 3 = rv
  uniform float uPixelRatio;
  uniform float uGalaxyAlpha;

  attribute float aMag;
  attribute float aBpRp;
  attribute float aFlags;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vHighlight;

  vec3 bpRpToRgb(float bpRp) {
    float t = clamp(bpRp, -0.5, 3.8);
    if (t < 0.3) {
      float k = (t + 0.5) / 0.8;
      return mix(vec3(0.58, 0.75, 1.0), vec3(0.92, 0.96, 1.0), k);
    } else if (t < 1.1) {
      float k = (t - 0.3) / 0.8;
      return mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.91, 0.74), k);
    } else if (t < 2.2) {
      float k = (t - 1.1) / 1.1;
      return mix(vec3(1.0, 0.91, 0.74), vec3(1.0, 0.58, 0.29), k);
    } else {
      float k = (t - 2.2) / 1.6;
      return mix(vec3(1.0, 0.58, 0.29), vec3(0.95, 0.34, 0.18), k);
    }
  }

  float hasBit(float flags, float bitVal) {
    return step(0.5, mod(floor(flags / bitVal), 2.0));
  }

  void main() {
    float isVar    = hasBit(aFlags, 1.0);
    float isPoss   = hasBit(aFlags, 2.0);
    float isNss    = hasBit(aFlags, 4.0);
    float hasRv    = hasBit(aFlags, 8.0);
    float inDr3    = hasBit(aFlags, 32.0);
    float inDr3Var = hasBit(aFlags, 64.0);
    float inDr3Nss = hasBit(aFlags, 128.0);
    float inDr3Rv  = hasBit(aFlags, 256.0);

    vec3 baseCol = bpRpToRgb(aBpRp);
    float baseSize = clamp(2.15 - (aMag - 6.0) * 0.115, 0.75, 2.65);

    float visibility = mix(inDr3, 1.0, uDr4Mix);
    float alpha = mix(0.28, 0.88, clamp((15.0 - aMag) / 10.0, 0.0, 1.0)) * visibility;
    float size = baseSize;
    float highlight = 0.0;

    if (uLayerMode > 0.5 && uLayerMode < 1.5) {
      // VARIABLE STARS LAYER (10.5M DR3 -> 290M DR4)
      float activeVar = mix(inDr3Var, max(isVar, isPoss * 0.35), uDr4Mix);
      float pulse = 0.62 + 0.38 * sin(uTime * (2.2 + fract(aPhase * 7.13) * 2.8) + aPhase * 6.2831);
      if (activeVar > 0.25) {
        baseCol = mix(vec3(1.0, 0.38, 0.56), vec3(1.0, 0.78, 0.85), pulse);
        size = baseSize * (1.25 + 0.85 * pulse) * activeVar;
        alpha = (0.45 + 0.55 * pulse) * activeVar;
        highlight = 1.0;
      } else {
        baseCol = mix(baseCol, vec3(0.32, 0.44, 0.62), 0.65);
        size = baseSize * 0.62;
        alpha = 0.10 * visibility;
      }
    } else if (uLayerMode >= 1.5 && uLayerMode < 2.5) {
      // NON-SINGLE STARS LAYER (0.8M DR3 -> 28M DR4)
      float activeNss = mix(inDr3Nss, isNss, uDr4Mix);
      float shimmer = 0.78 + 0.22 * sin(uTime * 3.1 + aPhase * 12.56);
      if (activeNss > 0.5) {
        baseCol = mix(vec3(1.0, 0.75, 0.18), vec3(1.0, 0.94, 0.62), shimmer);
        size = baseSize * (1.75 + 0.45 * shimmer);
        alpha = 0.96;
        highlight = 1.0;
      } else {
        baseCol = mix(baseCol, vec3(0.28, 0.38, 0.55), 0.72);
        size = baseSize * 0.58;
        alpha = 0.08 * visibility;
      }
    } else if (uLayerMode >= 2.5) {
      // RVS RADIAL VELOCITY LAYER (33M DR3 -> 312M DR4)
      float activeRv = mix(inDr3Rv, hasRv, uDr4Mix);
      if (activeRv > 0.5) {
        baseCol = mix(vec3(0.16, 0.88, 0.64), vec3(0.65, 1.0, 0.88), clamp((12.0 - aMag) / 7.0, 0.0, 1.0));
        size = baseSize * 1.38;
        alpha = 0.88;
        highlight = 0.8;
      } else {
        baseCol = mix(baseCol, vec3(0.26, 0.36, 0.52), 0.75);
        size = baseSize * 0.55;
        alpha = 0.08 * visibility;
      }
    } else {
      // ALL SOURCES MODE: subtly breathe newly added DR4 stars during transition
      float isNewInDr4 = 1.0 - inDr3;
      if (isNewInDr4 > 0.5) {
        baseCol = mix(baseCol, vec3(0.55, 0.88, 1.0), 0.18 * uDr4Mix);
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pointSize = size * uPixelRatio * (195.0 / dist);
    gl_PointSize = clamp(pointSize, 1.15, 26.0) * step(0.015, alpha * uGalaxyAlpha);

    vColor = baseCol;
    vAlpha = alpha * uGalaxyAlpha;
    vHighlight = highlight;
  }
`;

export const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vHighlight;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp hot stellar core + smooth airy glow
    float core = exp(-d * d * 28.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.35) * (0.52 + 0.25 * vHighlight);
    float intensity = clamp(core + halo, 0.0, 1.2);

    vec3 finalCol = mix(vColor, vec3(1.0), core * 0.62);
    gl_FragColor = vec4(finalCol, intensity * vAlpha);
  }
`;

export const ASTEROID_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDr4Mix;
  uniform float uPixelRatio;
  uniform float uSolarAlpha;

  attribute vec3 aVel;
  attribute float aFlags;
  attribute float aObs;

  varying vec3 vColor;
  varying float vAlpha;

  float hasBit(float flags, float bitVal) {
    return step(0.5, mod(floor(flags / bitVal), 2.0));
  }

  void main() {
    float hasSpectra = hasBit(aFlags, 1.0);
    float isComet    = hasBit(aFlags, 2.0);
    float inDr3      = hasBit(aFlags, 4.0);

    float visibility = mix(inDr3, 1.0, uDr4Mix);

    // Gentle Keplerian-like angular orbital motion around the Sun (origin)
    float r = max(length(position.xz), 0.35);
    float omega = 0.22 / pow(r, 1.35); // Kepler's 3rd law angular speed
    float angle = uTime * omega;
    float c = cos(angle);
    float s = sin(angle);

    // Rotate position in ecliptic XZ plane
    vec3 orbPos = vec3(
      position.x * c - position.z * s,
      position.y,
      position.x * s + position.z * c
    );

    // Scale AU nicely into scene units (1 AU = 9.5 units, compressed gently beyond 6 AU)
    float r3 = length(orbPos);
    float visualR = r3 < 6.0 ? r3 * 9.5 : (57.0 + log(1.0 + (r3 - 6.0) * 0.4) * 18.0);
    vec3 scaledPos = r3 > 0.0001 ? orbPos * (visualR / r3) : orbPos;

    vec3 col = vec3(0.58, 0.74, 0.92);
    float size = 1.65;
    if (isComet > 0.5) {
      col = vec3(0.45, 0.96, 1.0);
      size = 2.9;
    } else if (hasSpectra > 0.5) {
      col = vec3(0.99, 0.78, 0.34); // Gold = has Gaia DR4 reflectance spectrum
      size = 2.05;
    } else if (inDr3 < 0.5) {
      col = vec3(0.42, 0.72, 1.0); // Newly added in DR4
      size = 1.75;
    }

    vec4 mvPosition = modelViewMatrix * vec4(scaledPos, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float alpha = (0.55 + clamp(aObs / 600.0, 0.0, 0.4)) * visibility * uSolarAlpha;
    gl_PointSize = clamp(size * uPixelRatio * (150.0 / dist), 1.3, 14.0) * step(0.02, alpha);

    vColor = col;
    vAlpha = alpha;
  }
`;

export const ASTEROID_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(max(0.0, 1.0 - d * 2.0), 1.8);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;
