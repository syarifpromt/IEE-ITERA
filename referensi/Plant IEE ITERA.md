# IEE ITERA — Master Blueprint & Workflow
**Nama Proyek:** IEE ITERA (*Industrial Engineering E-Learning — Institut Teknologi Sumatera*)  
**Subjudul Resmi:** *Academic Information & AI-Assisted E-Learning Portal — Teknik Industri ITERA*  
**Arsitektur Prototipe:** Next.js (App Router) + Supabase (Auth, PostgreSQL, Storage) + **9Router** (Local Multimodal AI Bridge)  
**Struktur Dokumen Tunggal:**
- **BAGIAN I — DESAIN UI/UX & PROTOTYPING (GOOGLE STITCH)**
- **BAGIAN II — BUILD UP SISTEM FULL-STACK (ANTIGRAVITY)**

---
---

# BAGIAN I: DESAIN UI/UX & PROTOTYPING (GOOGLE STITCH)

Bagian ini menjadi panduan pembuatan antarmuka visual **IEE ITERA** di **Google Stitch** sebelum kode diekspor ke dalam proyek Next.js.

## 1.1 Identitas Visual & Aset Brand
* **Nama Tampilan Utama:** `IEE ITERA`
* **Teks Pendamping:** `Teknik Industri • Institut Teknologi Sumatera`
* **File Logo Resmi:** Disimpan di `public/logo-ti-itera.png` dan dipasang pada *Navbar* publik, panel kiri halaman Login/Daftar, serta header *Sidebar* dashboard Dosen dan Mahasiswa.
* **Karakter Desain:** Bersih (*clean*), modern, interaktif secara fungsional, dan menerapkan **Ergonomi Digital** agar nyaman digunakan mahasiswa melalui ponsel maupun dosen saat memeriksa puluhan lembar jawaban PDF di layar desktop.

## 1.2 Palet Warna Logo TI ITERA & Token Ergonomi Digital
| Token Desain | Kode Hex | Asal Elemen Logo Prodi | Peran UI & Fungsi Ergonomi Digital |
| :--- | :--- | :--- | :--- |
| **Ergonomic Cool Canvas** | `#F4F7FA` | Adaptasi latar bersih logo | Latar belakang utama abu-kebiruan sejuk untuk meredam silau layar saat membaca dokumen lama. |
| **Pure Card Surface** | `#FFFFFF` | Bidang bersih utama | Permukaan kartu konten dengan garis tepi lembut `#DCE4EE` dan bayangan tipis. |
| **PDF Reading Stage** | `#E4ECF4` | Bidang kontras dokumen | Latar panggung penampil PDF supaya batas kertas scan mahasiswa terlihat jelas dan teduh. |
| **Cobalt Gear Blue** | `#0B5AA2` | Roda gigi & siluet pabrik | Warna primer tombol utama, navigasi aktif, dan aksen struktural utama (hover `#084782`). |
| **Cerulean T-Blue** | `#3288C8` | Huruf **"T"** biru cerah | Sorotan interaktif (*focus/hover*), lencana kelas paralel (`RA`/`RB`/`RC`), dan indikator AI bekerja (latar `#EAF4FB`). |
| **Sumatera Gold** | `#C9A236` | Motif titik emas Sumatera | Lencana Berita Acara penting, atribut Pengelola Prodi, serta penanda `Terlambat` / `Cukup Terbaca` (latar `#FDF8E8`). |
| **Lampung Tip Red** | `#C81E1E` | Titik merah ujung Lampung | Peringatan tenggat terkunci, berkas PDF melebihi batas, atau tulisan `Sulit Terbaca` (latar `#FEF2F2`). |
| **Industrial Charcoal** | `#111827` | Teks *"TEKNIK INDUSTRI"* | Teks judul berdaya baca tajam; dipadukan `#334155` untuk paragraf isi. |
| **Validated Emerald** | `#059669` | Warna semantik pendukung | Penanda nilai `Telah Divalidasi Dosen` dan pengumpulan `Tepat Waktu` (latar `#ECFDF5`). |

* **Tipografi:**
  * Antarmuka & Bacaan Panjang: `Plus Jakarta Sans` (ukuran teks isi minimal `15px–16px`, spasi baris `leading-relaxed`).
  * Kode & Angka Skor: `JetBrains Mono` dengan `tabular-nums` untuk Kode MK (`TI2103`), NIM/NIP, Kode Kelas (`TI84K2`), jam kuliah, dan skor (`82 / 100`) agar urutan angka sejajar vertikal.

## 1.3 Standar Ergonomi & Adaptasi Layar (Mobile vs Desktop)
| Fitur / Komponen | Layar Mobile (`< 768px`) | Layar Desktop (`>= 1024px`) |
| :--- | :--- | :--- |
| **Navigasi Utama** | *Sticky Header* ringkas + **Bottom Navigation Bar** (4 menu inti di zona ibu jari, tinggi sentuh minimal `44px`) tanpa geseran halaman ke samping. | *Top Navbar* penuh pada portal publik; **Fixed Sidebar Kiri** (`256px`) pada ruang kelas Dosen & Mahasiswa. |
| **Jadwal Mata Kuliah** | Otomatis berupa **Daftar Kartu (*Card View*)** vertikal dengan *chip* filter geser horizontal (Semester 1–8 & Kelas RA/RB/RC/RD). | **Data Table Interaktif** multi-kolom dengan bilah pencarian dan filter dropdown sejajar. |
| **Berita Acara & Modul** | Kartu ringkas dengan tombol lebar **Pratinjau PDF** (modal layar penuh) dan **Unduh PDF**. | Grid 3 kolom dengan modal pratinjau dokumen lebar. |
| **Builder Bobot Soal** | Kartu tumpuk vertikal per nomor soal sehingga mudah ditambah dari ponsel. | Baris input sejajar (*Nomor Soal*, *Topik*, *Poin Maks*) dengan total poin otomatis. |
| **Validasi Tugas AI (Dosen)** | **Sticky 3-Tab Segmented Bar** (`Jawaban PDF` | `Kunci` | `Skor AI`) dengan *state* tetap tersimpan saat pindah tab + **Sticky Bottom Bar** berisi total skor & tombol Validasi. | **Split-Screen 2 Panel (`ResizablePanelGroup`)**: kiri panggung PDF (`55%`), kanan editor poin & alasan AI per soal (`45%`) lengkap dengan pintasan `Ctrl/Cmd + Enter`. |

