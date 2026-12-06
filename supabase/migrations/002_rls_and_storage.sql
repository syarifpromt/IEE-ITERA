-- =============================================================================
-- IEE ITERA — 002 Row Level Security (RLS) & 4 PDF Storage Buckets
-- Industrial Engineering E-Learning — Institut Teknologi Sumatera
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

-- public.class_members (Enrollment wajib lewat Server Action join_code via Service Role)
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

-- Bucket 2: class-materials — Path: {class_id}/namafile.pdf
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

-- Bucket 3: answer-keys — Path: {class_id}/{assignment_id}_key.pdf (Privat hanya Dosen kelas)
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

-- Bucket 4: student-submissions — Path: {assignment_id}/{student_id}/jawaban.pdf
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

-- -----------------------------------------------------------------------------
-- 6. Explicit Schema & Table Grants (Kompatibilitas Supabase Postgres 17+ / 2026)
-- -----------------------------------------------------------------------------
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
