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
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Profil Akun
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-[#94A3B8]">
          Identitas akademik yang terhubung dengan kebijakan akses kelas dan
          autentikasi kampus ITERA.
        </p>
      </div>

      {/* Flat Single-Surface Definition List (Stitch #DCE4EE hairline) */}
      <section className="overflow-hidden rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] divide-y divide-[#DCE4EE] dark:border-[#1E293B] dark:bg-[#111827] dark:divide-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
              {profile.full_name}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Hak akses dikunci oleh sistem autentikasi dan Row Level Security.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isDosen ? (
              profile.is_prodi_admin ? (
                <Badge variant="gold">Pengelola Prodi</Badge>
              ) : (
                <Badge variant="default">Dosen</Badge>
              )
            ) : (
              <Badge variant="success">Mahasiswa</Badge>
            )}
          </div>
        </div>

        <dl className="divide-y divide-slate-100 text-[13px] dark:divide-[#1E293B]">
          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              {isDosen ? "NIP / ID Dosen" : "NIM Mahasiswa"}
            </dt>
            <dd className="font-mono text-[13px] tabular-nums text-slate-900 dark:text-[#F1F5F9] sm:col-span-2">
              {profile.nim_nip}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              Email Terdaftar
            </dt>
            <dd className="break-all font-mono text-[13px] text-slate-900 dark:text-[#F1F5F9] sm:col-span-2">
              {profile.email}
            </dd>
          </div>

          <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:items-center sm:px-5">
            <dt className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              Peran Akun
            </dt>
            <dd className="text-[13px] font-medium text-slate-900 dark:text-[#F1F5F9] sm:col-span-2">
              {isDosen
                ? profile.is_prodi_admin
                  ? "Pengelola Prodi"
                  : "Dosen"
                : "Mahasiswa"}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-end bg-[#F4F7FA] px-4 py-3 sm:px-5 dark:bg-[#0F172A]">
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="outline"
              className="text-[#C81E1E] hover:border-[#C81E1E]/30 hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#F87171] dark:hover:border-[#F87171]/40 dark:hover:bg-[#2C1215] dark:hover:text-[#FCA5A5]"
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
