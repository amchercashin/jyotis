import { useEffect, useMemo, useState } from 'react';
import {
  fromJd,
  jdUtToLocalDateTime,
  periodLocalTimeToJd,
  toGregorianLocalDateTime,
  type GeoCoordinates,
} from '@jyotish/core';
import type { CityRecord, TimezoneResolution } from '@jyotish/geo';
import { resolveHistoricalTimezone } from '../services/geoService.ts';
import { parseOffsetHm } from '../utils/chartHelpers.ts';

interface BirthLocation {
  latitude: number;
  longitude: number;
  elevationMeters: number | undefined;
  regionCode: string | undefined;
  ianaTimezone: string;
  utcOffsetMinutes: number;
  isManualOffset: boolean;
}

/** A local wall time is kept when the user corrects the event location.
 * "Now", by contrast, always denotes the same absolute instant. */
export interface EventSelection {
  time: string | null;
  city: CityRecord | null;
  fixed: number | null;
  fold: number | null;
}
export const NOW_AT_BIRTHPLACE: EventSelection = {
  time: null,
  city: null,
  fixed: null,
  fold: null,
};

function offsetAtInstant(jd: number, zone: string) {
  try {
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      timeZoneName: 'longOffset',
    })
      .formatToParts(fromJd(jd))
      .find((p) => p.type === 'timeZoneName')?.value;
    if (formatted === 'GMT' || formatted === 'UTC') return 0;
    return formatted ? parseOffsetHm(formatted.replace(/^GMT/, '')) : null;
  } catch {
    return null;
  }
}

export function useEventTime(selection: EventSelection, birth: BirthLocation, nowJd: number) {
  const { time, city, fixed, fold } = selection;
  const zone = city?.ianaTimezone ?? birth.ianaTimezone;
  const fixedOffset =
    fixed ??
    (!city && (birth.isManualOffset || !zone || zone === 'UTC')
      ? birth.utcOffsetMinutes
      : zone === 'UTC'
        ? 0
        : null);
  const longitude = city?.longitude ?? birth.longitude;
  const latitude = city?.latitude ?? birth.latitude;
  const elevationMeters = city ? undefined : birth.elevationMeters;
  const regionCode = city ? city.regionCode : birth.regionCode;
  const observer: GeoCoordinates = useMemo(
    () => ({
      latitude,
      longitude,
      ...(elevationMeters !== undefined ? { elevationMeters } : {}),
    }),
    [latitude, longitude, elevationMeters],
  );
  const [retry, setRetry] = useState(0);
  const invalid = time !== null && periodLocalTimeToJd(time, 0) === null;
  const query = useMemo(
    () =>
      time && !invalid && fixedOffset === null
        ? { zone, local: toGregorianLocalDateTime(time + ':00'), longitude, regionCode, retry }
        : null,
    [time, invalid, zone, fixedOffset, longitude, regionCode, retry],
  );
  const [result, setResult] = useState<{
    query: NonNullable<typeof query>;
    zone: TimezoneResolution | null;
  } | null>(null);
  useEffect(() => {
    if (!query) return;
    let active = true;
    void resolveHistoricalTimezone(query.zone, query.local, query.longitude, query.regionCode)
      .catch(() => null)
      .then((zone) => {
        if (active) setResult({ query, zone });
      });
    return () => {
      active = false;
    };
  }, [query]);
  const currentOffset = useMemo(
    () => (time === null && fixedOffset === null ? offsetAtInstant(nowJd, zone) : null),
    [time, fixedOffset, nowJd, zone],
  );
  // Do not display a previous city's calculation while this one is pending.
  const pending = Boolean(query && result?.query !== query);
  const resolution = result?.query === query ? result.zone : null;
  const choices = resolution?.isAmbiguousDst
    ? [...new Set(resolution.ambiguousOffsets?.map((a) => a.utcOffsetMinutes))]
    : [];
  const offset =
    fixedOffset ??
    currentOffset ??
    (choices.length > 1
      ? fold !== null && choices.includes(fold)
        ? fold
        : null
      : (resolution?.utcOffsetMinutes ?? null));
  const problem = invalid
    ? 'invalid'
    : pending
      ? 'pending'
      : resolution?.isNonExistentGap
        ? 'gap'
        : choices.length > 1 && offset === null
          ? 'fold'
          : resolution?.sourceType === 'lmt_fallback' || offset === null
            ? 'zone'
            : null;
  const targetJd =
    problem || offset === null ? null : time === null ? nowJd : periodLocalTimeToJd(time, offset);
  // Truncate only the live input to a minute. Dasha boundaries are rounded for display.
  const date =
    time ??
    (offset === null
      ? ''
      : jdUtToLocalDateTime(nowJd - 0.5 / 1440, offset).dateTime.replace(' ', 'T'));
  return {
    date,
    targetJd,
    offset,
    observer,
    choices,
    problem,
    resolution,
    fixed: fixedOffset !== null,
    retry: () => setRetry((v) => v + 1),
  };
}
export type EventTime = ReturnType<typeof useEventTime>;
