import { channelKey } from './channel.ts';
import Dexie, { type EntityTable } from 'dexie';
import type { SavedChartRecord } from '@jyotish/core';

export interface IndexedCityRow {
  id: number;
  nameRu: string;
  nameEn: string;
  aliases: string[];
  tokens: string[];
  country: string;
  regionCode?: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
  population: number;
}

export interface MetaRow {
  key: string;
  value: string;
}

class JyotishDatabase extends Dexie {
  charts!: EntityTable<SavedChartRecord, 'id'>;
  cities!: EntityTable<IndexedCityRow, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor() {
    super(channelKey('jyotish-workbench-db'));
    this.version(1).stores({
      charts: 'id, name, updatedAt, *tags',
      cities: 'id, nameRuLower, nameEnLower, population',
      meta: 'key',
    });
    this.version(2).stores({
      charts: 'id, name, updatedAt, deletedAt, *tags',
      cities: 'id, *tokens, population',
      meta: 'key',
    });
  }
}

export const db = new JyotishDatabase();