## 1.4 Alur Kerja & Inventaris 9 Layar di Google Stitch
Gunakan strategi hibrida di Stitch (6 layar mode **Web/Desktop** + 3 layar kunci mode **Mobile**), lalu simpan hasil ekspor **HTML + Tailwind CSS** ke dalam folder `.stitch-exports/` berikut:

| Kode | Mode Kanvas Stitch | Nama Layar | Lokasi Simpan Berkas HTML |
| :--- | :--- | :--- | :--- |
| `D1` | **Web / Desktop** | Portal Akademik Publik IEE ITERA (Jadwal & Berita Acara) | `.stitch-exports/desktop/D1-public-portal.html` |
| `D2` | **Web / Desktop** | Halaman Login & Registrasi Kampus IEE ITERA | `.stitch-exports/desktop/D2-auth-itera.html` |
| `D3` | **Web / Desktop** | Ruang Kelas 2-Tab (Materi PDF & Daftar Tugas) | `.stitch-exports/desktop/D3-classroom-tabs.html` |
| `D4` | **Web / Desktop** | Form Buat Tugas Dosen & Builder Bobot Poin Soal | `.stitch-exports/desktop/D4-create-assignment.html` |
| `D5` | **Web / Desktop** | **Workspace Validasi Tugas Split-Screen Dosen** | `.stitch-exports/desktop/D5-grading-splitscreen.html` |
| `D6` | **Web / Desktop** | Detail Tugas, Upload PDF & Rapor Nilai Mahasiswa | `.stitch-exports/desktop/D6-student-submission.html` |
| `M1` | **Mobile** | Portal Jadwal Kuliah (Card View) & Berita Acara Mobile | `.stitch-exports/mobile/M1-public-mobile.html` |
| `M2` | **Mobile** | Upload Scan PDF & Rapor Nilai Mahasiswa Mobile | `.stitch-exports/mobile/M2-student-upload-mobile.html` |
| `M3` | **Mobile** | **Workspace Validasi Tugas Dosen Mobile (Sticky Tabs)** | `.stitch-exports/mobile/M3-grading-mobile.html` |

## 1.5 Paket Prompt Siap Tempel ke Google Stitch

### Prompt `D1` (Mode Stitch: Web / Desktop)
```text
Design a clean, ergonomic, modern university portal landing page in Bahasa Indonesia named "IEE ITERA" (subtitle: "Industrial Engineering E-Learning — Institut Teknologi Sumatera").
Color palette derived from Teknik Industri ITERA logo & digital ergonomics: anti-glare cool mist canvas (#F4F7FA), crisp white cards (#FFFFFF) with soft borders (#DCE4EE), primary Cobalt Gear Blue (#0B5AA2), interactive Cerulean T-Blue (#3288C8 with soft tint #EAF4FB), Sumatera Gold accent (#C9A236), and Industrial Charcoal text (#111827). Font: Plus Jakarta Sans, tabular monospace codes in JetBrains Mono.
Layout structure:
1. Sticky ergonomic top navbar: Left brand emblem placeholder (cobalt gear + cerulean T) with bold title "IEE ITERA" and subtitle "Teknik Industri • ITERA", center nav links ("Jadwal Kuliah", "Berita Acara Prodi"), right interactive buttons "Masuk Kelas" (outline #0B5AA2) and "Daftar Akun ITERA" (solid #0B5AA2).
2. Clean modern hero banner (#0B5AA2 to #1E6BB8 subtle gradient) with Sumatera Gold pill badge "Portal Akademik & E-Learning Terpadu", headline "Pusat Informasi Akademik & Kelas Digital Teknik Industri ITERA", and quick jump buttons.
3. Section 1 - "Jadwal Mata Kuliah Interaktif": Filter toolbar with search input ("Cari kode MK, mata kuliah, atau dosen..."), Semester dropdown ("Semua Semester", "Semester 3", "Semester 5"), interactive class parallel pills ("Semua", "RA" active in #3288C8, "RB", "RC", "RD"), and Day filter pills. Below it, a high-legibility data table with generous row padding and columns: Kode MK (monospace badge TI2103), Mata Kuliah (Penelitian Operasional I), SKS, Semester, Kelas (pill RA), Hari & Jam (Senin, 07:30–10:00), Ruangan (GK2-304), Dosen Pengampu.
4. Section 2 - "Berita Acara & Pengumuman Resmi Prodi": 3-column interactive card grid with category pills ("Semua", "Berita Acara", "Pengumuman Akademik", "Edaran"). Each card shows Sumatera Gold or Cerulean category badge, date, crisp title, 2-line summary, "Pratinjau PDF" button, and "Unduh PDF" icon button.
```

### Prompt `D2` (Mode Stitch: Web / Desktop)
```text
Design a clean, ergonomic desktop split-screen authentication page in Bahasa Indonesia for "IEE ITERA — Industrial Engineering E-Learning Institut Teknologi Sumatera". Palette: #F4F7FA cool canvas, #FFFFFF card surface, #0B5AA2 Cobalt Gear Blue primary, #3288C8 Cerulean interactive highlight, #C9A236 Sumatera Gold accent, #111827 charcoal text.
Left panel (45% width, #0B5AA2 deep cobalt with subtle industrial gear & grid motif): Logo emblem placeholder + "IEE ITERA", subtitle "Program Studi Teknik Industri — Institut Teknologi Sumatera", and 3 concise feature highlights ("Jadwal & Berita Acara Prodi Terpusat", "Pengumpulan Tugas PDF Ketik & Tulisan Tangan", "Evaluasi AI Otomatis dengan Validasi Dosen").
Right panel (55% width, #F4F7FA): Centered white card with segmented tabs "Masuk" and "Daftar Akun ITERA". Show registration fields: Nama Lengkap, NIM / NIP (JetBrains Mono), Email Kampus ITERA with cerulean helper box ("@student.itera.ac.id → Mahasiswa | @itera.ac.id → Dosen"), Kata Sandi, and primary #0B5AA2 button "Buat Akun IEE ITERA".
```

