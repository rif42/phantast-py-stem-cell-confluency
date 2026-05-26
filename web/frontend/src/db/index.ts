import Dexie, { type EntityTable } from 'dexie';
import type { PipelineNode } from '../types';

export interface Preset {
  id: string;
  name: string;
  nodes: PipelineNode[];
  createdAt: Date;
}

export interface ResultRecord {
  id: string;
  imageName: string;
  confluency: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

const db = new Dexie('PhantomAppDB') as Dexie & {
  presets: EntityTable<Preset, 'id'>;
  results: EntityTable<ResultRecord, 'id'>;
  settings: EntityTable<SettingRecord, 'key'>;
};

db.version(1).stores({
  presets: 'id, name, createdAt',
  results: 'id, imageName, confluency, createdAt',
  settings: 'key',
});

export { db };
