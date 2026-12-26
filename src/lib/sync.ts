import { supabase } from './supabase';

export type PortalDB = Record<string, unknown>;

export function isMissingRpcError(e: unknown): boolean {
  const msg = (e instanceof Error ? e.message : String(e ?? '')).toLowerCase();
  return msg.includes('could not find the function') || msg.includes('schema cache');
}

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

export async function fetchStudentPortalData(): Promise<PortalDB> {
  const { data, error } = await supabase.rpc('student_portal_data');
  if (error) throw new Error(error.message);
  return (data && typeof data === 'object' ? data : {}) as PortalDB;
}

export async function fetchPublicSiteSettings(): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.rpc('public_site_settings');
  if (error) throw new Error(error.message);
  return (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
}

export async function submitEnrollmentApplication(application: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase.rpc('submit_enrollment_application', { p_application: application });
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchApplicationStatus(reference: string): Promise<any | null> {
  const { data, error } = await supabase.rpc('enrollment_application_status', { p_reference: reference });
  if (error) throw new Error(error.message);
  return data || null;
}
