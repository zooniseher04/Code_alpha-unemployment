import { CleanedRow } from '../types/unemployment';

export function exportRowsToCsv(rows: CleanedRow[], filename = 'india_unemployment_cleaned.csv'): void {
  const headers = [
    'state',
    'date',
    'freq',
    'unemp_rate',
    'employed',
    'lfpr',
    'area',
    'month',
    'year',
    'period',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        `"${r.state.replace(/"/g, '""')}"`,
        r.date,
        r.freq,
        r.unemp_rate.toFixed(2),
        Math.round(r.employed),
        r.lfpr.toFixed(2),
        r.area,
        r.month,
        r.year,
        `"${r.period}"`,
      ].join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function inlineSvgStyles(svg: SVGSVGElement, isDark: boolean): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const origEls = svg.querySelectorAll('*');
  const cloneEls = clone.querySelectorAll('*');

  for (let i = 0; i < origEls.length; i += 1) {
    const computed = window.getComputedStyle(origEls[i]);
    const target = cloneEls[i] as SVGElement;
    if (!target) continue;

    if (computed.fill) target.style.fill = computed.fill;
    if (computed.stroke) target.style.stroke = computed.stroke;
    if (computed.strokeWidth) target.style.strokeWidth = computed.strokeWidth;
    if (computed.strokeDasharray) target.style.strokeDasharray = computed.strokeDasharray;
    if (computed.opacity) target.style.opacity = computed.opacity;
    if (computed.fontSize) target.style.fontSize = computed.fontSize;
    if (computed.fontFamily) target.style.fontFamily = computed.fontFamily;
    if (computed.fontWeight) target.style.fontWeight = computed.fontWeight;
  }

  const rect = svg.getBoundingClientRect();
  clone.setAttribute('width', String(Math.max(rect.width, 600)));
  clone.setAttribute('height', String(Math.max(rect.height, 280)));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${rect.width || 600} ${rect.height || 280}`);
  }
  clone.style.color = isDark ? '#f1f5f9' : '#0f172a';
  return clone;
}

function isTransparentColor(color: string): boolean {
  return !color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawDomVisualToCanvas(
  ctx: CanvasRenderingContext2D,
  container: HTMLElement,
  offsetX: number,
  offsetY: number,
  scaleX: number,
  scaleY: number
) {
  const cRect = container.getBoundingClientRect();
  const elements = Array.from(container.querySelectorAll<HTMLElement>('*'));

  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    const computed = window.getComputedStyle(el);
    if (computed.display === 'none' || computed.visibility === 'hidden' || computed.opacity === '0') {
      continue;
    }

    const x = offsetX + (rect.left - cRect.left) * scaleX;
    const y = offsetY + (rect.top - cRect.top) * scaleY;
    const w = rect.width * scaleX;
    const h = rect.height * scaleY;
    const radius = parseFloat(computed.borderTopLeftRadius || '0') * scaleX;
    const borderW = parseFloat(computed.borderTopWidth || '0');

    const hasBg = !isTransparentColor(computed.backgroundColor);
    const hasBorder = borderW > 0 && !isTransparentColor(computed.borderTopColor);

    if (hasBg || hasBorder) {
      drawRoundedRect(ctx, x, y, w, h, radius);
      if (hasBg) {
        ctx.fillStyle = computed.backgroundColor;
        ctx.fill();
      }
      if (hasBorder) {
        ctx.strokeStyle = computed.borderTopColor;
        ctx.lineWidth = Math.max(0.75, borderW);
        ctx.stroke();
      }
    }

    // Draw direct text nodes belonging to this element
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent ?? '')
      .join('')
      .trim();

    if (directText.length > 0) {
      const fontSize = Math.max(8, parseFloat(computed.fontSize || '11') * Math.min(scaleX, scaleY));
      const fontWeight = computed.fontWeight || '500';
      const fontFamily = computed.fontFamily.includes('Mono')
        ? '"JetBrains Mono", monospace'
        : '"Inter", system-ui, sans-serif';

      ctx.fillStyle = computed.color || '#0f172a';
      ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      ctx.textBaseline = 'middle';

      const align = computed.textAlign;
      let textX = x + 2;
      if (align === 'center' || computed.justifyContent === 'center' || computed.alignItems === 'center') {
        ctx.textAlign = 'center';
        textX = x + w / 2;
      } else if (align === 'right' || align === 'end') {
        ctx.textAlign = 'right';
        textX = x + w - 2;
      } else {
        ctx.textAlign = 'left';
      }

      ctx.fillText(directText, textX, y + h / 2, Math.max(8, w - 2));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
  }
}

export async function exportChartContainerToPng(
  container: HTMLElement | null,
  options: {
    filename: string;
    title: string;
    subtitle: string;
    sourceNote: string;
    isDark: boolean;
  }
): Promise<boolean> {
  if (!container) return false;

  const svgs = Array.from(container.querySelectorAll('svg')).filter((s) => {
    const r = s.getBoundingClientRect();
    return r.width > 120 && r.height > 80;
  });

  const paddingX = 32;
  const headerH = 84;
  const footerH = 40;
  const scale = 2;

  const cRect = container.getBoundingClientRect();
  const targetSvg = svgs[0] ?? null;
  const rect = targetSvg ? targetSvg.getBoundingClientRect() : cRect;

  const width = Math.max(Math.round(rect.width) + paddingX * 2, 760);
  const contentW = width - paddingX * 2;
  const contentH = Math.max(Math.round(rect.height), 280);
  const totalHeight = headerH + contentH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.scale(scale, scale);
  ctx.fillStyle = options.isDark ? '#111827' : '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);

  // Header text
  ctx.fillStyle = options.isDark ? '#f8fafc' : '#0f172a';
  ctx.font = '600 17px "Inter", system-ui, sans-serif';
  ctx.fillText(options.title.slice(0, 82), paddingX, 36);

  ctx.fillStyle = options.isDark ? '#cbd5e1' : '#475569';
  ctx.font = '400 12.5px "Inter", system-ui, sans-serif';
  ctx.fillText(options.subtitle.slice(0, 108), paddingX, 58);

  if (targetSvg) {
    const styledSvg = inlineSvgStyles(targetSvg, options.isDark);
    const svgXml = new XMLSerializer().serializeToString(styledSvg);
    const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = svgUrl;
      });
      ctx.drawImage(img, paddingX, headerH, contentW, contentH);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  } else {
    // HTML grid fallback (Heatmap & India Tile Map)
    if (cRect.width <= 0 || cRect.height <= 0) return false;
    const scaleX = contentW / cRect.width;
    const scaleY = contentH / cRect.height;
    drawDomVisualToCanvas(ctx, container, paddingX, headerH, scaleX, scaleY);
  }

  // Footer source note
  ctx.fillStyle = options.isDark ? '#94a3b8' : '#64748b';
  ctx.font = '400 11px "Inter", system-ui, sans-serif';
  ctx.fillText(options.sourceNote, paddingX, totalHeight - 16);

  const pngUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = options.filename.endsWith('.png') ? options.filename : `${options.filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
