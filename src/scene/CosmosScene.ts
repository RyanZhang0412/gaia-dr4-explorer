import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  FeaturedStar,
  LayerMode,
  ReleaseVersion,
  SelectedStar,
  ViewMode,
} from '../data/dr4Stats';
import {
  ASTEROID_FRAGMENT_SHADER,
  ASTEROID_VERTEX_SHADER,
  SHOCKWAVE_DISK_FRAGMENT,
  SHOCKWAVE_DISK_VERTEX,
  SHOCKWAVE_SPHERE_FRAGMENT,
  SHOCKWAVE_SPHERE_VERTEX,
  STAR_FRAGMENT_SHADER,
  STAR_VERTEX_SHADER,
} from './shaders';

const PC_TO_LY = 3.261563777;

export function pcToSceneRadius(distPc: number): number {
  return 26.0 * Math.log(1.0 + distPc / 18.0);
}

export function auToSceneRadius(au: number): number {
  return au < 6.0 ? au * 9.5 : 57.0 + Math.log(1.0 + (au - 6.0) * 0.4) * 18.0;
}

export function pcCoordsToScene(xPc: number, yPc: number, zPc: number): THREE.Vector3 {
  const distPc = Math.sqrt(xPc * xPc + yPc * yPc + zPc * zPc);
  if (distPc < 1e-6) return new THREE.Vector3(0, 0, 0);
  const rVis = pcToSceneRadius(distPc);
  const s = rVis / distPc;
  return new THREE.Vector3(xPc * s, yPc * s, zPc * s);
}

interface CameraTween {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  duration: number;
}

interface ReleaseWave {
  startTime: number;
  duration: number;
  dir: 1 | -1; // +1 = DR3->DR4 expand, -1 = DR4->DR3 collapse
  maxRadius: number;
  dollyFactor: number;
  baseCamOffset: THREE.Vector3;
  baseTarget: THREE.Vector3;
  userInterrupted: boolean;
}

