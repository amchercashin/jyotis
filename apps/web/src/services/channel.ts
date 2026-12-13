/**
 * A nested Pages build shares its origin with the stable application. Isolate
 * its mutable state, including background workers. The root always keeps the
 * original names even if a new release is promoted.
 */
export function channelKey(name: string, base = import.meta.env?.BASE_URL ?? '/'): string {
  return base.endsWith('/newver/') ? `newver-${name}` : name;
}

export const isPreview = channelKey('') !== '';

export function channelTitle(title: string, locale: 'ru' | 'en'): string {
  return isPreview ? (locale === 'ru' ? 'Новая · ' : 'New · ') + title : title;
}
