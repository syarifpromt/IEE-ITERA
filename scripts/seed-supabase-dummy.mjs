/**
 * IEE ITERA — Full-Stack Idempotent Supabase Dummy Prototype Seeder
 * Jalankan: npm run seed:dummy
 *
 * Prasyarat:
 * 1. NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, dan SUPABASE_SERVICE_ROLE_KEY
 *    sudah diisi pada .env.local.
 * 2. supabase/setup_all.sql (migrasi 001 + 002 + 003) sudah dijalankan di Supabase SQL Editor.
 *
 * Yang dibuat secara idempoten ke Supabase sungguhan:
 * - 4 Akun Dummy Auth + public.profiles (auto-verified, sandi: itera2026)
 *   1) prodi.ti@itera.ac.id                  (Dosen • Prodi Admin)
 *   2) dosen.ti@itera.ac.id                  (Dosen Pengampu)
 *   3) budi.122190045@student.itera.ac.id    (Mahasiswa Budi)
 *   4) siti.122190088@student.itera.ac.id    (Mahasiswa Siti)
 * - 3 File Berita Acara di bucket academic-public + tabel public.berita_acara
 * - 2 Kelas aktif (TI2103 RA kode TI84K2, TI2105 RA kode ER72M4) + anggota Budi & Siti
 * - 3 File Modul di bucket class-materials + tabel public.course_materials
 * - 2 Tugas lengkap (File Soal di class-materials + File Kunci privat di answer-keys)
 * - 2 Pengumpulan Budi di student-submissions (Tugas 1 validated 88/100, Tugas 2 ai_graded 82/100)
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

if (
  process.env.NODE_ENV === "production" &&
  process.env.ALLOW_DUMMY_SEED !== "true"
) {
  console.error(
    "[seed:dummy] DIBLOKIR: Jangan menjalankan seed akun dummy pada lingkungan produksi (NODE_ENV=production)."
  );
  console.error(
    "[seed:dummy] Jika benar-benar disengaja di staging, set ALLOW_DUMMY_SEED=true secara eksplisit."
  );
  process.exit(1);
}

const url = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ""
).trim();
const serviceKey = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ""
).trim();

if (
  !url ||
  !serviceKey ||
  url.includes("your-project-id") ||
  url.includes("example.supabase.co") ||
  serviceKey.includes("your-supabase")
) {
  console.error(
    "[seed:dummy] Kredensial Supabase di .env.local belum diisi (NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL & SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY)."
  );
  console.error(
    "[seed:dummy] Lengkapi .env.local, jalankan supabase/setup_all.sql di Supabase SQL Editor, lalu jalankan npm run seed:dummy."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DUMMY_PASSWORD = "itera2026";

const DUMMY_USERS = [
  {
    email: "prodi.ti@itera.ac.id",
    password: DUMMY_PASSWORD,
    full_name: "Dr. Eng. Ratna Dewi, S.T., M.T.",
    nim_nip: "198704122015042001",
    role: "dosen",
    is_prodi_admin: true,
  },
  {
    email: "dosen.ti@itera.ac.id",
    password: DUMMY_PASSWORD,
    full_name: "Ir. Ahmad Fauzi, M.Sc.",
    nim_nip: "198509202014041002",
    role: "dosen",
    is_prodi_admin: false,
  },
  {
    email: "budi.122190045@student.itera.ac.id",
    password: DUMMY_PASSWORD,
    full_name: "Budi Santoso",
    nim_nip: "122190045",
    role: "mahasiswa",
    is_prodi_admin: false,
  },
  {
    email: "siti.122190088@student.itera.ac.id",
    password: DUMMY_PASSWORD,
    full_name: "Siti Rahmawati",
    nim_nip: "122190088",
    role: "mahasiswa",
    is_prodi_admin: false,
  },
];

function readSamplePdfBuffer(fileName) {
  const fullPath = path.join(process.cwd(), "public", "samples", fileName);
  if (fs.existsSync(fullPath)) {
    return fs.readFileSync(fullPath);
  }
  return Buffer.from(
    "%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer<< /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF\n",
    "utf8"
  );
}

async function uploadSamplePdf(bucket, storagePath, sampleFileName) {
  const bytes = readSamplePdfBuffer(sampleFileName);
  const { error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, bytes, {
      contentType: "application/pdf",
      upsert: true,
    });
  if (error) {
    throw new Error(
      `Gagal mengunggah ${storagePath} ke bucket ${bucket}: ${error.message}`
    );
  }
  return bytes.byteLength;
}

async function ensureDummyUser(spec) {
  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, email, role, is_prodi_admin")
    .eq("email", spec.email)
    .maybeSingle();

  if (existingProfile?.id) {
    // Sync role/admin flags via server-only app_metadata (never role in user_metadata)
    await supabase.auth.admin.updateUserById(existingProfile.id, {
      password: spec.password,
      email_confirm: true,
      app_metadata: {
        role: spec.role,
        is_prodi_admin: spec.is_prodi_admin,
      },
      user_metadata: {
        full_name: spec.full_name,
        nim_nip: spec.nim_nip,
      },
    });
    await supabase
      .from("profiles")
      .update({
        full_name: spec.full_name,
        role: spec.role,
        is_prodi_admin: spec.is_prodi_admin,
      })
      .eq("id", existingProfile.id);

    console.log(`[seed:dummy] OK (sudah ada & disinkronkan): ${spec.email}`);
    return existingProfile.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: spec.email,
    password: spec.password,
    email_confirm: true,
    app_metadata: {
      role: spec.role,
      is_prodi_admin: spec.is_prodi_admin,
    },
    user_metadata: {
      full_name: spec.full_name,
      nim_nip: spec.nim_nip,
    },
  });

  if (error || !data.user?.id) {
    throw new Error(
      `Gagal membuat akun ${spec.email}: ${error?.message ?? "Unknown"}`
    );
  }

  // Ensure profile row exists even if trigger had any race condition
  await supabase.from("profiles").upsert(
    {
      id: data.user.id,
      full_name: spec.full_name,
      nim_nip: spec.nim_nip,
      email: spec.email,
      role: spec.role,
      is_prodi_admin: spec.is_prodi_admin,
    },
    { onConflict: "id" }
  );

  console.log(`[seed:dummy] Dibuat baru: ${spec.email} (${spec.role})`);
  return data.user.id;
}

async function seedBeritaAcara(prodiAdminId) {
  const docs = [
    {
      title: "Berita Acara Yudisium & Penetapan Lulusan Periode II 2026",
      category: "berita_acara",
      summary:
        "Keputusan rapat senat Program Studi Teknik Industri ITERA mengenai kelulusan mahasiswa tahap sarjana semester ganjil 2026/2027.",
      sample: "berita-acara-yudisium-2026.pdf",
      storagePath: "berita-acara/2026/berita-acara-yudisium-2026.pdf",
      published_at: "2026-11-18T08:00:00.000Z",
    },
    {
      title: "Jadwal Pelaksanaan Ujian Tengah Semester (UTS) Ganjil 2026/2027",
      category: "pengumuman",
      summary:
        "Daftar ruang ujian gedung GK1, GK2, dan GKU beserta tata tertib kehadiran mahasiswa Teknik Industri seluruh angkatan.",
      sample: "jadwal-uts-ganjil-2026.pdf",
      storagePath: "berita-acara/2026/jadwal-uts-ganjil-2026.pdf",
      published_at: "2026-11-14T08:00:00.000Z",
    },
    {
      title: "Edaran Prosedur Pengajuan Kerja Praktik (KP) & Tugas Akhir",
      category: "edaran",
      summary:
        "Panduan pengisian borang bimbingan dosen dan batas akhir pendaftaran seminar proposal di semester berjalan.",
      sample: "edaran-kp-ta-ti-itera.pdf",
      storagePath: "berita-acara/2026/edaran-kp-ta-ti-itera.pdf",
      published_at: "2026-11-08T08:00:00.000Z",
    },
  ];

  for (const doc of docs) {
    await uploadSamplePdf("academic-public", doc.storagePath, doc.sample);
    const { data: pub } = supabase.storage
      .from("academic-public")
      .getPublicUrl(doc.storagePath);

    const { data: existing } = await supabase
      .from("berita_acara")
      .select("id")
      .eq("pdf_storage_path", doc.storagePath)
      .maybeSingle();

    if (!existing) {
      const { error } = await supabase.from("berita_acara").insert({
        title: doc.title,
        category: doc.category,
        summary: doc.summary,
        pdf_url: pub.publicUrl,
        pdf_storage_path: doc.storagePath,
        published_by: prodiAdminId,
        published_at: doc.published_at,
      });
      if (error) throw new Error(`Gagal insert berita_acara: ${error.message}`);
    }
  }
  console.log("[seed:dummy] 3 Berita Acara + file di bucket academic-public siap.");
}

async function seedClassesAndAssignments(ids) {
  const prodiId = ids["prodi.ti@itera.ac.id"];
  const dosen2Id = ids["dosen.ti@itera.ac.id"];
  const budiId = ids["budi.122190045@student.itera.ac.id"];
  const sitiId = ids["siti.122190088@student.itera.ac.id"];

  // Class 1: TI2103 RA (TI84K2)
  const { data: cls1, error: cls1Err } = await supabase
    .from("classes")
    .upsert(
      {
        course_code: "TI2103",
        course_name: "Penelitian Operasional I",
        class_parallel: "RA",
        academic_year: "2026/2027 Ganjil",
        join_code: "TI84K2",
        lecturer_id: prodiId,
      },
      { onConflict: "join_code" }
    )
    .select("id")
    .single();

  if (cls1Err || !cls1?.id) {
    throw new Error(`Gagal membuat kelas TI2103: ${cls1Err?.message}`);
  }

  // Class 2: TI2105 RA (ER72M4)
  const { data: cls2, error: cls2Err } = await supabase
    .from("classes")
    .upsert(
      {
        course_code: "TI2105",
        course_name: "Ergonomi & Perancangan Sistem Kerja",
        class_parallel: "RA",
        academic_year: "2026/2027 Ganjil",
        join_code: "ER72M4",
        lecturer_id: dosen2Id,
      },
      { onConflict: "join_code" }
    )
    .select("id")
    .single();

  if (cls2Err || !cls2?.id) {
    throw new Error(`Gagal membuat kelas TI2105: ${cls2Err?.message}`);
  }

  // Enroll Budi & Siti into TI2103 RA (leave TI2105 empty so students can test join code ER72M4)
  for (const studentId of [budiId, sitiId]) {
    await supabase
      .from("class_members")
      .upsert(
        { class_id: cls1.id, student_id: studentId },
        { onConflict: "class_id,student_id" }
      );
  }
  console.log("[seed:dummy] 2 Kelas (TI84K2 & ER72M4) + anggota mahasiswa siap.");

  // Seed Course Materials
  const materials = [
    {
      class_id: cls1.id,
      meeting_number: 1,
      title: "Formulasi Programa Linier & Metode Grafik",
      description:
        "Pengenalan variabel keputusan, fungsi tujuan, kendala linier, dan penentuan daerah layak grafis.",
      file_pdf_path: `${cls1.id}/pertemuan-01-formulasi-lp.pdf`,
      sample: "jadwal-uts-ganjil-2026.pdf",
      uploaded_by: prodiId,
    },
    {
      class_id: cls1.id,
      meeting_number: 2,
      title: "Metode Simpleks Tabular & Analisis Pivot",
      description:
        "Transformasi bentuk standar, variabel slack, kolom/baris pivot, dan uji optimalitas.",
      file_pdf_path: `${cls1.id}/pertemuan-02-metode-simpleks.pdf`,
      sample: "edaran-kp-ta-ti-itera.pdf",
      uploaded_by: prodiId,
    },
    {
      class_id: cls2.id,
      meeting_number: 1,
      title: "Pengantar Ergonomi & Antropometri Industri",
      description:
        "Prinsip persentil P5/P50/P95 dalam perancangan stasiun kerja manufaktur.",
      file_pdf_path: `${cls2.id}/pertemuan-01-antropometri.pdf`,
      sample: "berita-acara-yudisium-2026.pdf",
      uploaded_by: dosen2Id,
    },
  ];

  for (const m of materials) {
    await uploadSamplePdf("class-materials", m.file_pdf_path, m.sample);
    const { data: existingMat } = await supabase
      .from("course_materials")
      .select("id")
      .eq("class_id", m.class_id)
      .eq("file_pdf_path", m.file_pdf_path)
      .maybeSingle();

    if (!existingMat) {
      const { error } = await supabase.from("course_materials").insert({
        class_id: m.class_id,
        meeting_number: m.meeting_number,
        title: m.title,
        description: m.description,
        file_pdf_path: m.file_pdf_path,
        uploaded_by: m.uploaded_by,
      });
      if (error) throw new Error(`Gagal insert modul: ${error.message}`);
    }
  }
  console.log("[seed:dummy] 3 File Modul di bucket class-materials siap.");

  // Seed 2 Assignments for TI2103 RA
  const fiveDaysAgo = new Date(Date.now() - 5 * 86400_000).toISOString();
  const sevenDaysLater = new Date(Date.now() + 7 * 86400_000).toISOString();

  async function ensureAssignment(spec) {
    const { data: existing } = await supabase
      .from("assignments")
      .select("id, question_pdf_path, answer_key_pdf_path")
      .eq("class_id", cls1.id)
      .eq("title", spec.title)
      .maybeSingle();

    if (existing?.id) {
      await uploadSamplePdf(
        "class-materials",
        existing.question_pdf_path,
        spec.questionSample
      );
      await uploadSamplePdf(
        "answer-keys",
        existing.answer_key_pdf_path,
        spec.keySample
      );
      return existing.id;
    }

    const asgId = crypto.randomUUID();
    const questionPath = `${cls1.id}/soal/${asgId}_${spec.slug}_soal.pdf`;
    const keyPath = `${cls1.id}/${asgId}_key.pdf`;

    await uploadSamplePdf("class-materials", questionPath, spec.questionSample);
    await uploadSamplePdf("answer-keys", keyPath, spec.keySample);

    const { error } = await supabase.from("assignments").insert({
      id: asgId,
      class_id: cls1.id,
      title: spec.title,
      instructions: spec.instructions,
      question_pdf_path: questionPath,
      answer_key_pdf_path: keyPath,
      question_weights: spec.question_weights,
      max_score: 100,
      ai_grading_prompt: spec.ai_grading_prompt,
      preferred_ai_provider: "gemini",
      due_date: spec.due_date,
      allow_late_submission: true,
      max_pdf_size_mb: 10,
      max_pdf_pages: 15,
    });
    if (error) throw new Error(`Gagal insert tugas: ${error.message}`);
    return asgId;
  }

  const tugas1Id = await ensureAssignment({
    slug: "tugas-1-lp",
    title: "Tugas 1: Formulasi Programa Linier & Metode Grafik",
    instructions:
      "Susun model matematis lengkap (variabel keputusan, fungsi tujuan, kendala) dan gambarkan titik pojok daerah layak dengan rapi.",
    questionSample: "jadwal-uts-ganjil-2026.pdf",
    keySample: "berita-acara-yudisium-2026.pdf",
    question_weights: [
      { number: "1", topic: "Formulasi Model Matematis", max_points: 40 },
      { number: "2", topic: "Grafik Daerah Layak & Solusi Optimal", max_points: 60 },
    ],
    ai_grading_prompt:
      "Berikan kredit parsial jika formulasi variabel keputusan dan fungsi tujuan benar meskipun skala grafik kurang presisi.",
    due_date: fiveDaysAgo,
  });

  const tugas2Id = await ensureAssignment({
    slug: "tugas-2-simpleks",
    title: "Tugas 2: Metode Simpleks & Analisis Sensitivitas",
    instructions:
      "Selesaikan kasus maksimasi keuntungan lini produksi menggunakan metode Simpleks tabular langkah demi langkah, lalu tentukan nilai shadow price.",
    questionSample: "edaran-kp-ta-ti-itera.pdf",
    keySample: "berita-acara-yudisium-2026.pdf",
    question_weights: [
      { number: "1", topic: "Bentuk Standar & Tabel Awal", max_points: 30 },
      { number: "2a", topic: "Iterasi Pivot Simpleks", max_points: 40 },
      { number: "2b", topic: "Interpretasi Solusi Optimal & Shadow Price", max_points: 30 },
    ],
    ai_grading_prompt:
      "Periksa ketepatan pemilihan kolom pivot, rasio minimum baris pivot, dan operasi baris elementer pada setiap iterasi.",
    due_date: sevenDaysLater,
  });

  console.log("[seed:dummy] 2 Tugas + File Soal & File Kunci Jawaban privat siap.");

  // Seed Budi's 2 submissions (1 validated, 1 ai_graded ready for lecturer Split-Screen validation)
  const sub1Path = `${tugas1Id}/${budiId}/122190045-tugas-1-lp.pdf`;
  const sub2Path = `${tugas2Id}/${budiId}/122190045-tugas-2-simpleks.pdf`;
  const sub1Bytes = await uploadSamplePdf(
    "student-submissions",
    sub1Path,
    "jadwal-uts-ganjil-2026.pdf"
  );
  const sub2Bytes = await uploadSamplePdf(
    "student-submissions",
    sub2Path,
    "edaran-kp-ta-ti-itera.pdf"
  );

  const { error: sub1Err } = await supabase.from("submissions").upsert(
    {
      assignment_id: tugas1Id,
      student_id: budiId,
      submission_pdf_path: sub1Path,
      pdf_page_count: 1,
      file_size_bytes: sub1Bytes,
      is_late: false,
      status: "validated",
      ai_provider_used: "gemini",
      ai_model_name: "gemini/gemini-2.5-flash",
      ai_score: 86,
      ai_breakdown: {
        total_recommended_score: 86,
        max_possible_score: 100,
        handwriting_and_image_clarity: "jelas",
        lecturer_summary:
          "Model programa linier dan grafik daerah layak rapi serta terstruktur dengan baik.",
        questions: [
          {
            question_number: "1",
            max_points: 40,
            awarded_points: 38,
            clarity_flag: "jelas",
            reasoning_for_student:
              "Definisi variabel keputusan dan fungsi tujuan sudah tepat; lengkapi syarat non-negativitas di akhir model.",
            internal_note_for_lecturer:
              "Hampir sempurna, hanya lupa menulis x1, x2 >= 0 pada baris terakhir.",
          },
          {
            question_number: "2",
            max_points: 60,
            awarded_points: 50,
            clarity_flag: "jelas",
            reasoning_for_student:
              "Titik pojok daerah layak berhasil diidentifikasi dengan benar, namun pembulatan uji fungsi tujuan perlu lebih teliti.",
            internal_note_for_lecturer: "Langkah grafik benar, hasil akhir tepat.",
          },
        ],
      },
      final_score: 88,
      student_feedback: [
        {
          question_number: "1",
          max_points: 40,
          awarded_points: 38,
          reasoning_for_student:
            "Definisi variabel keputusan dan fungsi tujuan sudah tepat; lengkapi syarat non-negativitas di akhir model.",
        },
        {
          question_number: "2",
          max_points: 60,
          awarded_points: 50,
          reasoning_for_student:
            "Titik pojok daerah layak berhasil diidentifikasi dengan benar, namun pembulatan uji fungsi tujuan perlu lebih teliti.",
        },
      ],
      lecturer_note:
        "Pengerjaan sangat rapi dan sistematis. Pertahankan ketelitian pada penulisan kendala non-negatif.",
      validated_by: prodiId,
      validated_at: new Date().toISOString(),
    },
    { onConflict: "assignment_id,student_id" }
  );
  if (sub1Err) throw new Error(`Gagal upsert submission 1: ${sub1Err.message}`);

  const { error: sub2Err } = await supabase.from("submissions").upsert(
    {
      assignment_id: tugas2Id,
      student_id: budiId,
      submission_pdf_path: sub2Path,
      pdf_page_count: 1,
      file_size_bytes: sub2Bytes,
      is_late: false,
      status: "ai_graded",
      ai_provider_used: "gemini",
      ai_model_name: "gemini/gemini-2.5-flash",
      ai_score: 82,
      ai_breakdown: {
        total_recommended_score: 82,
        max_possible_score: 100,
        handwriting_and_image_clarity: "cukup_terbaca",
        lecturer_summary:
          "Transformasi bentuk standar dan pivot iterasi pertama tepat; terdapat selisih kecil pada pembaruan baris Z di iterasi kedua.",
        questions: [
          {
            question_number: "1",
            max_points: 30,
            awarded_points: 30,
            clarity_flag: "jelas",
            reasoning_for_student:
              "Penambahan variabel slack dan penyusunan tabel Simpleks awal sudah lengkap dan akurat.",
            internal_note_for_lecturer:
              "Seluruh koefisien tabel awal sesuai kunci.",
          },
          {
            question_number: "2a",
            max_points: 40,
            awarded_points: 30,
            clarity_flag: "cukup_terbaca",
            reasoning_for_student:
              "Pemilihan kolom dan baris pivot pada iterasi 1 sudah benar, namun periksa kembali operasi baris elementer baris Z pada iterasi kedua.",
            internal_note_for_lecturer:
              "Cek koefisien S1 pada iterasi 2 halaman 1.",
          },
          {
            question_number: "2b",
            max_points: 30,
            awarded_points: 22,
            clarity_flag: "jelas",
            reasoning_for_student:
              "Interpretasi solusi optimal sudah mengarah benar, tetapi analisis rentang kelayakan shadow price masih dapat diperdalam.",
            internal_note_for_lecturer:
              "Interpretasi dasar benar meski terdampak selisih iterasi 2.",
          },
        ],
      },
      final_score: null,
      student_feedback: null,
      lecturer_note: null,
      validated_by: null,
      validated_at: null,
    },
    { onConflict: "assignment_id,student_id" }
  );
  if (sub2Err) throw new Error(`Gagal upsert submission 2: ${sub2Err.message}`);

  console.log(
    "[seed:dummy] 2 Pengumpulan Budi (1 validated + 1 ai_graded siap validasi dosen) siap."
  );
}

async function main() {
  console.log("[seed:dummy] Menghubungkan ke Supabase:", url);

  const ids = {};
  for (const user of DUMMY_USERS) {
    ids[user.email] = await ensureDummyUser(user);
  }

  await seedBeritaAcara(ids["prodi.ti@itera.ac.id"]);
  await seedClassesAndAssignments(ids);

  console.log("\n[seed:dummy] SELESAI! Seluruh akun dummy & data prototipe aktif di Supabase.");
  console.log("Sandi semua akun dummy: itera2026");
  console.log("  - Dosen Prodi Admin : prodi.ti@itera.ac.id");
  console.log("  - Dosen Pengampu    : dosen.ti@itera.ac.id");
  console.log("  - Mahasiswa (Budi)  : budi.122190045@student.itera.ac.id");
  console.log("  - Mahasiswa (Siti)  : siti.122190088@student.itera.ac.id");
}

main().catch((err) => {
  console.error("[seed:dummy] GAGAL:", err instanceof Error ? err.message : err);
  process.exit(1);
});
