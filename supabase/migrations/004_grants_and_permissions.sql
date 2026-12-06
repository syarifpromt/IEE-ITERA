-- =============================================================================
-- IEE ITERA — 004 Explicit Schema & Table Grants (Supabase Postgres 17+ / 2026)
-- Jalankan di Supabase SQL Editor agar role anon, authenticated, dan service_role
-- memiliki hak akses SQL yang tepat (sementara isolasi baris tetap dijaga RLS).
-- =============================================================================

-- 1. Hak akses dasar schema public
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Service Role (Backend Admin, Seeder Dummy, AI Grader 9Router)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;

-- 3. Pengunjung Publik (anon): HANYA baca Jadwal Kuliah & Berita Acara
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.academic_schedules, public.berita_acara TO anon;

-- 4. Pengguna Login (authenticated): Hak tabel yang selalu disaring ketat oleh RLS
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.academic_schedules,
  public.berita_acara,
  public.classes,
  public.class_members,
  public.course_materials,
  public.assignments,
  public.submissions
TO authenticated;

GRANT SELECT ON
  public.student_assignments_safe_view,
  public.student_submissions_safe_view
TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_dosen(), public.is_prodi_admin() TO authenticated;

-- 5. Segarkan schema cache PostgREST agar perubahan langsung aktif
NOTIFY pgrst, 'reload schema';
