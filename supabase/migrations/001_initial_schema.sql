-- =============================================================================
-- IEE ITERA — 001 Initial Database Schema, Triggers & Student Safe Views
-- Industrial Engineering E-Learning — Institut Teknologi Sumatera
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tipe ENUM Domain IEE ITERA
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('mahasiswa', 'dosen');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM ('submitted', 'grading', 'ai_graded', 'ai_failed', 'validated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.ai_provider_type AS ENUM ('gemini', 'openai');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 1. Profil Pengguna + Trigger Otomatis dari Supabase Auth
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  nim_nip TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role public.user_role NOT NULL DEFAULT 'mahasiswa',
  is_prodi_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_app_role TEXT;
  v_role public.user_role;
  v_is_admin BOOLEAN;
BEGIN
  v_email := LOWER(TRIM(COALESCE(NEW.email, '')));
  -- Hanya percaya raw_app_meta_data (service_role) atau domain email ITERA;
  -- JANGAN pernah membaca role / is_prodi_admin dari raw_user_meta_data.
  v_app_role := LOWER(TRIM(COALESCE(NEW.raw_app_meta_data->>'role', '')));

  IF v_app_role = 'dosen' THEN
    v_role := 'dosen'::public.user_role;
  ELSIF v_app_role = 'mahasiswa' THEN
    v_role := 'mahasiswa'::public.user_role;
  ELSIF v_email LIKE '%@student.itera.ac.id' OR v_email LIKE '%.student.itera.ac.id' THEN
    v_role := 'mahasiswa'::public.user_role;
  ELSIF v_email LIKE '%@itera.ac.id' OR v_email LIKE '%@%.itera.ac.id' THEN
    v_role := 'dosen'::public.user_role;
  ELSE
    v_role := 'mahasiswa'::public.user_role;
  END IF;

  v_is_admin := CASE
    WHEN v_role = 'dosen'
      AND LOWER(TRIM(COALESCE(NEW.raw_app_meta_data->>'is_prodi_admin', 'false'))) = 'true'
      THEN TRUE
    ELSE FALSE
  END;

  INSERT INTO public.profiles (id, full_name, nim_nip, email, role, is_prodi_admin)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(v_email, '@', 1)),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'nim_nip'), ''), NEW.id::TEXT),
    v_email,
    v_role,
    v_is_admin
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 2. Jadwal Mata Kuliah Publik TI ITERA
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  sks INT NOT NULL CHECK (sks BETWEEN 1 AND 6),
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  class_parallel TEXT NOT NULL,
  day_of_week TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT NOT NULL,
  lecturer_name TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_academic_schedules_filter
  ON public.academic_schedules (semester, class_parallel, day_of_week);

-- -----------------------------------------------------------------------------
-- 3. Berita Acara & Pengumuman Resmi Prodi
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.berita_acara (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'berita_acara',
  summary TEXT,
  pdf_url TEXT NOT NULL,
  pdf_storage_path TEXT NOT NULL,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_berita_acara_published_at
  ON public.berita_acara (published_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Kelas & Keanggotaan Mahasiswa
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  class_parallel TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  join_code CHAR(6) UNIQUE NOT NULL,
  lecturer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_classes_lecturer_id
  ON public.classes (lecturer_id);

CREATE TABLE IF NOT EXISTS public.class_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(class_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_class_members_student_id
  ON public.class_members (student_id);

-- -----------------------------------------------------------------------------
-- 5. Tab 1 Kelas: Materi & Modul Perkuliahan PDF
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.course_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  meeting_number INT CHECK (meeting_number BETWEEN 1 AND 16),
  title TEXT NOT NULL,
  description TEXT,
  file_pdf_path TEXT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_materials_class_id
  ON public.course_materials (class_id, meeting_number);

-- -----------------------------------------------------------------------------
-- 6. Tab 2 Kelas: Tugas & Bobot Poin per Nomor Soal
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  instructions TEXT,
  question_pdf_path TEXT NOT NULL,
  answer_key_pdf_path TEXT NOT NULL,
  question_weights JSONB NOT NULL,
  max_score NUMERIC(5,2) NOT NULL DEFAULT 100,
  ai_grading_prompt TEXT,
  preferred_ai_provider public.ai_provider_type NOT NULL DEFAULT 'gemini',
  due_date TIMESTAMPTZ NOT NULL,
  allow_late_submission BOOLEAN NOT NULL DEFAULT TRUE,
  max_pdf_size_mb INT NOT NULL DEFAULT 10,
  max_pdf_pages INT NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_class_id
  ON public.assignments (class_id, due_date DESC);

-- -----------------------------------------------------------------------------
-- 7. Pengumpulan Mahasiswa, Draf AI (9Router) & Validasi Dosen
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_pdf_path TEXT NOT NULL,
  pdf_page_count INT NOT NULL DEFAULT 1,
  file_size_bytes BIGINT,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  status public.submission_status NOT NULL DEFAULT 'submitted',
  ai_provider_used public.ai_provider_type,
  ai_model_name TEXT,
  ai_score NUMERIC(5,2),
  ai_breakdown JSONB,
  ai_error_message TEXT,
  final_score NUMERIC(5,2),
  student_feedback JSONB,
  lecturer_note TEXT,
  validated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  validated_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id
  ON public.submissions (assignment_id, status);

CREATE INDEX IF NOT EXISTS idx_submissions_student_id
  ON public.submissions (student_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON public.submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Safe Views khusus Mahasiswa
-- (Menyembunyikan answer_key_pdf_path, ai_grading_prompt, dan draf AI sebelum
--  status = 'validated'; berjalan dengan owner privilege agar tetap aman meski
--  tabel dasar assignments & submissions dikunci RLS khusus dosen)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.student_assignments_safe_view AS
SELECT
  a.id,
  a.class_id,
  a.title,
  a.instructions,
  a.question_pdf_path,
  a.question_weights,
  a.max_score,
  a.due_date,
  a.allow_late_submission,
  a.max_pdf_size_mb,
  a.max_pdf_pages,
  a.created_at
FROM public.assignments a
WHERE EXISTS (
  SELECT 1
  FROM public.class_members cm
  WHERE cm.class_id = a.class_id
    AND cm.student_id = auth.uid()
);

CREATE OR REPLACE VIEW public.student_submissions_safe_view AS
SELECT
  s.id,
  s.assignment_id,
  s.student_id,
  s.submission_pdf_path,
  s.pdf_page_count,
  s.file_size_bytes,
  s.is_late,
  s.status,
  CASE WHEN s.status = 'validated' THEN s.final_score ELSE NULL END AS final_score,
  CASE WHEN s.status = 'validated' THEN s.student_feedback ELSE NULL END AS student_feedback,
  CASE WHEN s.status = 'validated' THEN s.lecturer_note ELSE NULL END AS lecturer_note,
  s.validated_at,
  s.submitted_at,
  s.updated_at
FROM public.submissions s
WHERE s.student_id = auth.uid();

GRANT SELECT ON public.student_assignments_safe_view TO authenticated;
GRANT SELECT ON public.student_submissions_safe_view TO authenticated;
