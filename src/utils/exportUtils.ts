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

  if (svgs.length === 0) return false;

  const targetSvg = svgs[0];
  const rect = targetSvg.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 720);
  const svgHeight = Math.max(Math.round(rect.height), 300);
  const paddingX = 32;
  const headerH = 84;
  const footerH = 40;
  const totalHeight = headerH + svgHeight + footerH;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.scale(scale, scale);
  ctx.fillStyle = options.isDark ? '#0f172a' : '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);

  // Header text
  ctx.fillStyle = options.isDark ? '#f8fafc' : '#0f172a';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(options.title.slice(0, 82), paddingX, 36);

  ctx.fillStyle = options.isDark ? '#94a3b8' : '#475569';
  ctx.font = '400 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(options.subtitle.slice(0, 105), paddingX, 58);

  // Render SVG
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
    ctx.drawImage(img, paddingX, headerH, width - paddingX * 2, svgHeight);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  // Footer source note
  ctx.fillStyle = options.isDark ? '#64748b' : '#64748b';
  ctx.font = '400 11px "Plus Jakarta Sans", system-ui, sans-serif';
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
