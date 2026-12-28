import * as THREE from 'three';
import { GameLevelMeta } from '../../shared/types';

export function createGroundTexture(theme: GameLevelMeta['theme'], maxAniso = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (theme === 'hardware') {
    ctx.fillStyle = '#1E3A5F';
    ctx.fillRect(0, 0, size, size);
    // Subtle PCB micro-grid
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    // Golden circuit traces
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 4;
    const traces = [
      [0, 64, 160, 64, 224, 128, 512, 128],
      [64, 0, 64, 192, 128, 256, 128, 512],
      [384, 0, 384, 224, 320, 288, 512, 288],
      [0, 384, 256, 384, 320, 448, 512, 448],
    ];
    for (const pts of traces) {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke();
    }
    // Solder pads
    ctx.fillStyle = '#FCD34D';
    for (const [x, y] of [
      [160, 64],
      [224, 128],
      [64, 192],
      [128, 256],
      [384, 224],
      [256, 384],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'network') {
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(13, 148, 136, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    for (let x = 32; x < size; x += 64) {
      for (let y = 32; y < size; y += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme === 'algorithm') {
    ctx.fillStyle = '#EEF2FF';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    // Subtle bracket tiles
    ctx.fillStyle = 'rgba(79, 70, 229, 0.08)';
    ctx.fillRect(16, 16, 192, 96);
    ctx.fillRect(288, 288, 192, 96);
  } else if (theme === 'data') {
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(5, 150, 105, 0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    for (let i = 0; i < size; i += 128) {
      ctx.fillRect(i + 4, i + 4, 120, 56);
    }
  } else {
    // Kampus Logika — crisp sunlit sandstone/slate courtyard tile
    ctx.fillStyle = '#E8EEF5';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 64) {
      for (let y = 0; y < size; y += 64) {
        const alt = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = alt ? '#F1F5F9' : '#E2EAF2';
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = maxAniso;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNameSprite(name: string, subLabel?: string, accentHex = '#0284C7'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded dark translucent plaque
  const padX = 16;
  const w = canvas.width - padX * 2;
  const h = subLabel ? 64 : 46;
  const y = (canvas.height - h) / 2;
  const r = 14;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(padX, y, w, h, r);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(padX, y, w, h, r);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const safeName = name.length > 18 ? `${name.slice(0, 17)}…` : name;
  ctx.fillText(safeName, canvas.width / 2, subLabel ? y + 23 : y + h / 2);

  if (subLabel) {
    ctx.fillStyle = '#BAE6FD';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subLabel.slice(0, 22), canvas.width / 2, y + 46);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.62, 1);
  return sprite;
}

export function createSkyGradientTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, horizonHex);
  grad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBadgeSprite(label: string, bgHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(14, 10, 228, 44, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  sprite.scale.set(1.9, 0.48, 1);
  return sprite;
}