### Prompt `D3` (Mode Stitch: Web / Desktop)
```text
Design an ergonomic desktop classroom detail page in Bahasa Indonesia for "IEE ITERA" showing course "TI2103 — Penelitian Operasional I (Kelas RA)". Palette: #F4F7FA canvas, #FFFFFF cards, #DCE4EE borders, #0B5AA2 Cobalt Blue primary, #3288C8 Cerulean pills, #C9A236 Sumatera Gold Prodi badge, #111827 text.
Layout:
1. Left fixed sidebar (256px, #FFFFFF): IEE ITERA logo header, lecturer role chip, nav items ("Kelas Saya", "Portal Jadwal Publik", "Kelola Info Prodi" with Sumatera Gold badge, "Pengaturan").
2. Course Header Banner Card: Monospace pill "TI2103 • 3 SKS • Semester 3", title "Penelitian Operasional I — Kelas RA", student count "42 Mahasiswa", and interactive copyable chip "Kode Kelas: TI84K2".
3. Focused 2-Tab Navigation Bar: Tab 1 "Materi & Modul Perkuliahan" and Tab 2 "Tugas & Evaluasi AI" (active in #0B5AA2). Show the Assignment list cards (deadline badge, progress "38/42 Mengumpulkan", cerulean badge "12 Draf AI Siap Validasi", "+ Buat Tugas Baru" button) plus a compact preview card illustrating a Course Module PDF item in Tab 1 (Pertemuan badge, title, "Baca Modul" & "Unduh" buttons).
```

### Prompt `D4` (Mode Stitch: Web / Desktop)
```text
Design an ergonomic desktop form page in Bahasa Indonesia for lecturers in "IEE ITERA": "Buat Tugas Baru & Rubrik Poin Soal". Palette: #F4F7FA canvas, #FFFFFF cards, #0B5AA2 Cobalt Blue, #3288C8 Cerulean interactive accents, #C9A236 Sumatera Gold accent.
Two-column layout:
Left column (60%):
- Card 1 "Detail & Aturan Tenggat": Judul Tugas, Instruksi Pengerjaan, Tanggal & Jam Tenggat, and Deadline Policy radio cards: "Terima Lewat Tenggat dengan Label Terlambat" (selected, #EAF4FB border #3288C8) vs "Kunci Upload Otomatis Saat Tenggat Berakhir".
- Card 2 "Rincian Bobot Poin per Nomor Soal (Acuan AI)": Interactive dynamic row repeater. Show 3 rows: Soal "1" | Topik "Formulasi Programa Linier" | Poin Maks "30"; Soal "2a" | Topik "Tabel Iterasi Simpleks" | Poin Maks "40"; Soal "2b" | Topik "Analisis Sensitivitas" | Poin Maks "30". Include "+ Tambah Nomor Soal" button and live monospace total bar "Total Skor Maksimal: 100 Poin".
Right column (40%):
- Card 3 "Berkas PDF Tugas (Maks. 10 MB • Maks. 15 Halaman)": Upload dropzone for "PDF Soal (Tampil ke Mahasiswa)" and gold-bordered secure dropzone for "PDF Kunci Jawaban & Langkah Penyelesaian (Privat — Hanya Dosen & AI)".
- Card 4 "Pengaturan Evaluasi AI Otomatis (9Router)": Selector cards for "Model Gemini Vision" and "Model GPT Vision" (with helper note "Otomatis menilai saat mahasiswa upload PDF + Auto-fallback aktif"), plus optional textarea "Instruksi Khusus Koreksi AI". Sticky bottom action bar with "Batal" and primary #0B5AA2 button "Terbitkan Tugas".
```

### Prompt `D5` (Mode Stitch: Web / Desktop)
```text
Design a digital-ergonomics desktop split-screen AI grading and lecturer validation workspace in Bahasa Indonesia for "IEE ITERA". Engineered to minimize lecturer eye strain (#F4F7FA cool canvas, #FFFFFF panels, #E4ECF4 anti-glare PDF stage, #0B5AA2 Cobalt Blue primary, #3288C8 Cerulean interactive controls, #C9A236 Sumatera Gold clarity badge, #059669 Emerald timeliness badge).
1. Compact Sticky Top Bar: Back button, "Tugas 2: Metode Simpleks", student switcher ("Budi Santoso • 122190045 — 14 dari 38" with prev/next buttons), emerald pill "Tepat Waktu", cerulean pill "Draf AI Siap Validasi", and dropdown button "Analisis Ulang AI (Gemini / GPT)".
2. Resizable 2-Panel Split Workspace (full viewport height):
   - Left Panel (55% width) PDF Stage (#E4ECF4 background): Segmented document switcher ["Jawaban Mahasiswa (4 Hal)", "Kunci Jawaban Dosen", "Soal Tugas"], zoom controls (Fit Width, -, +), page jumper (Hal 2 / 4), displaying a realistic scanned handwritten Industrial Engineering Simplex table & graph page.
   - Right Panel (45% width, independent scroll) Structured AI Grading Editor:
     * Summary Banner: Badge "9Router • Gemini Vision", Handwriting Clarity badge "Keterbacaan Tulisan: Cukup Terbaca" (#FDF8E8 gold pill), and brief AI summary for lecturer.
     * Per-Question Interactive Cards (tabular monospace numbers):
       - Soal 1 (Maks 30 Poin): +/- stepper & numeric input [ 30 ] / 30, clarity pill "Jelas", comfortable editable textarea "Alasan Penilaian untuk Mahasiswa", and muted box "Catatan Internal Dosen: Sesuai kunci hal. 1".
       - Soal 2 (Maks 70 Poin): +/- stepper & numeric input [ 52 ] / 70, clarity pill "Cukup Terbaca", editable student reasoning explaining partial credit for initial formulation and minor row calculation error, plus internal page reference note.
     * Optional "Catatan Umum Dosen" input.
     * Sticky Bottom Validation Bar inside Right Panel: Monospace "Skor Akhir: 82 / 100" and prominent #0B5AA2 button "Validasi & Publikasikan Nilai (Ctrl+Enter)".
```

### Prompt `D6` (Mode Stitch: Web / Desktop)
```text
Design a clean, interactive desktop student assignment submission and validated grade report page in Bahasa Indonesia for "IEE ITERA". Palette: #F4F7FA cool canvas, #FFFFFF cards, #0B5AA2 Cobalt Blue primary, #3288C8 Cerulean accents, #059669 Emerald validated badge, #111827 text.
Two-column layout:
Left column (60%): Assignment header ("Tugas 2: Metode Simpleks", deadline badge, question weight pills: Soal 1: 30 Poin, Soal 2: 70 Poin), instructions, interactive card to preview/download "PDF Soal Tugas", and "Rapor Evaluasi Tervalidasi Dosen" section with emerald verified badge ("Telah Divalidasi Dosen"), monospace total score "82 / 100", lecturer note, and per-question breakdown cards (Soal 1: 30/30, Soal 2: 52/70) showing clear educational reasoning.
Right column (40%): Interactive PDF Submission Card with file check badges ("Format PDF ketik / scan tulisan tangan", "Maks. 10 MB & 15 halaman"), uploaded file card ("122190045_Tugas2.pdf • 3.2 MB • 4 Halaman • Tepat Waktu"), visual progress stepper ("PDF Terkumpul" → "Menunggu Validasi Dosen" → "Nilai Dipublikasikan"), and resubmission status info.
```

