import * as THREE from 'three';

// Texturas procedurales generadas en canvas: no se necesitan assets externos.

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rnd(a, b) { return a + Math.random() * (b - a); }

const cache = {};

// Fachada con ventanas. style: 'apartment' | 'house' | 'hospital' | 'military' | 'cabin'
export function facadeTexture(style) {
  if (cache['f_' + style]) return cache['f_' + style];
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  const base = {
    apartment: ['#b9ad98', '#a89c88', '#c4b8a2'],
    house: ['#c9b48e', '#bda782', '#d4c09a'],
    hospital: ['#c8ccc6', '#b8bcb6', '#d0d4ce'],
    military: ['#8a8a72', '#7a7a64', '#949478'],
    cabin: ['#5a4230', '#4e3828', '#634a36'],
    shop: ['#a89480', '#98846e', '#b4a08a'],
  }[style] || ['#aaa', '#999', '#bbb'];
  g.fillStyle = base[0];
  g.fillRect(0, 0, 256, 256);
  // manchas y suciedad
  for (let i = 0; i < 90; i++) {
    g.fillStyle = base[1 + (i % 2)];
    g.globalAlpha = rnd(0.15, 0.5);
    g.fillRect(rnd(0, 256), rnd(0, 256), rnd(4, 60), rnd(4, 40));
  }
  g.globalAlpha = 1;
  if (style === 'cabin') {
    for (let y = 0; y < 256; y += 16) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y, 256, 2);
    }
    g.fillStyle = '#1a1410';
    g.fillRect(90, 90, 60, 50);
    g.fillStyle = 'rgba(255,190,90,0.15)';
    g.fillRect(94, 94, 52, 42);
  } else {
    // ventanas en rejilla (2x2 por tile de textura)
    const cols = 2, rows = 2;
    for (let cx = 0; cx < cols; cx++) {
      for (let ry = 0; ry < rows; ry++) {
        const x = cx * 128 + 34, y = ry * 128 + 36;
        const w = style === 'military' ? 50 : 60, h = style === 'military' ? 26 : 54;
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(x - 6, y + h, w + 12, 6); // alféizar
        const broken = Math.random() < 0.35;
        const dark = Math.random() < 0.5;
        g.fillStyle = dark ? '#151719' : '#2a3036';
        g.fillRect(x, y, w, h);
        if (!broken && !dark) {
          const grd = g.createLinearGradient(x, y, x + w, y + h);
          grd.addColorStop(0, 'rgba(160,190,210,0.45)');
          grd.addColorStop(1, 'rgba(40,50,60,0.2)');
          g.fillStyle = grd;
          g.fillRect(x + 3, y + 3, w - 6, h - 6);
        }
        if (Math.random() < 0.3) { // tablones
          g.fillStyle = '#6a5038';
          g.save();
          g.translate(x + w / 2, y + h / 2);
          g.rotate(rnd(-0.4, 0.4));
          g.fillRect(-w / 2 - 4, -5, w + 8, 10);
          g.restore();
        }
        g.strokeStyle = 'rgba(0,0,0,0.5)';
        g.lineWidth = 3;
        g.strokeRect(x, y, w, h);
        if (style === 'apartment' && Math.random() < 0.4) { // balcón
          g.fillStyle = 'rgba(30,30,30,0.85)';
          g.fillRect(x - 8, y + h - 14, w + 16, 16);
        }
      }
    }
    // pisos
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 0, 256, 4);
    g.fillRect(0, 128, 256, 4);
    if (style === 'hospital') {
      g.fillStyle = 'rgba(120,150,140,0.35)';
      g.fillRect(0, 118, 256, 10);
    }
  }
  // quemaduras
  if (Math.random() < 0.7) {
    const x = rnd(20, 230), y = rnd(20, 230);
    const grd = g.createRadialGradient(x, y, 0, x, y, rnd(20, 50));
    grd.addColorStop(0, 'rgba(10,8,6,0.75)');
    grd.addColorStop(1, 'rgba(10,8,6,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  }
  // goteras verticales
  for (let i = 0; i < 12; i++) {
    g.fillStyle = 'rgba(40,30,20,0.12)';
    g.fillRect(rnd(0, 256), rnd(0, 128), rnd(2, 5), rnd(40, 130));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache['f_' + style] = t;
  return t;
}

export function roofTexture(style) {
  if (cache['r_' + style]) return cache['r_' + style];
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  const base = { cabin: '#3a2a20', military: '#6a6a58', hospital: '#9a9c98' }[style] || '#8e8678';
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${rnd(0.03, 0.12)})`;
    g.fillRect(rnd(0, 128), rnd(0, 128), rnd(4, 30), rnd(4, 30));
  }
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 124);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  cache['r_' + style] = t;
  return t;
}

// Textura de suelo genérica para el plano exterior (mosaico).
export function tileGroundTexture(biome) {
  const key = 'g_' + biome.ground;
  if (cache[key]) return cache[key];
  const c = canvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = biome.ground;
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, biome, 1800);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(30, 30);
  cache[key] = t;
  return t;
}

export function speckle(g, w, h, biome, n) {
  for (let i = 0; i < n; i++) {
    const r = rnd(2, 18);
    g.globalAlpha = rnd(0.03, 0.09);
    g.fillStyle = Math.random() < 0.5 ? biome.groundAlt : (Math.random() < 0.5 ? '#000' : '#fff');
    g.beginPath();
    g.ellipse(rnd(0, w), rnd(0, h), r, r * rnd(0.4, 1), rnd(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

export function softCircleTexture() {
  if (cache.soft) return cache.soft;
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  cache.soft = t;
  return t;
}

export function smokeTexture() {
  if (cache.smoke) return cache.smoke;
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 64 + rnd(-26, 26), y = 64 + rnd(-26, 26), r = rnd(14, 34);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.35)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  cache.smoke = t;
  return t;
}

export function ringTexture() {
  if (cache.ring) return cache.ring;
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  cache.ring = t;
  return t;
}
