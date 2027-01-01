import { AppState } from '../types';
import { normalizeMurojaahLinks } from './murojaahLinks';
import { normalizeSemester } from './calculations';
import { SEED_DATA, DEFAULT_CLASS_TARGETS } from '../data/seedData';
import { supabase, isSupabaseConfigured } from './supabaseClient';

interface AppStateRow {
  user_id: string;
  owner_email?: string | null;
  school: AppState['school'];
  classes: AppState['classes'];
  surah: AppState['surah'];
  journal: AppState['journal'];
  attendance: AppState['attendance'];
  targets: AppState['targets'];
  documents: AppState['documents'];
  murojaah_links: AppState['murojaahLinks'];
  updated_at?: string;
}

export { isSupabaseConfigured };

export async function saveUserStateToCloud(
  uid: string,
  state: AppState,
  ownerEmail?: string | null
): Promise<void> {
  if (!supabase || !uid) return;

  try {
    const payload: AppStateRow = {
      user_id: uid,
      owner_email: ownerEmail || null,
      school: {
        ...state.school,
        semester: normalizeSemester(state.school?.semester)
      },
      classes: state.classes,
      surah: state.surah,
      journal: state.journal || [],
      attendance: state.attendance || [],
      targets: state.targets || DEFAULT_CLASS_TARGETS,
      documents: state.documents || [],
      murojaah_links: normalizeMurojaahLinks(state.murojaahLinks)
    };

    const { error } = await supabase
      .from('app_states')
      .upsert(payload, { onConflict: 'user_id' });

    if (error) {
      console.warn('Supabase sync unavailable, keeping local storage:', error.message);
    }
  } catch (err: any) {
    console.warn('Supabase offline or unavailable, saving to local storage:', err?.message || err);
  }
}

export async function loadUserStateFromCloud(uid: string): Promise<AppState | null> {
  if (!supabase || !uid) return null;

  try {
    const { data, error } = await supabase
      .from('app_states')
      .select('school, classes, surah, journal, attendance, targets, documents, murojaah_links')
      .eq('user_id', uid)
      .maybeSingle();

    if (error) {
      console.warn('Supabase read unavailable, using local state:', error.message);
      return null;
    }

    if (!data) return null;

    const row = data as Partial<AppStateRow>;
    const normalizedDocs = Array.isArray(row.documents)
      ? row.documents.map((doc) => ({
          ...doc,
          semester: normalizeSemester(doc.semester),
          schoolSnapshot: doc.schoolSnapshot
            ? { ...doc.schoolSnapshot, semester: normalizeSemester(doc.schoolSnapshot.semester) }
            : doc.schoolSnapshot
        }))
      : [];

    return {
      school: {
        ...SEED_DATA.school,
        ...(row.school || {}),
        semester: normalizeSemester(row.school?.semester)
      },
      classes: row.classes || SEED_DATA.classes,
      surah: Array.isArray(row.surah) && row.surah.length > 0 ? row.surah : SEED_DATA.surah,
      journal: Array.isArray(row.journal) ? row.journal : [],
      attendance: Array.isArray(row.attendance) ? row.attendance : [],
      targets: row.targets || DEFAULT_CLASS_TARGETS,
      documents: normalizedDocs,
      murojaahLinks: normalizeMurojaahLinks(row.murojaah_links)
    };
  } catch (err: any) {
    console.warn('Supabase offline or unavailable, using local state:', err?.message || err);
    return null;
  }
}
