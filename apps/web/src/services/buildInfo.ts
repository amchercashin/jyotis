export interface AppBuildInfo {
  readonly buildId: string;
  readonly gitSha: string;
  readonly builtAt: string;
  readonly citiesHash: string;
  readonly tzHash: string;
}

export const CITIES_DATASET_VERSION = 'geonames-cities1000-iso-v4';
export const CITIES_V4_BASELINE_HASH = 'c30b0740ce';
export const TZ_BASELINE_HASH = 'dd5f68450a';

export function buildCitiesDatasetVersionTag(citiesHash: string): string {
  return `${CITIES_DATASET_VERSION}:${citiesHash}`;
}

export const APP_BUILD_INFO: AppBuildInfo = {
  buildId: typeof __JYOTISH_BUILD_ID__ !== 'undefined' ? __JYOTISH_BUILD_ID__ : 'dev',
  gitSha: typeof __JYOTISH_GIT_SHA__ !== 'undefined' ? __JYOTISH_GIT_SHA__ : 'dev',
  builtAt: typeof __JYOTISH_BUILT_AT__ !== 'undefined' ? __JYOTISH_BUILT_AT__ : '',
  citiesHash:
    typeof __JYOTISH_CITIES_HASH__ !== 'undefined'
      ? __JYOTISH_CITIES_HASH__
      : CITIES_V4_BASELINE_HASH,
  tzHash:
    typeof __JYOTISH_TZ_HASH__ !== 'undefined' ? __JYOTISH_TZ_HASH__ : TZ_BASELINE_HASH,
};