### Prompt `M1` (Mode Stitch: Mobile)
```text
Design an ergonomic mobile-first web screen (390px width) in Bahasa Indonesia for the public portal "IEE ITERA" (Teknik Industri ITERA). Palette: #F4F7FA canvas, #FFFFFF cards, #0B5AA2 Cobalt Blue primary, #3288C8 Cerulean chips, #C9A236 Sumatera Gold accent. Minimum 44px touch targets, prevent horizontal page overflow.
Structure:
1. Sticky compact mobile header: TI ITERA emblem + bold "IEE ITERA" and "Masuk" button (#0B5AA2).
2. 2-way segmented switcher: "Jadwal Kuliah" (active) and "Berita Acara PDF".
3. Search bar + horizontal scrollable filter pills: "Semester 5 ▾" and class chips ["Semua", "RA" (active #0B5AA2), "RB", "RC", "RD"].
4. Vertical stack of Course Schedule Cards: Monospace pill "TI2103 • Kelas RA", "3 SKS", bold title "Penelitian Operasional I", time & room chips ("Senin, 07:30–10:00", "GK2-304"), and lecturer name.
5. Bottom preview card for "Berita Acara Terbaru" with Sumatera Gold badge and full-width 44px button "Pratinjau & Unduh PDF".
```

### Prompt `M2` (Mode Stitch: Mobile)
```text
Design an ergonomic mobile web screen (390px width) in Bahasa Indonesia for an "IEE ITERA" student uploading a scanned handwritten PDF assignment and viewing validated per-question scores. Palette: #F4F7FA canvas, #FFFFFF cards, #0B5AA2 Cobalt Blue, #3288C8 Cerulean accents, #059669 Emerald validated state. Touch buttons >= 44px height.
Structure:
1. Compact top bar: Back arrow, "Tugas 2: Metode Simpleks", deadline chip.
2. Card button "Lihat / Unduh PDF Soal Tugas".
3. Thumb-friendly Upload Card: Dashed tap zone "Pilih File Scan PDF Jawaban", client check pill "4 Halaman • 3.2 MB (Sesuai batas maks. 10 MB / 15 Hal)", and full-width #0B5AA2 button "Kumpulkan Jawaban PDF".
4. Validated Grade Section: Emerald card "Nilai Akhir Tervalidasi: 82 / 100" followed by expandable accordion cards ("Soal 1 — 30 / 30 Poin", "Soal 2 — 52 / 70 Poin") with readable feedback text.
5. Bottom Navigation Bar (4 items): "Beranda", "Kelas" (active #0B5AA2), "Jadwal", "Profil".
```

### Prompt `M3` (Mode Stitch: Mobile)
```text
Design an ergonomic mobile web grading validation screen (390px width) in Bahasa Indonesia for a lecturer on "IEE ITERA". Engineered for one-handed review (#F4F7FA canvas, #FFFFFF cards, #0B5AA2 Cobalt Blue, #3288C8 Cerulean active indicators, #C9A236 Sumatera Gold clarity badge).
Structure:
1. Compact student switcher header: Prev/Next 44px buttons around "Budi Santoso (122190045)" + "Tepat Waktu" pill.
2. Sticky 3-Tab Segmented Bar: ["Jawaban PDF", "Kunci", "Skor AI" (active)].
3. Inside "Skor AI" tab: Compact AI banner ("9Router • Tulisan: Cukup Terbaca" + "Ulangi AI" button), followed by stacked question cards ("Soal 1: [ 30 ] / 30", "Soal 2: [ 52 ] / 70") with 44px +/- touch steppers, numeric input, and concise editable feedback textarea.
4. Sticky Bottom Action Bar: Left shows live monospace "Total: 82 / 100", right shows prominent #0B5AA2 button "Validasi Nilai".
```

## 1.6 Checklist Persiapan Ekspor Desain Sebelum Masuk ke Antigravity
1. Simpan gambar logo prodi ke `public/logo-ti-itera.png`.
2. Simpan kesembilan hasil ekspor HTML + Tailwind dari Stitch ke `.stitch-exports/desktop/` (`D1`–`D6`) dan `.stitch-exports/mobile/` (`M1`–`M3`).
3. Tidak perlu merapikan tag HTML secara manual; agen di Antigravity yang akan mengekstrak struktur layout-nya sesuai aturan pada Bagian II.

---
---

# BAGIAN II: BUILD UP SISTEM FULL-STACK (ANTIGRAVITY)

Bagian ini merupakan spesifikasi rekayasa perangkat lunak lengkap untuk membangun **IEE ITERA** secara bertahap di **Antigravity** menggunakan **Next.js + Supabase + Jembatan Lokal 9Router**.

## 2.1 Arsitektur Prototipe Lokal & Alur Kerja Otomatis
| Lapisan | Teknologi | Peran dalam Sistem |
| :--- | :--- | :--- |
| **Frontend & API** | Next.js (App Router, TypeScript, Tailwind CSS, `shadcn/ui`, Lucide Icons) | Antarmuka pengguna responsif di `http://localhost:3000` (siap di-deploy ke Vercel saat rilis). |
| **PDF Client & Viewer** | `pdf-lib` & `react-pdf` (PDF.js worker) | Validasi maks. 10 MB & 15 halaman di sisi browser + penampil PDF di ponsel maupun desktop. |
| **PDF Server Rasterizer** | `mupdf` (WebAssembly) | Mengubah halaman PDF Kunci Jawaban & Jawaban Mahasiswa menjadi gambar JPEG base64 di Node.js tanpa kompilasi C++ native. |
| **Jembatan AI Lokal** | **9Router** (`openai` SDK ke `/v1/chat/completions`) | Menghubungkan aplikasi ke model Vision **Gemini** dan **GPT** secara terpusat lengkap dengan *auto-fallback*. |
| **Database & Storage** | **Supabase** (`@supabase/ssr`, PostgreSQL + RLS, 4 Storage Buckets) | Autentikasi email ITERA, keamanan data relasional, dan penyimpanan langsung (*direct upload*) berkas PDF. |

