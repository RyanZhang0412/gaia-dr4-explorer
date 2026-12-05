export const STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDr4Mix;       // 0.0 = DR3, 1.0 = DR4 (resting state)
  uniform float uWaveRadius;   // expanding/collapsing wavefront radius in scene units
  uniform float uWaveDir;      // +1.0 = DR3->DR4 expand, -1.0 = DR4->DR3 collapse, 0.0 = idle
  uniform float uWaveStrength; // 0.0 at rest, peaks to 1.0 mid-wave
  uniform float uLayerMode;    // 0 = all, 1 = variable, 2 = nss, 3 = rv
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
    if (t < 0.3) {
      float k = (t + 0.5) / 0.8;
      return mix(vec3(0.76, 0.86, 1.0), vec3(0.96, 0.98, 1.0), k);
    } else if (t < 1.1) {
      float k = (t - 0.3) / 0.8;
      return mix(vec3(0.96, 0.98, 1.0), vec3(1.0, 0.95, 0.87), k);
    } else if (t < 2.2) {
      float k = (t - 1.1) / 1.1;
      return mix(vec3(1.0, 0.95, 0.87), vec3(1.0, 0.81, 0.64), k);
    } else {
      float k = (t - 2.2) / 1.6;
      return mix(vec3(1.0, 0.81, 0.64), vec3(0.95, 0.66, 0.52), k);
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

    // Radial wavefront distance from Sun (origin)
    float rDist = length(position);
    float localMix = uDr4Mix;
    float waveFlare = 0.0;

    if (abs(uWaveDir) > 0.5) {
      // Smooth spatial reveal right behind the expanding (or retreating) shockwave
      // Keep edge0 < edge1 strictly for 100% GLSL ES spec compliance across all GPUs
      localMix = 1.0 - smoothstep(uWaveRadius - 11.0, uWaveRadius + 11.0, rDist);
      float dWave = (rDist - uWaveRadius) / 10.5;
      waveFlare = exp(-(dWave * dWave)) * uWaveStrength;
    }

    vec3 baseCol = bpRpToRgb(aBpRp);
    float baseSize = clamp(2.0 - (aMag - 6.0) * 0.105, 0.68, 2.45);

    float visibility = mix(inDr3, 1.0, localMix);
    float alpha = mix(0.24, 0.86, clamp((14.8 - aMag) / 9.8, 0.0, 1.0)) * visibility;
    float size = baseSize;
    float highlight = 0.0;

    // Determine whether this specific star is newly unlocked in DR4 for the active layer
    float isNewlyAdded = 1.0 - inDr3;

    if (uLayerMode > 0.5 && uLayerMode < 1.5) {
      // VARIABLE STARS LAYER (10.5M DR3 -> 290M DR4)
      float dr4Var = max(isVar, isPoss * 0.35);
      isNewlyAdded = max(0.0, dr4Var - inDr3Var);
      float activeVar = mix(inDr3Var, dr4Var, localMix);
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
      // NON-SINGLE STARS LAYER (0.8M DR3 -> 28M DR4)
      isNewlyAdded = max(0.0, isNss - inDr3Nss);
      float activeNss = mix(inDr3Nss, isNss, localMix);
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
      // RVS RADIAL VELOCITY LAYER (33M DR3 -> 312M DR4)
      isNewlyAdded = max(0.0, hasRv - inDr3Rv);
      float activeRv = mix(inDr3Rv, hasRv, localMix);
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

    // Apply dramatic optical ignition burst as the shockwave sweeps through the star
    vec3 displacedPos = position;
    if (waveFlare > 0.005) {
      float expandBoost = uWaveDir > 0.0 ? 1.0 : 0.45;
      float ignition = waveFlare * mix(0.42, 2.35, isNewlyAdded) * expandBoost;
      size *= 1.0 + ignition;
      baseCol = mix(baseCol, vec3(1.0, 0.99, 0.97), clamp(waveFlare * mix(0.45, 0.95, isNewlyAdded), 0.0, 1.0));
      alpha = clamp(alpha + waveFlare * mix(0.24, 0.82, isNewlyAdded) * expandBoost, 0.0, 1.0);
      highlight = max(highlight, waveFlare * mix(0.5, 1.2, isNewlyAdded));

      // Subtle physical radial ripple as the spacetime wavefront passes
      if (rDist > 0.01) {
        displacedPos += (position / rDist) * (waveFlare * uWaveDir * 1.65);
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(displacedPos, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pointSize = size * uPixelRatio * (185.0 / dist);
    gl_PointSize = clamp(pointSize, 1.05, 28.0) * step(0.015, alpha * uGalaxyAlpha);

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
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.75) * (0.42 + 0.28 * vHighlight);
    float intensity = clamp(core + halo, 0.0, 1.25);

    vec3 finalCol = mix(vColor, vec3(1.0), core * 0.68);
    gl_FragColor = vec4(finalCol, intensity * vAlpha);
  }
`;

export const ASTEROID_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDr4Mix;
  uniform float uWaveRadius;
  uniform float uWaveDir;
  uniform float uWaveStrength;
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

    // True 3D inclined orbital plane from real Gaia DR4 state vector (r0, v0):
    float r0 = max(length(position), 0.25);
    vec3 hVec = cross(position, aVel);
    float hLen = length(hVec);
    vec3 hHat = hLen > 1e-7 ? (hVec / hLen) : vec3(0.0, 1.0, 0.0);

    // Kepler's 3rd law angular speed using semi-major axis a = 1 / (2/r - v^2/mu)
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

    // Radial wavefront reveal in Solar System coordinates
    float localMix = uDr4Mix;
    float waveFlare = 0.0;
    if (abs(uWaveDir) > 0.5) {
      localMix = 1.0 - smoothstep(uWaveRadius - 6.5, uWaveRadius + 6.5, visualR);
      float dWave = (visualR - uWaveRadius) / 6.0;
      waveFlare = exp(-(dWave * dWave)) * uWaveStrength;
    }

    float visibility = mix(inDr3, 1.0, localMix);
    float isNewlyAdded = 1.0 - inDr3;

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

    float alpha = (0.48 + clamp(aObs / 650.0, 0.0, 0.42)) * visibility;

    if (waveFlare > 0.005) {
      float expandBoost = uWaveDir > 0.0 ? 1.0 : 0.45;
      size *= 1.0 + waveFlare * mix(0.45, 2.2, isNewlyAdded) * expandBoost;
      col = mix(col, vec3(1.0), clamp(waveFlare * mix(0.45, 0.95, isNewlyAdded), 0.0, 1.0));
      alpha = clamp(alpha + waveFlare * mix(0.25, 0.75, isNewlyAdded) * expandBoost, 0.0, 1.0);
    }

    vec4 mvPosition = modelViewMatrix * vec4(scaledPos, 1.0);
    float dist = max(-mvPosition.z, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float finalAlpha = alpha * uSolarAlpha;
    gl_PointSize = clamp(size * uPixelRatio * (145.0 / dist), 1.15, 16.0) * step(0.02, finalAlpha);

    vColor = col;
    vAlpha = finalAlpha;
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

/** Equatorial optical shockwave plane — crisp Moonshot-style luminous wavefront with subtle dispersion */
export const SHOCKWAVE_DISK_VERTEX = /* glsl */ `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SHOCKWAVE_DISK_FRAGMENT = /* glsl */ `
  uniform float uRadius;
  uniform float uStrength;
  uniform float uDir;

  varying vec2 vLocalPos;

  void main() {
    if (uStrength <= 0.005) discard;
    float r = length(vLocalPos);
    float delta = r - uRadius;

    // Razor-sharp optical white leading crest + feathery trailing wake
    float crest = exp(-(delta * delta) / 3.2);
    float wake = uDir > 0.0
      ? smoothstep(-26.0, 0.0, delta) * step(delta, 1.5) * 0.24
      : (1.0 - smoothstep(0.0, 22.0, delta)) * step(-1.5, delta) * 0.18;

    // Ultra-subtle optical chromatic dispersion at the leading & trailing edges (avoid pow(neg, 2.0))
    float dOut = (delta - 1.3) / 2.2;
    float dIn = (delta + 1.3) / 2.4;
    float outerDisp = exp(-(dOut * dOut)) * 0.28;
    float innerDisp = exp(-(dIn * dIn)) * 0.22;

    vec3 col = vec3(1.0) * (crest + wake)
             + vec3(0.68, 0.84, 1.0) * outerDisp
             + vec3(1.0, 0.92, 0.82) * innerDisp;

    float alpha = clamp((crest * 0.72 + wake + outerDisp * 0.4 + innerDisp * 0.3), 0.0, 0.9) * uStrength;
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/** 3D Fresnel spherical optical shell — visible from any edge-on or oblique angle */
export const SHOCKWAVE_SPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const SHOCKWAVE_SPHERE_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    if (uStrength <= 0.005) discard;
    float ndotv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
    float rim = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 3.4);
    float alpha = rim * 0.42 * uStrength;
    if (alpha <= 0.003) discard;
    vec3 col = mix(vec3(0.84, 0.91, 1.0), vec3(1.0), rim);
    gl_FragColor = vec4(col, alpha);
  }
`;
