import * as THREE from 'three';

export class Renderer {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 900);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.sunDir = new THREE.Vector3(0.6, 1, 0.35).normalize();
    this.shadowSize = 60;

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  applyBiome(b) {
    this.scene.background = new THREE.Color(b.sky);
    this.scene.fog = new THREE.FogExp2(b.fog, b.fogDensity);
    this.hemi.color.set(b.hemiSky);
    this.hemi.groundColor.set(b.hemiGround);
    this.hemi.intensity = b.hemiI;
    this.sun.color.set(b.sun);
    this.sun.intensity = b.sunI;
    this.sunDir.set(...b.sunAngle).normalize();
    this.renderer.toneMappingExposure = b.night ? 1.15 : 1.0;
  }

  // La sombra sigue al punto de mira de la cámara para mantener resolución.
  updateShadow(target, zoom) {
    const s = Math.min(130, Math.max(35, zoom * 0.95));
    if (Math.abs(s - this.shadowSize) > 4) {
      this.shadowSize = s;
      const c = this.sun.shadow.camera;
      c.left = -s; c.right = s; c.top = s; c.bottom = -s;
      c.near = 1; c.far = 400;
      c.updateProjectionMatrix();
    }
    // ajustar a texel para evitar parpadeo
    const texel = (this.shadowSize * 2) / 2048;
    const tx = Math.round(target.x / texel) * texel;
    const tz = Math.round(target.z / texel) * texel;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + this.sunDir.x * 150, this.sunDir.y * 150, tz + this.sunDir.z * 150);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
