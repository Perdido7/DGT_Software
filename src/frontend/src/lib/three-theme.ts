import * as THREE from 'three';

// Hex versions of the CSS tokens: three.js cannot read oklch().
export const palettes = {
  dark: {
    request: '#4fd6ee', event: '#a58bf5', data: '#6fa3f7', failure: '#ff7e6b',
    grid: '#26324a', platform: '#1a2338', block: '#33425f', off: '#231f2b', edge: '#7389b0', text: '#c9d5ea', dim: '#8796b3', label: '#8fa3c6',
    ambient: 1.5, key: 2.4, fill: 0.7, metalness: 0.25,
  },
  light: {
    request: '#0a7391', event: '#6b3fc9', data: '#2360c0', failure: '#c8372a',
    grid: '#cbd3df', platform: '#dfe5ee', block: '#f7f9fc', off: '#e6d6d5', edge: '#7a8aa6', text: '#24324c', dim: '#76849c', label: '#52627f',
    ambient: 2.3, key: 1.9, fill: 0.25, metalness: 0,
  },
} as const;
export type Palette = (typeof palettes)[keyof typeof palettes];

/** Text drawn on a canvas in the site's own font: no font files for WebGL and no external requests. */
export function labelTexture(text: string, color: string, weight = 600) {
  const scale = 3;
  const size = 26 * scale;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const font = `${weight} ${size}px "Archivo Variable", Arial, sans-serif`;
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 8 * scale;
  canvas.height = Math.ceil(size * 1.35);
  context.font = font;
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const height = 0.44;
  return { texture, height, width: (height * canvas.width) / canvas.height };
}
