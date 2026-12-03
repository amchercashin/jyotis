import type {
  AyanamshaId,
  CalculationConfig,
  CelestialBody,
  EphemerisProvider,
  GeoCoordinates,
  HousesResult,
  PlanetPosition,
  PolarCondition,
  SunRiseSet,
  UtDateTime,
} from '@jyotish/ephemeris-interface';

// Swiss Ephemeris constants verified against swephexp.h
const SE_SUN = 0;
const SE_MOON = 1;
const SE_MERCURY = 2;
const SE_VENUS = 3;
const SE_MARS = 4;
const SE_JUPITER = 5;
const SE_SATURN = 6;
const SE_MEAN_NODE = 10;
const SE_TRUE_NODE = 11;

const SE_JUL_CAL = 0;
const SE_GREG_CAL = 1;

const SEFLG_SWIEPH = 2;
const SEFLG_SPEED = 256;
const SEFLG_TOPOCTR = 32 * 1024;
const SEFLG_SIDEREAL = 64 * 1024;

const SE_SIDM_FAGAN_BRADLEY = 0;
const SE_SIDM_LAHIRI = 1;
const SE_SIDM_RAMAN = 3;
const SE_SIDM_KRISHNAMURTI = 5;
const SE_SIDM_TRUE_CITRA = 27;
const SE_SIDM_TRUE_PUSHYA = 29;

const SE_CALC_RISE = 1;
const SE_CALC_SET = 2;
const SE_BIT_GEOCTR_NO_ECL_LAT = 128;
const SE_BIT_DISC_CENTER = 256;
const SE_BIT_NO_REFRACTION = 512;
const SE_BIT_HINDU_RISING =
  SE_BIT_DISC_CENTER | SE_BIT_NO_REFRACTION | SE_BIT_GEOCTR_NO_ECL_LAT;

const SE_ECL2HOR = 0;

const AYANAMSHA_TO_SIDM: Record<AyanamshaId, number> = {
  lahiri_standard: SE_SIDM_LAHIRI,
  lahiri_true_chitrapaksha: SE_SIDM_TRUE_CITRA,
  raman: SE_SIDM_RAMAN,
  krishnamurti: SE_SIDM_KRISHNAMURTI,
  pushya_paksha: SE_SIDM_TRUE_PUSHYA,
  fagan_bradley: SE_SIDM_FAGAN_BRADLEY,
};

const STATIONARY_SPEED_THRESHOLD: Partial<Record<CelestialBody, number>> = {
  Mars: 0.03,
  Mercury: 0.05,
  Jupiter: 0.01,
  Venus: 0.04,
  Saturn: 0.008,
};

const DEFAULT_EPHE_FILES = ['sepl_18.se1', 'semo_18.se1', 'seleapsec.txt'] as const;

interface SweEmscriptenModule {
  HEAPF64: Float64Array;
  FS: {
    mkdir(path: string): void;
    analyzePath(path: string): { exists: boolean };
    writeFile(path: string, data: Uint8Array): void;
  };
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  UTF8ToString(ptr: number): string;
  stringToUTF8(str: string, outPtr: number, maxBytesToWrite: number): void;
  lengthBytesUTF8(str: string): number;
  _jyotish_swe_version(outBuf: number): void;
  _jyotish_swe_set_ephe_path(pathPtr: number): void;
  _jyotish_swe_set_sid_mode(sidMode: number, t0: number, ayanT0: number): void;
  _jyotish_swe_set_topo(geolon: number, geolat: number, geoalt: number): void;
  _jyotish_swe_julday(
    year: number,
    month: number,
    day: number,
    hour: number,
    gregflag: number,
  ): number;
  _jyotish_swe_get_ayanamsa_ut(tjdUt: number): number;
  _jyotish_swe_calc_ut(
    tjdUt: number,
    ipl: number,
    iflag: number,
    xxOut: number,
    serrOut: number,
  ): number;
  _jyotish_swe_houses_ex(
    tjdUt: number,
    iflag: number,
    geolat: number,
    geolon: number,
    hsys: number,
    cuspsOut: number,
    ascmcOut: number,
  ): number;
  _jyotish_swe_rise_trans(
    tjdUt: number,
    ipl: number,
    epheflag: number,
    rsmi: number,
    geolon: number,
    geolat: number,
    geoalt: number,
    atpress: number,
    attemp: number,
    tretOut: number,
    serrOut: number,
  ): number;
  _jyotish_swe_azalt(
    tjdUt: number,
    calcFlag: number,
    geolon: number,
    geolat: number,
    geoalt: number,
    atpress: number,
    attemp: number,
    lon: number,
    lat: number,
    dist: number,
    xazOut: number,
  ): void;
  _jyotish_swe_close(): void;
}

