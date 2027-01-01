-- Schema Database Supabase untuk Aplikasi Raport Tahassus MI Syuriyah
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.app_states (
  user_id TEXT PRIMARY KEY,
  owner_email TEXT,
  school JSONB NOT NULL DEFAULT '{}'::jsonb,
  classes JSONB NOT NULL DEFAULT '{}'::jsonb,
  surah JSONB NOT NULL DEFAULT '[]'::jsonb,
  journal JSONB NOT NULL DEFAULT '[]'::jsonb,
  attendance JSONB NOT NULL DEFAULT '[]'::jsonb,
  targets JSONB NOT NULL DEFAULT '{}'::jsonb,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  murojaah_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index untuk mempercepat pencarian berdasarkan waktu sinkronisasi terakhir
CREATE INDEX IF NOT EXISTS idx_app_states_updated_at
  ON public.app_states (updated_at DESC);

-- Otomatis perbarui kolom updated_at setiap ada perubahan data
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_app_states_updated_at ON public.app_states;
CREATE TRIGGER trg_app_states_updated_at
  BEFORE UPDATE ON public.app_states
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Aktifkan Row Level Security (RLS)
ALTER TABLE public.app_states ENABLE ROW LEVEL SECURITY;

-- Kebijakan akses berbasis Supabase Auth (direkomendasikan untuk produksi)
-- Setiap pengguna hanya dapat membaca, menambah, dan memperbarui datanya sendiri.
DROP POLICY IF EXISTS "Users can view own app state" ON public.app_states;
CREATE POLICY "Users can view own app state"
  ON public.app_states
  FOR SELECT
  USING (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can insert own app state" ON public.app_states;
CREATE POLICY "Users can insert own app state"
  ON public.app_states
  FOR INSERT
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can update own app state" ON public.app_states;
CREATE POLICY "Users can update own app state"
  ON public.app_states
  FOR UPDATE
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);

DROP POLICY IF EXISTS "Users can delete own app state" ON public.app_states;
CREATE POLICY "Users can delete own app state"
  ON public.app_states
  FOR DELETE
  USING (auth.uid()::text = user_id);

-- Catatan:
-- Jika aplikasi ini dipakai dengan login Supabase Auth, policy di atas sudah langsung aman.
-- Pastikan Anda juga mengaktifkan Auth provider (mis. Google atau Email) di Supabase Dashboard -> Authentication -> Providers.
