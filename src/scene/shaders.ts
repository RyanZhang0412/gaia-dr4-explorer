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

  // Refined optical starlight palette (restrained, photographic blackbody tones)
  vec3 bpRpToRgb(float bpRp) {
    float t = clamp(bpRp, -0.5, 3.8);
    vec3 raw;
    if (t < 0.3) {
      float k = (t + 0.5) / 0.8;
      raw = mix(vec3(0.76, 0.86, 1.0), vec3(0.96, 0.98, 1.0), k);
    } else if (t < 1.1) {
      float k = (t - 0.3) / 0.8;
      raw = mix(vec3(0.96, 0.98, 1.0), vec3(1.0, 0.95, 0.87), k);
    } else if (t < 2.2) {
      float k = (t - 1.1) / 1.1;
      raw = mix(vec3(1.0, 0.95, 0.87), vec3(1.0, 0.81, 0.64), k);
    } else {
      float k = (t - 2.2) / 1.6;
      raw = mix(vec3(1.0, 0.81, 0.64), vec3(0.95, 0.66, 0.52), k);
    }
    return raw;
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
    float baseSize = clamp(2.0 - (aMag - 6.0) * 0.105, 0.68, 2.45);

    float visibility = mix(inDr3, 1.0, uDr4Mix);
    float alpha = mix(0.24, 0.86, clamp((14.8 - aMag) / 9.8, 0.0, 1.0)) * visibility;
    float size = baseSize;
    float highlight = 0.0;

    if (uLayerMode > 0.5 && uLayerMode < 1.5) {
      // VARIABLE STARS LAYER (10.5M DR3 -> 290M DR4) — luminous silver-pearl pulse
      float activeVar = mix(inDr3Var, max(isVar, isPoss * 0.35), uDr4Mix);
      float pulse = 0.55 + 0.45 * sin(uTime * (2.0 + fract(aPhase * 7.13) * 2.4) + aPhase * 6.2831);
      if (activeVar > 0.25) {
        baseCol = mix(vec3(0.94, 0.86, 0.90), vec3(1.0, 1.0, 1.0), pulse);
        size = baseSize * (1.2 + 0.8 * pulse) * activeVar;
        alpha = (0.42 + 0.58 * pulse) * activeVar;
        highlight = 1.0;
      } else {
        baseCol = vec3(0.45, 0.46, 0.50);
        size = baseSize * 0.58;
        alpha = 0.07 * visibility;
      }
    } else if (uLayerMode >= 1.5 && uLayerMode < 2.5) {
      // NON-SINGLE STARS LAYER (0.8M DR3 -> 28M DR4) — warm champagne-white beacons
      float activeNss = mix(inDr3Nss, isNss, uDr4Mix);
      float shimmer = 0.78 + 0.22 * sin(uTime * 2.6 + aPhase * 12.56);
      if (activeNss > 0.5) {
        baseCol = mix(vec3(1.0, 0.89, 0.72), vec3(1.0, 0.99, 0.95), shimmer);
        size = baseSize * (1.65 + 0.35 * shimmer);
        alpha = 0.94;
        highlight = 1.0;
      } else {
        baseCol = vec3(0.42, 0.43, 0.47);
        size = baseSize * 0.55;
        alpha = 0.065 * visibility;
      }
    } else if (uLayerMode >= 2.5) {
      // RVS RADIAL VELOCITY LAYER (33M DR3 -> 312M DR4) — crisp optical cobalt-ice
      float activeRv = mix(inDr3Rv, hasRv, uDr4Mix);
      if (activeRv > 0.5) {
        baseCol = mix(vec3(0.68, 0.84, 1.0), vec3(0.96, 0.98, 1.0), clamp((12.0 - aMag) / 7.0, 0.0, 1.0));
        size = baseSize * 1.32;
        alpha = 0.86;
        highlight = 0.75;
      } else {
        baseCol = vec3(0.40, 0.42, 0.46);
        size = baseSize * 0.52;
        alpha = 0.065 * visibility;
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pointSize = size * uPixelRatio * (185.0 / dist);
    gl_PointSize = clamp(pointSize, 1.05, 22.0) * step(0.015, alpha * uGalaxyAlpha);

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

    // Sharp optical pinpoint + restrained airy diffraction halo
    float core = exp(-d * d * 36.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.75) * (0.42 + 0.22 * vHighlight);
    float intensity = clamp(core + halo, 0.0, 1.15);

    vec3 finalCol = mix(vColor, vec3(1.0), core * 0.68);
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
    float inDr3      = hasBit(aFlags, 4.0);

    float visibility = mix(inDr3, 1.0, uDr4Mix);

    // True 3D inclined orbital plane from real Gaia DR4 state vector (r0, v0):
    // h = r0 x v0 is normal to the true inclined orbital plane (right-handed).
    // Since h_hat is perpendicular to r0, Rodrigues rotation simplifies cleanly to:
    //   r(t) = r0 * cos(theta) + (h_hat x r0) * sin(theta)
    float r0 = max(length(position), 0.25);
    vec3 hVec = cross(position, aVel);
    float hLen = length(hVec);
    vec3 hHat = hLen > 1e-7 ? (hVec / hLen) : vec3(0.0, 1.0, 0.0);

    // Kepler's 3rd law angular speed using semi-major axis a = 1 / (2/r - v^2/mu)
    // Gaussian gravitational constant squared: mu = k^2 = 2.959122e-4 AU^3 / day^2
    float v2 = dot(aVel, aVel);
    float invA = max(2.0 / r0 - v2 / 2.959122e-4, 0.025);
    float semiMajor = clamp(1.0 / invA, 0.35, 45.0);
    float omega = 0.28 / pow(semiMajor, 1.5);
    float theta = uTime * omega;

    vec3 orbPos = position * cos(theta) + cross(hHat, position) * sin(theta);

    // Scale AU smoothly into scene units (1 AU = 9.5 units, logarithmic beyond 6 AU)
    float r3 = length(orbPos);
    float visualR = r3 < 6.0 ? r3 * 9.5 : (57.0 + log(1.0 + (r3 - 6.0) * 0.4) * 18.0);
    vec3 scaledPos = r3 > 0.0001 ? orbPos * (visualR / r3) : orbPos;

    // Restrained optical silver / warm champagne (has DR4 reflectance spectrum) / crisp white
    vec3 col = vec3(0.68, 0.70, 0.76);
    float size = 1.5;
    if (hasSpectra > 0.5) {
      col = vec3(1.0, 0.90, 0.72);
      size = 1.85;
    } else if (inDr3 < 0.5) {
      col = vec3(0.88, 0.90, 0.96);
      size = 1.55;
    }

    vec4 mvPosition = modelViewMatrix * vec4(scaledPos, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float alpha = (0.48 + clamp(aObs / 650.0, 0.0, 0.42)) * visibility * uSolarAlpha;
    gl_PointSize = clamp(size * uPixelRatio * (145.0 / dist), 1.15, 11.0) * step(0.02, alpha);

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
    float glow = pow(max(0.0, 1.0 - d * 2.0), 2.1);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;
