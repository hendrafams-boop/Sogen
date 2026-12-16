import {FILTER_PRESETS} from '../constants';
import type {AspectRatio} from '../types';

export interface RenderPosterOptions {
  aspectRatio: AspectRatio;
  imageUrl: string;
  filterPreset: string;
  headline: string;
  subline: string;
  cta: string;
  primaryColor: string;
  secondaryColor: string;
  watermarkText: string;
  autoWatermark: boolean;
  darkTemplate?: boolean;
}

const RATIO_DIMENSIONS: Record<AspectRatio, {w: number; h: number}> = {
  '1:1': {w: 1080, h: 1080},
  '4:5': {w: 1080, h: 1350},
  '9:16': {w: 1080, h: 1920},
  '16:9': {w: 1920, h: 1080},
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

export async function exportVisualAsPng(opts: RenderPosterOptions, fileName = 'socialgen-visual.png'): Promise<void> {
  const {w, h} = RATIO_DIMENSIONS[opts.aspectRatio] || RATIO_DIMENSIONS['1:1'];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Base background
  ctx.fillStyle = opts.darkTemplate ? '#0F172A' : '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  const filterDef = FILTER_PRESETS.find((f) => f.id === opts.filterPreset)?.cssFilter || 'none';

  if (opts.imageUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.save();
        ctx.filter = filterDef;
        const imgRatio = img.width / img.height;
        const canvasRatio = w / h;
        let dw = w;
        let dh = h;
        let dx = 0;
        let dy = 0;
        if (imgRatio > canvasRatio) {
          dw = h * imgRatio;
          dx = (w - dw) / 2;
        } else {
          dh = w / imgRatio;
          dy = (h - dh) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = opts.imageUrl;
    });

    // Contrast scrim for text legibility
    const grad = ctx.createLinearGradient(0, h * 0.35, 0, h);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.05)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.55)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Typographic editorial layout
    ctx.fillStyle = opts.primaryColor || '#059669';
    ctx.fillRect(72, 72, 120, 14);
  }

  const textColor = opts.imageUrl || opts.darkTemplate ? '#F8FAFC' : '#0F172A';
  const mutedColor = opts.imageUrl || opts.darkTemplate ? '#CBD5E1' : '#475569';

  // Watermark top-right
  if (opts.autoWatermark && opts.watermarkText) {
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = opts.imageUrl || opts.darkTemplate ? 'rgba(248, 250, 252, 0.82)' : 'rgba(15, 23, 42, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(opts.watermarkText, w - 72, 96);
    ctx.textAlign = 'left';
  }

  // Headline
  const padX = 72;
  const maxTextW = w - padX * 2;
  ctx.font = `700 ${w > 1200 ? 64 : 58}px "Bricolage Grotesque", sans-serif`;
  ctx.fillStyle = textColor;
  const lines = wrapLines(ctx, opts.headline || 'SocialGen Pro', maxTextW);
  const startY = opts.imageUrl ? h - 280 - lines.length * 68 : h * 0.38;

  lines.forEach((line, idx) => {
    ctx.fillText(line, padX, startY + idx * 72);
  });

  // Subline
  if (opts.subline) {
    ctx.font = '500 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = mutedColor;
    const subLines = wrapLines(ctx, opts.subline, maxTextW).slice(0, 2);
    const subY = startY + lines.length * 72 + 24;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, padX, subY + idx * 42);
    });
  }

  // CTA block
  if (opts.cta) {
    const btnY = h - 132;
    ctx.fillStyle = opts.primaryColor || '#059669';
    ctx.fillRect(padX, btnY, Math.min(maxTextW, ctx.measureText(opts.cta).width + 88), 64);
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(opts.cta.slice(0, 42), padX + 28, btnY + 42);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}
