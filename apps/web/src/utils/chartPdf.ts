import sheetCss from '../components/printSheet.css?inline';
import { PRINT_HEIGHT, PRINT_WIDTH } from './printLayout.ts';

export interface ChartPdf {
  file: File;
  pages: number;
  previews: string[];
}

// Three pixels per layout unit give 292 dpi inside the standard 11 mm margins.
const scale = 3;
const width = PRINT_WIDTH * scale;
const height = PRINT_HEIGHT * scale;

// A standalone SVG image cannot load external fonts, even from the PWA cache.
// Inline exactly the same CSS and the same two local subsets as the print sheet.
async function imageStyles(signal: AbortSignal) {
  let css = sheetCss;
  for (const [source, , url] of sheetCss.matchAll(/url\((['"]?)([^"')]+\.woff2)\1\)/g)) {
    const response = await fetch(url!, { signal });
    if (!response.ok) throw new Error('Missing print font');
    const bytes = new Uint8Array(await response.arrayBuffer());
    css = css.replace(source, `url(data:font/woff2;base64,${btoa(String.fromCharCode(...bytes))})`);
  }
  return `*{box-sizing:border-box}\n${css}`;
}

async function paintSheet(
  sheet: SVGSVGElement,
  css: string,
  context: CanvasRenderingContext2D,
  signal: AbortSignal,
) {
  const svg = sheet.cloneNode(true) as SVGSVGElement;
  svg.setAttribute('class', 'print-sheet');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  const style = document.createElementNS(svg.namespaceURI, 'style');
  style.textContent = css;
  svg.prepend(style);
  const image = new Image();
  const xml = new XMLSerializer().serializeToString(svg);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  await image.decode();

  // An SVG may decode before its embedded fonts paint. Wait for the page
  // number in the bottom right, so a blank or textless sheet never escapes.
  for (let frame = 0; frame < 10; frame++) {
    signal.throwIfAborted();
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0);
    const footer = context.getImageData(width - 180, height - 39, 180, 39).data;
    if (footer.some((value, i) => i % 4 === 0 && value < 100)) return;
    await new Promise(requestAnimationFrame);
  }
  throw new Error('Print page did not render');
}

function jpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === 'image/jpeg') resolve(blob);
        else reject(new Error('Could not encode print page'));
      },
      'image/jpeg',
      0.94,
    );
  });
}

// An image-only PDF. All syntax is ASCII, so byte offsets count string
// lengths plus JPEG blob sizes. No chart text is interpolated into PDF syntax.
function a4Pdf(images: Blob[], title: string) {
  const parts: BlobPart[] = [];
  const offsets: number[] = [];
  let size = 0;
  function append(part: string | Blob) {
    parts.push(part);
    size += typeof part === 'string' ? part.length : part.size;
  }
  function object(dictionary: string, stream?: Blob) {
    offsets.push(size);
    append(`${offsets.length} 0 obj\n<< ${dictionary}`);
    if (stream) {
      append(` /Length ${stream.size} >>\nstream\n`);
      append(stream);
      append('\nendstream');
    } else append(' >>');
    append('\nendobj\n');
  }

  // The second line marks a binary PDF. Include it in the byte offsets.
  append(new Blob(['%PDF-1.4\n', new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])]));
  object('/Type /Catalog /Pages 2 0 R');
  const kids = images.map((_, i) => `${4 + 2 * i} 0 R`).join(' ');
  object(`/Type /Pages /Kids [${kids}] /Count ${images.length} /MediaBox [0 0 595.28 841.89]`);
  // Fit the unscaled 720 × 1030 sheet inside the same 188 mm width as CSS.
  object('', new Blob(['q 532.91 0 0 762.36 31.18 39.76 cm /Sheet Do Q']));
  for (const image of images) {
    const imageId = offsets.length + 2;
    object(
      `/Type /Page /Parent 2 0 R /Contents 3 0 R /Resources << /XObject << /Sheet ${imageId} 0 R >> >>`,
    );
    object(
      `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      image,
    );
  }
  const xref = size;
  const count = offsets.length + 1;
  append(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (const offset of offsets) append(`${String(offset).padStart(10, '0')} 00000 n \n`);
  append(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const name = Array.from(title.replace(/[\\/:*?"<>|]/g, '-'))
    .slice(0, 60)
    .join('');
  return new File(parts, `${name}.pdf`, { type: 'application/pdf' });
}

export async function createChartPdf(title: string, signal: AbortSignal): Promise<ChartPdf> {
  signal.throwIfAborted();
  const sheets = document.querySelectorAll<SVGSVGElement>('[data-print-ready] .print-viewport');
  if (!sheets.length) throw new Error('No printable chart');
  const css = await imageStyles(signal);
  const images: Blob[] = [];
  const previews: string[] = [];
  const canvas = document.createElement('canvas');
  const thumbnail = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  thumbnail.width = PRINT_WIDTH / 4;
  thumbnail.height = PRINT_HEIGHT / 4;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    // Keep only one full-size page in canvas memory, including for long notes.
    for (const sheet of sheets) {
      signal.throwIfAborted();
      await paintSheet(sheet, css, context, signal);
      images.push(await jpeg(canvas));
      if (previews.length < 3) {
        thumbnail.getContext('2d')?.drawImage(canvas, 0, 0, thumbnail.width, thumbnail.height);
        previews.push(thumbnail.toDataURL());
      }
    }
    return { file: a4Pdf(images, title), pages: images.length, previews };
  } finally {
    canvas.width = thumbnail.width = 0;
  }
}
