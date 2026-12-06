import type { UserRole } from "@/types/database";

export const PROTOTYPE_DEFAULT_PASSWORD = "itera2026";

export interface DummyAccountSpec {
  email: string;
  password: string;
  full_name: string;
  nim_nip: string;
  role: UserRole;
  is_prodi_admin: boolean;
  label: string;
  shortDesc: string;
}

export const DUMMY_ACCOUNTS: readonly DummyAccountSpec[] = [
  {
    email: "prodi.ti@itera.ac.id",
    password: PROTOTYPE_DEFAULT_PASSWORD,
    full_name: "Dr. Eng. Ratna Dewi, S.T., M.T.",
    nim_nip: "198704122015042001",
    role: "dosen",
    is_prodi_admin: true,
    label: "Dosen • Prodi Admin",
    shortDesc: "Kelas TI2103 RA + Panel CRUD Prodi (/dosen/prodi)",
  },
  {
    email: "dosen.ti@itera.ac.id",
    password: PROTOTYPE_DEFAULT_PASSWORD,
    full_name: "Ir. Ahmad Fauzi, M.Sc.",
    nim_nip: "198509202014041002",
    role: "dosen",
    is_prodi_admin: false,
    label: "Dosen Pengampu",
    shortDesc: "Kelas TI2105 RA (Kode Gabung: ER72M4)",
  },
  {
    email: "budi.122190045@student.itera.ac.id",
    password: PROTOTYPE_DEFAULT_PASSWORD,
    full_name: "Budi Santoso",
    nim_nip: "122190045",
    role: "mahasiswa",
    is_prodi_admin: false,
    label: "Mahasiswa (Budi)",
    shortDesc: "Tergabung di TI2103 RA • 1 rapor nilai + 1 tugas aktif",
  },
  {
    email: "siti.122190088@student.itera.ac.id",
    password: PROTOTYPE_DEFAULT_PASSWORD,
    full_name: "Siti Rahmawati",
    nim_nip: "122190088",
    role: "mahasiswa",
    is_prodi_admin: false,
    label: "Mahasiswa (Siti)",
    shortDesc: "Tergabung di TI2103 RA • Siap coba unggah file tugas",
  },
] as const;
