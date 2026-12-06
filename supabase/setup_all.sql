-- =============================================================================
-- IEE ITERA — ONE-CLICK MASTER SUPABASE SETUP (001 + 002 + 003)
-- Salin seluruh isi file ini ke Supabase SQL Editor lalu klik RUN.
-- Aman dijalankan berulang (idempoten).
-- Setelah selesai, jalankan: npm run seed:dummy
-- =============================================================================

-- =============================================================================
-- IEE ITERA â€” 001 Initial Database Schema, Triggers & Student Safe Views
-- Industrial Engineering E-Learning â€” Institut Teknologi Sumatera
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


-- =============================================================================
-- IEE ITERA â€” 002 Row Level Security (RLS) & 4 PDF Storage Buckets
-- Industrial Engineering E-Learning â€” Institut Teknologi Sumatera
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Aktifkan Row Level Security pada Seluruh Tabel
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.berita_acara ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. Fungsi Helper Otorisasi Peran
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_dosen()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'dosen'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_prodi_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'dosen'
      AND is_prodi_admin = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_enrolled_in_class(p_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.class_members cm
    WHERE cm.class_id = p_class_id
      AND cm.student_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_class_lecturer(p_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes c
    WHERE c.id = p_class_id
      AND c.lecturer_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_enrolled_for_assignment(p_assignment_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.class_members cm ON cm.class_id = a.class_id
    WHERE a.id::TEXT = p_assignment_id
      AND cm.student_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_target_id = auth.uid()
    OR public.is_prodi_admin()
    OR EXISTS (
      SELECT 1
      FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE cm.student_id = p_target_id
        AND c.lecturer_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE c.lecturer_id = p_target_id
        AND cm.student_id = auth.uid()
    );
$$;

-- -----------------------------------------------------------------------------
-- 3. Policies Tabel (Idempoten)
-- -----------------------------------------------------------------------------

-- public.profiles
DROP POLICY IF EXISTS "Profil dibaca pengguna login" ON public.profiles;
DROP POLICY IF EXISTS "Profil dibaca sesuai relasi akademik" ON public.profiles;
CREATE POLICY "Profil dibaca sesuai relasi akademik"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.can_view_profile(id));

DROP POLICY IF EXISTS "Update profil pribadi" ON public.profiles;
CREATE POLICY "Update profil pribadi"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND is_prodi_admin = (SELECT p.is_prodi_admin FROM public.profiles p WHERE p.id = auth.uid())
  );

-- public.academic_schedules
DROP POLICY IF EXISTS "Publik baca jadwal" ON public.academic_schedules;
CREATE POLICY "Publik baca jadwal"
  ON public.academic_schedules FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Prodi Admin kelola jadwal" ON public.academic_schedules;
CREATE POLICY "Prodi Admin kelola jadwal"
  ON public.academic_schedules FOR ALL TO authenticated
  USING (public.is_prodi_admin())
  WITH CHECK (public.is_prodi_admin());

-- public.berita_acara
DROP POLICY IF EXISTS "Publik baca berita acara" ON public.berita_acara;
CREATE POLICY "Publik baca berita acara"
  ON public.berita_acara FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Prodi Admin kelola berita acara" ON public.berita_acara;
CREATE POLICY "Prodi Admin kelola berita acara"
  ON public.berita_acara FOR ALL TO authenticated
  USING (public.is_prodi_admin())
  WITH CHECK (public.is_prodi_admin());

-- public.classes
DROP POLICY IF EXISTS "Pengguna login baca daftar kelas" ON public.classes;
DROP POLICY IF EXISTS "Pengguna baca kelas terkait" ON public.classes;
CREATE POLICY "Pengguna baca kelas terkait"
  ON public.classes FOR SELECT TO authenticated
  USING (
    lecturer_id = auth.uid()
    OR public.is_enrolled_in_class(id)
    OR public.is_prodi_admin()
  );

DROP POLICY IF EXISTS "Dosen kelola kelasnya" ON public.classes;
CREATE POLICY "Dosen kelola kelasnya"
  ON public.classes FOR ALL TO authenticated
  USING (lecturer_id = auth.uid() AND public.is_dosen())
  WITH CHECK (lecturer_id = auth.uid() AND public.is_dosen());

-- public.class_members
DROP POLICY IF EXISTS "Lihat anggota kelas" ON public.class_members;
CREATE POLICY "Lihat anggota kelas"
  ON public.class_members FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_class_lecturer(class_id)
  );