### Urutan Kerja Otomatis Saat Mahasiswa Mengunggah Tugas
1. **Validasi Klien & Direct Upload:** Mahasiswa memilih berkas PDF jawaban → `pdf-lib` memeriksa ukuran (`<= 10 MB`) dan jumlah halaman (`<= 15 halaman`) di browser → berkas diunggah langsung ke bucket `student-submissions`.
2. **Pencatatan & Respons Cepat:** Browser memanggil `POST /api/submissions/submit`. Server menyimpan/memperbarui baris `submissions` dengan `status = 'grading'` (serta menghitung `is_late` terhadap `due_date`), lalu langsung mengembalikan respons sukses ke layar mahasiswa.
3. **Eksekusi AI Otomatis di Latar Belakang:** Menggunakan `after()` dari `next/server` (atau pemicu asinkron non-blocking), server langsung menjalankan `runAutoGrading(submissionId)`:
   * Mengunduh PDF Kunci Jawaban (`answer-keys`) dan PDF Jawaban Mahasiswa (`student-submissions`) menggunakan *Supabase Service Role*.
   * Mengonversi tiap halaman kedua PDF menjadi citra JPEG base64 yang tajam dan hemat memori (`lebar maks ~1400px`, kualitas `0.82`) memakai `mupdf`.
   * Mengirim citra Kunci Jawaban + Jawaban Mahasiswa + `question_weights` ke endpoint lokal **9Router** (`/v1/chat/completions`). Jika model utama pilihan dosen (misal Gemini) terkendala, orchestrator otomatis mencoba model pendamping (GPT).
   * Membersihkan blok markdown JSON bila ada, memvalidasi hasil dengan `zod`, dan memperbarui status menjadi `ai_graded` beserta draf skor per soal (`ai_score`, `ai_breakdown`). Jika 9Router sedang tidak aktif saat mahasiswa mengunggah, status dicatat `ai_failed` agar dosen dapat menekan tombol **Analisis Ulang AI** kapan saja.
4. **Validasi Dosen (*Human-in-the-Loop*):** Dosen memeriksa PDF mahasiswa berdampingan dengan draf skor AI, mengedit angka/alasan bila diperlukan, lalu menekan **Validasi & Publikasikan Nilai** (`status = 'validated'`). Barulah nilai akhir dan alasan penilaian tampil di halaman mahasiswa.

## 2.2 Peran Pengguna & Aturan Autentikasi
* **Pengunjung Publik (Tanpa Login):** Memfilter Jadwal Mata Kuliah TI ITERA (Semester 1–8, Kelas RA/RB/RC/RD) dan melihat/mengunduh PDF Berita Acara Prodi.
* **Mahasiswa (`@student.itera.ac.id`):** Masuk kelas dengan `join_code` 6 karakter, mengakses modul & soal, mengumpulkan atau mengganti PDF jawaban (selama belum terkunci tenggat dan belum `validated`), serta membaca nilai akhir & alasan per soal saat berstatus `validated`.
* **Dosen (`@itera.ac.id` atau subdomain institusi non-student seperti `@ti.itera.ac.id`):** Membuat kelas, mengunggah modul kuliah, membuat tugas berbobot per nomor soal beserta PDF kunci jawaban, memicu ulang analisis AI via 9Router, dan memvalidasi nilai.
* **Dosen Pengelola Prodi (`role = 'dosen'` + `is_prodi_admin = true`):** Seluruh akses Dosen ditambah manajemen CRUD Jadwal Kuliah Publik (termasuk duplikasi baris untuk kelas paralel RA/RB/RC) dan penerbitan PDF Berita Acara Prodi.
* **Mode Prototipe Lokal (`ALLOW_DEV_EMAILS="true"`):** Mengizinkan pendaftaran memakai alamat email uji coba bebas beserta pemilih peran (`Mahasiswa` / `Dosen` / `Dosen Pengelola Prodi`) di halaman registrasi lokal; saat diubah ke `"false"`, aturan domain email ITERA berlaku penuh.

## 2.3 Aturan Bisnis Inti yang Wajib Ditegakkan Agen Antigravity
1. **Aturan Konversi HTML Stitch ke Next.js:**
   * Buang tag pembungkus `<html>`, `<head>`, `<body>`, dan CDN Tailwind dari berkas `.stitch-exports/`.
   * Satukan tampilan Desktop dan Mobile ke dalam komponen responsif tunggal (`D1`+`M1` untuk Portal Publik, `D6`+`M2` untuk Tugas Mahasiswa, serta `D5`+`M3` untuk Ruang Validasi Dosen).
   * Gunakan primitif `shadcn/ui` dan pertahankan *state* form penilaian dosen di memori (*keep-mounted*) saat berpindah tab di layar mobile.
2. **Aturan Keamanan Kunci Jawaban & Draf AI:**
   * Halaman mahasiswa hanya membaca daftar tugas melalui `student_assignments_safe_view` (tanpa kolom `answer_key_pdf_path`) dan membaca hasil pengumpulan melalui `student_submissions_safe_view` (nilai hanya keluar jika `status === 'validated'`).
   * Instruksi sistem AI melarang penyalinan mentah teks atau angka kunci jawaban dosen ke dalam kolom `reasoning_for_student`.
3. **Aturan Tenggat & Resubmit:**
   * Jika `allow_late_submission = true`, unggahan setelah `due_date` tetap diterima dengan penanda `is_late = true`. Jika `false`, unggahan ditolak otomatis setelah melewati `due_date`.
   * Penggantian file PDF jawaban oleh mahasiswa diizinkan selama pengumpulan masih terbuka dan `status !== 'validated'`, serta otomatis memicu evaluasi AI ulang.

## 2.4 Struktur Direktori & Template `.env.local`

### Pohon Direktori Proyek
```text
iee-itera/
├── .env.local
├── public/
│   └── logo-ti-itera.png
├── docs/
│   └── PRD.md                                   # Satu-satunya dokumen master ini
├── .stitch-exports/
│   ├── desktop/                                 # D1 s/d D6 (.html)
│   └── mobile/                                  # M1 s/d M3 (.html)
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       └── 002_rls_and_storage.sql
└── src/
    ├── app/
    │   ├── (public)/                            # Portal Jadwal & Berita Acara Publik
    │   ├── (auth)/                              # Login & Register Kampus / Mode Dev
    │   ├── dosen/                               # Kelas, Kelola Info Prodi & Validasi AI
    │   ├── mahasiswa/                           # Kelas, Upload PDF & Rapor Nilai
    │   └── api/
    │       ├── submissions/submit/route.ts      # Simpan pengumpulan + auto-trigger AI
    │       └── ai/grade/route.ts                # Evaluasi ulang manual / background worker
    ├── components/
    │   ├── brand/IeeIteraLogo.tsx
    │   ├── layout/AppShell.tsx
    │   ├── academic/
    │   ├── classroom/
    │   ├── grading/ErgonomicGradingWorkspace.tsx
    │   ├── pdf/ResponsivePdfViewer.tsx
    │   └── ui/
    └── lib/
        ├── supabase/                            # client.ts, server.ts, admin.ts, middleware.ts
        └── ai/                                  # schema.ts, prompts.ts, pdf-to-images.ts, ninerouter.ts, grader.ts
```

