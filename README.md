# IEE-ITERA

**Industrial Engineering E-Learning — Institut Teknologi Sumatera (ITERA)**

Platform pembelajaran digital dan asisten koreksi tugas berbasis AI Multimodal untuk Program Studi Teknik Industri ITERA.

## Fitur Utama

- **Portal Akademik Publik (`/`)**: Jadwal mata kuliah lintas semester & kelas paralel (Senin–Sabtu) beserta arsip Berita Acara & Pengumuman resmi Prodi.
- **Autentikasi Kampus & RBAC (`/login`, `/register`)**: Deteksi otomatis peran Mahasiswa (`@student.itera.ac.id`) dan Dosen (`@itera.ac.id`), dilengkapi hak khusus Pengelola Prodi (`is_prodi_admin`).
- **Ruang Kelas Digital (`/dosen`, `/mahasiswa`)**: Manajemen kelas dengan kode gabung 6 karakter, modul materi perkuliahan, dan pengumpulan file tugas mahasiswa.
- **Koreksi AI Multimodal & Validasi Dosen**: Pipeline MuPDF WASM + 9Router Vision AI (Gemini/GPT dengan auto-fallback) disertai daftar mahasiswa pengumpul (*Submission Roster*) dan ruang validasi *Split-Screen* ergonomis.
- **Keamanan Berlapis**: Row Level Security (RLS) ketat di PostgreSQL & 4 bucket Supabase Storage, *Student Safe Views* anti-bocor kunci jawaban dan draf AI, validasi path/URL anti-traversal & anti-XSS, serta HTTP Security Headers.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack, Cache Components) + React 19 + TypeScript
- **UI**: Tailwind CSS v4 + shadcn/ui + Lucide Icons
- **Backend & Storage**: Supabase (Auth, PostgreSQL, RLS, Storage)
- **Vision AI Bridge**: 9Router (OpenAI-compatible endpoint) + MuPDF WASM

## Instalasi & Menjalankan Lokal

1. **Instal dependensi**:
   ```bash
   npm install
   ```

2. **Konfigurasi environment**:
   Salin `.env.example` menjadi `.env.local` lalu lengkapi kredensial Supabase dan 9Router lokal Anda:
   ```bash
   cp .env.example .env.local
   ```
   > **Catatan Keamanan**: Pastikan `.env.local` tidak pernah di-commit ke Git dan biarkan `ALLOW_DEV_EMAILS="false"` pada lingkungan produksi.

3. **Siapkan Database & Storage Supabase**:
   Jalankan `supabase/setup_all.sql` pada **Supabase SQL Editor** (sudah mencakup seluruh skema, RLS, Safe Views, grants, dan security hardening). Untuk proyek eksisting yang ingin menerapkan hardening terbaru, jalankan `supabase/migrations/005_security_hardening.sql`.

4. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).

## Skrip Utilitas

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js |
| `npm run build` | Build produksi Next.js |
| `npm run lint` | Pemeriksaan ESLint |
| `npm test` | Menjalankan seluruh unit test (termasuk uji keamanan) |
| `npm run verify:supabase` | Verifikasi end-to-end tabel, bucket, Auth, dan isolasi RLS |
| `npm run verify:ai` | Verifikasi konektivitas model Vision AI pada 9Router lokal |
| `npm run seed:dummy` | Seed akun & data prototipe lokal (diblokir di `NODE_ENV=production`) |
