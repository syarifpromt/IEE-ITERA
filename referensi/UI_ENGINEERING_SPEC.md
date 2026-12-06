# IEE ITERA — Senior UI/UX & Frontend Design Engineering Specification
**Tujuan:** Merombak antarmuka dari gaya generik AI ("AI slop") menjadi antarmuka akademik & teknis kelas produksi setara **Gradescope, Linear, dan Vercel Geist**, sambil mempertahankan seluruh logika backend Supabase & 9Router yang sudah berjalan.

---

## 1. DAFTAR LARANGAN KERAS (ANTI-AI-SLOP BAN LIST)
1. **DILARANG menggunakan `bg-gradient-to-*`** pada hero banner, sidebar, kartu, maupun tombol. Gunakan warna solid yang tenang atau pola titik teknis sangat samar (`radial-gradient(#cbd5e1 1px, transparent 1px)` dengan ukuran `16px 16px` dan opasitas rendah hanya jika diperlukan pada area kosong).
2. **DILARANG menggunakan emoji** di bagian mana pun pada antarmuka (label, toast, empty state, tombol) serta **DILARANG memakai ikon klise AI** seperti `Sparkles`, `Wand2`, atau `Bot` besar dengan lingkaran cahaya ungu/biru. Gunakan istilah rekayasa lugas: *"Evaluasi Otomatis"*, *"Draf Skor"*, *"9Router Vision"*.
3. **DILARANG membuat Nested Cards (Kartu di dalam Kartu):** Jangan membungkus item dengan `Card` berbayangan di dalam `Card` lain. Gunakan satu kontainer datar berbatas `1px border-slate-200/90` lalu pisahkan seksi di dalamnya menggunakan garis `divide-y divide-slate-200/80`.
4. **DILARANG memakai sudut membulat berlebihan & bayangan tebal:** Ganti seluruh `rounded-2xl`, `rounded-3xl`, `shadow-md`, `shadow-lg`, dan `shadow-xl` menjadi `rounded-lg` (`8px`) untuk panel utama, `rounded-md` (`6px`) untuk tombol/input/badge, dan `shadow-[0_1px_2px_rgba(15,23,42,0.03)]` atau `shadow-none`.
5. **Maksimal 1 Tombol Solid Utama (`#0B5AA2`) per Layar:** Semua aksi sekunder menggunakan varian `outline` tipis (`border-slate-200 bg-white text-slate-700 hover:bg-slate-50`) atau `ghost` (`text-slate-600 hover:text-slate-900 hover:bg-slate-100`).

---

## 2. SISTEM WARNA ARSITEKTURAL (RASIO 92% NETRAL / 6% BRAND / 2% STATUS)
- **App Canvas / Sidebar Surface:** `#F8FAFC` (Slate 50 dingin yang bersih)
- **Primary Workspace / Panel Surface:** `#FFFFFF`
- **Muted / Control Track Surface:** `#F1F5F9` (untuk latar segmented tabs, header tabel, dan `<kbd>`)
- **PDF Stage Backdrop:** `#E2E8F0` dengan bayangan kertas tajam `shadow-[0_2px_8px_rgba(15,23,42,0.08)]` pada kanvas PDF
- **Hairline Borders:** `#E2E8F0` (default) dan `#CBD5E1` (saat hover pada input/tombol)
- **Typography Ink:**
  - Primary Heading & Data Utama: `#0F172A` (Slate 900)
  - Body & Table Cell: `#334155` (Slate 700)
  - Muted Metadata & Label: `#64748B` (Slate 500)
- **Brand TI ITERA (Digunakan Terukur & Presisi):**
  - Primary Action & Active Indicator: `#0B5AA2` (Hover: `#094A87`)
  - Focus Ring: `ring-2 ring-[#0B5AA2]/15 border-[#0B5AA2]`
  - Subtle Brand Selection Tint: `#F0F7FF` dengan teks `#0B5AA2`
- **Status Badge Gaya Linear (Neutral Pill + 6px Status Dot):**
  - Bentuk: `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700`
  - Warna titik (`w-1.5 h-1.5 rounded-full`):
    - Tervalidasi / Tepat Waktu: `bg-emerald-500`
    - Draf Skor / Memproses: `bg-[#3288C8]` (tambahkan `animate-pulse` hanya saat `status === 'grading'`)
    - Terlambat / Tulisan Cukup Terbaca: `bg-[#C9A236]`
    - Terkunci / Gagal / Sulit Terbaca: `bg-[#C81E1E]`

---

## 3. SKALA TIPOGRAFI, IKON & KEPADATAN INFORMASI (INFORMATION DENSITY)
- **Font Sans (`Plus Jakarta Sans`):**
  - Judul Halaman: `text-lg sm:text-xl font-semibold tracking-tight text-slate-900` (bukan `text-3xl`/`text-4xl`)
  - Judul Seksi/Panel: `text-sm font-semibold text-slate-900`
  - Teks Kontrol, Tombol & Isi Tabel: `text-[13px] leading-5 text-slate-700`
  - Label Kolom Tabel & Sub-header: `text-[11px] font-medium uppercase tracking-wider text-slate-500`