### Konfigurasi `.env.local`
```bash
# Identitas Proyek
NEXT_PUBLIC_APP_NAME="IEE ITERA"
NEXT_PUBLIC_APP_SUBTITLE="Industrial Engineering E-Learning — Institut Teknologi Sumatera"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Supabase Keys
NEXT_PUBLIC_SUPABASE_URL="[https://your-project-id.supabase.co](https://your-project-id.supabase.co)"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-supabase-service-role-key"

# Jembatan AI Lokal (9Router OpenAI-Compatible Endpoint)
AI_GATEWAY_MODE="9router"
NINEROUTER_BASE_URL="http://localhost:20128/v1"  # Sesuaikan port 9Router lokal Anda
NINEROUTER_API_KEY="9router-local-key"
NINEROUTER_MODEL_GEMINI="gemini/gemini-2.5-flash"
NINEROUTER_MODEL_GPT="openai/gpt-4o"
NINEROUTER_MODEL_COMBO=""                        # Opsional bila memakai nama Combo 9Router

# Pengaturan Registrasi Prototipe Lokal
ALLOW_DEV_EMAILS="true"
INITIAL_PRODI_ADMIN_EMAILS="prodi.ti@itera.ac.id,admin.dev@localhost.test"
```

## 2.5 Kontrak Skema Penilaian AI (`src/lib/ai/schema.ts`)
```typescript
import { z } from "zod";

export const QuestionWeightSchema = z.object({
  number: z.string().min(1),
  topic: z.string().optional(),
  max_points: z.number().positive(),
});

export const AIGradingResultSchema = z.object({
  total_recommended_score: z.number().min(0),
  max_possible_score: z.number().positive(),
  handwriting_and_image_clarity: z.enum(["jelas", "cukup_terbaca", "sulit_terbaca"]),
  lecturer_summary: z.string(),
  questions: z.array(
    z.object({
      question_number: z.string(),
      max_points: z.number(),
      awarded_points: z.number().min(0),
      clarity_flag: z.enum(["jelas", "cukup_terbaca", "sulit_terbaca"]),
      reasoning_for_student: z.string(),
      internal_note_for_lecturer: z.string(),
    })
  ),
});

export type QuestionWeight = z.infer<typeof QuestionWeightSchema>;
export type AIGradingResult = z.infer<typeof AIGradingResultSchema>;
```

## 2.6 Skrip Migrasi SQL Supabase Lengkap (`001` & `002`)

### A. `supabase/migrations/001_initial_schema.sql`
```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('mahasiswa', 'dosen');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM ('submitted', 'grading', 'ai_graded', 'ai_failed', 'validated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.ai_provider_type AS ENUM ('gemini', 'openai');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. Profil Pengguna + Trigger Otomatis dari Supabase Auth
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  nim_nip TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role public.user_role NOT NULL DEFAULT 'mahasiswa',
  is_prodi_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
  v_is_admin BOOLEAN;
BEGIN
  v_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'mahasiswa');
  v_is_admin := COALESCE((NEW.raw_user_meta_data->>'is_prodi_admin')::BOOLEAN, FALSE);

  INSERT INTO public.profiles (id, full_name, nim_nip, email, role, is_prodi_admin)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'nim_nip', NEW.id::TEXT),
    NEW.email,
    v_role,
    CASE WHEN v_role = 'dosen' THEN v_is_admin ELSE FALSE END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 2. Jadwal Mata Kuliah Publik TI ITERA
CREATE TABLE IF NOT EXISTS public.academic_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  sks INT NOT NULL CHECK (sks BETWEEN 1 AND 6),
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  class_parallel TEXT NOT NULL,
  day_of_week TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT NOT NULL,
  lecturer_name TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Berita Acara & Pengumuman Prodi
CREATE TABLE IF NOT EXISTS public.berita_acara (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'berita_acara',
  summary TEXT,
  pdf_url TEXT NOT NULL,
  pdf_storage_path TEXT NOT NULL,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Kelas & Keanggotaan Mahasiswa
CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code TEXT NOT NULL,
  course_name TEXT NOT NULL,
  class_parallel TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  join_code CHAR(6) UNIQUE NOT NULL,
  lecturer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.class_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(class_id, student_id)
);

-- 5. Tab 1 Kelas: Materi & Modul Perkuliahan PDF
CREATE TABLE IF NOT EXISTS public.course_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  meeting_number INT CHECK (meeting_number BETWEEN 1 AND 16),
  title TEXT NOT NULL,
  description TEXT,
  file_pdf_path TEXT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tab 2 Kelas: Tugas & Bobot Poin per Nomor Soal
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  instructions TEXT,
  question_pdf_path TEXT NOT NULL,
  answer_key_pdf_path TEXT NOT NULL,
  question_weights JSONB NOT NULL,
  max_score NUMERIC(5,2) NOT NULL DEFAULT 100,
  ai_grading_prompt TEXT,
  preferred_ai_provider public.ai_provider_type NOT NULL DEFAULT 'gemini',
  due_date TIMESTAMPTZ NOT NULL,
  allow_late_submission BOOLEAN NOT NULL DEFAULT TRUE,
  max_pdf_size_mb INT NOT NULL DEFAULT 10,
  max_pdf_pages INT NOT NULL DEFAULT 15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Pengumpulan Mahasiswa, Draf AI (9Router) & Validasi Dosen
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  submission_pdf_path TEXT NOT NULL,
  pdf_page_count INT NOT NULL DEFAULT 1,
  file_size_bytes BIGINT,
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  status public.submission_status NOT NULL DEFAULT 'submitted',
  ai_provider_used public.ai_provider_type,
  ai_model_name TEXT,
  ai_score NUMERIC(5,2),
  ai_breakdown JSONB,
  ai_error_message TEXT,
  final_score NUMERIC(5,2),
  student_feedback JSONB,
  lecturer_note TEXT,
  validated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  validated_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assignment_id, student_id)
);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON public.submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Safe Views khusus Mahasiswa (Menyembunyikan kunci jawaban & draf AI sebelum divalidasi)
CREATE OR REPLACE VIEW public.student_assignments_safe_view AS
SELECT
  a.id, a.class_id, a.title, a.instructions, a.question_pdf_path,
  a.question_weights, a.max_score, a.due_date, a.allow_late_submission,
  a.max_pdf_size_mb, a.max_pdf_pages, a.created_at
FROM public.assignments a
WHERE EXISTS (
  SELECT 1 FROM public.class_members cm
  WHERE cm.class_id = a.class_id AND cm.student_id = auth.uid()
);

CREATE OR REPLACE VIEW public.student_submissions_safe_view AS
SELECT
  s.id, s.assignment_id, s.student_id, s.submission_pdf_path,
  s.pdf_page_count, s.file_size_bytes, s.is_late, s.status,
  CASE WHEN s.status = 'validated' THEN s.final_score ELSE NULL END AS final_score,
  CASE WHEN s.status = 'validated' THEN s.student_feedback ELSE NULL END AS student_feedback,
  CASE WHEN s.status = 'validated' THEN s.lecturer_note ELSE NULL END AS lecturer_note,
  s.validated_at, s.submitted_at, s.updated_at
FROM public.submissions s
WHERE s.student_id = auth.uid();

GRANT SELECT ON public.student_assignments_safe_view TO authenticated;
GRANT SELECT ON public.student_submissions_safe_view TO authenticated;
```