DROP POLICY IF EXISTS "Mahasiswa gabung kelas" ON public.class_members;

-- public.course_materials
DROP POLICY IF EXISTS "Baca materi kelas" ON public.course_materials;
CREATE POLICY "Baca materi kelas"
  ON public.course_materials FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.class_members cm
      WHERE cm.class_id = course_materials.class_id AND cm.student_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Dosen kelola materi kelas" ON public.course_materials;
CREATE POLICY "Dosen kelola materi kelas"
  ON public.course_materials FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()
    )
  );

-- public.assignments (Hanya Dosen pengampu; Mahasiswa wajib memakai student_assignments_safe_view)
DROP POLICY IF EXISTS "Dosen kelola tugas di kelasnya" ON public.assignments;
CREATE POLICY "Dosen kelola tugas di kelasnya"
  ON public.assignments FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = assignments.class_id AND c.lecturer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = assignments.class_id AND c.lecturer_id = auth.uid()
    )
  );

-- public.submissions (Hanya Dosen pengampu; Mahasiswa wajib memakai student_submissions_safe_view & API Service Role)
DROP POLICY IF EXISTS "Dosen kelola pengumpulan di kelasnya" ON public.submissions;
CREATE POLICY "Dosen kelola pengumpulan di kelasnya"
  ON public.submissions FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.classes c ON c.id = a.class_id
      WHERE a.id = submissions.assignment_id AND c.lecturer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.assignments a
      JOIN public.classes c ON c.id = a.class_id
      WHERE a.id = submissions.assignment_id AND c.lecturer_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 4. Konfigurasi 4 Bucket Storage (Batas 10 MB, Khusus application/pdf)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('academic-public', 'academic-public', TRUE, 10485760, ARRAY['application/pdf']),
  ('class-materials', 'class-materials', FALSE, 10485760, ARRAY['application/pdf']),
  ('answer-keys', 'answer-keys', FALSE, 10485760, ARRAY['application/pdf']),
  ('student-submissions', 'student-submissions', FALSE, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- 5. Policies Storage Objects (Idempoten)
-- -----------------------------------------------------------------------------

-- Bucket 1: academic-public (Berita Acara & Pengumuman PDF)
DROP POLICY IF EXISTS "Publik baca PDF akademik" ON storage.objects;
CREATE POLICY "Publik baca PDF akademik"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'academic-public');

DROP POLICY IF EXISTS "Prodi Admin kelola PDF akademik" ON storage.objects;
CREATE POLICY "Prodi Admin kelola PDF akademik"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'academic-public' AND public.is_prodi_admin())
  WITH CHECK (bucket_id = 'academic-public' AND public.is_prodi_admin());

-- Bucket 2: class-materials â€” Path: {class_id}/namafile.pdf
DROP POLICY IF EXISTS "Baca modul & soal kelas" ON storage.objects;
CREATE POLICY "Baca modul & soal kelas"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'class-materials'
    AND (
      EXISTS (
        SELECT 1 FROM public.classes c
        WHERE c.id::TEXT = (storage.foldername(name))[1]
          AND c.lecturer_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.class_members cm
        WHERE cm.class_id::TEXT = (storage.foldername(name))[1]
          AND cm.student_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Dosen kelola modul & soal kelas" ON storage.objects;
CREATE POLICY "Dosen kelola modul & soal kelas"
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id = 'class-materials'
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id::TEXT = (storage.foldername(name))[1]
        AND c.lecturer_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'class-materials'
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id::TEXT = (storage.foldername(name))[1]
        AND c.lecturer_id = auth.uid()
    )
  );

