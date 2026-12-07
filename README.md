<div align="center">

<img src="./docs/screenshots/hero-banner.svg" alt="IEE ITERA — Industrial Engineering E-Learning" width="100%" />

<br />
<br />

Platform informasi akademik publik, ruang kelas digital, dan asisten evaluasi tugas berbasis **Kecerdasan Buatan Multimodal (*Vision AI*)** yang dirancang responsif untuk perangkat **Desktop & Mobile** di lingkungan **Program Studi Teknik Industri, Institut Teknologi Sumatera (ITERA)**.

![Status](https://img.shields.io/badge/Status-Prototipe_Fungsional-F59E0B?style=flat-square)
[![Next.js](https://img.shields.io/badge/Next.js-Web_Platform-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-Interactive_UI-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Type_Safe-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Desktop_%26_Mobile-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vision AI](https://img.shields.io/badge/Multimodal_AI-Assisted_Grading-6366F1?style=flat-square)](#alur-evaluasi-berbantuan-ai)

[Tentang Proyek](#tentang-proyek) •
[Tampilan Desktop](#tampilan-desktop) •
[Tampilan Mobile](#tampilan-mobile-responsif) •
[Fitur Unggulan](#fitur-unggulan) •
[Alur Evaluasi AI](#alur-evaluasi-berbantuan-ai) •
[Peran Pengguna](#peran-pengguna--integritas-akademik) •
[Teknologi Utama](#teknologi-utama) •
[Pengembang](#pengembang)

</div>

---

## Tentang Proyek

**IEE ITERA** (*Industrial Engineering E-Learning ITERA*) adalah platform web pembelajaran dan layanan akademik terpadu yang dirancang sesuai karakteristik perkuliahan **Teknik Industri ITERA**.

Perkuliahan Teknik Industri melibatkan banyak kelas paralel serta tugas-tugas analitis yang menuntut ketelitian pemeriksaan per tahap pengerjaan—mulai dari formulasi matematis **Penelitian Operasional**, iterasi tabel **Metode Simpleks**, perhitungan **Statistika & Ekonomi Teknik**, hingga analisis perancangan sistem kerja—baik dalam bentuk dokumen ketikan maupun pindaian tulisan tangan (*scan PDF*).

Melalui **IEE ITERA**, tiga pilar kegiatan akademik disatukan ke dalam satu ruang digital yang ergonomis di layar komputer maupun ponsel pintar:

1. **Pusat Informasi Akademik Terbuka** — Memudahkan mahasiswa, dosen, dan publik melihat jadwal perkuliahan aktif lintas semester beserta pengumuman dan Berita Acara resmi Program Studi dalam satu pintu.
2. **Ruang Kelas & Penugasan Digital Terstruktur** — Menyederhanakan distribusi modul materi mingguan dan pengumpulan berkas tugas PDF dalam ruang kelas paralel yang terorganisasi.
3. **Evaluasi Tugas Berbantuan AI (*Human-in-the-Loop*)** — Memanfaatkan teknologi pembacaan dokumen visual (*Multimodal Vision AI*) untuk membantu Dosen menyusun draf penilaian dan masukan per nomor soal secara cepat, dengan tetap menempatkan **keputusan serta pengesahan nilai akhir sepenuhnya di tangan Dosen Pengampu**.

> [!IMPORTANT]
> **Status Pengembangan — Prototipe Fungsional**: Proyek **IEE ITERA** saat ini berada pada tahap **prototipe** untuk pengujian konsep dan validasi alur kerja akademik. Penggunaan layanan *cloud* seperti **Supabase** dan **Vercel** bersifat **sementara** untuk kebutuhan demonstrasi prototipe, dengan rancangan arsitektur modular yang disiapkan agar ke depannya dapat dimigrasikan ke infrastruktur server internal maupun sistem informasi resmi kampus.

---

## Pratinjau Antarmuka

Antarmuka **IEE ITERA** dirancang dengan pendekatan **Dual-Ergonomics**: memaksimalkan ruang kerja layar lebar (*Split-Screen* & tabel kepadatan tinggi) pada **Desktop**, sekaligus beradaptasi menjadi tata letak kartu, tab ringkas, dan navigasi bawah (*thumb-zone*) pada **Mobile**.

### Tampilan Desktop

#### 1. Portal Informasi Akademik Publik
![Portal Akademik Publik Desktop](./docs/screenshots/01-portal-akademik-publik.png)
> *Halaman utama dengan bilah navigasi institusional terpadu, peralihan cepat antara Jadwal Kuliah dan Arsip Berita Acara, serta penyaringan jadwal lintas semester (1–8) dan kelas paralel (`RA–RD`).*

#### 2. Ruang Validasi Koreksi AI *Split-Screen* (Dosen)
![Workspace Validasi Koreksi AI Split-Screen Desktop](./docs/screenshots/04-validasi-ai-split-screen.png)
> *Ruang kerja dua panel bagi Dosen: penampil kanvas PDF jawaban mahasiswa di sisi kiri berdampingan dengan draf skor Vision AI per butir soal, indikator bar capaian poin proporsional, alasan penilaian yang dapat disunting, serta pengesahan nilai akhir di sisi kanan.*

#### 3. Alur Kerja Lengkap Civitas Akademika (Desktop)

| Autentikasi Kampus ITERA | Ruang Kelas Digital & Progres Tugas |
| :---: | :---: |
| ![Autentikasi Kampus ITERA Desktop](./docs/screenshots/02-login-kampus-itera.png) | ![Ruang Kelas Digital Desktop](./docs/screenshots/03-ruang-kelas-digital.png) |
| *Halaman masuk terintegrasi dengan deteksi peran otomatis Mahasiswa dan Dosen dari domain email resmi kampus ITERA.* | *Ruang kelas paralel dengan kode gabung unik, tab modul pertemuan, dan indikator progres pengumpulan serta antrean draf AI.* |

| Panel Pengelola Program Studi | Rapor Nilai & Umpan Balik Mahasiswa |
| :---: | :---: |
| ![Panel Manajemen Akademik Prodi Desktop](./docs/screenshots/05-panel-manajemen-prodi.png) | ![Rapor Nilai & Tugas Mahasiswa Desktop](./docs/screenshots/06-rapor-nilai-mahasiswa.png) |
| *Panel khusus Admin Prodi untuk memperbarui jadwal kuliah paralel publik, menduplikasi kelas cepat, dan menerbitkan Berita Acara.* | *Rapor evaluasi mahasiswa berisi nilai akhir tervalidasi, bar capaian poin per nomor soal, catatan Dosen, dan riwayat status.* |

---

### Tampilan Mobile Responsif

Pada perangkat seluler, seluruh halaman utama bertransformasi menjadi antarmuka sentuh yang ringan dan nyaman dioperasikan dengan satu tangan (*thumb-friendly*):

| Portal Akademik Mobile | Ruang Kelas & Navigasi Bawah | Validasi AI Dosen Mobile | Rapor Nilai Mahasiswa Mobile |
| :---: | :---: | :---: | :---: |
| ![Portal Akademik Mobile](./docs/screenshots/mobile-01-portal-akademik.png) | ![Ruang Kelas Mobile](./docs/screenshots/mobile-02-ruang-kelas.png) | ![Validasi AI Dosen Mobile](./docs/screenshots/mobile-03-validasi-ai-dosen.png) | ![Rapor Nilai Mahasiswa Mobile](./docs/screenshots/mobile-04-rapor-nilai-mahasiswa.png) |
| *Kartu jadwal ringkas, tombol beralih Jadwal/Berita Acara, & filter geser horizontal.* | *Ringkasan kelas, kartu progres tugas, & navigasi bawah 4 menu utama.* | *Tab ringkas (`File Jawaban` • `Kunci` • `Draf Skor`) & bilah bawah `Validasi Nilai`.* | *Rincian nilai akhir `88 / 100`, bar skor per soal, & navigasi bawah mahasiswa.* |

---

## Fitur Unggulan

- **Pengalaman Responsif Desktop & Mobile**
  Tata letak adaptif yang menyajikan *Split-Screen* dan tabel lengkap pada layar komputer, serta kartu jadwal, navigasi bawah 4 kolom, dan kontrol *sticky bottom bar* pada layar ponsel pintar.
- **Jadwal Kuliah Lintas Semester & Kelas Paralel**
  Penyaringan jadwal perkuliahan secara instan berdasarkan kata kunci mata kuliah/dosen, semester (1–8), kelas paralel (`RA`, `RB`, `RC`, `RD`), hingga hari perkuliahan (Senin–Sabtu).
- **Arsip Berita Acara & Edaran Resmi Terpusat**
  Seluruh dokumen pengumuman akademik seperti jadwal ujian, yudisium, maupun prosedur Kerja Praktik dan Tugas Akhir tersimpan rapi dan dapat dibaca langsung melalui penampil PDF terintegrasi.
- **Manajemen Kelas dengan Kode Gabung Unik**
  Dosen dapat membuka ruang kelas digital dalam hitungan detik dan membagikan 6 karakter kode kelas kepada mahasiswa peserta mata kuliah.
- **Pembacaan Tugas Ketik Maupun Tulisan Tangan**
  Sistem mengonversi lembar jawaban PDF mahasiswa menjadi citra beresolusi tinggi sehingga asisten *Vision AI* mampu membaca persamaan matematis, tabel iterasi, grafik, dan langkah pengerjaan tulisan tangan.
- **Visualisasi Capaian & Transparansi Umpan Balik**
  Dilengkapi indikator bar pencapaian poin per butir soal dan penjelasan terperinci agar mahasiswa memahami bagian pengerjaan yang sudah tepat maupun yang masih perlu diperbaiki.

---

## Alur Evaluasi Berbantuan AI

> [!NOTE]
> Pada **IEE ITERA**, kecerdasan buatan berperan sebagai **asisten pemeriksa awal (*co-pilot*)**, bukan penentu nilai mutlak. Seluruh draf analisis AI bersifat tertutup dan baru diterbitkan kepada mahasiswa setelah ditinjau serta disahkan oleh Dosen Pengampu.

```mermaid
flowchart LR
    A["Dosen Menyusun Soal, Kunci & Bobot Poin"] --> C["Analisis Visual Dokumen (Vision AI)"]
    B["Mahasiswa Mengunggah Jawaban PDF"] --> C
    C --> D["Draf Skor & Alasan Penilaian per Soal"]
    D --> E["Tinjauan & Validasi oleh Dosen"]
    E --> F["Rapor Nilai & Umpan Balik Resmi Terbit"]
```

1. **Perancangan Tugas Terukur** — Dosen mengunggah berkas soal, dokumen kunci jawaban privat, serta rincian bobot nilai untuk setiap nomor soal.
2. **Pengumpulan Tervalidasi** — Mahasiswa mengunggah berkas jawaban PDF sesuai ketentuan batas halaman, ukuran berkas, dan tenggat waktu kelas melalui komputer maupun ponsel.
3. **Penyusunan Draf oleh *Vision AI*** — Sistem membandingkan lembar jawaban mahasiswa terhadap kunci jawaban dan rubrik dosen untuk merumuskan rekomendasi skor beserta penjelasan per nomor soal.
4. **Pengesahan Akhir oleh Dosen** — Melalui ruang validasi *Split-Screen* (Desktop) maupun tab penilaian ringkas (Mobile), Dosen meninjau hasil kerja mahasiswa, dapat menyunting poin atau catatan, lalu mempublikasikan nilai akhir.

---

## Peran Pengguna & Integritas Akademik

| Peran Pengguna | Cakupan Akses & Aktivitas Utama |
| :--- | :--- |
| **Publik & Pengunjung** | Mengakses jadwal perkuliahan aktif Teknik Industri ITERA serta membaca dan mengunduh dokumen Berita Acara maupun pengumuman resmi Program Studi. |
| **Mahasiswa** (`@student.itera.ac.id`) | Bergabung ke kelas paralel, mengunduh materi perkuliahan, mengumpulkan jawaban tugas PDF, serta melihat rapor rincian nilai yang telah divalidasi Dosen. |
| **Dosen Pengampu** (`@itera.ac.id`) | Mengelola kelas yang diampu, mengunggah modul pertemuan, menyusun tugas beserta rubrik penilaian, dan memvalidasi hasil evaluasi tugas berbantuan AI. |
| **Pengelola Program Studi** | Mengelola pembaruan jadwal mata kuliah publik lintas semester serta mempublikasikan dokumen Berita Acara dan edaran resmi Program Studi. |

### Perlindungan Privasi & Kerahasiaan Akademik
- **Kerahasiaan Kunci Jawaban** — Dokumen kunci jawaban dan pedoman rubrik penilaian tersimpan di ruang penyimpanan privat yang terisolasi sepenuhnya dari akses mahasiswa.
- **Kerahasiaan Draf Penilaian** — Sebelum Dosen menekan tombol validasi, skor rekomendasi AI maupun catatan internal evaluasi tidak dapat diakses oleh mahasiswa.
- **Isolasi Berkas Antar-Mahasiswa** — Setiap berkas jawaban tugas yang dikumpulkan bersifat privat dan hanya dapat dibuka oleh mahasiswa pemilik berkas serta Dosen pengampu kelas terkait.

---

## Teknologi Utama

| Komponen Sistem | Teknologi | Peran dalam Platform |
| :--- | :--- | :--- |
| **Aplikasi Web & Antarmuka** | Next.js, React, TypeScript, Tailwind CSS | Menyajikan antarmuka web modern yang responsif di perangkat Desktop & Mobile, dilengkapi transisi mikro dan indikator visual interaktif. |
| **Mesin Dokumen PDF** | MuPDF WebAssembly & React-PDF | Menampilkan dokumen secara tajam di peramban serta memproses halaman PDF menjadi citra resolusi tinggi untuk analisis visual. |
| **Basis Data & Penyimpanan** | PostgreSQL & Storage *(Sementara via Supabase)* | Mengelola basis data relasional, autentikasi email kampus, serta penyimpanan dokumen PDF terisolasi selama tahap uji coba prototipe. |
| **Penayangan Aplikasi** | Cloud Web Hosting *(Sementara via Vercel)* | Menayangkan lingkungan demonstrasi prototipe sebelum integrasi atau migrasi ke server mandiri/institusi. |
| **Kecerdasan Buatan** | Multimodal Vision AI (Gemini & GPT) | Membaca dokumen jawaban secara visual dan menyusun draf evaluasi terstruktur sesuai bobot soal yang ditetapkan Dosen. |

---

## Pengembang

Proyek **IEE ITERA** ini dirancang dan dikembangkan oleh:

- **Nama**: **Syarif Hidayatullah**
- **Program Studi**: Teknik Industri
- **Institusi**: Institut Teknologi Sumatera (ITERA)
- **Email**: [syarif.124190071@student.itera.ac.id](mailto:syarif.124190071@student.itera.ac.id)
- **GitHub**: [@syarifpromt](https://github.com/syarifpromt)

---

<div align="center">

**IEE ITERA — Industrial Engineering E-Learning**  
Program Studi Teknik Industri • Institut Teknologi Sumatera

</div>