### B. `supabase/migrations/002_rls_and_storage.sql`
```sql
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.berita_acara ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_dosen()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'dosen');
$$;

CREATE OR REPLACE FUNCTION public.is_prodi_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'dosen' AND is_prodi_admin = TRUE);
$$;

-- Policies Tabel
CREATE POLICY "Profil dibaca pengguna login" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Update profil pribadi" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "Publik baca jadwal" ON public.academic_schedules FOR SELECT USING (true);
CREATE POLICY "Prodi Admin kelola jadwal" ON public.academic_schedules FOR ALL TO authenticated USING (public.is_prodi_admin()) WITH CHECK (public.is_prodi_admin());

CREATE POLICY "Publik baca berita acara" ON public.berita_acara FOR SELECT USING (true);
CREATE POLICY "Prodi Admin kelola berita acara" ON public.berita_acara FOR ALL TO authenticated USING (public.is_prodi_admin()) WITH CHECK (public.is_prodi_admin());

CREATE POLICY "Pengguna login baca daftar kelas" ON public.classes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Dosen kelola kelasnya" ON public.classes FOR ALL TO authenticated USING (lecturer_id = auth.uid() AND public.is_dosen()) WITH CHECK (lecturer_id = auth.uid() AND public.is_dosen());

CREATE POLICY "Lihat anggota kelas" ON public.class_members FOR SELECT TO authenticated USING (
  student_id = auth.uid() OR EXISTS (SELECT 1 FROM public.classes c WHERE c.id = class_members.class_id AND c.lecturer_id = auth.uid())
);
CREATE POLICY "Mahasiswa gabung kelas" ON public.class_members FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid() AND NOT public.is_dosen());

CREATE POLICY "Baca materi kelas" ON public.course_materials FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.classes c WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id = course_materials.class_id AND cm.student_id = auth.uid())
);
CREATE POLICY "Dosen kelola materi kelas" ON public.course_materials FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = course_materials.class_id AND c.lecturer_id = auth.uid()));

CREATE POLICY "Dosen kelola tugas di kelasnya" ON public.assignments FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = assignments.class_id AND c.lecturer_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.classes c WHERE c.id = assignments.class_id AND c.lecturer_id = auth.uid()));

CREATE POLICY "Dosen kelola pengumpulan di kelasnya" ON public.submissions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id WHERE a.id = submissions.assignment_id AND c.lecturer_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id WHERE a.id = submissions.assignment_id AND c.lecturer_id = auth.uid()));

-- 4 Bucket Storage (Batas 10 MB, khusus PDF)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('academic-public', 'academic-public', TRUE, 10485760, ARRAY['application/pdf']),
  ('class-materials', 'class-materials', FALSE, 10485760, ARRAY['application/pdf']),
  ('answer-keys', 'answer-keys', FALSE, 10485760, ARRAY['application/pdf']),
  ('student-submissions', 'student-submissions', FALSE, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Publik baca PDF akademik" ON storage.objects FOR SELECT USING (bucket_id = 'academic-public');
CREATE POLICY "Prodi Admin kelola PDF akademik" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'academic-public' AND public.is_prodi_admin()) WITH CHECK (bucket_id = 'academic-public' AND public.is_prodi_admin());

-- Path class-materials: {class_id}/namafile.pdf
CREATE POLICY "Baca modul & soal kelas" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'class-materials' AND (
    EXISTS (SELECT 1 FROM public.classes c WHERE c.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid()) OR
    EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id::TEXT = (storage.foldername(name))[1] AND cm.student_id = auth.uid())
  )
);
CREATE POLICY "Dosen kelola modul & soal kelas" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'class-materials' AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid()))
  WITH CHECK (bucket_id = 'class-materials' AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid()));

-- Path answer-keys: {class_id}/{assignment_id}_key.pdf
CREATE POLICY "Hanya Dosen kelas akses kunci jawaban" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'answer-keys' AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid()))
  WITH CHECK (bucket_id = 'answer-keys' AND EXISTS (SELECT 1 FROM public.classes c WHERE c.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid()));

-- Path student-submissions: {assignment_id}/{student_id}/jawaban.pdf
CREATE POLICY "Mahasiswa unggah jawaban miliknya" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'student-submissions' AND (storage.foldername(name))[2] = auth.uid()::TEXT);
CREATE POLICY "Mahasiswa perbarui jawaban miliknya" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'student-submissions' AND (storage.foldername(name))[2] = auth.uid()::TEXT);
CREATE POLICY "Mahasiswa pemilik & Dosen kelas baca jawaban" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'student-submissions' AND (
    (storage.foldername(name))[2] = auth.uid()::TEXT OR
    EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id WHERE a.id::TEXT = (storage.foldername(name))[1] AND c.lecturer_id = auth.uid())
  )
);
```

## 2.7 Urutan Eksekusi 6 Fase di Antigravity (`/plan` → `/goal`)
Aktifkan mode izin **Auto (Sandbox)** (`Shift + Tab`) di Antigravity, jalankan SQL pada Bagian 2.6 di Supabase Editor, nyalakan aplikasi **9Router** lokal Anda, lalu jalankan keenam fase di bawah ini secara berurutan (ketik `/plan` diikuti prompt fase, tinjau rencana, lalu ketik `/goal`):