export interface SwissEphemerisWasmOptions {
  /** Custom URL/path to swisseph.wasm (useful in browser/Vite workers). */
  wasmUrl?: string;
  /** Pre-loaded .se1 / seleapsec.txt binary buffers to mount into /ephe. */
  ephemerisFiles?: Record<string, Uint8Array>;
  /** Async loader for .se1 files in browser environments (e.g. fetch from /ephe/<name>). */
  loadEphemerisFile?: (filename: string) => Promise<Uint8Array>;
  /** Base URL for browser fetch if loadEphemerisFile is not provided. */
  epheBaseUrl?: string;
  /** Filesystem directory containing .se1 files in Node.js (defaults to package ephe/ dir). */
  nodeEpheDir?: string;
}

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function resolveCalendarFlag(dt: UtDateTime): number {
  if (dt.calendar === 'julian') return SE_JUL_CAL;
  if (dt.calendar === 'gregorian') return SE_GREG_CAL;
  // Standard Gregorian reform cutoff: 1582-10-15
  if (
    dt.year < 1582 ||
    (dt.year === 1582 && (dt.month < 10 || (dt.month === 10 && dt.day < 15)))
  ) {
    return SE_JUL_CAL;
  }
  return SE_GREG_CAL;
}

export class SwissEphemerisWasmProvider implements EphemerisProvider {
  readonly id = 'swisseph-wasm';
  readonly precisionArcsec = 0.001;
  version = 'uninitialized';

  private mod: SweEmscriptenModule | null = null;
  private initialized = false;
  private currentSidMode: number | null = null;
  private readonly options: SwissEphemerisWasmOptions;

  // Reusable WASM heap scratch buffers (single-threaded, zero GC churn)
  private xxPtr = 0;
  private serrPtr = 0;
  private cuspsPtr = 0;
  private ascmcPtr = 0;
  private tretPtr = 0;
  private xazPtr = 0;

  constructor(options: SwissEphemerisWasmOptions = {}) {
    this.options = options;
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const factoryModule = await import('../wasm/swisseph.mjs');
    const createModule = factoryModule.default as (
      opts?: Record<string, unknown>,
    ) => Promise<SweEmscriptenModule>;

    const locateFile = this.options.wasmUrl
      ? (path: string) => (path.endsWith('.wasm') ? this.options.wasmUrl! : path)
      : undefined;

    const mod = await createModule(locateFile ? { locateFile } : {});
    this.mod = mod;

    // Allocate scratch buffers
    this.xxPtr = mod._malloc(6 * 8);
    this.serrPtr = mod._malloc(256);
    this.cuspsPtr = mod._malloc(13 * 8);
    this.ascmcPtr = mod._malloc(10 * 8);
    this.tretPtr = mod._malloc(8);
    this.xazPtr = mod._malloc(3 * 8);

    // Mount /ephe and load .se1 files into Emscripten MEMFS
    if (!mod.FS.analyzePath('/ephe').exists) {
      mod.FS.mkdir('/ephe');
    }

    await this.mountEphemerisFiles(mod);

    // Set ephe path in Swiss Ephemeris
    const pathStr = '/ephe';
    const pathLen = mod.lengthBytesUTF8(pathStr) + 1;
    const pathPtr = mod._malloc(pathLen);
    try {
      mod.stringToUTF8(pathStr, pathPtr, pathLen);
      mod._jyotish_swe_set_ephe_path(pathPtr);
    } finally {
      mod._free(pathPtr);
    }

    // Read Swiss Ephemeris version string
    mod._jyotish_swe_version(this.serrPtr);
    this.version = mod.UTF8ToString(this.serrPtr);
    this.initialized = true;
  }

