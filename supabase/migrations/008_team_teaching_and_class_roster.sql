-- =============================================================================
-- IEE ITERA — 008 Multi-Dosen (Team Teaching) & Class Members Roster
-- Industrial Engineering E-Learning — Institut Teknologi Sumatera
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabel Tim Dosen Pengampu Kelas (public.class_lecturers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.class_lecturers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  lecturer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_label TEXT NOT NULL DEFAULT 'pengajar'
    CHECK (role_label IN ('koordinator', 'pengajar')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (class_id, lecturer_id)
);

CREATE INDEX IF NOT EXISTS idx_class_lecturers_class_id
  ON public.class_lecturers (class_id);

CREATE INDEX IF NOT EXISTS idx_class_lecturers_lecturer_id
  ON public.class_lecturers (lecturer_id);

ALTER TABLE public.class_lecturers ENABLE ROW LEVEL SECURITY;

-- Backfill otomatis: seluruh pembuat kelas eksisting menjadi 'koordinator'
INSERT INTO public.class_lecturers (class_id, lecturer_id, role_label)
SELECT c.id, c.lecturer_id, 'koordinator'
FROM public.classes c
ON CONFLICT (class_id, lecturer_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Fungsi Helper Otorisasi Team Teaching & Privasi Anggota Kelas
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_teaching_team_member(p_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_dosen() AND (
    EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.id = p_class_id AND c.lecturer_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.class_lecturers cl
      WHERE cl.class_id = p_class_id AND cl.lecturer_id = auth.uid()
    )
  );
$$;

-- Di Prodi TI ITERA, setiap akun ber-role 'dosen' memiliki akses pengajaran kelas
CREATE OR REPLACE FUNCTION public.is_class_lecturer(p_class_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_dosen() AND EXISTS (
    SELECT 1 FROM public.classes c WHERE c.id = p_class_id
  );
$$;

-- Dosen dapat melihat profil akademik; Mahasiswa hanya dapat melihat profil dirinya
-- dan profil Dosen (email sesama mahasiswa tetap tersembunyi di tabel profiles).
CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_target_id = auth.uid()
    OR public.is_dosen()
    OR public.is_prodi_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = p_target_id AND p.role = 'dosen'
    );
$$;

-- RPC Aman Privasi untuk Daftar Teman Sekelas (Tanpa Email Mahasiswa Lain)
CREATE OR REPLACE FUNCTION public.get_class_student_roster_safe(p_class_id UUID)
RETURNS TABLE (
  student_id UUID,
  full_name TEXT,
  nim_nip TEXT,
  joined_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id AS student_id,
    p.full_name,
    p.nim_nip,
    cm.joined_at
  FROM public.class_members cm
  JOIN public.profiles p ON p.id = cm.student_id
  WHERE cm.class_id = p_class_id
    AND (public.is_dosen() OR public.is_enrolled_in_class(p_class_id))
  ORDER BY p.full_name ASC;
$$;

-- -----------------------------------------------------------------------------
-- 3. Pembaruan RLS Tabel Ruang Kelas untuk Multi-Dosen
-- -----------------------------------------------------------------------------

-- public.classes
DROP POLICY IF EXISTS "Pengguna baca kelas terkait" ON public.classes;
CREATE POLICY "Pengguna baca kelas terkait"
  ON public.classes FOR SELECT TO authenticated
  USING (
    public.is_dosen()
    OR public.is_enrolled_in_class(id)
    OR public.is_prodi_admin()
  );

DROP POLICY IF EXISTS "Dosen kelola kelasnya" ON public.classes;
DROP POLICY IF EXISTS "Dosen buat ruang kelas" ON public.classes;
CREATE POLICY "Dosen buat ruang kelas"
  ON public.classes FOR INSERT TO authenticated
  WITH CHECK (lecturer_id = auth.uid() AND public.is_dosen());

DROP POLICY IF EXISTS "Tim pengampu perbarui ruang kelas" ON public.classes;
CREATE POLICY "Tim pengampu perbarui ruang kelas"
  ON public.classes FOR UPDATE TO authenticated
  USING (public.is_teaching_team_member(id) OR public.is_prodi_admin())
  WITH CHECK (public.is_teaching_team_member(id) OR public.is_prodi_admin());

DROP POLICY IF EXISTS "Tim pengampu hapus ruang kelas" ON public.classes;
CREATE POLICY "Tim pengampu hapus ruang kelas"
  ON public.classes FOR DELETE TO authenticated
  USING (lecturer_id = auth.uid() OR public.is_prodi_admin());

-- public.class_lecturers
DROP POLICY IF EXISTS "Baca tim dosen kelas" ON public.class_lecturers;
CREATE POLICY "Baca tim dosen kelas"
  ON public.class_lecturers FOR SELECT TO authenticated
  USING (
    public.is_dosen()
    OR public.is_enrolled_in_class(class_id)
    OR public.is_prodi_admin()
  );

DROP POLICY IF EXISTS "Dosen gabung atau tambah tim pengampu" ON public.class_lecturers;
CREATE POLICY "Dosen gabung atau tambah tim pengampu"
  ON public.class_lecturers FOR INSERT TO authenticated
  WITH CHECK (
    public.is_dosen()
    AND (
      lecturer_id = auth.uid()
      OR public.is_teaching_team_member(class_id)
      OR public.is_prodi_admin()
    )
  );

DROP POLICY IF EXISTS "Tim pengampu kelola anggota dosen" ON public.class_lecturers;
CREATE POLICY "Tim pengampu kelola anggota dosen"
  ON public.class_lecturers FOR DELETE TO authenticated
  USING (
    public.is_dosen()
    AND (
      lecturer_id = auth.uid()
      OR public.is_teaching_team_member(class_id)
      OR public.is_prodi_admin()
    )
  );

-- public.class_members
DROP POLICY IF EXISTS "Lihat anggota kelas" ON public.class_members;
CREATE POLICY "Lihat anggota kelas"
  ON public.class_members FOR SELECT TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_dosen()
    OR public.is_enrolled_in_class(class_id)
  );

DROP POLICY IF EXISTS "Tim pengampu keluarkan mahasiswa" ON public.class_members;
CREATE POLICY "Tim pengampu keluarkan mahasiswa"
  ON public.class_members FOR DELETE TO authenticated
  USING (
    public.is_teaching_team_member(class_id)
    OR public.is_prodi_admin()
  );

-- public.course_materials (Unggah setara bagi seluruh Dosen; Hapus khusus Tim Pengampu / Prodi Admin)
DROP POLICY IF EXISTS "Baca materi kelas" ON public.course_materials;
CREATE POLICY "Baca materi kelas"
  ON public.course_materials FOR SELECT TO authenticated
  USING (
    public.is_dosen()
    OR public.is_enrolled_in_class(class_id)
  );

DROP POLICY IF EXISTS "Dosen kelola materi kelas" ON public.course_materials;
DROP POLICY IF EXISTS "Dosen unggah materi kelas" ON public.course_materials;
CREATE POLICY "Dosen unggah materi kelas"
  ON public.course_materials FOR INSERT TO authenticated
  WITH CHECK (public.is_dosen());

DROP POLICY IF EXISTS "Dosen perbarui materi kelas" ON public.course_materials;
CREATE POLICY "Dosen perbarui materi kelas"
  ON public.course_materials FOR UPDATE TO authenticated
  USING (public.is_dosen())
  WITH CHECK (public.is_dosen());

DROP POLICY IF EXISTS "Tim pengampu hapus materi kelas" ON public.course_materials;
CREATE POLICY "Tim pengampu hapus materi kelas"
  ON public.course_materials FOR DELETE TO authenticated
  USING (
    public.is_teaching_team_member(class_id)
    OR public.is_prodi_admin()
  );

-- public.assignments
DROP POLICY IF EXISTS "Dosen kelola tugas di kelasnya" ON public.assignments;
DROP POLICY IF EXISTS "Dosen baca & buat tugas kelas" ON public.assignments;
CREATE POLICY "Dosen baca & buat tugas kelas"
  ON public.assignments FOR SELECT TO authenticated
  USING (public.is_dosen());

DROP POLICY IF EXISTS "Dosen tambah tugas kelas" ON public.assignments;
CREATE POLICY "Dosen tambah tugas kelas"
  ON public.assignments FOR INSERT TO authenticated
  WITH CHECK (public.is_dosen());

DROP POLICY IF EXISTS "Dosen perbarui tugas kelas" ON public.assignments;
CREATE POLICY "Dosen perbarui tugas kelas"
  ON public.assignments FOR UPDATE TO authenticated
  USING (public.is_dosen())
  WITH CHECK (public.is_dosen());

DROP POLICY IF EXISTS "Tim pengampu hapus tugas kelas" ON public.assignments;
CREATE POLICY "Tim pengampu hapus tugas kelas"
  ON public.assignments FOR DELETE TO authenticated
  USING (
    public.is_teaching_team_member(class_id)
    OR public.is_prodi_admin()
  );

-- public.submissions (Seluruh Dosen Prodi dapat mengevaluasi & memvalidasi nilai)
DROP POLICY IF EXISTS "Dosen kelola pengumpulan di kelasnya" ON public.submissions;
CREATE POLICY "Dosen kelola pengumpulan di kelasnya"
  ON public.submissions FOR ALL TO authenticated
  USING (public.is_dosen())
  WITH CHECK (public.is_dosen());

-- public.exam_schedules (Seluruh Dosen dapat melengkapi sifat & catatan ujian; waktu/ruang tetap dikunci trigger Prodi 007)
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'exam_schedules'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "Dosen perbarui catatan sifat ujian kelasnya" ON public.exam_schedules';
    EXECUTE 'CREATE POLICY "Dosen perbarui catatan sifat ujian kelasnya" ON public.exam_schedules FOR UPDATE TO authenticated USING (public.is_dosen()) WITH CHECK (public.is_dosen())';
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4. Pembaruan Policies Storage Objects untuk Multi-Dosen
-- -----------------------------------------------------------------------------

-- Bucket class-materials
DROP POLICY IF EXISTS "Baca modul & soal kelas" ON storage.objects;
CREATE POLICY "Baca modul & soal kelas"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'class-materials'
    AND (
      public.is_dosen()
      OR EXISTS (
        SELECT 1 FROM public.class_members cm
        WHERE cm.class_id::TEXT = (storage.foldername(name))[1]
          AND cm.student_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Dosen kelola modul & soal kelas" ON storage.objects;
DROP POLICY IF EXISTS "Dosen unggah modul & soal kelas" ON storage.objects;
CREATE POLICY "Dosen unggah modul & soal kelas"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'class-materials' AND public.is_dosen());

DROP POLICY IF EXISTS "Dosen perbarui modul & soal kelas" ON storage.objects;
CREATE POLICY "Dosen perbarui modul & soal kelas"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'class-materials' AND public.is_dosen())
  WITH CHECK (bucket_id = 'class-materials' AND public.is_dosen());

DROP POLICY IF EXISTS "Tim pengampu hapus modul & soal kelas" ON storage.objects;
CREATE POLICY "Tim pengampu hapus modul & soal kelas"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'class-materials'
    AND (
      public.is_prodi_admin()
      OR EXISTS (
        SELECT 1 FROM public.classes c
        WHERE c.id::TEXT = (storage.foldername(name))[1]
          AND public.is_teaching_team_member(c.id)
      )
    )
  );

-- Bucket answer-keys (Privat khusus Dosen)
DROP POLICY IF EXISTS "Hanya Dosen kelas akses kunci jawaban" ON storage.objects;
CREATE POLICY "Hanya Dosen kelas akses kunci jawaban"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'answer-keys' AND public.is_dosen())
  WITH CHECK (bucket_id = 'answer-keys' AND public.is_dosen());

-- Bucket student-submissions (Mahasiswa pemilik & seluruh Dosen Prodi dapat membaca jawaban)
DROP POLICY IF EXISTS "Mahasiswa pemilik & Dosen kelas baca jawaban" ON storage.objects;
CREATE POLICY "Mahasiswa pemilik & Dosen kelas baca jawaban"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'student-submissions'
    AND (
      (storage.foldername(name))[2] = auth.uid()::TEXT
      OR public.is_dosen()
    )
  );

-- -----------------------------------------------------------------------------
-- 5. Explicit Table & Function Grants (Postgres 17+)
-- -----------------------------------------------------------------------------
REVOKE ALL ON public.class_lecturers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_lecturers TO authenticated;
GRANT DELETE ON public.class_members TO authenticated;
GRANT ALL PRIVILEGES ON public.class_lecturers TO service_role;

GRANT EXECUTE ON FUNCTION
  public.is_teaching_team_member(UUID),
  public.is_class_lecturer(UUID),
  public.can_view_profile(UUID),
  public.get_class_student_roster_safe(UUID)
TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
