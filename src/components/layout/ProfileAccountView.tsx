import { LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/(auth)/actions";
import type { ProfileRow } from "@/types/database";

export interface ProfileAccountViewProps {
  profile: ProfileRow;
}

export function ProfileAccountView({ profile }: ProfileAccountViewProps) {
  const isDosen = profile.role === "dosen";

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      {/* Compact Page Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
          Profil Akun
        </h1>
        <p className="text-[13px] text-slate-500">
          Identitas akademik yang terhubung dengan kebijakan akses kelas dan
          autentikasi kampus ITERA.
        </p>
      </div>

      {/* Flat Single-Surface Definition List (Stitch #DCE4EE hairline) */}
      <section className="overflow-hidden rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] divide-y divide-[#DCE4EE]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-slate-900">
              {profile.full_name}
            </span>
            <span className="text-xs text-slate-500">
              Hak akses dikunci oleh sistem autentikasi dan Row Level Security.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isDosen ? (
              <Badge variant="default">Dosen Teknik Industri</Badge>
            ) : (
              <Badge variant="success">Mahasiswa Teknik Industri</Badge>
            )}
            {profile.is_prodi_admin && (
              <Badge variant="gold">Pengelola Prodi</Badge>
            )}
          </div>
        </div>

        <dl className="divide-y divide-slate-100 text-[13px]">
          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500">
              {isDosen ? "NIP / ID Dosen" : "NIM Mahasiswa"}
            </dt>
            <dd className="font-mono text-[13px] tabular-nums text-slate-900 sm:col-span-2">
              {profile.nim_nip}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500">
              Email Terdaftar
            </dt>
            <dd className="break-all font-mono text-[13px] text-slate-900 sm:col-span-2">
              {profile.email}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500">Peran Sistem</dt>
            <dd className="font-mono text-xs text-slate-700 sm:col-span-2">
              {profile.role}
              {profile.is_prodi_admin ? " · is_prodi_admin = true" : ""}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-end bg-[#F4F7FA] px-4 py-3 sm:px-5">
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="outline"
              className="text-[#C81E1E] hover:border-[#C81E1E]/30 hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
            >
              <LogOut aria-hidden="true" />
              <span>Keluar dari Akun</span>
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