  private async mountEphemerisFiles(mod: SweEmscriptenModule): Promise<void> {
    if (this.options.ephemerisFiles) {
      for (const [name, bytes] of Object.entries(this.options.ephemerisFiles)) {
        mod.FS.writeFile(`/ephe/${name}`, bytes);
      }
      return;
    }

    if (this.options.loadEphemerisFile) {
      const entries = await Promise.all(
        DEFAULT_EPHE_FILES.map(async (filename) => [
          filename,
          await this.options.loadEphemerisFile!(filename),
        ] as const),
      );
      for (const [filename, bytes] of entries) {
        mod.FS.writeFile(`/ephe/${filename}`, bytes);
      }
      return;
    }

    if (this.options.epheBaseUrl) {
      const base = this.options.epheBaseUrl.replace(/\/$/, '');
      const entries = await Promise.all(
        DEFAULT_EPHE_FILES.map(async (filename) => {
          const resp = await fetch(`${base}/${filename}`);
          if (!resp.ok) {
            throw new Error(
              `Failed to fetch ephemeris file ${base}/${filename}: HTTP ${resp.status}`,
            );
          }
          return [filename, new Uint8Array(await resp.arrayBuffer())] as const;
        }),
      );
      for (const [filename, bytes] of entries) {
        mod.FS.writeFile(`/ephe/${filename}`, bytes);
      }
      return;
    }

    // Node.js fallback: read bundled .se1 files from package ephe/ directory
    const isNode =
      typeof process !== 'undefined' &&
      typeof process.versions === 'object' &&
      typeof process.versions.node === 'string';

    if (isNode) {
      const fs = await import('node:fs/promises');
      const path = await import('node:path');
      const { fileURLToPath } = await import('node:url');
      const dir =
        this.options.nodeEpheDir ??
        path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ephe');

      for (const filename of DEFAULT_EPHE_FILES) {
        const fullPath = path.join(dir, filename);
        const bytes = await fs.readFile(fullPath);
        mod.FS.writeFile(`/ephe/${filename}`, new Uint8Array(bytes));
      }
    }
  }

  private ensureInit(): SweEmscriptenModule {
    if (!this.mod || !this.initialized) {
      throw new Error(
        'SwissEphemerisWasmProvider is not initialized. Call await provider.init() first.',
      );
    }
    return this.mod;
  }

  private applySiderealMode(ayanamsha: AyanamshaId): void {
    const mod = this.ensureInit();
    const sidMode = AYANAMSHA_TO_SIDM[ayanamsha];
    if (this.currentSidMode !== sidMode) {
      mod._jyotish_swe_set_sid_mode(sidMode, 0, 0);
      this.currentSidMode = sidMode;
    }
  }

  dateToJdUt(dt: UtDateTime): number {
    const mod = this.ensureInit();
    const gregFlag = resolveCalendarFlag(dt);
    return mod._jyotish_swe_julday(
      dt.year,
      dt.month,
      dt.day,
      dt.hourDecimal,
      gregFlag,
    );
  }

  calcAyanamsha(jdUt: number, type: AyanamshaId): number {
    const mod = this.ensureInit();
    this.applySiderealMode(type);
    return mod._jyotish_swe_get_ayanamsa_ut(jdUt);
  }