-- Bucket 3: answer-keys â€” Path: {class_id}/{assignment_id}_key.pdf (Privat hanya Dosen kelas)
DROP POLICY IF EXISTS "Hanya Dosen kelas akses kunci jawaban" ON storage.objects;
CREATE POLICY "Hanya Dosen kelas akses kunci jawaban"
  ON storage.objects FOR ALL TO authenticated
  USING (
    bucket_id = 'answer-keys'
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id::TEXT = (storage.foldername(name))[1]
        AND c.lecturer_id = auth.uid()
    )
  )
  WITH CHECK (
    bucket_id = 'answer-keys'
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id::TEXT = (storage.foldername(name))[1]
        AND c.lecturer_id = auth.uid()
    )
  );

-- Bucket 4: student-submissions â€” Path: {assignment_id}/{student_id}/jawaban.pdf
DROP POLICY IF EXISTS "Mahasiswa unggah jawaban miliknya" ON storage.objects;
CREATE POLICY "Mahasiswa unggah jawaban miliknya"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'student-submissions'
    AND NOT public.is_dosen()
    AND (storage.foldername(name))[2] = auth.uid()::TEXT
    AND public.is_enrolled_for_assignment((storage.foldername(name))[1])
  );

DROP POLICY IF EXISTS "Mahasiswa perbarui jawaban miliknya" ON storage.objects;
CREATE POLICY "Mahasiswa perbarui jawaban miliknya"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'student-submissions'
    AND NOT public.is_dosen()
    AND (storage.foldername(name))[2] = auth.uid()::TEXT
    AND public.is_enrolled_for_assignment((storage.foldername(name))[1])
  )
  WITH CHECK (
    bucket_id = 'student-submissions'
    AND NOT public.is_dosen()
    AND (storage.foldername(name))[2] = auth.uid()::TEXT
    AND public.is_enrolled_for_assignment((storage.foldername(name))[1])
  );

DROP POLICY IF EXISTS "Mahasiswa pemilik & Dosen kelas baca jawaban" ON storage.objects;
CREATE POLICY "Mahasiswa pemilik & Dosen kelas baca jawaban"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'student-submissions'
    AND (
      (storage.foldername(name))[2] = auth.uid()::TEXT
      OR EXISTS (
        SELECT 1
        FROM public.assignments a
        JOIN public.classes c ON c.id = a.class_id
        WHERE a.id::TEXT = (storage.foldername(name))[1]
          AND c.lecturer_id = auth.uid()
      )
    )
  );


-- =============================================================================
-- IEE ITERA â€” 003 Seed Data Contoh Jadwal Kuliah & Berita Acara TI ITERA
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor
-- =============================================================================

INSERT INTO public.academic_schedules (
  course_code, course_name, sks, semester, class_parallel,
  day_of_week, start_time, end_time, room, lecturer_name
)
SELECT v.course_code, v.course_name, v.sks, v.semester, v.class_parallel,
       v.day_of_week, v.start_time::TIME, v.end_time::TIME, v.room, v.lecturer_name