export class CosmosScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private galaxyGroup = new THREE.Group();
  private solarGroup = new THREE.Group();
  private gridGroup = new THREE.Group();

  private starMaterial: THREE.ShaderMaterial | null = null;
  private asteroidMaterial: THREE.ShaderMaterial | null = null;
  private shockwaveDiskMat: THREE.ShaderMaterial;
  private shockwaveSphereMat: THREE.ShaderMaterial;
  private shockwaveDiskMesh: THREE.Mesh;
  private shockwaveSphereMesh: THREE.Mesh;
  private reticleMesh: THREE.Mesh;

  private starRaw: Float32Array | null = null;
  private starVisPos: Float32Array | null = null;
  private starCount = 0;
  private featuredByIndex = new Map<number, FeaturedStar>();

  private currentRelease: ReleaseVersion = 'dr4';
  private targetDr4Mix = 1.0;
  private currentDr4Mix = 1.0;
  private releaseWave: ReleaseWave | null = null;
  private baseFov = 48;
  private targetView: ViewMode = 'galaxy';
  private galaxyAlpha = 1.0;
  private solarAlpha = 0.0;
  private layerMode: LayerMode = 'all';

  private cameraTween: CameraTween | null = null;
  private rafId = 0;
  private clock = new THREE.Clock();
  private isDisposed = false;

  private pointerDownPos = { x: 0, y: 0 };
  private onStarSelect: (star: SelectedStar | null) => void;

  constructor(
    container: HTMLElement,
    onStarSelect: (star: SelectedStar | null) => void,
  ) {
    this.container = container;
    this.onStarSelect = onStarSelect;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 2200);
    this.camera.position.set(16, 42, 126);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 460;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.25;

    this.scene.add(this.galaxyGroup);
    this.scene.add(this.solarGroup);
    this.galaxyGroup.add(this.gridGroup);

    this.buildGalacticGuides();
    this.buildSolarGuides();

    // Sleek achromatic optical targeting reticle around selected star
    const reticleGeo = new THREE.RingGeometry(0.92, 1.0, 64);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    this.reticleMesh = new THREE.Mesh(reticleGeo, reticleMat);
    this.reticleMesh.visible = false;
    this.reticleMesh.renderOrder = 20;
    this.galaxyGroup.add(this.reticleMesh);

    // 3D Optical Shockwave (equatorial luminous wavefront + fresnel spherical shell)
    const diskGeo = new THREE.PlaneGeometry(380, 380);
    this.shockwaveDiskMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_DISK_VERTEX,
      fragmentShader: SHOCKWAVE_DISK_FRAGMENT,
      uniforms: {
        uRadius: { value: 0 },
        uStrength: { value: 0 },
        uDir: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.shockwaveDiskMesh = new THREE.Mesh(diskGeo, this.shockwaveDiskMat);
    this.shockwaveDiskMesh.rotation.x = -Math.PI / 2;
    this.shockwaveDiskMesh.visible = false;
    this.shockwaveDiskMesh.renderOrder = 15;
    this.scene.add(this.shockwaveDiskMesh);

    const sphereGeo = new THREE.SphereGeometry(1, 48, 32);
    this.shockwaveSphereMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_SPHERE_VERTEX,
      fragmentShader: SHOCKWAVE_SPHERE_FRAGMENT,
      uniforms: {
        uStrength: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
    });
    this.shockwaveSphereMesh = new THREE.Mesh(sphereGeo, this.shockwaveSphereMat);
    this.shockwaveSphereMesh.visible = false;
    this.shockwaveSphereMesh.renderOrder = 14;
    this.scene.add(this.shockwaveSphereMesh);

    this.bindEvents();
    this.animate();
  }

  private createCircleLine(radius: number, color: number, opacity: number): THREE.LineLoop {
    const segments = 128;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    return new THREE.LineLoop(geo, mat);
  }

  private buildGalacticGuides(): void {
    // Ultra-delicate monochrome optical distance rings
    const ringSpec = [
      { ly: 50, color: 0xffffff, opacity: 0.11 },
      { ly: 250, color: 0xffffff, opacity: 0.085 },
      { ly: 1000, color: 0xffffff, opacity: 0.065 },
      { ly: 5000, color: 0xffffff, opacity: 0.045 },
    ];
    for (const r of ringSpec) {
      const pc = r.ly / PC_TO_LY;
      this.gridGroup.add(this.createCircleLine(pcToSceneRadius(pc), r.color, r.opacity));
    }

    const maxR = pcToSceneRadius(5000 / PC_TO_LY);
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-maxR, 0, 0),
      new THREE.Vector3(maxR, 0, 0),
      new THREE.Vector3(0, 0, -maxR),
      new THREE.Vector3(0, 0, maxR),
    ]);
    const axisMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
    });
    this.gridGroup.add(new THREE.LineSegments(axisGeo, axisMat));

    // Minimal optical Sun origin pinpoint
    const sunGeo = new THREE.SphereGeometry(0.32, 16, 16);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const sunDot = new THREE.Mesh(sunGeo, sunMat);
    this.gridGroup.add(sunDot);
  }

  private buildSolarGuides(): void {
    // Moonshot-inspired solar coronagraph eclipse motif: dark occulted disc + luminous white corona ring
    const occGeo = new THREE.SphereGeometry(1.15, 28, 28);
    const occMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
    this.solarGroup.add(new THREE.Mesh(occGeo, occMat));

    const coronaGeo = new THREE.SphereGeometry(1.42, 28, 28);
    const coronaMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.solarGroup.add(new THREE.Mesh(coronaGeo, coronaMat));

    const haloGeo = new THREE.SphereGeometry(2.65, 24, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xd4d4d8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.solarGroup.add(new THREE.Mesh(haloGeo, haloMat));

    // Hairline monochrome planet orbits with subtle cobalt-white Earth ring (1 AU)
    const planets = [
      { au: 0.39, color: 0xffffff, opacity: 0.1 },  // Mercury
      { au: 0.72, color: 0xffffff, opacity: 0.12 }, // Venus
      { au: 1.0, color: 0x60a5fa, opacity: 0.42 },  // Earth (single quiet cobalt accent)
      { au: 1.52, color: 0xffffff, opacity: 0.16 }, // Mars
      { au: 5.2, color: 0xffffff, opacity: 0.18 },  // Jupiter
      { au: 9.54, color: 0xffffff, opacity: 0.1 },  // Saturn
    ];
    for (const p of planets) {
      this.solarGroup.add(this.createCircleLine(auToSceneRadius(p.au), p.color, p.opacity));
    }

    this.solarGroup.visible = false;
  }

  public loadStars(buffer: ArrayBuffer, featured: FeaturedStar[]): void {
    const raw = new Float32Array(buffer);
    const count = Math.floor(raw.length / 8);
    this.starRaw = raw;
    this.starCount = count;

    this.featuredByIndex.clear();
    for (const f of featured) {
      this.featuredByIndex.set(f.index, f);
    }

    const positions = new Float32Array(count * 3);
    const mags = new Float32Array(count);
    const bpRps = new Float32Array(count);
    const flags = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const off = i * 8;
      const xPc = raw[off];
      const yPc = raw[off + 1];
      const zPc = raw[off + 2];
      const distPc = Math.sqrt(xPc * xPc + yPc * yPc + zPc * zPc);
      const rVis = pcToSceneRadius(distPc);
      const scale = distPc > 1e-6 ? rVis / distPc : 0;

      positions[i * 3] = xPc * scale;
      positions[i * 3 + 1] = yPc * scale;
      positions[i * 3 + 2] = zPc * scale;

      mags[i] = raw[off + 3];
      bpRps[i] = raw[off + 4];
      flags[i] = raw[off + 5];
      phases[i] = ((i * 2654435761) >>> 0) / 4294967296;
    }

    this.starVisPos = positions;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aMag', new THREE.BufferAttribute(mags, 1));
    geo.setAttribute('aBpRp', new THREE.BufferAttribute(bpRps, 1));
    geo.setAttribute('aFlags', new THREE.BufferAttribute(flags, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uDr4Mix: { value: this.currentDr4Mix },
        uWaveRadius: { value: 0 },
        uWaveDir: { value: 0 },
        uWaveStrength: { value: 0 },
        uLayerMode: { value: this.layerToFloat(this.layerMode) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uGalaxyAlpha: { value: this.galaxyAlpha },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starMaterial = mat;
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.galaxyGroup.add(points);
  }

  public loadAsteroids(buffer: ArrayBuffer): void {
    const raw = new Float32Array(buffer);
    const count = Math.floor(raw.length / 8);

    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    const obs = new Float32Array(count);
    const flags = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const off = i * 8;
      positions[i * 3] = raw[off];
      positions[i * 3 + 1] = raw[off + 1];
      positions[i * 3 + 2] = raw[off + 2];
      vels[i * 3] = raw[off + 3];
      vels[i * 3 + 1] = raw[off + 4];
      vels[i * 3 + 2] = raw[off + 5];
      obs[i] = raw[off + 6];
      flags[i] = raw[off + 7];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aVel', new THREE.BufferAttribute(vels, 3));
    geo.setAttribute('aObs', new THREE.BufferAttribute(obs, 1));
    geo.setAttribute('aFlags', new THREE.BufferAttribute(flags, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: ASTEROID_VERTEX_SHADER,
      fragmentShader: ASTEROID_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uDr4Mix: { value: this.currentDr4Mix },
        uWaveRadius: { value: 0 },
        uWaveDir: { value: 0 },
        uWaveStrength: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uSolarAlpha: { value: this.solarAlpha },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.asteroidMaterial = mat;
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.solarGroup.add(points);
  }

  private layerToFloat(mode: LayerMode): number {
    switch (mode) {
      case 'variable':
        return 1.0;
      case 'nss':
        return 2.0;
      case 'rv':
        return 3.0;
      default:
        return 0.0;
    }
  }

  public setRelease(release: ReleaseVersion): void {
    if (this.currentRelease === release) return;
    this.currentRelease = release;
    this.targetDr4Mix = release === 'dr4' ? 1.0 : 0.0;

    const isExpanding = release === 'dr4';
    const maxRadius = this.targetView === 'solar' ? 96.0 : 178.0;

    this.releaseWave = {
      startTime: this.clock.getElapsedTime(),
      duration: isExpanding ? 1.32 : 0.86,
      dir: isExpanding ? 1 : -1,
      maxRadius,
      dollyFactor: isExpanding ? 1.065 : 0.96,
      baseCamOffset: this.camera.position.clone().sub(this.controls.target),
      baseTarget: this.controls.target.clone(),
      userInterrupted: false,
    };
  }

  public setLayerMode(mode: LayerMode): void {
    this.layerMode = mode;
    if (this.starMaterial) {
      this.starMaterial.uniforms.uLayerMode.value = this.layerToFloat(mode);
    }
  }

  public setViewMode(mode: ViewMode): void {
    if (this.targetView === mode) return;
    this.targetView = mode;
    if (mode === 'solar') {
      this.reticleMesh.visible = false;
      this.startCameraTween(new THREE.Vector3(10, 52, 74), new THREE.Vector3(0, 0, 0), 1.15);
    } else {
      this.startCameraTween(new THREE.Vector3(16, 42, 126), new THREE.Vector3(0, 0, 0), 1.15);
    }
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public setShowGrid(show: boolean): void {
    this.gridGroup.visible = show;
  }

  public resetCamera(): void {
    this.reticleMesh.visible = false;
    if (this.targetView === 'solar') {
      this.startCameraTween(new THREE.Vector3(10, 52, 74), new THREE.Vector3(0, 0, 0), 0.9);
    } else {
      this.startCameraTween(new THREE.Vector3(16, 42, 126), new THREE.Vector3(0, 0, 0), 0.9);
    }
  }

  public clearSelection(): void {
    this.reticleMesh.visible = false;
  }

  public flyToStar(index: number): SelectedStar | null {
    if (!this.starRaw || !this.starVisPos || index < 0 || index >= this.starCount) {
      return null;
    }
    if (this.targetView !== 'galaxy') {
      this.targetView = 'galaxy';
    }

    const star = this.buildSelectedStar(index);
    const px = this.starVisPos[index * 3];
    const py = this.starVisPos[index * 3 + 1];
    const pz = this.starVisPos[index * 3 + 2];
    const starPos = new THREE.Vector3(px, py, pz);

    this.reticleMesh.position.copy(starPos);
    this.reticleMesh.visible = true;

    // Position camera nicely offset from the star
    const dir = starPos.lengthSq() > 1 ? starPos.clone().normalize() : new THREE.Vector3(0, 0.3, 1).normalize();
    const offset = dir.multiplyScalar(18).add(new THREE.Vector3(6, 7, 10));
    const camEnd = starPos.clone().add(offset);

    this.controls.autoRotate = false;
    this.startCameraTween(camEnd, starPos, 1.05);
    return star;
  }

  private buildSelectedStar(index: number): SelectedStar {
    const raw = this.starRaw!;
    const off = index * 8;
    const xPc = raw[off];
    const yPc = raw[off + 1];
    const zPc = raw[off + 2];
    const distancePc = Math.sqrt(xPc * xPc + yPc * yPc + zPc * zPc);
    return {
      index,
      xPc,
      yPc,
      zPc,
      distancePc,
      distanceLy: distancePc * PC_TO_LY,
      gMag: raw[off + 3],
      bpRp: raw[off + 4],
      flags: Math.round(raw[off + 5]),
      astroTransits: Math.round(raw[off + 6]),
      photGObs: Math.round(raw[off + 7]),
      featured: this.featuredByIndex.get(index),
    };
  }

  private startCameraTween(endPos: THREE.Vector3, endTarget: THREE.Vector3, duration: number): void {
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      startTime: this.clock.getElapsedTime(),
      duration,
    };
  }

  private pickStarAt(clientX: number, clientY: number): void {
    if (this.targetView !== 'galaxy' || !this.starVisPos || !this.starRaw) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const clickY = clientY - rect.top;
    const halfW = rect.width * 0.5;
    const halfH = rect.height * 0.5;

    const projView = new THREE.Matrix4().multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    const e = projView.elements;

    const hitRadiusPx = 15;
    const maxDistSq = hitRadiusPx * hitRadiusPx;
    let bestIndex = -1;
    let bestScore = Infinity;

    const pos = this.starVisPos;
    const raw = this.starRaw;
    const dr4Mode = this.targetDr4Mix > 0.5;
    const layer = this.layerMode;

    for (let i = 0; i < this.starCount; i++) {
      const flags = Math.round(raw[i * 8 + 5]);
      // Skip stars hidden in DR3 mode
      if (!dr4Mode && (flags & 32) === 0) continue;

      const x = pos[i * 3];
      const y = pos[i * 3 + 1];
      const z = pos[i * 3 + 2];

      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (w <= 0.1) continue;

      const ndcX = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w;
      const ndcY = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
      if (ndcX < -1.05 || ndcX > 1.05 || ndcY < -1.05 || ndcY > 1.05) continue;

      const sx = (ndcX + 1.0) * halfW;
      const sy = (1.0 - ndcY) * halfH;
      const dx = sx - clickX;
      const dy = sy - clickY;
      const d2 = dx * dx + dy * dy;
      if (d2 > maxDistSq) continue;

      // Prefer stars highlighted in the active layer & brighter/closer stars
      let weight = 1.0;
      if (layer === 'variable' && (flags & 1) !== 0) weight *= 0.35;
      if (layer === 'nss' && (flags & 4) !== 0) weight *= 0.3;
      if (layer === 'rv' && (flags & 8) !== 0) weight *= 0.45;
      if (this.featuredByIndex.has(i)) weight *= 0.45;

      const mag = raw[i * 8 + 3];
      const score = (d2 + Math.max(0, mag - 5) * 2.5) * weight;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    if (bestIndex >= 0) {
      const selected = this.buildSelectedStar(bestIndex);
      this.reticleMesh.position.set(
        pos[bestIndex * 3],
        pos[bestIndex * 3 + 1],
        pos[bestIndex * 3 + 2],
      );
      this.reticleMesh.visible = true;
      this.onStarSelect(selected);
    }
  }

  private handleResize = (): void => {
    if (this.isDisposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const pr = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pr);
    if (this.starMaterial) this.starMaterial.uniforms.uPixelRatio.value = pr;
    if (this.asteroidMaterial) this.asteroidMaterial.uniforms.uPixelRatio.value = pr;
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
    this.cameraTween = null;
    if (this.releaseWave) {
      this.releaseWave.userInterrupted = true;
    }
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    const dx = ev.clientX - this.pointerDownPos.x;
    const dy = ev.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy <= 25) {
      this.pickStarAt(ev.clientX, ev.clientY);
    }
  };

  private handleWheel = (): void => {
    this.cameraTween = null;
    if (this.releaseWave) {
      this.releaseWave.userInterrupted = true;
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private animate = (): void => {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const elapsed = this.clock.getElapsedTime();

    // Orchestrated DR3 <-> DR4 3D optical shockwave + camera breath
    let waveRadius = 0.0;
    let waveDir = 0.0;
    let waveStrength = 0.0;

    if (this.releaseWave) {
      const rw = this.releaseWave;
      const rawT = (elapsed - rw.startTime) / rw.duration;
      if (rawT >= 1.0) {
        this.currentDr4Mix = this.targetDr4Mix;
        this.releaseWave = null;
        this.shockwaveDiskMesh.visible = false;
        this.shockwaveSphereMesh.visible = false;
        if (Math.abs(this.camera.fov - this.baseFov) > 0.01) {
          this.camera.fov = this.baseFov;
          this.camera.updateProjectionMatrix();
        }
        this.controls.autoRotateSpeed = 0.25;
      } else {
        const t = Math.max(0.0, rawT);
        // Fast punchy start, majestic ease-out sweep across the cosmos
        const ease = 1.0 - Math.pow(1.0 - t, 2.75);
        const minR = -12.0;
        const maxR = rw.maxRadius;

        waveRadius = rw.dir > 0 ? minR + (maxR - minR) * ease : maxR - (maxR - minR) * ease;
        waveDir = rw.dir;
        // Smooth bell curve intensity — bright ignition sweep, clean dissolve at edge
        waveStrength = Math.sin(Math.PI * t) * (rw.dir > 0 ? 1.0 : 0.72);

        this.shockwaveDiskMesh.visible = waveStrength > 0.01 && waveRadius > 0.5;
        this.shockwaveDiskMat.uniforms.uRadius.value = Math.max(0.5, waveRadius);
        this.shockwaveDiskMat.uniforms.uStrength.value = waveStrength;
        this.shockwaveDiskMat.uniforms.uDir.value = waveDir;

        const sphereR = Math.max(0.8, waveRadius);
        this.shockwaveSphereMesh.visible = waveStrength > 0.01 && waveRadius > 0.8;
        this.shockwaveSphereMesh.scale.setScalar(sphereR);
        this.shockwaveSphereMat.uniforms.uStrength.value = waveStrength;

        // Cinematic optical FOV breath (non-disorienting gravitational expansion sensation)
        const fovDelta = (rw.dir > 0 ? 4.4 : -2.2) * Math.pow(Math.sin(Math.PI * t), 1.15);
        this.camera.fov = this.baseFov + fovDelta;
        this.camera.updateProjectionMatrix();

        // Subtle momentum surge in auto-rotation
        this.controls.autoRotateSpeed = 0.25 + (rw.dir > 0 ? 1.15 : 0.5) * Math.sin(Math.PI * t);

        // Gentle radial camera breath (yields immediately if user interacts or camera tweens)
        if (!rw.userInterrupted && !this.cameraTween) {
          const breath = Math.sin(Math.PI * t);
          const scale = 1.0 + (rw.dollyFactor - 1.0) * breath;
          const curDir = this.camera.position.clone().sub(this.controls.target);
          const baseLen = rw.baseCamOffset.length();
          if (curDir.lengthSq() > 0.001 && baseLen > 1.0) {
            curDir.normalize().multiplyScalar(baseLen * scale);
            this.camera.position.copy(this.controls.target).add(curDir);
          }
        }
      }
    } else {
      this.currentDr4Mix += (this.targetDr4Mix - this.currentDr4Mix) * 0.14;
      this.shockwaveDiskMesh.visible = false;
      this.shockwaveSphereMesh.visible = false;
    }

    // Smooth Galaxy <-> Solar crossfade (snap clean below threshold)
    const wantGalaxy = this.targetView === 'galaxy' ? 1.0 : 0.0;
    const wantSolar = this.targetView === 'solar' ? 1.0 : 0.0;
    this.galaxyAlpha += (wantGalaxy - this.galaxyAlpha) * 0.12;
    this.solarAlpha += (wantSolar - this.solarAlpha) * 0.12;
    if (Math.abs(this.galaxyAlpha - wantGalaxy) < 0.01) this.galaxyAlpha = wantGalaxy;
    if (Math.abs(this.solarAlpha - wantSolar) < 0.01) this.solarAlpha = wantSolar;

    this.galaxyGroup.visible = this.galaxyAlpha > 0.02;
    this.solarGroup.visible = this.solarAlpha > 0.08;

    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = elapsed;
      this.starMaterial.uniforms.uDr4Mix.value = this.currentDr4Mix;
      this.starMaterial.uniforms.uWaveRadius.value = waveRadius;
      this.starMaterial.uniforms.uWaveDir.value = waveDir;
      this.starMaterial.uniforms.uWaveStrength.value = waveStrength;
      this.starMaterial.uniforms.uGalaxyAlpha.value = this.galaxyAlpha;
    }

    if (this.asteroidMaterial) {
      this.asteroidMaterial.uniforms.uTime.value = elapsed;
      this.asteroidMaterial.uniforms.uDr4Mix.value = this.currentDr4Mix;
      this.asteroidMaterial.uniforms.uWaveRadius.value = waveRadius;
      this.asteroidMaterial.uniforms.uWaveDir.value = waveDir;
      this.asteroidMaterial.uniforms.uWaveStrength.value = waveStrength;
      this.asteroidMaterial.uniforms.uSolarAlpha.value = this.solarAlpha;
    }

    // Smooth camera tween
    if (this.cameraTween) {
      const t = Math.min(1, (elapsed - this.cameraTween.startTime) / this.cameraTween.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, ease);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, ease);
      if (t >= 1) {
        this.cameraTween = null;
      }
    }

    // Billboard reticle & scale delicately relative to camera distance
    if (this.reticleMesh.visible) {
      this.reticleMesh.quaternion.copy(this.camera.quaternion);
      const distToCam = this.camera.position.distanceTo(this.reticleMesh.position);
      const s = Math.max(0.28, distToCam * 0.0115) * (1.0 + 0.06 * Math.sin(elapsed * 4.0));
      this.reticleMesh.scale.setScalar(s);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
