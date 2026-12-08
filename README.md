<div align="center">

<img src="./docs/screenshots/hero-banner.svg" alt="IEE ITERA — Industrial Engineering E-Learning" width="100%" />

<br />
<br />

Platform informasi akademik terpusat, penjadwalan kuliah & ujian anti-bentrok, ruang kelas digital kolaboratif (*Team Teaching*), serta asisten evaluasi tugas berbasis **Kecerdasan Buatan Multimodal (*Vision AI*)** yang dirancang responsif dalam **Light & Dark Mode** pada perangkat **Desktop maupun Mobile** untuk ekosistem **Program Studi Teknik Industri, Institut Teknologi Sumatera (ITERA)**.

![Status](https://img.shields.io/badge/Status-Prototipe_Fungsional-F59E0B?style=flat-square)
[![Next.js](https://img.shields.io/badge/Next.js-Web_Platform-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-Interactive_UI-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Type_Safe-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Theme-Light_%26_Dark_Mode-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](#pratinjau-antarmuka)
[![Vision AI](https://img.shields.io/badge/Multimodal_AI-Assisted_Grading-6366F1?style=flat-square)](#alur-evaluasi-berbantuan-ai)

[Tentang Proyek](#tentang-proyek) •
[Tampilan Desktop](#tampilan-desktop--light--dark-mode) •
[Tampilan Mobile](#tampilan-mobile--light--dark-mode) •
[Fitur Unggulan](#fitur-unggulan) •
[Alur Evaluasi AI](#alur-evaluasi-berbantuan-ai) •
[Peran & Integritas](#peran-pengguna--integritas-akademik) •
[Teknologi Utama](#teknologi-utama) •
[Pengembang](#pengembang)

</div>

---

## Tentang Proyek

**IEE ITERA** (*Industrial Engineering E-Learning ITERA*) adalah platform web pembelajaran dan tata kelola akademik terpadu yang dirancang sesuai karakteristik nyata perkuliahan **Teknik Industri ITERA**.

Perkuliahan Teknik Industri melibatkan puluhan kelas paralel (`RA–RD`), pengajaran tim dosen (*Team Teaching*), koordinasi jadwal ruang kuliah dan ujian **UTS/UAS** lintas semester, serta tugas-tugas analitis—seperti formulasi **Penelitian Operasional**, tabel iterasi **Metode Simpleks**, perhitungan **Statistika & Ekonomi Teknik**, hingga analisis perancangan sistem kerja—baik berupa dokumen ketikan maupun pindaian tulisan tangan (*scan PDF*).

Melalui **IEE ITERA**, empat pilar kegiatan akademik disatukan ke dalam satu platform modern yang nyaman digunakan siang maupun malam di komputer dan ponsel pintar:

1. **Pusat Informasi & Penjadwalan Akademik Terpadu** — Menyajikan jadwal kuliah paralel lintas semester (Semester 1–8), arsip Berita Acara resmi Prodi, manajemen master ruangan kampus, serta jadwal ujian **UTS & UAS** yang dilengkapi mesin pendeteksi bentrok jadwal dan impor massal dokumen **Excel (`.xlsx`)**.
2. **Jadwal Pribadi Terpersonalisasi** — Menyinkronkan otomatis jadwal kuliah mingguan, beban SKS aktif, pengingat sesi hari ini, serta kartu jadwal ujian UTS/UAS lengkap dengan hitung mundur (`H-hari`) bagi setiap Mahasiswa dan Dosen.
3. **Ruang Kelas Digital Kolaboratif (*Team Teaching* & QR Code)** — Mendukung pengelolaan kelas bersama oleh tim dosen (**Koordinator** & **Pengajar**), direktori anggota kelas berprivasi terjaga, distribusi modul pertemuan, serta undangan gabung kelas instan melalui **QR Code** berfitur *Mode Proyektor*.
4. **Evaluasi Tugas Berbantuan AI (*Human-in-the-Loop*)** — Memanfaatkan *Multimodal Vision AI* untuk menyusun draf skor dan alasan penilaian per nomor soal secara cepat, dengan tetap menempatkan **keputusan serta validasi nilai akhir 100% di tangan Dosen Pengampu**.

> [!IMPORTANT]
> **Status Pengembangan — Prototipe Fungsional**: Proyek **IEE ITERA** saat ini berada pada tahap **prototipe** untuk pengujian konsep dan validasi alur kerja akademik. Penggunaan layanan *cloud* seperti **Supabase** dan **Vercel** bersifat **sementara** untuk kebutuhan demonstrasi prototipe, dengan rancangan arsitektur modular yang disiapkan agar ke depannya dapat dimigrasikan ke infrastruktur server internal maupun sistem informasi resmi kampus.

---

## Pratinjau Antarmuka

Seluruh halaman **IEE ITERA** mengusung pendekatan **Dual-Ergonomics & Adaptive Day/Night Theme**: memaksimalkan produktivitas layar lebar pada **Desktop** sekaligus beradaptasi menjadi antarmuka sentuh satu tangan (*thumb-zone*) pada **Mobile**, dilengkapi sakelar kapsul **Mode Siang (Light)** dan **Mode Malam (Dark)** interaktif di seluruh halaman.

### Tampilan Desktop — Light & Dark Mode

#### 1. Portal Informasi Akademik Publik & Panorama Kampus ITERA
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Portal Akademik Publik Light Mode](./docs/screenshots/desktop-01-portal-light.png) | ![Portal Akademik Publik Dark Mode](./docs/screenshots/desktop-02-portal-dark.png) |
| *Tampilan cerah dengan panorama Gerbang Utama ITERA, sakelar kapsul Matahari, serta penyaringan jadwal lintas semester & kelas paralel (`RA–RD`).* | *Tampilan Mode Malam (Twilight Slate-Navy) dengan sakelar kapsul Bulan & Bintang yang nyaman di mata saat diakses pada malam hari.* |

#### 2. Ruang Validasi Koreksi AI *Split-Screen* (Dosen)
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode* + Peredup Kertas PDF) |
| :---: | :---: |
| ![Validasi Koreksi AI Split-Screen Light Mode](./docs/screenshots/desktop-03-validasi-ai-light.png) | ![Validasi Koreksi AI Split-Screen Dark Mode](./docs/screenshots/desktop-04-validasi-ai-dark.png) |
| *Kanvas dokumen PDF jawaban mahasiswa berdampingan dengan draf rincian skor Vision AI per butir soal dan indikator bar capaian poin.* | *Mode Malam ergonomis dilengkapi fitur **Redupkan Kertas** pada penampil PDF agar Dosen tidak silau saat memeriksa banyak berkas tugas.* |

#### 3. Ekosistem Akademik, Penjadwalan, & Kolaborasi Kelas (Desktop)

| Autentikasi Kampus & Visual Gedung Labtek 2 *(Light)* | Ruang Kelas 3-Tab & Kolaborasi *Team Teaching* *(Light)* |
| :---: | :---: |
| ![Autentikasi Kampus ITERA](./docs/screenshots/desktop-05-login-labtek-light.png) | ![Ruang Kelas Digital & Team Teaching](./docs/screenshots/desktop-06-ruang-kelas-anggota-light.png) |
| *Halaman masuk dengan visual Gedung Laboratorium Teknik 2 ITERA dan deteksi otomatis peran Mahasiswa/Dosen dari domain email kampus.* | *Ruang kelas 3-tab (`Materi & Modul`, `Tugas & Evaluasi`, `Anggota`) yang menampilkan Tim Dosen Pengampu beserta daftar peserta kelas.* |

| Undang Kelas via QR Code & Mode Proyektor *(Dark)* | Panel Pengelola Prodi, UTS/UAS, & Impor Excel *(Light)* |
| :---: | :---: |
| ![Modal QR Code Kelas Dark Mode](./docs/screenshots/desktop-09-modal-qr-dark.png) | ![Panel Manajemen Akademik Prodi](./docs/screenshots/desktop-08-panel-prodi-light.png) |
| *Dialog undangan kelas instan dengan matriks QR Code tajam, kode gabung manual, unduh gambar QR, dan **Mode Proyektor** di ruang kuliah.* | *Ruang kelola terpusat Admin Prodi untuk Jadwal Kuliah, Jadwal UTS/UAS, Master Ruangan, pembaruan massal via **Excel (`.xlsx`)**, dan Berita Acara.* |

| Jadwal Kuliah Pribadi & Kartu Ujian UTS/UAS *(Dark)* | Rapor Nilai Tervalidasi & Capaian Poin Mahasiswa *(Dark)* |
| :---: | :---: |
| ![Jadwal Kuliah & Ujian UTS/UAS Mahasiswa Dark Mode](./docs/screenshots/desktop-07-jadwal-ujian-dark.png) | ![Rapor Nilai Tervalidasi Mahasiswa Dark Mode](./docs/screenshots/desktop-10-rapor-mahasiswa-dark.png) |
| *Ringkasan SKS aktif, jadwal ujian UTS/UAS terpersonalisasi dengan penanda hitung mundur (`H-1`), sifat ujian, ruangan, & cetak kartu jadwal.* | *Rapor hasil evaluasi mahasiswa berisi nilai akhir tervalidasi Dosen, bar pencapaian skor per nomor soal, catatan umpan balik, & riwayat status.* |

---

### Tampilan Mobile — Light & Dark Mode

Pada layar ponsel pintar, tabel lebar dan panel ganda otomatis beradaptasi menjadi kartu ringkas, kontrol *segmented tabs*, bilah aksi bawah (*sticky bottom bar*), serta navigasi 4 menu utama yang ramah jangkauan ibu jari:

#### Mode Siang (*Mobile Light Mode*)
| Portal Akademik | Ruang Kelas & Tombol QR | Validasi AI Dosen | Jadwal & Ujian UTS/UAS |
| :---: | :---: | :---: | :---: |
| ![Portal Mobile Light](./docs/screenshots/mobile-01-portal-light.png) | ![Kelas Mobile Light](./docs/screenshots/mobile-02-kelas-light.png) | ![Validasi AI Mobile Light](./docs/screenshots/mobile-03-validasi-ai-light.png) | ![Jadwal Ujian Mobile Light](./docs/screenshots/mobile-04-jadwal-ujian-light.png) |
| *Banner ringkas kampus, tab Jadwal/Berita Acara, & kartu mata kuliah.* | *Kode kelas, tombol `Bagikan QR`, kartu tugas, & navigasi bawah.* | *Tab `Draf Skor` per soal & bilah bawah `Validasi Nilai`.* | *Ringkasan SKS, kartu ujian `Besok (H-1)`, & navigasi bawah.* |

#### Mode Malam (*Mobile Dark Mode*)
| Portal Akademik | Anggota & *Team Teaching* | Validasi AI Dosen | Rapor Nilai Mahasiswa |
| :---: | :---: | :---: | :---: |
| ![Portal Mobile Dark](./docs/screenshots/mobile-05-portal-dark.png) | ![Kelas Anggota Mobile Dark](./docs/screenshots/mobile-06-kelas-dark.png) | ![Validasi AI Mobile Dark](./docs/screenshots/mobile-07-validasi-ai-dark.png) | ![Rapor Mahasiswa Mobile Dark](./docs/screenshots/mobile-08-rapor-mahasiswa-dark.png) |
| *Sakelar kapsul Bulan & daftar jadwal paralel bertema gelap.* | *Daftar Tim Dosen Pengampu (*Koordinator* & *Pengajar*) di ponsel.* | *Pemeriksaan draf skor AI & pengesahan nilai nyaman di malam hari.* | *Kartu nilai akhir `88 / 100` & rincian capaian poin per soal.* |

---

## Fitur Unggulan

- **Mode Siang & Malam Interaktif (*Light & Dark Mode*)**
  Dilengkapi sakelar kapsul Matahari/Bulan yang mendukung klik maupun geser (*drag/swipe*) dengan transisi visual halus di seluruh halaman serta fitur **Redupkan Kertas** pada penampil PDF.
- **Penjadwalan Terpusat Prodi, Master Ruangan, & Impor Excel Anti-Bentrok**
  Pengelola Prodi dapat memperbarui jadwal kuliah dan jadwal **UTS/UAS** secara satuan maupun unggah massal berkas **Excel (`.xlsx`)**, didukung mesin audit otomatis yang mendeteksi bentrok ruangan, bentrok kelas/semester yang sama, hingga bentrok jadwal mengajar dosen beserta rekomendasi ruangan kosong.
- **Jadwal Pribadi & Pengingat Ujian UTS/UAS**
  Mahasiswa dan Dosen memperoleh jadwal mingguan dan agenda ujian yang tersinkronisasi otomatis dengan kelas masing-masing, dilengkapi strip pengingat kuliah hari ini, indikator hitung mundur ujian (`H-hari`), ketentuan sifat ujian (*Close Book* / *Open Book*), serta fitur cetak jadwal.
- **Kolaborasi Multi-Dosen (*Team Teaching*) & Direktori Anggota Kelas**
  Satu ruang kelas dapat dikelola secara kolaboratif oleh tim dosen (**Koordinator** dan **Tim Pengajar**) untuk mengunggah materi, menyusun tugas, dan memvalidasi nilai, disertai tab **Anggota** yang tetap melindungi privasi email pribadi sesama mahasiswa.
- **Undangan Kelas Instan via QR Code & Mode Proyektor**
  Selain kode gabung 6 karakter, Dosen dapat menampilkan **QR Code** beresolusi tajam dalam **Mode Proyektor** di depan kelas atau membagikan tautan undangan langsung kepada mahasiswa.
- **Asisten Evaluasi *Vision AI* untuk Tugas Ketik & Tulisan Tangan**
  Mengonversi dokumen PDF jawaban mahasiswa menjadi citra resolusi tinggi untuk membaca rumus matematis, tabel iterasi, maupun diagram tulisan tangan sesuai bobot poin tiap nomor soal, lengkap dengan visualisasi *progress bar* capaian skor yang transparan.

---

## Alur Evaluasi Berbantuan AI

> [!NOTE]
> Pada **IEE ITERA**, kecerdasan buatan berperan sebagai **asisten pemeriksa awal (*co-pilot*)**, bukan penentu nilai mutlak. Seluruh draf analisis AI bersifat tertutup dan baru diterbitkan kepada mahasiswa setelah ditinjau serta disahkan oleh Dosen Pengampu.

```mermaid
flowchart LR
    A["Tim Dosen Menyusun Soal, Kunci & Bobot Poin"] --> C["Analisis Visual Dokumen (Vision AI)"]
    B["Mahasiswa Mengunggah Jawaban PDF"] --> C
    C --> D["Draf Skor & Alasan Penilaian per Soal"]
    D --> E["Validasi Split-Screen oleh Dosen Pengampu"]
    E --> F["Rapor Nilai & Umpan Balik Resmi Terbit"]
```

1. **Perancangan Tugas Terukur** — Dosen mengunggah berkas soal, dokumen kunci jawaban privat, serta rincian bobot nilai untuk setiap nomor soal.
2. **Pengumpulan Tervalidasi** — Mahasiswa mengunggah berkas jawaban PDF sesuai ketentuan batas halaman, ukuran berkas, dan tenggat waktu kelas dari komputer maupun ponsel.
3. **Penyusunan Draf oleh *Vision AI*** — Sistem membandingkan lembar jawaban mahasiswa terhadap kunci jawaban dan rubrik dosen untuk merumuskan rekomendasi skor beserta penjelasan per nomor soal.
4. **Pengesahan Akhir oleh Dosen** — Melalui ruang validasi *Split-Screen* (Desktop) maupun tab penilaian ringkas (Mobile), Dosen meninjau hasil kerja mahasiswa, dapat menyunting poin atau menambahkan catatan pribadi, lalu mempublikasikan nilai akhir.

---

## Peran Pengguna & Integritas Akademik

| Peran Pengguna | Cakupan Akses & Aktivitas Utama |
| :--- | :--- |
| **Publik & Pengunjung** | Mengakses jadwal perkuliahan aktif lintas semester serta membaca dan mengunduh dokumen Berita Acara maupun pengumuman resmi Program Studi. |
| **Mahasiswa** (`@student.itera.ac.id`) | Bergabung ke kelas via kode atau pindai QR Code, memantau jadwal kuliah & kartu ujian UTS/UAS pribadi, mengunduh modul, mengumpulkan tugas PDF, serta melihat rapor nilai tervalidasi. |
| **Dosen Pengampu** (`@itera.ac.id`) | Mengelola kelas secara mandiri maupun *Team Teaching*, membagikan QR kelas, mengatur sifat & ketentuan ujian kelasnya, menyusun tugas, serta memvalidasi hasil koreksi AI. |
| **Pengelola Program Studi** | Mengelola secara terpusat Jadwal Kuliah paralel, Jadwal Ujian UTS/UAS, Master Ruangan Kampus, impor jadwal Excel anti-bentrok, serta penerbitan Berita Acara resmi. |

### Perlindungan Privasi & Tata Kelola Wewenang
- **Kerahasiaan Kunci Jawaban & Draf AI** — Kunci jawaban dosen, instruksi rubrik internal, dan draf skor AI terisolasi sepenuhnya di penyimpanan privat sehingga tidak pernah terlihat oleh mahasiswa sebelum Dosen menekan tombol validasi.
- **Otoritas Penjadwalan Ujian Terpusat** — Penetapan tanggal, jam, dan ruang ujian UTS/UAS dikunci pada tingkat basis data khusus bagi Pengelola Prodi agar bebas bentrok lintas angkatan, sementara Dosen Pengampu tetap leluasa memperbarui sifat ujian dan catatan ketentuan soal.
- **Privasi Direktori Kelas** — Setiap berkas jawaban tugas hanya dapat diakses oleh mahasiswa pemilik berkas dan tim dosen kelas terkait, serta alamat email pribadi sesama mahasiswa tidak diekspos pada daftar anggota kelas.

---

## Teknologi Utama

| Komponen Sistem | Teknologi | Peran dalam Platform |
| :--- | :--- | :--- |
| **Aplikasi Web & Antarmuka** | Next.js, React, TypeScript, Tailwind CSS | Menyajikan antarmuka web responsif Desktop & Mobile dengan sistem tema *Light/Dark Mode* interaktif, generator QR Code *native*, dan pemroses Excel `.xlsx`. |
| **Mesin Dokumen PDF** | MuPDF WebAssembly & React-PDF | Menampilkan dokumen secara tajam di ruang kerja *Split-Screen* (termasuk mode peredup kertas) serta merasterisasi halaman PDF untuk analisis visual. |
| **Basis Data & Penyimpanan** | PostgreSQL & Storage *(Sementara via Supabase)* | Mengelola basis data relasional, autentikasi email kampus, aturan wewenang *Team Teaching* & penjadwalan, serta penyimpanan PDF terisolasi pada tahap prototipe. |
| **Penayangan Aplikasi** | Cloud Web Hosting *(Sementara via Vercel)* | Menayangkan lingkungan demonstrasi prototipe sebelum integrasi atau migrasi ke infrastruktur server mandiri/institusi kampus. |
| **Kecerdasan Buatan** | Multimodal Vision AI (Gemini & GPT) | Membaca dokumen jawaban ketik maupun tulisan tangan secara visual dan menyusun draf evaluasi terstruktur sesuai bobot soal Dosen. |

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
