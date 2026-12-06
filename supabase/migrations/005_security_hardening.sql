-- =============================================================================
-- IEE ITERA — 005 Security Hardening (Auth Trigger, RLS Tightening, Storage Guards)
-- Idempoten: aman dijalankan pada proyek Supabase yang sudah berjalan.
-- Jalankan di Supabase SQL Editor untuk menutup temuan audit keamanan pra-produksi.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Hardening Trigger handle_new_auth_user()
--    - Mencegah privilege escalation via client-supplied raw_user_meta_data.
--    - Role & is_prodi_admin HANYA dipercaya dari raw_app_meta_data (service_role)
--      atau derivasi ketat domain email resmi ITERA (default fail-closed: mahasiswa).
-- -----------------------------------------------------------------------------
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
    -- Fail-closed: email eksternal yang mendaftar langsung ke Supabase Auth
    -- tidak pernah bisa mengangkat dirinya sendiri menjadi dosen atau admin.
    v_role := 'mahasiswa'::public.user_role;
  END IF;

  -- Hak Admin Prodi HANYA boleh ditetapkan oleh server melalui raw_app_meta_data
  v_is_admin := CASE
    WHEN v_role = 'dosen'
      AND LOWER(TRIM(COALESCE(NEW.raw_app_meta_data->>'is_prodi_admin', 'false'))) = 'true'
      THEN TRUE
    ELSE FALSE
  END;

  INSERT INTO public.profiles (id, full_name, nim_nip, email, role, is_prodi_admin)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
      split_part(v_email, '@', 1)
    ),
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data->>'nim_nip'), ''),
      NEW.id::TEXT
    ),
    v_email,
    v_role,
    v_is_admin
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Helper RLS SECURITY DEFINER (Anti-Rekursi)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_enrolled_in_class(p_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.class_members cm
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
    SELECT 1
    FROM public.classes c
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
    -- Dosen pengampu dapat melihat profil mahasiswa di kelas miliknya
    OR EXISTS (
      SELECT 1
      FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE cm.student_id = p_target_id
        AND c.lecturer_id = auth.uid()
    )
    -- Mahasiswa dapat melihat profil dosen pengampu kelas yang diikutinya
    OR EXISTS (
      SELECT 1
      FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE c.lecturer_id = p_target_id
        AND cm.student_id = auth.uid()
    );
$$;

GRANT EXECUTE ON FUNCTION
  public.is_enrolled_in_class(UUID),
  public.is_class_lecturer(UUID),
  public.is_enrolled_for_assignment(TEXT),
  public.can_view_profile(UUID)
TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Perketat RLS public.profiles (Mencegah Directory Dump Email/NIM/NIP)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Profil dibaca pengguna login" ON public.profiles;
DROP POLICY IF EXISTS "Profil dibaca sesuai relasi akademik" ON public.profiles;
CREATE POLICY "Profil dibaca sesuai relasi akademik"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.can_view_profile(id));

-- -----------------------------------------------------------------------------
-- 4. Perketat RLS public.classes (Mencegah Enumerasi Join Code via REST API)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Pengguna login baca daftar kelas" ON public.classes;
DROP POLICY IF EXISTS "Pengguna baca kelas terkait" ON public.classes;
CREATE POLICY "Pengguna baca kelas terkait"
  ON public.classes FOR SELECT TO authenticated
  USING (
    lecturer_id = auth.uid()
    OR public.is_enrolled_in_class(id)
    OR public.is_prodi_admin()
  );

-- -----------------------------------------------------------------------------
-- 5. Kunci Enrollment public.class_members (Wajib Lewat Server Action Join Code)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Lihat anggota kelas" ON public.class_members;
CREATE POLICY "Lihat anggota kelas"
  ON public.class_members FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_class_lecturer(class_id)
  );

DROP POLICY IF EXISTS "Mahasiswa gabung kelas" ON public.class_members;
REVOKE INSERT, UPDATE, DELETE ON public.class_members FROM authenticated;
GRANT SELECT ON public.class_members TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. Perketat Storage RLS student-submissions (Wajib Terdaftar di Kelas Tugas)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 7. Defense-in-depth: Pastikan anon tidak punya akses pada Safe Views
-- -----------------------------------------------------------------------------
REVOKE ALL ON
  public.student_assignments_safe_view,
  public.student_submissions_safe_view
FROM anon;

NOTIFY pgrst, 'reload schema';
