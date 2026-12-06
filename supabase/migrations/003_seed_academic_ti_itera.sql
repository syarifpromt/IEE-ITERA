-- =============================================================================
-- IEE ITERA — 003 Seed Data Contoh Jadwal Kuliah & Berita Acara TI ITERA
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
