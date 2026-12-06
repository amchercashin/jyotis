/** Browser/Worker stub: avoids bundling Node.js built-ins into browser builds. */
export async function loadNodeEphemerisFiles(
  _filenames: readonly string[],
  _nodeEpheDir?: string,
): Promise<Record<string, Uint8Array> | null> {
  return null;
}
