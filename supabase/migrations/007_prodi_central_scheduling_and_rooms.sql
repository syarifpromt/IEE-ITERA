-- =============================================================================
-- IEE ITERA — 007 Centralized Prodi Scheduling Authority & Campus Master Rooms
-- Industrial Engineering E-Learning — Institut Teknologi Sumatera
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabel Master Daftar Ruangan Perkuliahan & Ujian (public.campus_rooms)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campus_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT UNIQUE NOT NULL,
  building TEXT NOT NULL,
  room_type TEXT NOT NULL DEFAULT 'Kelas Teori'
    CHECK (room_type IN ('Kelas Teori', 'Laboratorium', 'Aula')),
  capacity INT NOT NULL DEFAULT 45 CHECK (capacity BETWEEN 5 AND 500),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campus_rooms_active
  ON public.campus_rooms (is_active, building, room_code);

ALTER TABLE public.campus_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Ruangan kampus dibaca pengguna login" ON public.campus_rooms;
CREATE POLICY "Ruangan kampus dibaca pengguna login"
  ON public.campus_rooms FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Prodi Admin kelola master ruangan" ON public.campus_rooms;
CREATE POLICY "Prodi Admin kelola master ruangan"
  ON public.campus_rooms FOR ALL TO authenticated
  USING (public.is_prodi_admin())
  WITH CHECK (public.is_prodi_admin());

GRANT ALL PRIVILEGES ON public.campus_rooms TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campus_rooms TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Kolom Semester/Angkatan pada public.exam_schedules & Penguncian Otoritas Prodi
--    (Hanya Pengelola Prodi yang berhak membuat, menghapus, atau mengubah
--     Tanggal, Jam, dan Ruangan ujian. Dosen Pengampu HANYA boleh memperbarui
--     exam_mode dan notes soal ujian kelasnya.)
-- -----------------------------------------------------------------------------
ALTER TABLE public.exam_schedules
  ADD COLUMN IF NOT EXISTS semester INT CHECK (semester BETWEEN 1 AND 8);

DROP POLICY IF EXISTS "Dosen kelola jadwal ujian kelas diampu" ON public.exam_schedules;
DROP POLICY IF EXISTS "Dosen isi sifat dan catatan soal ujian kelas diampu" ON public.exam_schedules;

CREATE POLICY "Dosen isi sifat dan catatan soal ujian kelas diampu"
  ON public.exam_schedules FOR UPDATE TO authenticated
  USING (
    public.is_dosen()
    AND public.teaches_course_parallel(course_code, class_parallel)
  )
  WITH CHECK (
    public.is_dosen()
    AND public.teaches_course_parallel(course_code, class_parallel)
  );

CREATE OR REPLACE FUNCTION public.enforce_prodi_exam_schedule_lock()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service role (auth.uid() IS NULL) dan Pengelola Prodi bebas mengubah seluruh kolom
  IF auth.uid() IS NULL OR public.is_prodi_admin() THEN
    RETURN NEW;
  END IF;

  -- Dosen biasa DILARANG mengubah identitas ujian, tanggal, jam, maupun ruangan
  IF NEW.exam_type IS DISTINCT FROM OLD.exam_type
    OR NEW.course_code IS DISTINCT FROM OLD.course_code
    OR NEW.course_name IS DISTINCT FROM OLD.course_name
    OR NEW.class_parallel IS DISTINCT FROM OLD.class_parallel
    OR NEW.academic_year IS DISTINCT FROM OLD.academic_year
    OR NEW.exam_date IS DISTINCT FROM OLD.exam_date
    OR NEW.start_time IS DISTINCT FROM OLD.start_time
    OR NEW.end_time IS DISTINCT FROM OLD.end_time
    OR NEW.room IS DISTINCT FROM OLD.room
    OR NEW.semester IS DISTINCT FROM OLD.semester
  THEN
    RAISE EXCEPTION 'Penetapan tanggal, jam, dan ruang ujian merupakan wewenang terpusat Pengelola Prodi.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_exam_time_room_to_prodi ON public.exam_schedules;
CREATE TRIGGER trg_lock_exam_time_room_to_prodi
  BEFORE UPDATE ON public.exam_schedules
  FOR EACH ROW EXECUTE FUNCTION public.enforce_prodi_exam_schedule_lock();

-- -----------------------------------------------------------------------------
-- 3. Seed Master Ruangan Kampus ITERA (Idempoten)
-- -----------------------------------------------------------------------------
INSERT INTO public.campus_rooms (room_code, building, room_type, capacity, is_active)
VALUES
  ('GKU1-104', 'Gedung Kuliah Umum 1', 'Kelas Teori', 60, TRUE),
  ('GKU-102',  'Gedung Kuliah Umum 1', 'Kelas Teori', 60, TRUE),
  ('GKU2-201', 'Gedung Kuliah Umum 2', 'Kelas Teori', 55, TRUE),
  ('GK1-204',  'Gedung Kuliah 1',      'Kelas Teori', 50, TRUE),
  ('GK1-208',  'Gedung Kuliah 1',      'Kelas Teori', 50, TRUE),
  ('GK2-203',  'Gedung Kuliah 2',      'Kelas Teori', 48, TRUE),
  ('GK2-301',  'Gedung Kuliah 2',      'Kelas Teori', 50, TRUE),
  ('GK2-304',  'Gedung Kuliah 2',      'Kelas Teori', 50, TRUE),
  ('GK2-305',  'Gedung Kuliah 2',      'Kelas Teori', 50, TRUE),
  ('GK2-401',  'Gedung Kuliah 2',      'Kelas Teori', 45, TRUE),
  ('E-205',    'Gedung E',             'Kelas Teori', 45, TRUE),
  ('LAB-ERG-01', 'Gedung Labtek 2',    'Laboratorium', 40, TRUE),
  ('LAB-CAD-02', 'Gedung Labtek 2',    'Laboratorium', 40, TRUE),
  ('LAB-SIM-01', 'Gedung Labtek 2',    'Laboratorium', 40, TRUE),
  ('LAB-SI-02',  'Gedung Labtek 2',    'Laboratorium', 40, TRUE)
ON CONFLICT (room_code) DO NOTHING;

NOTIFY pgrst, 'reload schema';