- **Font Mono (`JetBrains Mono` + `tabular-nums`):**
  - Wajib digunakan pada Kode MK (`TI2103`), NIM/NIP, Jam Kuliah (`07:30–10:00`), Ruangan (`GK2-304`), Kode Kelas (`TI84K2`), ukuran berkas, dan seluruh angka skor (`82 / 100`).
- **Ukuran Kontrol Adaptif (Desktop Presisi vs Mobile Ramah Sentuh):**
  - Input, Select & Button: `h-11 md:h-9 text-[13px] px-3 rounded-md` (nyaman disentuh di HP, padat dan tajam di monitor desktop).
  - Toolbar Button (di dalam Workspace Validasi): `h-10 lg:h-8 text-xs px-2.5 rounded-md`.
  - Ikon Lucide: ukuran seragam `w-4 h-4` (`16px`), `strokeWidth={1.75}`, warna `text-slate-500` (berubah ke `text-slate-800` saat hover).

---

## 4. STANDAR DESAIN PER HALAMAN UTAMA
1. **Portal Akademik Publik (`/`):**
   - Hapus hero banner besar berwarna mencolok. Ganti dengan **Institutional Topbar** (`h-14 border-b border-slate-200 bg-white/95 backdrop-blur`) + **Compact Page Header** (`py-6 border-b border-slate-200 bg-[#F8FAFC]`) yang menampilkan judul bersih, deskripsi 1 baris, dan ringkasan angka semester dalam gaya metrik tipis.
   - **Toolbar Filter Satu Baris:** Input pencarian dengan ikon kaca pembesar halus + dropdown/segmented pills ringkas (`bg-slate-100 p-0.5 rounded-md`) untuk Semester & Kelas `RA/RB/RC/RD`.
   - **Data Grid Jadwal (Desktop `md+`):** Tabel berbatas `1px border-slate-200 rounded-lg overflow-hidden bg-white`, header `bg-slate-50/80 h-9`, baris `py-2.5 px-3.5 border-b border-slate-100 hover:bg-slate-50/70 transition-colors`. Pada mobile (`< 768px`), tampilkan daftar baris kartu tipis berbatas `1px` yang padat dan rapi.
2. **Halaman Login & Register (`/login`, `/register`):**
   - Kiri (Desktop): Panel gelap arsitektural `#09192C` dengan garis grid tipis halus (`border-white/[0.06]`), logo resmi IEE ITERA, dan tipografi institusi yang tenang tanpa kartu promosi berlebihan.
   - Kanan: Form bersih lebar `360px` di atas `#FFFFFF`, label `text-xs font-medium text-slate-700`, input `h-9`, dan catatan deteksi domain email ITERA dalam kotak `bg-slate-50 border border-slate-200 text-xs text-slate-600`.
3. **AppShell Dashboard & Ruang Kelas (`/dosen/*`, `/mahasiswa/*`):**
   - Sidebar kiri `w-60 bg-[#F8FAFC] border-r border-slate-200` dengan grup menu berlabel kecil, item navigasi `h-8.5 px-2.5 rounded-md text-[13px]` (aktif: `bg-white text-slate-900 font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] border border-slate-200/80` dengan aksen garis kiri `2px` `#0B5AA2`).
   - Header Kelas datar & fungsional: Breadcrumb `Kelas / TI2103` → Judul Kelas + tombol salin kode kelas bergaya chip terminal (`font-mono text-xs bg-slate-100 hover:bg-slate-200/70 px-2 py-1 rounded border border-slate-200`).
   - Navigasi 2-Tab memakai garis bawah presisi (`border-b border-slate-200`, tab aktif `border-b-2 border-[#0B5AA2] text-slate-900 font-medium pb-2.5 text-[13px]`), bukan kotak tab raksasa.
4. **Workspace Validasi Tugas Dosen (Gaya Gradescope / Linear):**
   - Topbar tipis `h-12 border-b border-slate-200 bg-white px-3 flex items-center justify-between`: tombol kembali, pemilih mahasiswa `[ < ] Budi Santoso · 122190045 (14/38) [ > ]`, dot badge status, dan menu *Analisis Ulang*.
   - Panel Kiri (PDF Stage): Toolbar kontrol dokumen tipis `h-10 bg-slate-50 border-b border-slate-200 px-3` berisi segmented switcher `Jawaban | Kunci | Soal`, indikator halaman `2 / 4`, dan kontrol zoom; area bawah `bg-[#E2E8F0]` menampilkan lembar PDF tajam di tengah.
   - Panel Kanan (Rubrik & Skor): Daftar vertikal bersih berpemisah `divide-y divide-slate-200` (bukan tumpukan kartu terpisah). Setiap baris soal memiliki header sejajar (`Soal 1 · Formulasi LP` di kiri, kotak input skor monospace `[ 30 ] / 30` + tombol tipis `-`/`+` di kanan), textarea alasan mahasiswa berbingkai halus yang nyaman diedit, dan baris catatan internal dosen berukuran `text-xs text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded`.
   - Footer Validasi Lekat (`h-13 border-t border-slate-200 bg-white px-4`): Total nilai `font-mono text-base font-semibold` di kiri dan tombol `#0B5AA2` `Validasi Nilai` disertai petunjuk `<kbd>Ctrl+↵</kbd>` di kanan.