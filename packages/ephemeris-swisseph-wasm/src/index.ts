import type {
  AyanamshaId,
  CalculationConfig,
  CelestialBody,
  EphemerisProvider,
  EphemerisSource,
  GeoCoordinates,
  HousesResult,
  PlanetPosition,
  PolarCondition,
  SunRiseSet,
  UtDateTime,
} from '@jyotish/ephemeris-interface';
import createSwissEphemerisModule from '../wasm/swisseph.mjs';
import { loadNodeEphemerisFiles } from '@jyotish/ephemeris-swisseph-wasm/internal/ephe-loader';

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

export interface WasmLoadProgress {
  stage: 'wasm_fetch' | 'wasm_compile' | 'ephe_fetch' | 'ready';
  loaded?: number;
  total?: number;
  fraction: number;
}

export interface SwissEphemerisWasmOptions {
  wasmUrl?: string;
  wasmBytes?: ArrayBuffer | Uint8Array;
  wasmRawBytesHint?: number;
  ephemerisFiles?: Record<string, Uint8Array>;
  loadEphemerisFile?: (filename: string) => Promise<Uint8Array>;
  epheBaseUrl?: string;
  nodeEpheDir?: string;
  deferEphemerisMount?: boolean;
  onProgress?: (progress: WasmLoadProgress) => void;
}