FROM (
  VALUES
    ('TI1101', 'Pengantar Teknik Industri', 2, 1, 'RA', 'Senin', '08:00', '09:40', 'GKU1-104', 'Dr. Ir. Bambang Kurniawan, M.T.'),
    ('TI1101', 'Pengantar Teknik Industri', 2, 1, 'RB', 'Senin', '10:00', '11:40', 'GKU1-104', 'Dr. Ir. Bambang Kurniawan, M.T.'),
    ('TI1202', 'Menggambar Teknik & CAD Industri', 3, 2, 'RC', 'Selasa', '13:00', '15:30', 'LAB-CAD-02', 'Fajar Ramadhan, S.T., M.T.'),
    ('TI2103', 'Penelitian Operasional I', 3, 3, 'RA', 'Senin', '07:30', '10:00', 'GK2-304', 'Dr. Eng. Ratna Dewi, S.T., M.T.'),
    ('TI2103', 'Penelitian Operasional I', 3, 3, 'RB', 'Senin', '10:30', '13:00', 'GK2-304', 'Dr. Eng. Ratna Dewi, S.T., M.T.'),
    ('TI2103', 'Penelitian Operasional I', 3, 3, 'RC', 'Rabu', '07:30', '10:00', 'GK2-305', 'Rina Wulandari, S.T., M.Sc.'),
    ('TI2105', 'Ergonomi & Perancangan Sistem Kerja', 3, 3, 'RA', 'Selasa', '09:30', '12:00', 'LAB-ERG-01', 'Ir. Ahmad Fauzi, M.Sc.'),
    ('TI2105', 'Ergonomi & Perancangan Sistem Kerja', 3, 3, 'RD', 'Kamis', '13:00', '15:30', 'LAB-ERG-01', 'Ir. Ahmad Fauzi, M.Sc.'),
    ('TI2107', 'Statistika Industri II', 3, 3, 'RA', 'Rabu', '13:00', '15:30', 'GK1-208', 'Nadia Putri, S.T., M.T.'),
    ('TI2204', 'Ekonomi Teknik', 3, 4, 'RB', 'Kamis', '09:30', '12:00', 'GK1-204', 'Dewi Lestari, S.T., M.B.A.'),
    ('TI3102', 'Pengendalian & Penjaminan Mutu', 3, 5, 'RA', 'Kamis', '07:30', '10:00', 'GK2-301', 'Hendra Wijaya, S.T., M.Eng.'),
    ('TI3102', 'Pengendalian & Penjaminan Mutu', 3, 5, 'RB', 'Kamis', '10:30', '13:00', 'GK2-301', 'Hendra Wijaya, S.T., M.Eng.'),
    ('TI3104', 'Perancangan Tata Letak Fasilitas', 3, 5, 'RA', 'Jumat', '08:00', '10:30', 'GKU-102', 'Dr. Rizky Pratama, S.T., M.T.'),
    ('TI3106', 'Perencanaan & Pengendalian Produksi', 3, 5, 'RC', 'Selasa', '07:30', '10:00', 'GK2-203', 'Arif Budiman, S.T., M.T.'),
    ('TI3205', 'Simulasi Sistem Industri', 3, 6, 'RD', 'Sabtu', '08:00', '10:30', 'LAB-SIM-01', 'Dian Permatasari, S.T., M.Eng.'),
    ('TI4101', 'Manajemen Rantai Pasok & Logistik', 3, 7, 'RA', 'Rabu', '10:00', '12:30', 'E-205', 'Dr. Eng. Ratna Dewi, S.T., M.T.'),
    ('TI4103', 'Analisis & Perancangan Sistem Informasi', 3, 7, 'RB', 'Jumat', '13:30', '16:00', 'LAB-SI-02', 'Yusuf Hidayat, S.T., M.T.'),
    ('TI4299', 'Seminar & Etika Rekayasa Industri', 2, 8, 'RA', 'Sabtu', '10:30', '12:10', 'GK2-401', 'Dr. Ir. Bambang Kurniawan, M.T.')
) AS v(course_code, course_name, sks, semester, class_parallel, day_of_week, start_time, end_time, room, lecturer_name)
WHERE NOT EXISTS (
  SELECT 1 FROM public.academic_schedules s
  WHERE s.course_code = v.course_code
    AND s.class_parallel = v.class_parallel
    AND s.day_of_week = v.day_of_week
    AND s.start_time = v.start_time::TIME
);

-- =============================================================================
-- PART 4: Explicit Schema & Table Grants (Supabase Postgres 17+ / 2026)
-- =============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON
  public.student_assignments_safe_view,
  public.student_submissions_safe_view
FROM anon;
GRANT SELECT ON public.academic_schedules, public.berita_acara TO anon;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.class_members TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.class_members FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.academic_schedules,
  public.berita_acara,
  public.classes,
  public.course_materials,
  public.assignments,
  public.submissions
TO authenticated;

GRANT SELECT ON
  public.student_assignments_safe_view,
  public.student_submissions_safe_view
TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION
  public.is_dosen(),
  public.is_prodi_admin(),
  public.is_enrolled_in_class(UUID),
  public.is_class_lecturer(UUID),
  public.is_enrolled_for_assignment(TEXT),
  public.can_view_profile(UUID)
TO authenticated;

NOTIFY pgrst, 'reload schema';

