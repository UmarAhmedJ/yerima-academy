import { supabase } from './supabase';

export type PortalDB = Record<string, unknown>;

export async function fetchPortalCollections(): Promise<PortalDB | null> {
  const { data, error } = await supabase.from('portal_records').select('collection,data');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return null;
  const db: PortalDB = {};
  for (const row of data as { collection: string; data: unknown }[]) db[row.collection] = row.data;
  return db;
}

export async function upsertPortalCollections(collections: PortalDB): Promise<void> {
  const entries = Object.entries(collections).filter(([, data]) => data !== null && data !== undefined);
  if (entries.length === 0) return;
  const rows = entries.map(([collection, data]) => ({ collection, data, updated_at: new Date().toISOString() }));
  const { error } = await supabase.from('portal_records').upsert(rows, { onConflict: 'collection' });
  if (error) throw new Error(error.message);
}

export async function deletePortalCollections(collections: string[]): Promise<void> {
  if (collections.length === 0) return;
  const { error } = await supabase.from('portal_records').delete().in('collection', collections);
  if (error) throw new Error(error.message);
}