async function fetchWithProgress(
  url: string,
  onChunk?: (loaded: number, total: number) => void,
  rawBytesHint = 412_400,
): Promise<Uint8Array> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  const encoding = resp.headers.get('content-encoding');
  const contentLength = Number(resp.headers.get('content-length') || 0);
  // Under gzip/br Content-Encoding, streamed chunks are decompressed while Content-Length is compressed.
  const expectedTotal =
    encoding && encoding !== 'identity'
      ? Math.max(rawBytesHint, contentLength)
      : contentLength || rawBytesHint;

  if (!resp.body || typeof resp.body.getReader !== 'function' || !onChunk) {
    const buf = new Uint8Array(await resp.arrayBuffer());
    onChunk?.(buf.byteLength, buf.byteLength);
    return buf;
  }

  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onChunk(loaded, Math.max(expectedTotal, loaded));
    }
  }

  const combined = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  onChunk(loaded, loaded);
  return combined;
}

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function resolveCalendarFlag(dt: UtDateTime): number {
  if (dt.calendar === 'julian') return SE_JUL_CAL;
  if (dt.calendar === 'gregorian') return SE_GREG_CAL;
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
  private epheFilesMounted = false;
  private initPromise: Promise<void> | null = null;
  private currentSidMode: number | null = null;
  private readonly options: SwissEphemerisWasmOptions;

  get hasSwissEphemerisFiles(): boolean {
    return this.epheFilesMounted;
  }

  private xxPtr = 0;
  private serrPtr = 0;
  private cuspsPtr = 0;
  private ascmcPtr = 0;
  private tretPtr = 0;
  private xazPtr = 0;

  constructor(options: SwissEphemerisWasmOptions = {}) {
    this.options = options;
  }

  init(): Promise<void> {
    if (this.initialized) return Promise.resolve();
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.doInit().catch((err) => {
      this.cleanupBuffers();
      this.mod = null;
      this.initialized = false;
      this.initPromise = null;
      throw err;
    });
    return this.initPromise;
  }

  private cleanupBuffers(): void {
    if (!this.mod) return;
    if (this.xxPtr) this.mod._free(this.xxPtr);
    if (this.serrPtr) this.mod._free(this.serrPtr);
    if (this.cuspsPtr) this.mod._free(this.cuspsPtr);
    if (this.ascmcPtr) this.mod._free(this.ascmcPtr);
    if (this.tretPtr) this.mod._free(this.tretPtr);
    if (this.xazPtr) this.mod._free(this.xazPtr);
    this.xxPtr = 0;
    this.serrPtr = 0;
    this.cuspsPtr = 0;
    this.ascmcPtr = 0;
    this.tretPtr = 0;
    this.xazPtr = 0;
  }

  private setEphePath(mod: SweEmscriptenModule): void {
    const pathStr = '/ephe';
    const pathLen = mod.lengthBytesUTF8(pathStr) + 1;
    const pathPtr = mod._malloc(pathLen);
    try {
      mod.stringToUTF8(pathStr, pathPtr, pathLen);
      mod._jyotish_swe_set_ephe_path(pathPtr);
    } finally {
      mod._free(pathPtr);
    }
  }

  private async doInit(): Promise<void> {
    const createModule = createSwissEphemerisModule as (
      opts?: Record<string, unknown>,
    ) => Promise<SweEmscriptenModule>;

    let mod: SweEmscriptenModule;
    let preloadedBytes: Uint8Array | null = null;

    if (this.options.wasmBytes) {
      preloadedBytes =
        this.options.wasmBytes instanceof Uint8Array
          ? this.options.wasmBytes
          : new Uint8Array(this.options.wasmBytes);
    } else if (this.options.wasmUrl && typeof fetch === 'function') {
      preloadedBytes = await fetchWithProgress(
        this.options.wasmUrl,
        (loaded, total) => {
          this.options.onProgress?.({
            stage: 'wasm_fetch',
            loaded,
            total,
            fraction: total > 0 ? Math.min(1, loaded / total) : 0,
          });
        },
        this.options.wasmRawBytesHint ?? 412_400,
      );
    }

    const wasmApi = (
      globalThis as unknown as {
        WebAssembly?: {
          compile?: (bytes: Uint8Array) => Promise<unknown>;
          instantiate?: (module: unknown, imports: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).WebAssembly;

    if (
      preloadedBytes &&
      typeof wasmApi?.compile === 'function' &&
      typeof wasmApi?.instantiate === 'function'
    ) {
      const compileFn = wasmApi.compile.bind(wasmApi);
      const instantiateFn = wasmApi.instantiate.bind(wasmApi);
      this.options.onProgress?.({ stage: 'wasm_compile', fraction: 0.2 });
      const wasmBuffer = new Uint8Array(preloadedBytes);
      const compiledModule = await compileFn(wasmBuffer);
      this.options.onProgress?.({ stage: 'wasm_compile', fraction: 0.85 });
      let rejectInstantiate: ((err: unknown) => void) | null = null;
      const instantiateErrorPromise = new Promise<never>((_resolve, reject) => {
        rejectInstantiate = reject;
      });
      mod = await Promise.race([
        createModule({
          instantiateWasm(
            imports: Record<string, unknown>,
            receiveInstance: (inst: unknown) => void,
          ) {
            void instantiateFn(compiledModule, imports).then(
              (inst) => {
                receiveInstance(inst);
              },
              (err) => {
                rejectInstantiate?.(err);
              },
            );
            return {};
          },
        }),
        instantiateErrorPromise,
      ]);
      this.options.onProgress?.({ stage: 'wasm_compile', fraction: 1 });
    } else {
      const locateFile = this.options.wasmUrl
        ? (path: string) => (path.endsWith('.wasm') ? this.options.wasmUrl! : path)
        : undefined;
      mod = await createModule(locateFile ? { locateFile } : {});
    }

    this.mod = mod;

    this.xxPtr = mod._malloc(6 * 8);
    this.serrPtr = mod._malloc(256);
    this.cuspsPtr = mod._malloc(13 * 8);
    this.ascmcPtr = mod._malloc(10 * 8);
    this.tretPtr = mod._malloc(8);
    this.xazPtr = mod._malloc(3 * 8);

    if (!mod.FS.analyzePath('/ephe').exists) {
      mod.FS.mkdir('/ephe');
    }

    if (!this.options.deferEphemerisMount || this.options.ephemerisFiles) {
      await this.mountEphemerisFiles(mod);
    }

    this.setEphePath(mod);

    mod._jyotish_swe_version(this.serrPtr);
    this.version = mod.UTF8ToString(this.serrPtr);
    this.initialized = true;
    this.options.onProgress?.({ stage: 'ready', fraction: 1 });
  }

  /**
   * Hot-mounts Swiss Ephemeris .se1 files into an already-initialized WASM instance,
   * seamlessly upgrading from built-in Moshier (~0.1-1") to full JPL DE441 (0.001").
   */
  mountEphemerisData(files: Record<string, Uint8Array>): void {
    const mod = this.ensureInit();
    if (!mod.FS.analyzePath('/ephe').exists) {
      mod.FS.mkdir('/ephe');
    }
    for (const [name, bytes] of Object.entries(files)) {
      mod.FS.writeFile(`/ephe/${name}`, bytes);
    }
    mod._jyotish_swe_close();
    this.setEphePath(mod);
    this.currentSidMode = null;
    this.epheFilesMounted = true;
  }

  private async mountEphemerisFiles(mod: SweEmscriptenModule): Promise<void> {
    if (this.options.ephemerisFiles) {
      for (const [name, bytes] of Object.entries(this.options.ephemerisFiles)) {
        mod.FS.writeFile(`/ephe/${name}`, bytes);
      }
      this.epheFilesMounted = true;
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
      this.epheFilesMounted = true;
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
      this.epheFilesMounted = true;
      return;
    }

    const nodeFiles = await loadNodeEphemerisFiles(DEFAULT_EPHE_FILES, this.options.nodeEpheDir);
    if (nodeFiles) {
      for (const [filename, bytes] of Object.entries(nodeFiles)) {
        mod.FS.writeFile(`/ephe/${filename}`, bytes);
      }
      this.epheFilesMounted = true;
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
        ephemerisSource: rahu.ephemerisSource,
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
    const ephemerisSource: EphemerisSource =
      (retFlag & SEFLG_SWIEPH) !== 0 ? 'swieph' : 'moshier';

    return {
      body,
      longitude,
      latitude,
      distanceAu,
      speedLon,
      speedLat,
      isRetrograde: speedLon < 0,
      isStationary,
      ephemerisSource,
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
        ? 'O'
        : config.houseSystem === 'equal_mid'
          ? 'V'
          : 'W';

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

  private rawRiseSet(
    mod: SweEmscriptenModule,
    jdUtSearchStart: number,
    lon: number,
    lat: number,
    alt: number,
    rsmiModifier: number,
  ): { riseCode: number; sunriseVal: number; setCode: number; sunsetVal: number } {
    const atpress = 1013.25;
    const attemp = 15.0;

    const riseCode = mod._jyotish_swe_rise_trans(
      jdUtSearchStart,
      SE_SUN,
      SEFLG_SWIEPH,
      SE_CALC_RISE | rsmiModifier,
      lon,
      lat,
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
      lon,
      lat,
      alt,
      atpress,
      attemp,
      this.tretPtr,
      this.serrPtr,
    );
    const sunsetVal = mod.HEAPF64[this.tretPtr >> 3]!;

    return { riseCode, sunriseVal, setCode, sunsetVal };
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
    const primary = this.rawRiseSet(
      mod,
      jdUtSearchStart,
      observer.longitude,
      observer.latitude,
      alt,
      rsmiModifier,
    );

    if (primary.riseCode === 0 && primary.setCode === 0) {
      return {
        sunriseJdUt: primary.sunriseVal,
        sunsetJdUt: primary.sunsetVal,
        polarCondition: 'normal',
        usedFallback: false,
      };
    }

    // Circumpolar (polar day or polar night) — check Sun apparent altitude near local solar noon
    const approxNoonJd =
      Math.floor(jdUtSearchStart + observer.longitude / 360 + 0.5) - observer.longitude / 360;
    const middayJd = approxNoonJd < jdUtSearchStart ? approxNoonJd + 1 : approxNoonJd;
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
        1013.25,
        15.0,
        mod.HEAPF64[base]!,
        mod.HEAPF64[base + 1]!,
        mod.HEAPF64[base + 2]!,
        this.xazPtr,
      );
      const apparentAlt = mod.HEAPF64[(this.xazPtr >> 3) + 2]!;
      polarCondition = apparentAlt >= 0 ? 'polar_day' : 'polar_night';
    }

    if (config.polarFallback === 'nearest_latitude') {
      const sign = observer.latitude >= 0 ? 1 : -1;
      for (let absLat = Math.floor(Math.abs(observer.latitude) * 2) / 2 - 0.5; absLat >= 60; absLat -= 0.5) {
        const res = this.rawRiseSet(
          mod,
          jdUtSearchStart,
          observer.longitude,
          sign * absLat,
          alt,
          rsmiModifier,
        );
        if (res.riseCode === 0 && res.setCode === 0) {
          return {
            sunriseJdUt: res.sunriseVal,
            sunsetJdUt: res.sunsetVal,
            polarCondition,
            usedFallback: true,
          };
        }
      }
    }

    if (config.polarFallback === 'lmt_6am') {
      // First LMT 06:00 strictly >= jdUtSearchStart (fixes Eastern Hemisphere -1 day shift!)
      const solarDay = Math.floor(
        jdUtSearchStart + observer.longitude / 360 + 0.5 + 1e-7,
      );
      let sunriseJdUt = solarDay - 0.5 - observer.longitude / 360 + 0.25;
      if (sunriseJdUt < jdUtSearchStart - 1e-7) {
        sunriseJdUt += 1.0;
      }
      return {
        sunriseJdUt,
        sunsetJdUt: sunriseJdUt + 0.5,
        polarCondition,
        usedFallback: true,
      };
    }

    return {
      sunriseJdUt: primary.riseCode === 0 ? primary.sunriseVal : null,
      sunsetJdUt: primary.setCode === 0 ? primary.sunsetVal : null,
      polarCondition,
      usedFallback: false,
    };
  }

  dispose(): void {
    if (!this.mod) return;
    if (this.initialized) {
      this.mod._jyotish_swe_close();
    }
    this.cleanupBuffers();
    this.mod = null;
    this.initialized = false;
    this.epheFilesMounted = false;
    this.initPromise = null;
    this.currentSidMode = null;
  }
}
