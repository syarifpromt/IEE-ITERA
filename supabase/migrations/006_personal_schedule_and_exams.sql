-- =============================================================================
-- IEE ITERA — 006 Personal Class Schedule Overrides & UTS/UAS Exam Schedules
-- Industrial Engineering E-Learning — Institut Teknologi Sumatera
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Kolom Opsional Override Jadwal Mingguan pada Tabel public.classes
--    (Jika diisi oleh Dosen Pengampu, kolom ini memprioritasi jadwal kelas
--     di atas pencocokan otomatis dari public.academic_schedules)
-- -----------------------------------------------------------------------------
ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS sks INT CHECK (sks BETWEEN 1 AND 6),
  ADD COLUMN IF NOT EXISTS day_of_week TEXT,
  ADD COLUMN IF NOT EXISTS start_time TIME,
  ADD COLUMN IF NOT EXISTS end_time TIME,
  ADD COLUMN IF NOT EXISTS room TEXT;

DROP POLICY IF EXISTS "Dosen mengubah kelas sendiri" ON public.classes;
CREATE POLICY "Dosen mengubah kelas sendiri"
  ON public.classes FOR UPDATE TO authenticated
  USING (public.is_dosen() AND lecturer_id = auth.uid())
  WITH CHECK (public.is_dosen() AND lecturer_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 2. Tabel Jadwal Ujian UTS & UAS (public.exam_schedules)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_type TEXT NOT NULL CHECK (exam_type IN ('UTS', 'UAS')),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  class_parallel TEXT NOT NULL,
  academic_year TEXT NOT NULL DEFAULT '2026/2027 Ganjil',
  exam_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT NOT NULL,
  exam_mode TEXT NOT NULL DEFAULT 'Close Book'
    CHECK (exam_mode IN ('Close Book', 'Open Book', 'Take Home', 'Praktikum / Proyek')),
  notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_exam_schedules_course_parallel
    UNIQUE (exam_type, course_code, class_parallel, academic_year)
);

CREATE INDEX IF NOT EXISTS idx_exam_schedules_lookup
  ON public.exam_schedules (course_code, class_parallel, exam_type, exam_date);

-- -----------------------------------------------------------------------------
-- 3. Helper Otorisasi Dosen Pengampu Mata Kuliah & Kelas Paralel
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.teaches_course_parallel(
  p_course_code TEXT,
  p_class_parallel TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.classes c
    WHERE c.lecturer_id = auth.uid()
      AND UPPER(TRIM(c.course_code)) = UPPER(TRIM(p_course_code))
      AND UPPER(TRIM(c.class_parallel)) = UPPER(TRIM(p_class_parallel))
  );
$$;

-- -----------------------------------------------------------------------------
-- 4. Row Level Security & Explicit Grants (Supabase Postgres 17+)
-- -----------------------------------------------------------------------------
ALTER TABLE public.exam_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Jadwal ujian dibaca pengguna login" ON public.exam_schedules;
CREATE POLICY "Jadwal ujian dibaca pengguna login"
  ON public.exam_schedules FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Prodi Admin kelola seluruh jadwal ujian" ON public.exam_schedules;
CREATE POLICY "Prodi Admin kelola seluruh jadwal ujian"
  ON public.exam_schedules FOR ALL TO authenticated
  USING (public.is_prodi_admin())
  WITH CHECK (public.is_prodi_admin());

DROP POLICY IF EXISTS "Dosen kelola jadwal ujian kelas diampu" ON public.exam_schedules;
CREATE POLICY "Dosen kelola jadwal ujian kelas diampu"
  ON public.exam_schedules FOR ALL TO authenticated
  USING (
    public.is_dosen()
    AND public.teaches_course_parallel(course_code, class_parallel)
  )
  WITH CHECK (
    public.is_dosen()
    AND public.teaches_course_parallel(course_code, class_parallel)
  );

GRANT ALL PRIVILEGES ON public.exam_schedules TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_schedules TO authenticated;
GRANT EXECUTE ON FUNCTION public.teaches_course_parallel(TEXT, TEXT) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Seed Awal Jadwal UTS & UAS Teknik Industri ITERA (Idempoten)
-- -----------------------------------------------------------------------------
INSERT INTO public.exam_schedules (
  exam_type, course_code, course_name, class_parallel, academic_year,
  exam_date, start_time, end_time, room, exam_mode, notes
)
VALUES
  ('UTS', 'TI2103', 'Penelitian Operasional I', 'RA', '2026/2027 Ganjil', '2026-12-10', '08:00:00', '10:00:00', 'GK2-304', 'Close Book', 'Wajib membawa KTM asli dan kalkulator saintifik non-program.'),
  ('UAS', 'TI2103', 'Penelitian Operasional I', 'RA', '2026/2027 Ganjil', '2027-01-12', '08:00:00', '10:30:00', 'GK2-304', 'Open Book', 'Diizinkan membuka 1 lembar catatan rumus A4 tulis tangan.'),
  ('UTS', 'TI2103', 'Penelitian Operasional I', 'RB', '2026/2027 Ganjil', '2026-12-10', '10:30:00', '12:30:00', 'GK2-304', 'Close Book', 'Wajib membawa KTM asli dan kalkulator saintifik non-program.'),
  ('UAS', 'TI2103', 'Penelitian Operasional I', 'RB', '2026/2027 Ganjil', '2027-01-12', '13:00:00', '15:30:00', 'GK2-304', 'Open Book', 'Diizinkan membuka 1 lembar catatan rumus A4 tulis tangan.'),
  ('UTS', 'TI2105', 'Ergonomi & Perancangan Sistem Kerja', 'RA', '2026/2027 Ganjil', '2026-12-14', '09:30:00', '11:30:00', 'LAB-ERG-01', 'Close Book', 'Hadir 15 menit sebelum ujian dimulai; bawa penggaris & alat tulis lengkap.'),
  ('UAS', 'TI2105', 'Ergonomi & Perancangan Sistem Kerja', 'RA', '2026/2027 Ganjil', '2027-01-15', '09:00:00', '11:30:00', 'LAB-ERG-01', 'Praktikum / Proyek', 'Presentasi akhir analisis antropometri & unggah file laporan di ruang kelas.'),
  ('UTS', 'TI2107', 'Statistika Industri II', 'RA', '2026/2027 Ganjil', '2026-12-16', '13:00:00', '15:00:00', 'GK1-208', 'Open Book', 'Tabel distribusi Z, t, Chi-Square, dan F disediakan pengawas.'),
  ('UAS', 'TI2107', 'Statistika Industri II', 'RA', '2026/2027 Ganjil', '2027-01-18', '13:00:00', '15:30:00', 'GK1-208', 'Open Book', 'Bawa kalkulator statistik & tabel distribusi resmi prodi.'),
  ('UTS', 'TI1101', 'Pengantar Teknik Industri', 'RA', '2026/2027 Ganjil', '2026-12-11', '08:00:00', '09:40:00', 'GKU1-104', 'Close Book', 'Berpakaian kemeja rapi berkerah dan membawa KTM.'),
  ('UAS', 'TI1101', 'Pengantar Teknik Industri', 'RA', '2026/2027 Ganjil', '2027-01-13', '08:00:00', '10:00:00', 'GKU1-104', 'Close Book', 'Cakupan materi Pertemuan 9 s.d. 15 sistem produksi terintegrasi.')
ON CONFLICT (exam_type, course_code, class_parallel, academic_year) DO NOTHING;

NOTIFY pgrst, 'reload schema';
