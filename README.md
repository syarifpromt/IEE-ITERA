<div align="center">

<img src="./docs/screenshots/hero-banner.svg" alt="IEE ITERA — Industrial Engineering E-Learning" width="100%" />

<br />
<br />

Platform informasi akademik terpusat, penjadwalan kuliah & ujian anti-bentrok, ruang kelas digital kolaboratif (*Team Teaching*), serta asisten evaluasi tugas berbasis **Kecerdasan Buatan Multimodal (*Vision AI*)** yang dirancang responsif dalam **Mode Siang (*Light*) & Mode Malam (*Dark*)** pada perangkat **Desktop maupun Mobile** untuk ekosistem **Program Studi Teknik Industri, Institut Teknologi Sumatera (ITERA)**.

![Status](https://img.shields.io/badge/Status-Prototipe_Fungsional-F59E0B?style=flat-square)
[![Next.js](https://img.shields.io/badge/Next.js-Web_Platform-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-Interactive_UI-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Type_Safe-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Theme-Light_%26_Dark_Mode-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](#pratinjau-antarmuka)
[![Vision AI](https://img.shields.io/badge/Multimodal_AI-Assisted_Grading-6366F1?style=flat-square)](#alur-evaluasi-berbantuan-ai)

[Tentang Proyek](#tentang-proyek) •
[Galeri Desktop (Siang & Malam)](#tampilan-desktop--perbandingan-11-siang--malam) •
[Galeri Mobile (Siang & Malam)](#tampilan-mobile--perbandingan-11-siang--malam) •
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
3. **Ruang Kelas Digital Kolaboratif (*Team Teaching* & QR Code)** — Mendukung pengelolaan kelas bersama oleh tim dosen (**Koordinator** & **Tim Pengajar**), direktori anggota kelas berprivasi terjaga, distribusi modul pertemuan, serta undangan gabung kelas instan melalui **QR Code** berfitur *Mode Proyektor*.
4. **Evaluasi Tugas Berbantuan AI (*Human-in-the-Loop*)** — Memanfaatkan *Multimodal Vision AI* untuk menyusun draf skor dan alasan penilaian per nomor soal secara cepat, dengan tetap menempatkan **keputusan serta validasi nilai akhir 100% di tangan Dosen Pengampu**.

> [!IMPORTANT]
> **Status Pengembangan — Prototipe Fungsional**: Proyek **IEE ITERA** saat ini berada pada tahap **prototipe** untuk pengujian konsep dan validasi alur kerja akademik. Penggunaan layanan *cloud* seperti **Supabase** dan **Vercel** bersifat **sementara** untuk kebutuhan demonstrasi prototipe, dengan rancangan arsitektur modular yang disiapkan agar ke depannya dapat dimigrasikan ke infrastruktur server internal maupun sistem informasi resmi kampus.

---

## Pratinjau Antarmuka

Seluruh antarmuka **IEE ITERA** dirancang dengan pendekatan **Dual-Ergonomics & Konsistensi Tema 1:1**: setiap halaman mendukung penuh **Mode Siang (*Light Mode*)** dan **Mode Malam (*Dark Mode*)** melalui sakelar kapsul Matahari/Bulan interaktif, baik pada layar lebar **Desktop** maupun tampilan sentuh **Mobile**.

### Tampilan Desktop — Perbandingan 1:1 Siang & Malam

#### 1. Portal Informasi Akademik Publik & Panorama Kampus ITERA
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Portal Akademik Publik Mode Siang](./docs/screenshots/desktop-01-portal-light.png) | ![Portal Akademik Publik Mode Malam](./docs/screenshots/desktop-01-portal-dark.png) |

> *Halaman publik jadwal mata kuliah aktif lintas semester (1–8) dan kelas paralel (`RA–RD`) dengan panorama Gerbang Utama ITERA serta akses Arsip Berita Acara resmi Prodi.*

#### 2. Autentikasi Kampus & Visual Gedung Labtek 2 ITERA
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Autentikasi Kampus Mode Siang](./docs/screenshots/desktop-02-login-light.png) | ![Autentikasi Kampus Mode Malam](./docs/screenshots/desktop-02-login-dark.png) |

> *Halaman masuk dan pendaftaran civitas akademika dengan visual Gedung Laboratorium Teknik 2 ITERA serta deteksi otomatis peran Mahasiswa (`@student.itera.ac.id`) dan Dosen (`@itera.ac.id`).*

#### 3. Ruang Kelas Digital 3-Tab & Kolaborasi *Team Teaching*
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Ruang Kelas Digital Mode Siang](./docs/screenshots/desktop-03-kelas-light.png) | ![Ruang Kelas Digital Mode Malam](./docs/screenshots/desktop-03-kelas-dark.png) |

> *Ruang kelas paralel dengan 3 tab terstruktur (`Materi & Modul`, `Tugas & Evaluasi`, `Anggota`), menampilkan susunan **Tim Dosen Pengampu** (*Koordinator* & *Tim Pengajar*) beserta daftar peserta kelas.*

#### 4. Undangan Kelas Instan via QR Code & Mode Proyektor
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Modal QR Code Kelas Mode Siang](./docs/screenshots/desktop-04-qr-light.png) | ![Modal QR Code Kelas Mode Malam](./docs/screenshots/desktop-04-qr-dark.png) |

> *Dialog pembagian akses kelas menggunakan matriks QR Code tajam, kode gabung manual 6 karakter, salin tautan undangan otomatis, unduh gambar QR, dan tampilan **Mode Proyektor**.*

#### 5. Ruang Validasi Koreksi AI *Split-Screen* (Dosen)
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Validasi Koreksi AI Split-Screen Mode Siang](./docs/screenshots/desktop-05-validasi-ai-light.png) | ![Validasi Koreksi AI Split-Screen Mode Malam](./docs/screenshots/desktop-05-validasi-ai-dark.png) |

> *Ruang kerja dua panel Dosen: penampil PDF jawaban mahasiswa (dilengkapi fitur **Redupkan Kertas** pada Mode Malam) berdampingan dengan draf skor Vision AI per butir soal, bar capaian poin, dan tombol publikasi nilai.*

#### 6. Panel Pengelola Prodi, Jadwal UTS/UAS, & Impor Excel Anti-Bentrok
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Panel Pengelola Prodi Mode Siang](./docs/screenshots/desktop-06-prodi-light.png) | ![Panel Pengelola Prodi Mode Malam](./docs/screenshots/desktop-06-prodi-dark.png) |

> *Ruang kelola terpusat Admin Prodi untuk memperbarui Jadwal Kuliah paralel, Jadwal Ujian UTS/UAS, Master Ruangan, unggah jadwal massal via **Excel (`.xlsx`)** berfitur deteksi bentrok, dan Berita Acara.*

#### 7. Jadwal Kuliah Pribadi & Kartu Ujian UTS/UAS
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Jadwal Kuliah & Ujian UTS/UAS Mode Siang](./docs/screenshots/desktop-07-jadwal-light.png) | ![Jadwal Kuliah & Ujian UTS/UAS Mode Malam](./docs/screenshots/desktop-07-jadwal-dark.png) |

> *Halaman jadwal terpersonalisasi yang merangkum beban SKS aktif, agenda ujian UTS/UAS sesuai kelas yang diikuti, indikator hitung mundur (`Besok H-1`), sifat ujian, ruangan, serta fitur cetak kartu jadwal ujian.*

#### 8. Rapor Nilai Tervalidasi & Rincian Capaian Poin Mahasiswa
| Mode Siang (*Light Mode*) | Mode Malam (*Dark Mode*) |
| :---: | :---: |
| ![Rapor Nilai Mahasiswa Mode Siang](./docs/screenshots/desktop-08-rapor-light.png) | ![Rapor Nilai Mahasiswa Mode Malam](./docs/screenshots/desktop-08-rapor-dark.png) |

> *Halaman tugas mahasiswa setelah divalidasi Dosen: menampilkan nilai akhir resmi (`88 / 100`), catatan evaluasi umum Dosen, bar capaian poin pada masing-masing nomor soal, dan riwayat waktu pengumpulan.*

---

### Tampilan Mobile — Perbandingan 1:1 Siang & Malam

Pada layar ponsel pintar, keempat alur utama di bawah ini ditampilkan dalam perbandingan **1:1 identik** antara **Mode Siang** (baris atas) dan **Mode Malam** (baris bawah) lengkap dengan navigasi bawah 4 menu yang ramah jangkauan ibu jari:

| 1. Portal Akademik | 2. Kelas & *Team Teaching* | 3. Validasi AI Dosen | 4. Jadwal & Ujian UTS/UAS |
| :---: | :---: | :---: | :---: |
| **Mode Siang (*Light*)** | **Mode Siang (*Light*)** | **Mode Siang (*Light*)** | **Mode Siang (*Light*)** |
| ![Portal Mobile Mode Siang](./docs/screenshots/mobile-01-portal-light.png) | ![Kelas Mobile Mode Siang](./docs/screenshots/mobile-02-kelas-light.png) | ![Validasi AI Mobile Mode Siang](./docs/screenshots/mobile-03-validasi-ai-light.png) | ![Jadwal Ujian Mobile Mode Siang](./docs/screenshots/mobile-04-jadwal-light.png) |
| **Mode Malam (*Dark*)** | **Mode Malam (*Dark*)** | **Mode Malam (*Dark*)** | **Mode Malam (*Dark*)** |
| ![Portal Mobile Mode Malam](./docs/screenshots/mobile-01-portal-dark.png) | ![Kelas Mobile Mode Malam](./docs/screenshots/mobile-02-kelas-dark.png) | ![Validasi AI Mobile Mode Malam](./docs/screenshots/mobile-03-validasi-ai-dark.png) | ![Jadwal Ujian Mobile Mode Malam](./docs/screenshots/mobile-04-jadwal-dark.png) |
| *Banner kampus, tab Jadwal/Berita Acara, & kartu mata kuliah.* | *Kode kelas, tombol QR, Tim Dosen Pengampu, & navigasi bawah.* | *Tab `Draf Skor` per soal & bilah bawah `Validasi Nilai`.* | *Ringkasan SKS, kartu ujian `Besok (H-1)`, & navigasi bawah.* |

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
