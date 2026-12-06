export async function loadNodeEphemerisFiles(
  filenames: readonly string[],
  nodeEpheDir?: string,
): Promise<Record<string, Uint8Array> | null> {
  const isNode =
    typeof process !== 'undefined' &&
    typeof process.versions === 'object' &&
    typeof process.versions.node === 'string';
  if (!isNode) return null;

  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir =
    nodeEpheDir ??
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ephe');

  const files: Record<string, Uint8Array> = {};
  for (const filename of filenames) {
    const fullPath = path.join(dir, filename);
    const bytes = await fs.readFile(fullPath);
    files[filename] = new Uint8Array(bytes);
  }
  return files;
}
