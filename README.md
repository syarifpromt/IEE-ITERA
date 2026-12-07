<div align="center">

<img src="./docs/screenshots/hero-banner.svg" alt="IEE ITERA — Industrial Engineering E-Learning" width="100%" />

<br />
<br />

Platform informasi akademik publik, ruang kelas digital, dan asisten evaluasi tugas berbasis **Kecerdasan Buatan Multimodal (*Vision AI*)** untuk ekosistem perkuliahan **Program Studi Teknik Industri, Institut Teknologi Sumatera (ITERA)**.

![Status](https://img.shields.io/badge/Status-Prototipe_Fungsional-F59E0B?style=flat-square)
[![Next.js](https://img.shields.io/badge/Next.js-Web_Platform-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-Interactive_UI-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Type_Safe-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Modern_Design-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vision AI](https://img.shields.io/badge/Multimodal_AI-Assisted_Grading-6366F1?style=flat-square)](#alur-evaluasi-berbantuan-ai)

[Tentang Proyek](#tentang-proyek) •
[Pratinjau Antarmuka](#pratinjau-antarmuka) •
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

Melalui **IEE ITERA**, tiga pilar kegiatan akademik disatukan ke dalam satu ruang digital yang rapi dan terintegrasi:

1. **Pusat Informasi Akademik Terbuka** — Memudahkan mahasiswa, dosen, dan publik melihat jadwal perkuliahan aktif lintas semester beserta pengumuman dan Berita Acara resmi Program Studi tanpa harus berpindah-pindah kanal informasi.
2. **Ruang Kelas & Penugasan Digital Terstruktur** — Menyederhanakan distribusi modul materi mingguan dan pengumpulan berkas tugas PDF dalam ruang kelas paralel yang terorganisasi.
3. **Evaluasi Tugas Berbantuan AI (*Human-in-the-Loop*)** — Memanfaatkan teknologi pembacaan dokumen visual (*Multimodal Vision AI*) untuk membantu Dosen menyusun draf penilaian dan masukan per nomor soal secara cepat, dengan tetap menempatkan **keputusan serta pengesahan nilai akhir sepenuhnya di tangan Dosen Pengampu**.

> [!IMPORTANT]
> **Status Pengembangan — Prototipe Fungsional**: Proyek **IEE ITERA** saat ini berada pada tahap **prototipe** untuk pengujian konsep dan validasi alur kerja akademik. Penggunaan layanan *cloud* seperti **Supabase** dan **Vercel** bersifat **sementara** untuk kebutuhan demonstrasi prototipe, dengan rancangan arsitektur modular yang disiapkan agar ke depannya dapat dimigrasikan ke infrastruktur server internal maupun sistem informasi resmi kampus.

---

## Pratinjau Antarmuka

### Portal Informasi Akademik Publik
![Portal Akademik Publik IEE ITERA](./docs/screenshots/01-portal-akademik-publik.png)
> *Halaman utama yang menyajikan jadwal mata kuliah aktif lintas semester (Semester 1–8) dan kelas paralel (`RA–RD`) lengkap dengan fitur pencarian cepat serta arsip Berita Acara resmi Program Studi.*

### Ruang Validasi Koreksi AI *Split-Screen* (Dosen)
![Workspace Validasi Koreksi AI Split-Screen](./docs/screenshots/04-validasi-ai-split-screen.png)
> *Ruang kerja ergonomis dua panel bagi Dosen: dokumen PDF jawaban mahasiswa ditampilkan secara langsung di sisi kiri, berdampingan dengan draf rincian skor AI per butir soal, alasan penilaian yang dapat disesuaikan, catatan dosen, dan tombol pengesahan nilai di sisi kanan.*

### Tampilan Alur Kerja Civitas Akademika

| Autentikasi Kampus ITERA | Ruang Kelas Digital |
| :---: | :---: |
| ![Autentikasi Kampus ITERA](./docs/screenshots/02-login-kampus-itera.png) | ![Ruang Kelas Digital](./docs/screenshots/03-ruang-kelas-digital.png) |
| *Akses masuk terintegrasi yang mengenali peran Mahasiswa dan Dosen secara otomatis berdasarkan domain email resmi kampus ITERA.* | *Halaman kelas perkuliahan dengan kode gabung kelas unik, modul materi pertemuan, serta pemantauan progres pengumpulan tugas.* |

| Panel Pengelola Program Studi | Rapor Nilai & Umpan Balik Mahasiswa |
| :---: | :---: |
| ![Panel Manajemen Akademik Prodi](./docs/screenshots/05-panel-manajemen-prodi.png) | ![Rapor Nilai & Tugas Mahasiswa](./docs/screenshots/06-rapor-nilai-mahasiswa.png) |
| *Ruang kelola khusus Admin Prodi untuk memperbarui jadwal kuliah paralel dan menerbitkan dokumen Berita Acara maupun surat edaran.* | *Rapor hasil evaluasi tugas yang menampilkan nilai akhir tervalidasi, rincian capaian poin per soal, dan catatan konstruktif dari Dosen.* |

---

## Fitur Unggulan

- **Jadwal Kuliah Lintas Semester & Kelas Paralel**
  Penyaringan jadwal perkuliahan yang responsif berdasarkan kata kunci mata kuliah/dosen, semester (1–8), kelas paralel (`RA`, `RB`, `RC`, `RD`), hingga hari perkuliahan (Senin–Sabtu).
- **Arsip Berita Acara & Edaran Resmi Terpusat**
  Seluruh dokumen pengumuman akademik seperti jadwal ujian, yudisium, maupun prosedur Kerja Praktik dan Tugas Akhir tersimpan rapi dan dapat dibaca langsung melalui penampil PDF di peramban.
- **Manajemen Kelas dengan Kode Gabung Unik**
  Dosen dapat membuka ruang kelas digital dalam hitungan detik dan membagikan 6 karakter kode kelas kepada mahasiswa peserta mata kuliah.
- **Pembacaan Tugas Ketik Maupun Tulisan Tangan**
  Sistem mengonversi lembar jawaban PDF mahasiswa menjadi citra beresolusi tinggi sehingga asisten *Vision AI* mampu membaca persamaan matematis, tabel iterasi, grafik, dan langkah pengerjaan tulisan tangan.
- **Penilaian Berbasis Rubrik Bobot per Soal**
  Setiap tugas memiliki pembagian bobot poin yang terukur pada masing-masing nomor soal, menghasilkan umpan balik yang spesifik dan objektif bagi mahasiswa.
- **Transparansi Umpan Balik Pembelajaran**
  Mahasiswa tidak hanya menerima angka nilai akhir, melainkan juga rincian skor dan penjelasan pada setiap butir soal untuk memahami bagian pengerjaan yang sudah tepat maupun yang perlu diperbaiki.

---

## Alur Evaluasi Berbantuan AI

> [!NOTE]
> Pada **IEE ITERA**, kecerdasan buatan berperan sebagai **asisten pemeriksa awal (*co-pilot*)**, bukan penentu nilai mutlak. Seluruh draf analisis AI bersifat tertutup dan baru diterbitkan kepada mahasiswa setelah ditinjau serta disahkan oleh Dosen Pengampu.

```mermaid
flowchart LR
    A["Dosen Menyusun Soal, Kunci & Bobot Poin"] --> C["Analisis Visual Dokumen (Vision AI)"]
    B["Mahasiswa Mengunggah Jawaban PDF"] --> C
    C --> D["Draf Skor & Alasan Penilaian per Soal"]
    D --> E["Tinjauan & Validasi Split-Screen oleh Dosen"]
    E --> F["Rapor Nilai & Umpan Balik Resmi Terbit"]
```

1. **Perancangan Tugas Terukur** — Dosen mengunggah berkas soal, dokumen kunci jawaban privat, serta rincian bobot nilai untuk setiap nomor soal.
2. **Pengumpulan Tervalidasi** — Mahasiswa mengunggah berkas jawaban PDF sesuai ketentuan batas halaman, ukuran berkas, dan tenggat waktu kelas.
3. **Penyusunan Draf oleh *Vision AI*** — Sistem membandingkan lembar jawaban mahasiswa terhadap kunci jawaban dan rubrik dosen untuk merumuskan rekomendasi skor beserta penjelasan per nomor soal.
4. **Pengesahan Akhir oleh Dosen** — Melalui tampilan *Split-Screen*, Dosen memeriksa kesesuaian hasil kerja mahasiswa, dapat merevisi poin atau menambahkan catatan pribadi, lalu mempublikasikan nilai akhir.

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
| **Aplikasi Web & Antarmuka** | Next.js, React, TypeScript, Tailwind CSS | Menyajikan antarmuka web modern yang cepat, responsif di perangkat desktop maupun seluler, dan ergonomis. |
| **Mesin Dokumen PDF** | MuPDF WebAssembly & React-PDF | Menampilkan dokumen secara tajam di ruang kerja *Split-Screen* serta memproses halaman PDF untuk analisis visual. |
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