  calcPlanet(
    jdUt: number,
    body: CelestialBody,
    config: CalculationConfig,
    observer?: GeoCoordinates,
  ): PlanetPosition {
    if (body === 'Ketu') {
      const rahu = this.calcPlanet(jdUt, 'Rahu', config, observer);
      return {
        body: 'Ketu',
        longitude: normalizeDeg(rahu.longitude + 180),
        latitude: -rahu.latitude,
        distanceAu: rahu.distanceAu,
        speedLon: rahu.speedLon,
        speedLat: -rahu.speedLat,
        isRetrograde: rahu.isRetrograde,
        isStationary: rahu.isStationary,
      };
    }

    const mod = this.ensureInit();
    this.applySiderealMode(config.ayanamsha);

    let ipl: number;
    switch (body) {
      case 'Sun':
        ipl = SE_SUN;
        break;
      case 'Moon':
        ipl = SE_MOON;
        break;
      case 'Mercury':
        ipl = SE_MERCURY;
        break;
      case 'Venus':
        ipl = SE_VENUS;
        break;
      case 'Mars':
        ipl = SE_MARS;
        break;
      case 'Jupiter':
        ipl = SE_JUPITER;
        break;
      case 'Saturn':
        ipl = SE_SATURN;
        break;
      case 'Rahu':
        ipl = config.nodeType === 'mean' ? SE_MEAN_NODE : SE_TRUE_NODE;
        break;
    }

    let iflag = SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL;
    if (config.coordinateFrame === 'topocentric') {
      if (!observer) {
        throw new Error('Topocentric calculation requires observer coordinates.');
      }
      mod._jyotish_swe_set_topo(
        observer.longitude,
        observer.latitude,
        observer.elevationMeters ?? 0,
      );
      iflag |= SEFLG_TOPOCTR;
    }

    const retFlag = mod._jyotish_swe_calc_ut(
      jdUt,
      ipl,
      iflag,
      this.xxPtr,
      this.serrPtr,
    );

    if (retFlag < 0) {
      const err = mod.UTF8ToString(this.serrPtr);
      throw new Error(`swe_calc_ut failed for ${body}: ${err}`);
    }

    const base = this.xxPtr >> 3;
    const longitude = normalizeDeg(mod.HEAPF64[base]!);
    const latitude = mod.HEAPF64[base + 1]!;
    const distanceAu = mod.HEAPF64[base + 2]!;
    const speedLon = mod.HEAPF64[base + 3]!;
    const speedLat = mod.HEAPF64[base + 4]!;

    const stationaryThreshold = STATIONARY_SPEED_THRESHOLD[body];
    const isStationary =
      stationaryThreshold !== undefined &&
      Math.abs(speedLon) <= stationaryThreshold;

    return {
      body,
      longitude,
      latitude,
      distanceAu,
      speedLon,
      speedLat,
      isRetrograde: speedLon < 0,
      isStationary,
    };
  }

