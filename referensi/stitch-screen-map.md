# IEE ITERA — Pemetaan Layar Google Stitch MCP

Dokumen ini menjadi acuan presisi bagi seluruh Sprint (Sprint 1 s/d Sprint 6) untuk mengambil kode HTML/Tailwind terbaru secara langsung dari **Google Stitch MCP** (`get_screen` dan `download_file`) tanpa perlu mencari ulang ID proyek atau layar.

## Metadata Proyek Stitch

| Properti | Nilai |
| :--- | :--- |
| **Judul Proyek** | `IEE ITERA` |
| **Project ID** | `2014895824117797046` |
| **Project Resource Name** | `projects/2014895824117797046` |
| **Project Type** | `DESIGN_V2` (`WEB`) |
| **Design System Asset** | `assets/canvas_node_node_11888606743216124148` (`IEE ITERA — Design System`) |
| **Aset Logo Resmi (dari `D2`)** | Diekstrak ke `public/logo-ti-itera.png` (PNG `447×447`, sumber Stitch: `uploads/image-c588cd.png`) |

---

## Inventaris 9 Layar Stitch (`D1`–`D6` & `M1`–`M3`)

### Layar Desktop (`1440px`)

| Kode | Judul Layar Stitch | Mode & Ukuran | `screen_id` | Screen Resource (`get_screen`) | HTML File Resource (`download_file`) | Target Rute / Komponen Next.js | Sprint |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`D1`** | D1 — Portal Akademik Publik IEE ITERA | `DESKTOP` (`1440×1577`) | `node_1281121132104729155` | `projects/2014895824117797046/screens/node_1281121132104729155` | `projects/2014895824117797046/files/node_1281121132104729155` | `src/app/(public)/page.tsx` (digabung `M1`) | Sprint 2 |
| **`D2`** | D2 — Login & Registrasi Kampus ITERA | `DESKTOP` (`1440×1024`) | `node_17162283558186687646` | `projects/2014895824117797046/screens/node_17162283558186687646` | `projects/2014895824117797046/files/node_17162283558186687646` | `src/components/auth/AuthScreenD2.tsx`, `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register/page.tsx` | **Sprint 1** |
| **`D3`** | D3 — Ruang Kelas 2-Tab (Dosen/Mahasiswa) | `DESKTOP` (`1440×1024`) | `node_10599583106121588582` | `projects/2014895824117797046/screens/node_10599583106121588582` | `projects/2014895824117797046/files/node_10599583106121588582` | `src/components/layout/AppShell.tsx` & halaman kelas 2-tab | Sprint 3 |
| **`D4`** | D4 — Form Buat Tugas & Bobot Poin Soal | `DESKTOP` (`1440×1235`) | `node_12434965121510420787` | `projects/2014895824117797046/screens/node_12434965121510420787` | `projects/2014895824117797046/files/node_12434965121510420787` | `src/app/dosen/kelas/[id]/tugas/baru/page.tsx` | Sprint 4 |
| **`D5`** | D5 — Workspace Validasi Tugas Split-Screen Dosen | `DESKTOP` (`1440×1024`) | `node_7756805341371597083` | `projects/2014895824117797046/screens/node_7756805341371597083` | `projects/2014895824117797046/files/node_7756805341371597083` | `src/components/grading/ErgonomicGradingWorkspace.tsx` (digabung `M3`) | Sprint 6 |
| **`D6`** | D6 — Detail Tugas, Upload PDF & Rapor Nilai Mahasiswa | `DESKTOP` (`1440×1024`) | `node_18287219160756669541` | `projects/2014895824117797046/screens/node_18287219160756669541` | `projects/2014895824117797046/files/node_18287219160756669541` | `src/app/mahasiswa/kelas/[id]/tugas/[assignmentId]/page.tsx` (digabung `M2`) | Sprint 4 & 6 |

### Layar Mobile (`390px`)

| Kode | Judul Layar Stitch | Mode & Ukuran | `screen_id` | Screen Resource (`get_screen`) | HTML File Resource (`download_file`) | Target Rute / Komponen Next.js | Sprint |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`M1`** | M1 — Portal Akademik Publik Mobile | `MOBILE` (`390×942`) | `node_10599583106121585189` | `projects/2014895824117797046/screens/node_10599583106121585189` | `projects/2014895824117797046/files/node_10599583106121585189` | `src/app/(public)/page.tsx` (tampilan `< md`) | Sprint 2 |
| **`M2`** | M2 — Upload Scan PDF & Rapor Nilai Mahasiswa Mobile | `MOBILE` (`390×928`) | `node_17067519685955991331` | `projects/2014895824117797046/screens/node_17067519685955991331` | `projects/2014895824117797046/files/node_17067519685955991331` | `src/app/mahasiswa/kelas/[id]/tugas/[assignmentId]/page.tsx` (tampilan `< md`) | Sprint 4 & 6 |
| **`M3`** | M3 — Workspace Validasi Tugas Dosen Mobile | `MOBILE` (`390×884`) | `node_18243035491968112232` | `projects/2014895824117797046/screens/node_18243035491968112232` | `projects/2014895824117797046/files/node_18243035491968112232` | `src/components/grading/ErgonomicGradingWorkspace.tsx` (tampilan `< lg`) | Sprint 6 |

---

## Panduan Pengambilan Kode di Sprint Berikutnya

Untuk menarik HTML mentah sebuah layar melalui **Stitch MCP**:

1. Panggil tool `stitch.get_screen` dengan `name = "projects/2014895824117797046/screens/<screen_id>"` untuk memverifikasi metadata & versi terbaru layar.
2. Panggil tool `stitch.download_file` dengan `name = "projects/2014895824117797046/files/<screen_id>"` untuk mengunduh konten HTML + Tailwind lengkap.
3. Ikuti aturan konversi Bagian 2.3 PRD:
   - Buang tag pembungkus `<!DOCTYPE html>`, `<html>`, `<head>`, `<body>`, `<script src="https://cdn.tailwindcss.com...">`, link Google Fonts mentah, dan `<script>` imperatif.
   - Ganti `<span class="material-symbols-outlined">` dengan ikon `lucide-react` yang setara.
   - Gunakan primitif `shadcn/ui` di `src/components/ui/` serta token tema global di `src/app/globals.css` (seluruh token warna & tipografi Stitch telah didaftarkan sejak Sprint 1).
   - Gabungkan pasangan layar Desktop & Mobile (`D1`+`M1`, `D6`+`M2`, `D5`+`M3`) ke dalam satu komponen Next.js responsif.
