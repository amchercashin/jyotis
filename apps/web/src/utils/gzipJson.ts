/**
 * Decodes a fetch Response that is expected to contain JSON, either raw gzip bytes
 * (magic bytes 0x1F 0x8B — e.g., GitHub Pages / Vite dev server) or already transparently
 * decompressed UTF-8 text (e.g., proxies or static preview servers setting Content-Encoding: gzip).
 */
export async function decodeMaybeGzipJson<T>(resp: Response): Promise<T> {
  const buf = new Uint8Array(await resp.arrayBuffer());
  const isGzip = buf.byteLength >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;

  let text: string;
  if (isGzip) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser does not support DecompressionStream("gzip")');
    }
    const decompressed = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    text = await new Response(decompressed).text();
  } else {
    text = new TextDecoder('utf-8').decode(buf);
  }

  return JSON.parse(text) as T;
}