  calcHouses(
    jdUt: number,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): HousesResult {
    const mod = this.ensureInit();
    this.applySiderealMode(config.ayanamsha);

    const hsysChar =
      config.houseSystem === 'sripati'
        ? 'O' // Porphyry midpoints (Sripati Bhava Madhyas)
        : config.houseSystem === 'equal_mid'
          ? 'V' // Vehlow equal (Asc in middle)
          : 'W'; // Whole Sign

    const iflag = SEFLG_SIDEREAL;
    const ret = mod._jyotish_swe_houses_ex(
      jdUt,
      iflag,
      observer.latitude,
      observer.longitude,
      hsysChar.charCodeAt(0),
      this.cuspsPtr,
      this.ascmcPtr,
    );

    if (ret < 0) {
      throw new Error(`swe_houses_ex failed with code ${ret}`);
    }

    const cuspsBase = this.cuspsPtr >> 3;
    const ascmcBase = this.ascmcPtr >> 3;

    // cusps[1..12] in Swiss Ephemeris are 1-indexed
    const cusps = [
      normalizeDeg(mod.HEAPF64[cuspsBase + 1]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 2]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 3]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 4]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 5]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 6]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 7]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 8]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 9]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 10]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 11]!),
      normalizeDeg(mod.HEAPF64[cuspsBase + 12]!),
    ] as const;

    return {
      ascendant: normalizeDeg(mod.HEAPF64[ascmcBase + 0]!),
      mc: normalizeDeg(mod.HEAPF64[ascmcBase + 1]!),
      armc: normalizeDeg(mod.HEAPF64[ascmcBase + 2]!),
      vertex: normalizeDeg(mod.HEAPF64[ascmcBase + 3]!),
      cusps,
    };
  }

  calcSunRiseSet(
    jdUtSearchStart: number,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): SunRiseSet {
    const mod = this.ensureInit();

    let rsmiModifier = 0;
    if (config.sunriseMode === 'center_refraction') {
      rsmiModifier = SE_BIT_DISC_CENTER;
    } else if (config.sunriseMode === 'center_no_refraction') {
      rsmiModifier = SE_BIT_HINDU_RISING;
    }

    const alt = observer.elevationMeters ?? 0;
    const atpress = 1013.25;
    const attemp = 15.0;

    const riseCode = mod._jyotish_swe_rise_trans(
      jdUtSearchStart,
      SE_SUN,
      SEFLG_SWIEPH,
      SE_CALC_RISE | rsmiModifier,
      observer.longitude,
      observer.latitude,
      alt,
      atpress,
      attemp,
      this.tretPtr,
      this.serrPtr,
    );
    const sunriseVal = mod.HEAPF64[this.tretPtr >> 3]!;

    const setSearchStart = riseCode === 0 ? sunriseVal : jdUtSearchStart;
    const setCode = mod._jyotish_swe_rise_trans(
      setSearchStart,
      SE_SUN,
      SEFLG_SWIEPH,
      SE_CALC_SET | rsmiModifier,
      observer.longitude,
      observer.latitude,
      alt,
      atpress,
      attemp,
      this.tretPtr,
      this.serrPtr,
    );
    const sunsetVal = mod.HEAPF64[this.tretPtr >> 3]!;

    if (riseCode === 0 && setCode === 0) {
      return {
        sunriseJdUt: sunriseVal,
        sunsetJdUt: sunsetVal,
        polarCondition: 'normal',
        usedFallback: false,
      };
    }

    // Circumpolar (polar day or polar night) — check Sun apparent altitude at midday
    const middayJd = jdUtSearchStart + 0.5;
    const sunRet = mod._jyotish_swe_calc_ut(
      middayJd,
      SE_SUN,
      SEFLG_SWIEPH,
      this.xxPtr,
      this.serrPtr,
    );
    let polarCondition: PolarCondition = 'polar_night';
    if (sunRet >= 0) {
      const base = this.xxPtr >> 3;
      mod._jyotish_swe_azalt(
        middayJd,
        SE_ECL2HOR,
        observer.longitude,
        observer.latitude,
        alt,
        atpress,
        attemp,
        mod.HEAPF64[base]!,
        mod.HEAPF64[base + 1]!,
        mod.HEAPF64[base + 2]!,
        this.xazPtr,
      );
      const apparentAlt = mod.HEAPF64[(this.xazPtr >> 3) + 2]!;
      polarCondition = apparentAlt >= 0 ? 'polar_day' : 'polar_night';
    }

    if (config.polarFallback === 'lmt_6am') {
      // Approximate 06:00 and 18:00 Local Mean Time
      const lmtMidnightJd = Math.floor(jdUtSearchStart + 0.5) - 0.5 - observer.longitude / 360;
      return {
        sunriseJdUt: lmtMidnightJd + 0.25,
        sunsetJdUt: lmtMidnightJd + 0.75,
        polarCondition,
        usedFallback: true,
      };
    }

    return {
      sunriseJdUt: riseCode === 0 ? sunriseVal : null,
      sunsetJdUt: setCode === 0 ? sunsetVal : null,
      polarCondition,
      usedFallback: false,
    };
  }

  dispose(): void {
    if (!this.mod || !this.initialized) return;
    this.mod._jyotish_swe_close();
    this.mod._free(this.xxPtr);
    this.mod._free(this.serrPtr);
    this.mod._free(this.cuspsPtr);
    this.mod._free(this.ascmcPtr);
    this.mod._free(this.tretPtr);
    this.mod._free(this.xazPtr);
    this.mod = null;
    this.initialized = false;
    this.currentSidMode = null;
  }
}
