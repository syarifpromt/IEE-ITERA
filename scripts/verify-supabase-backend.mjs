/**
 * IEE ITERA — Verifikasi End-to-End Backend Supabase (Schema, Storage, Auth, RLS, Safe Views, 9Router)
 * Jalankan: npm run verify:supabase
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

const url = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ""
).trim();
const anonKey = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  ""
).trim();
const serviceKey = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ""
).trim();
const ninerouterBaseUrl = (
  process.env.NINEROUTER_BASE_URL || "http://127.0.0.1:20128/v1"
)
  .trim()
  .replace(/\/+$/, "");
const ninerouterApiKey = (process.env.NINEROUTER_API_KEY || "").trim();

function isPlaceholder(val, markers) {
  if (!val) return true;
  return markers.some((m) => val.includes(m));
}

if (
  isPlaceholder(url, ["your-project-id", "example.supabase.co"]) ||
  isPlaceholder(anonKey, ["your-supabase-anon-key", "your-supabase-publishable-key"]) ||
  isPlaceholder(serviceKey, ["your-supabase-service-role-key", "your-supabase-secret-key"])
) {
  console.error(
    "[verify:supabase] Kredensial Supabase di .env.local belum lengkap."
  );
  console.error("Langkah aktivasi backend Supabase:");
  console.error(
    "  1. Isi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, dan SUPABASE_SECRET_KEY di .env.local"
  );
  console.error(
    "  2. Jalankan supabase/setup_all.sql pada Supabase SQL Editor"
  );
  console.error(
    "  3. Jalankan npm run seed:dummy lalu jalankan ulang npm run verify:supabase"
  );
  process.exit(1);
}

const EXPECTED_TABLES = [
  "profiles",
  "academic_schedules",
  "berita_acara",
  "classes",
  "class_members",
  "course_materials",
  "assignments",
  "submissions",
];

const EXPECTED_BUCKETS = [
  { id: "academic-public", public: true },
  { id: "class-materials", public: false },
  { id: "answer-keys", public: false },
  { id: "student-submissions", public: false },
];

const EXPECTED_DUMMY_EMAILS = [
  "prodi.ti@itera.ac.id",
  "dosen.ti@itera.ac.id",
  "budi.122190045@student.itera.ac.id",
  "siti.122190088@student.itera.ac.id",
];

const DUMMY_PASSWORD = "itera2026";

let passCount = 0;
let failCount = 0;

function pass(label, detail = "") {
  passCount += 1;
  console.log(`  [PASS] ${label}${detail ? ` — ${detail}` : ""}`);
}

function fail(label, detail = "") {
  failCount += 1;
  console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
}

function warn(label, detail = "") {
  console.warn(`  [WARN] ${label}${detail ? ` — ${detail}` : ""}`);
}

async function checkTablesAndCounts(admin) {
  console.log("\n1. Memeriksa 8 tabel PostgreSQL & jumlah baris:");
  for (const table of EXPECTED_TABLES) {
    const { count, error } = await admin
      .from(table)
      .select("*", { count: "exact", head: true });
    if (error) {
      fail(
        `Tabel public.${table}`,
        error.message || error.code || "permission denied / tidak terbaca (jalankan 004_grants_and_permissions.sql)"
      );
    } else {
      pass(`Tabel public.${table}`, `${count ?? 0} baris`);
    }
  }
}

async function checkBuckets(admin) {
  console.log("\n2. Memeriksa 4 bucket Supabase Storage:");
  const { data: buckets, error } = await admin.storage.listBuckets();
  if (error || !buckets) {
    fail("Daftar bucket Storage", error?.message ?? "Tidak terbaca");
    return;
  }

  const bucketMap = new Map(buckets.map((b) => [b.id, b]));
  for (const expected of EXPECTED_BUCKETS) {
    const found = bucketMap.get(expected.id);
    if (!found) {
      fail(`Bucket ${expected.id}`, "Belum dibuat (jalankan setup_all.sql)");
    } else if (Boolean(found.public) !== expected.public) {
      fail(
        `Bucket ${expected.id}`,
        `Status public=${found.public}, seharusnya public=${expected.public}`
      );
    } else {
      pass(
        `Bucket ${expected.id}`,
        expected.public ? "publik (read-only)" : "privat (signed URL + RLS)"
      );
    }
  }
}

async function checkDummyProfiles(admin) {
  console.log("\n3. Memeriksa 4 akun dummy di public.profiles:");
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, email, role, is_prodi_admin, nim_nip")
    .in("email", EXPECTED_DUMMY_EMAILS);

  if (error) {
    fail("Query public.profiles", error.message);
    return;
  }

  const byEmail = new Map((profiles ?? []).map((p) => [p.email, p]));
  for (const email of EXPECTED_DUMMY_EMAILS) {
    const row = byEmail.get(email);
    if (!row) {
      fail(`Akun ${email}`, "Belum ada (jalankan npm run seed:dummy)");
    } else {
      pass(
        `Akun ${email}`,
        `role=${row.role}, prodi_admin=${row.is_prodi_admin}, nim_nip=${row.nim_nip}`
      );
    }
  }
}

async function checkLiveAuthAndRls(admin) {
  console.log("\n4. Pengujian Auth Langsung & Isolasi RLS (Dosen vs Mahasiswa):");

  // Ambil 1 contoh path kunci jawaban via service role untuk uji isolasi storage
  const { data: sampleAssignment } = await admin
    .from("assignments")
    .select("id, answer_key_pdf_path")
    .limit(1)
    .maybeSingle();

  // 4A. Login sebagai Dosen Prodi Admin
  const lecturerClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: dosenSignIn, error: dosenErr } =
    await lecturerClient.auth.signInWithPassword({
      email: "prodi.ti@itera.ac.id",
      password: DUMMY_PASSWORD,
    });

  if (dosenErr || !dosenSignIn.session) {
    fail("Login Auth Dosen (prodi.ti@itera.ac.id)", dosenErr?.message ?? "No session");
  } else {
    pass("Login Auth Dosen (prodi.ti@itera.ac.id)", "sesi JWT aktif");

    const { data: dosenAssignments, error: asgErr } = await lecturerClient
      .from("assignments")
      .select("id, title, answer_key_pdf_path");
    if (asgErr || !dosenAssignments || dosenAssignments.length === 0) {
      fail(
        "Akses Dosen ke tabel assignments",
        asgErr?.message ?? "0 tugas ditemukan"
      );
    } else {
      pass(
        "Akses Dosen ke tabel assignments",
        `${dosenAssignments.length} tugas + path kunci terbaca`
      );
    }

    const { data: dosenSubs, error: subErr } = await lecturerClient
      .from("submissions")
      .select("id, status, ai_score, final_score");
    if (subErr || !dosenSubs || dosenSubs.length === 0) {
      fail(
        "Akses Dosen ke tabel submissions",
        subErr?.message ?? "0 pengumpulan ditemukan"
      );
    } else {
      pass(
        "Akses Dosen ke tabel submissions",
        `${dosenSubs.length} pengumpulan + draf ai_score terbaca`
      );
    }

    await lecturerClient.auth.signOut();
  }

  // 4B. Login sebagai Mahasiswa (Budi) & buktikan RLS mengunci tabel mentah + bucket kunci
  const studentClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: mhsSignIn, error: mhsErr } =
    await studentClient.auth.signInWithPassword({
      email: "budi.122190045@student.itera.ac.id",
      password: DUMMY_PASSWORD,
    });

  if (mhsErr || !mhsSignIn.session) {
    fail(
      "Login Auth Mahasiswa (budi.122190045@student.itera.ac.id)",
      mhsErr?.message ?? "No session"
    );
    return;
  }
  pass("Login Auth Mahasiswa (budi.122190045@student.itera.ac.id)", "sesi JWT aktif");

  // Mahasiswa TIDAK BOLEH membaca tabel mentah assignments
  const { data: rawAsg, error: rawAsgErr } = await studentClient
    .from("assignments")
    .select("id, answer_key_pdf_path");
  if (rawAsgErr || !rawAsg || rawAsg.length === 0) {
    pass(
      "RLS Blokir Mahasiswa -> public.assignments",
      rawAsgErr ? `ditolak (${rawAsgErr.code ?? rawAsgErr.message})` : "0 baris (terisolasi)"
    );
  } else {
    fail(
      "RLS Blokir Mahasiswa -> public.assignments",
      `BOCOR! Mahasiswa melihat ${rawAsg.length} baris assignments mentah!`
    );
  }

  // Mahasiswa TIDAK BOLEH membaca tabel mentah submissions (ai_score / ai_breakdown)
  const { data: rawSub, error: rawSubErr } = await studentClient
    .from("submissions")
    .select("id, ai_score, ai_breakdown");
  if (rawSubErr || !rawSub || rawSub.length === 0) {
    pass(
      "RLS Blokir Mahasiswa -> public.submissions",
      rawSubErr ? `ditolak (${rawSubErr.code ?? rawSubErr.message})` : "0 baris (terisolasi)"
    );
  } else {
    fail(
      "RLS Blokir Mahasiswa -> public.submissions",
      `BOCOR! Mahasiswa melihat ${rawSub.length} baris submissions mentah!`
    );
  }

  // Mahasiswa TIDAK BOLEH mengunduh file dari bucket answer-keys
  if (sampleAssignment?.answer_key_pdf_path) {
    const { data: keyBlob, error: keyErr } = await studentClient.storage
      .from("answer-keys")
      .download(sampleAssignment.answer_key_pdf_path);
    if (keyErr || !keyBlob) {
      pass(
        "Storage RLS Blokir Mahasiswa -> bucket answer-keys",
        "unduhan kunci jawaban ditolak"
      );
    } else {
      fail(
        "Storage RLS Blokir Mahasiswa -> bucket answer-keys",
        "BOCOR! Mahasiswa berhasil mengunduh file kunci jawaban!"
      );
    }
  }

  // Mahasiswa BOLEH membaca student_assignments_safe_view tanpa kolom kunci
  const { data: safeAsg, error: safeAsgErr } = await studentClient
    .from("student_assignments_safe_view")
    .select("*");
  if (safeAsgErr || !safeAsg || safeAsg.length === 0) {
    fail(
      "Safe View student_assignments_safe_view",
      safeAsgErr?.message ?? "0 tugas terlihat oleh Budi"
    );
  } else {
    const leakedKey = safeAsg.some(
      (row) => "answer_key_pdf_path" in row || "ai_grading_prompt" in row
    );
    if (leakedKey) {
      fail(
        "Safe View student_assignments_safe_view",
        "Kolom sensitif (answer_key_pdf_path / ai_grading_prompt) masih muncul!"
      );
    } else {
      pass(
        "Safe View student_assignments_safe_view",
        `${safeAsg.length} tugas aman tanpa kolom kunci`
      );
    }
  }

  // Mahasiswa BOLEH membaca student_submissions_safe_view dengan masking sebelum validated
  const { data: safeSubs, error: safeSubErr } = await studentClient
    .from("student_submissions_safe_view")
    .select("*");
  if (safeSubErr || !safeSubs || safeSubs.length === 0) {
    fail(
      "Safe View student_submissions_safe_view",
      safeSubErr?.message ?? "0 pengumpulan terlihat oleh Budi"
    );
  } else {
    const hasAiLeak = safeSubs.some(
      (row) => "ai_score" in row || "ai_breakdown" in row
    );
    const validatedRow = safeSubs.find((row) => row.status === "validated");
    const aiGradedRow = safeSubs.find((row) => row.status === "ai_graded");

    if (hasAiLeak) {
      fail(
        "Safe View student_submissions_safe_view",
        "Kolom ai_score / ai_breakdown masih muncul di Safe View!"
      );
    } else if (
      aiGradedRow &&
      (aiGradedRow.final_score !== null || aiGradedRow.student_feedback !== null)
    ) {
      fail(
        "Masking Draf AI Sebelum Validasi",
        "Nilai atau feedback terungkap sebelum status = 'validated'!"
      );
    } else {
      pass(
        "Safe View student_submissions_safe_view",
        `validated=${validatedRow ? validatedRow.final_score : "-"}, ai_graded masked=${aiGradedRow ? "ya" : "-"}`
      );
    }
  }

  // Uji Hardening 005: Mahasiswa tidak boleh melihat kelas di luar keanggotaan (anti-enumerasi join_code)
  const budiId = mhsSignIn.user?.id;
  const { data: budiMemberships } = await admin
    .from("class_members")
    .select("class_id")
    .eq("student_id", budiId);
  const enrolledClassIds = new Set((budiMemberships ?? []).map((m) => m.class_id));

  const { data: studentVisibleClasses } = await studentClient
    .from("classes")
    .select("id, course_code, join_code");
  const leakedUnenrolledClasses = (studentVisibleClasses ?? []).filter(
    (c) => !enrolledClassIds.has(c.id)
  );
  if (leakedUnenrolledClasses.length === 0) {
    pass(
      "RLS Hardening public.classes (Mahasiswa hanya lihat kelas diikuti)",
      `${(studentVisibleClasses ?? []).length} kelas cocok dengan keanggotaan Budi`
    );
  } else {
    warn(
      "RLS Hardening public.classes",
      `Budi melihat ${leakedUnenrolledClasses.length} kelas yang tidak diikuti — jalankan supabase/migrations/005_security_hardening.sql`
    );
  }

  // Uji Hardening 005: Mahasiswa tidak boleh bypass join_code dengan INSERT langsung ke class_members
  const { error: directJoinErr } = await studentClient
    .from("class_members")
    .insert({
      class_id: "00000000-0000-4000-8000-000000000000",
      student_id: budiId,
    });
  if (directJoinErr) {
    pass(
      "RLS Hardening public.class_members (Anti-Bypass Join Code)",
      `INSERT langsung ditolak (${directJoinErr.code ?? directJoinErr.message})`
    );
  } else {
    fail(
      "RLS Hardening public.class_members",
      "BOCOR! Mahasiswa dapat INSERT langsung ke class_members tanpa join_code!"
    );
  }

  // Uji Hardening 005: Mahasiswa tidak boleh dump profil mahasiswa lain (Siti)
  const { data: leakedSiti } = await studentClient
    .from("profiles")
    .select("id, email")
    .eq("email", "siti.122190088@student.itera.ac.id");
  if (!leakedSiti || leakedSiti.length === 0) {
    pass(
      "RLS Hardening public.profiles (Anti-Directory Dump)",
      "Profil mahasiswa lain terisolasi"
    );
  } else {
    warn(
      "RLS Hardening public.profiles",
      "Profil mahasiswa lain masih terbaca — jalankan supabase/migrations/005_security_hardening.sql di Supabase SQL Editor"
    );
  }

  await studentClient.auth.signOut();

  // 4C. Login sebagai Dosen Non-Admin (dosen.ti@itera.ac.id) untuk memastikan kelas dosen lain (TI84K2) terisolasi
  const dosen2Client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: dosen2SignIn } = await dosen2Client.auth.signInWithPassword({
    email: "dosen.ti@itera.ac.id",
    password: DUMMY_PASSWORD,
  });
  if (dosen2SignIn?.session) {
    const { data: dosen2Classes } = await dosen2Client
      .from("classes")
      .select("id, course_code, join_code, lecturer_id");
    const leakedOtherLecturerClass = (dosen2Classes ?? []).find(
      (c) => c.lecturer_id !== dosen2SignIn.user.id
    );
    if (!leakedOtherLecturerClass) {
      pass(
        "RLS Hardening public.classes (Isolasi Antar-Dosen & Anti-Enumerasi Join Code)",
        `dosen.ti hanya melihat ${(dosen2Classes ?? []).length} kelas miliknya sendiri`
      );
    } else {
      warn(
        "RLS Hardening public.classes",
        `Kelas ${leakedOtherLecturerClass.join_code} milik dosen lain masih terbaca — jalankan supabase/migrations/005_security_hardening.sql`
      );
    }
    await dosen2Client.auth.signOut();
  }
}

async function checkNineRouter() {
  console.log("\n5. Memeriksa Jembatan AI Lokal (9Router):");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${ninerouterBaseUrl}/models`, {
      method: "GET",
      headers: ninerouterApiKey
        ? { Authorization: `Bearer ${ninerouterApiKey}` }
        : undefined,
      signal: controller.signal,
    });
    if (res.ok || res.status === 401) {
      pass(`9Router (${ninerouterBaseUrl})`, `terjangkau (HTTP ${res.status})`);
    } else {
      warn(
        `9Router (${ninerouterBaseUrl})`,
        `merespons HTTP ${res.status} (opsional untuk operasi non-AI)`
      );
    }
  } catch {
    warn(
      `9Router (${ninerouterBaseUrl})`,
      "belum aktif di lokal (aktifkan saat menguji auto-grading AI)"
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  console.log(`[verify:supabase] Memverifikasi backend Supabase: ${url}`);
  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await checkTablesAndCounts(admin);
  await checkBuckets(admin);
  await checkDummyProfiles(admin);
  await checkLiveAuthAndRls(admin);
  await checkNineRouter();

  console.log(`\nRingkasan Verifikasi: ${passCount} PASS, ${failCount} FAIL.`);
  if (failCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(
    "[verify:supabase] GAGAL:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
