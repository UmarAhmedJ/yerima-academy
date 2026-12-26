import { supabase } from './supabase';
import type { Role, SessionUser } from './store';

export interface AccountProfile {
  id: string;
  name: string;
  username: string;
  role: Role;
  admissionNo?: string | null;
  active?: boolean;
}

function friendly(message: string): string {
  const m = (message || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'Incorrect username or password. Please try again.';
  if (m.includes('banned')) return 'This account has been disabled by the Administrator.';
  if (m.includes('email not confirmed')) return 'This account is not confirmed yet. Ask the Administrator to check it.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'That username is already in use.';
  if (m.includes('failed to fetch') || m.includes('networkerror')) return 'Cannot reach the school database right now. Check your internet connection and try again.';
  if (m.includes('schema cache') || m.includes('could not find the function')) return 'The school database is missing its account functions. Run the latest Supabase migration in the SQL Editor.';
  return message || 'Something went wrong. Please try again.';
}

export function loginEmail(username: string): string {
  const local = username.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'user';
  return `${local}@yara.local`;
}

function profileFromRow(row: any): AccountProfile {
  return {
    id: row.id,
    name: row.display_name,
    username: row.username,
    role: row.role as Role,
    admissionNo: row.admission_no ?? null,
    active: row.active !== false,
  };
}

export function sessionFromProfile(profile: AccountProfile, account?: { classes?: string[]; subjects?: string[] } | null): SessionUser {
  return {
    id: profile.id,
    name: profile.name,
    username: profile.username,
    role: profile.role,
    classes: account?.classes || [],
    subjects: profile.role === 'teacher' ? account?.subjects : undefined,
    admissionNo: profile.admissionNo || undefined,
  };
}

async function fetchProfile(userId: string): Promise<AccountProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id,username,display_name,role,admission_no,active')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(friendly(error.message));
  return data ? profileFromRow(data) : null;
}

export async function signInWithUsername(username: string, password: string): Promise<AccountProfile> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password });
  if (error || !data.session) throw new Error(friendly(error?.message || 'Sign-in failed.'));
  let profile: AccountProfile | null = null;
  try {
    profile = await fetchProfile(data.session.user.id);
  } catch (e) {
    await supabase.auth.signOut().catch(() => undefined);
    throw e;
  }
  if (!profile) {
    await supabase.auth.signOut().catch(() => undefined);
    throw new Error('Your sign-in is not linked to a portal profile. Ask the Administrator to check your account.');
  }
  if (profile.active === false) {
    await supabase.auth.signOut().catch(() => undefined);
    throw new Error('This account has been disabled by the Administrator.');
  }
  return profile;
}

export async function signOutAuth(): Promise<void> {
  try { await supabase.auth.signOut(); } catch { /* session already gone */ }
}

export function onAuthSignedOut(callback: () => void) {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback();
  });
  return data.subscription;
}

export async function getCurrentProfile(): Promise<AccountProfile | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(friendly(error.message));
  if (!data.session) return null;
  const profile = await fetchProfile(data.session.user.id);
  if (!profile || profile.active === false) {
    await supabase.auth.signOut().catch(() => undefined);
    return null;
  }
  return profile;
}

export async function bootstrapAdmin(name: string, username: string, password: string): Promise<AccountProfile> {
  const { data, error } = await supabase.rpc('bootstrap_admin', { p_name: name, p_username: username, p_password: password });
  if (error) throw new Error(friendly(error.message));
  return data as AccountProfile;
}

export async function getSetupState(): Promise<{ needsSetup: boolean }> {
  const { data, error } = await supabase.rpc('portal_setup_state');
  if (error) throw new Error(friendly(error.message));
  return data as { needsSetup: boolean };
}

export async function createAccount(input: { name: string; username: string; password: string; role: Role; admissionNo?: string }): Promise<AccountProfile> {
  const { data, error } = await supabase.rpc('admin_create_account', {
    p_name: input.name,
    p_username: input.username,
    p_password: input.password,
    p_role: input.role,
    p_admission_no: input.admissionNo ?? null,
  });
  if (error) throw new Error(friendly(error.message));
  return data as AccountProfile;
}

export async function updateAccount(input: { id: string; name: string; username: string; role: Role; admissionNo?: string }): Promise<AccountProfile> {
  const { data, error } = await supabase.rpc('admin_update_account', {
    p_id: input.id,
    p_name: input.name,
    p_username: input.username,
    p_role: input.role,
    p_admission_no: input.admissionNo ?? null,
  });
  if (error) throw new Error(friendly(error.message));
  return data as AccountProfile;
}

export async function setAccountPassword(id: string, password: string): Promise<void> {
  const { error } = await supabase.rpc('admin_set_password', { p_id: id, p_password: password });
  if (error) throw new Error(friendly(error.message));
}

export async function setAccountActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_active', { p_id: id, p_active: active });
  if (error) throw new Error(friendly(error.message));
}

export async function setOwnPhoto(photo: string): Promise<void> {
  const { error } = await supabase.rpc('set_own_photo', { p_photo: photo || null });
  if (error) throw new Error(friendly(error.message));
}

export async function changeOwnPassword(username: string, currentPassword: string, newPassword: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password: currentPassword });
  if (error) throw new Error('Current password is incorrect. If you have forgotten it, ask the Administrator to reset it for you.');
  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) throw new Error(friendly(updateError.message));
}