### Fase 1 — Pondasi Proyek, Tema Logo IEE ITERA, Supabase SSR & Auth Kampus/Lokal
```text
@docs/PRD.md @public/logo-ti-itera.png @.stitch-exports/desktop/D2-auth-itera.html Susun rencana Fase 1 IEE ITERA berdasarkan Bagian I & II di PRD.md: inisialisasi Next.js App Router (TypeScript, Tailwind, shadcn/ui, Lucide), terapkan palet warna logo TI ITERA & token ergonomi digital (#F4F7FA, #FFFFFF, #E4ECF4, #0B5AA2, #3288C8, #C9A236, #C81E1E, #111827, Plus Jakarta Sans & JetBrains Mono tabular-nums), buat komponen IeeIteraLogo dari /logo-ti-itera.png, simpan file migrasi SQL 001 & 002 ke supabase/migrations/, siapkan Supabase SSR client/server/admin/middleware, serta bangun halaman Login & Register responsif mengacu D2 dengan deteksi domain @student.itera.ac.id vs @itera.ac.id dan pemilih role uji coba saat ALLOW_DEV_EMAILS="true".
```

### Fase 2 — Portal Informasi Akademik Publik (`D1` + `M1`) & Panel Pengelola Prodi
```text
@docs/PRD.md @.stitch-exports/desktop/D1-public-portal.html @.stitch-exports/mobile/M1-public-mobile.html Susun rencana Fase 2 IEE ITERA: bangun halaman publik Portal Akademik yang menyatukan tabel interaktif D1 (layar md ke atas) dan kartu jadwal vertikal M1 (mobile tanpa horizontal overflow) lengkap dengan filter instan Semester 1-8, Kelas RA/RB/RC/RD, Hari, dan pencarian. Tambahkan seksi Berita Acara & Pengumuman PDF beserta modal pratinjau responsif, halaman CRUD Kelola Jadwal (dengan fitur duplikasi jadwal antar kelas paralel) dan upload PDF Berita Acara khusus dosen berstatus is_prodi_admin, serta data seed contoh jadwal mata kuliah Teknik Industri ITERA.
```

### Fase 3 — AppShell Ergonomis, Ruang Kelas & Tab 1: Materi/Modul PDF (`D3` + `react-pdf`)
```text
@docs/PRD.md @.stitch-exports/desktop/D3-classroom-tabs.html Susun rencana Fase 3 IEE ITERA: bangun AppShell adaptif (Sidebar tetap berlogo IEE ITERA di lg+, Sticky Header + Bottom Navigation Bar >=44px di mobile), fitur Dosen membuat kelas dengan generator join_code 6 karakter unik + tombol salin, fitur Mahasiswa gabung kelas, komponen ResponsivePdfViewer berbasis react-pdf berlatar panggung #E4ECF4 dengan kontrol halaman & Fit-Width/Zoom untuk mobile/desktop, serta implementasi penuh Tab 1 Ruang Kelas (upload, daftar per pertemuan, pratinjau, dan unduh Materi PDF di bucket class-materials).
```

### Fase 4 — Tab 2: Form Tugas Berbobot Soal & Upload Jawaban PDF (`D4` + `D6` + `M2`)
```text
@docs/PRD.md @.stitch-exports/desktop/D4-create-assignment.html @.stitch-exports/desktop/D6-student-submission.html @.stitch-exports/mobile/M2-student-upload-mobile.html Susun rencana Fase 4 IEE ITERA: bangun form buat tugas dosen mengacu D4 (Dynamic Question Weight Builder per nomor soal dengan total poin otomatis, direct upload PDF Soal ke class-materials & PDF Kunci ke answer-keys, pilihan kebijakan tenggat label Terlambat vs Kunci Otomatis, dan pilihan model preferensi di 9Router: Gemini atau GPT). Bangun pula halaman pengumpulan tugas mahasiswa yang menyatukan D6 dan M2 memakai student_assignments_safe_view, validasi sisi klien pdf-lib (maksimal 10 MB & 15 halaman), endpoint pencatatan POST /api/submissions/submit (menggunakan Supabase Service Role untuk upsert pengumpulan mahasiswa secara aman), serta fitur resubmit selama status belum validated.
```

### Fase 5 — Engine Koreksi Otomatis via 9Router + PDF-to-Vision (`mupdf` + `openai` SDK)
```text
@docs/PRD.md Susun rencana Fase 5 IEE ITERA: pasang paket mupdf dan openai, lalu bangun pipeline koreksi AI di src/lib/ai/: (1) schema.ts sesuai kontrak Zod PRD, (2) pdf-to-images.ts menggunakan mupdf untuk merender halaman PDF Kunci Jawaban & PDF Jawaban Mahasiswa menjadi JPEG base64 yang tajam dan hemat memori, (3) ninerouter.ts & grader.ts yang memanggil NINEROUTER_BASE_URL (/v1/chat/completions) memakai model Gemini/GPT/Combo sesuai preferensi tugas lengkap dengan auto-fallback antar model, pembersih markdown JSON, dan validasi terhadap question_weights tanpa membocorkan teks mentah kunci jawaban di reasoning_for_student, serta (4) hubungkan pemicu otomatis latar belakang memakai after() dari next/server pada POST /api/submissions/submit tepat saat mahasiswa selesai mengunggah PDF, ditambah endpoint POST /api/ai/grade untuk analisis ulang manual oleh dosen.
```

### Fase 6 — Workspace Validasi Ergonomis Dosen (`D5` + `M3`) & Rapor Nilai Mahasiswa
```text
@docs/PRD.md @.stitch-exports/desktop/D5-grading-splitscreen.html @.stitch-exports/mobile/M3-grading-mobile.html Susun rencana Fase 6 IEE ITERA: bangun ErgonomicGradingWorkspace dosen yang menyatukan Split-Screen ResizablePanelGroup D5 di desktop (lg+) dan Sticky Segmented Tabs + Thumb-Zone Bottom Bar M3 di mobile dengan state form & posisi halaman PDF tetap tersimpan saat pindah tab. Lengkapi pengalih dokumen (Jawaban Mahasiswa / Kunci Jawaban / Soal), stepper +/- & input angka skor per soal dengan kalkulasi total real-time, indikator keterbacaan tulisan tangan, tombol Analisis Ulang AI (bisa pilih ulang Gemini atau GPT lewat 9Router), pintasan Ctrl+Enter untuk Validasi & Publikasikan Nilai, serta tampilan rapor nilai akhir & alasan per soal di halaman mahasiswa melalui student_submissions_safe_view.
```