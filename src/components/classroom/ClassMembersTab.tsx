"use client";

import * as React from "react";
import {
  GraduationCap,
  Loader2,
  Mail,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  addOrJoinClassLecturerAction,
  removeClassLecturerAction,
  removeClassStudentMemberAction,
} from "@/app/dosen/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getAcademicAvatarInitials,
  isSameLecturerIdentity,
} from "@/lib/classroom/team-teaching";
import type {
  ClassStudentRosterItem,
  ClassTeachingLecturerItem,
  ProdiLecturerOption,
} from "@/types/database";

function formatShortJoinDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

export interface ClassMembersTabProps {
  role: "dosen" | "mahasiswa";
  classId: string;
  currentUserId: string;
  teachingLecturers: ClassTeachingLecturerItem[];
  setTeachingLecturers: React.Dispatch<
    React.SetStateAction<ClassTeachingLecturerItem[]>
  >;
  studentRoster: ClassStudentRosterItem[];
  setStudentRoster: React.Dispatch<
    React.SetStateAction<ClassStudentRosterItem[]>
  >;
  canManageDestructiveActions: boolean;
  availableProdiLecturers?: ProdiLecturerOption[];
  onBanner: (banner: { type: "success" | "error"; text: string } | null) => void;
}

export function ClassMembersTab({
  role,
  classId,
  currentUserId,
  teachingLecturers,
  setTeachingLecturers,
  studentRoster,
  setStudentRoster,
  canManageDestructiveActions,
  availableProdiLecturers = [],
  onBanner,
}: ClassMembersTabProps) {
  const isDosen = role === "dosen";
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSelfJoining, setIsSelfJoining] = React.useState(false);
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [selectedLecturerId, setSelectedLecturerId] = React.useState("");
  const [isAddingLecturer, setIsAddingLecturer] = React.useState(false);
  const [removingLecturerId, setRemovingLecturerId] = React.useState<
    string | null
  >(null);
  const [removingStudentId, setRemovingStudentId] = React.useState<
    string | null
  >(null);

  const isCurrentRegisteredInTeam = React.useMemo(
    () =>
      teachingLecturers.some(
        (t) => t.isRegisteredAccount && t.id === currentUserId
      ),
    [teachingLecturers, currentUserId]
  );

  const unassignedLecturers = React.useMemo(() => {
    if (!isDosen) return [];
    const registeredIds = new Set(
      teachingLecturers.filter((t) => t.isRegisteredAccount).map((t) => t.id)
    );
    return availableProdiLecturers.filter((p) => !registeredIds.has(p.id));
  }, [isDosen, teachingLecturers, availableProdiLecturers]);

  const filteredStudents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return studentRoster;
    return studentRoster.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.nim_nip.toLowerCase().includes(q) ||
        (s.email && s.email.toLowerCase().includes(q))
    );
  }, [studentRoster, searchQuery]);

  const handleSelfJoinTeam = async () => {
    setIsSelfJoining(true);
    onBanner(null);
    try {
      const result = await addOrJoinClassLecturerAction({ class_id: classId });
      if (!result.ok || !result.data) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      const added = result.data;
      setTeachingLecturers((prev) => {
        const cleaned = prev.filter(
          (item) =>
            !(item.isRegisteredAccount && item.id === added.id) &&
            !(
              !item.isRegisteredAccount &&
              isSameLecturerIdentity(item.full_name, added.full_name)
            )
        );
        return [...cleaned, added];
      });
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsSelfJoining(false);
    }
  };

  const handleAddColleague = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLecturerId) return;
    setIsAddingLecturer(true);
    onBanner(null);

    try {
      const result = await addOrJoinClassLecturerAction({
        class_id: classId,
        target_lecturer_id: selectedLecturerId,
      });
      if (!result.ok || !result.data) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      const added = result.data;
      setTeachingLecturers((prev) => {
        const cleaned = prev.filter(
          (item) =>
            !(item.isRegisteredAccount && item.id === added.id) &&
            !(
              !item.isRegisteredAccount &&
              isSameLecturerIdentity(item.full_name, added.full_name)
            )
        );
        return [...cleaned, added];
      });
      setSelectedLecturerId("");
      setAddModalOpen(false);
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsAddingLecturer(false);
    }
  };

  const handleRemoveLecturer = async (lec: ClassTeachingLecturerItem) => {
    if (!lec.isRegisteredAccount || lec.isPrimaryCreator) return;
    const isSelf = lec.id === currentUserId;
    const confirmed = window.confirm(
      isSelf
        ? "Keluar dari daftar Tim Dosen Pengampu kelas ini?"
        : `Keluarkan ${lec.full_name} dari Tim Dosen Pengampu kelas ini?`
    );
    if (!confirmed) return;

    setRemovingLecturerId(lec.id);
    onBanner(null);
    try {
      const result = await removeClassLecturerAction({
        class_id: classId,
        target_lecturer_id: lec.id,
      });
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      setTeachingLecturers((prev) =>
        prev.filter((item) => !(item.isRegisteredAccount && item.id === lec.id))
      );
      onBanner({ type: "success", text: result.message });
    } finally {
      setRemovingLecturerId(null);
    }
  };

  const handleRemoveStudent = async (student: ClassStudentRosterItem) => {
    const confirmed = window.confirm(
      `Keluarkan mahasiswa ${student.full_name} (NIM ${student.nim_nip}) dari ruang kelas ini?`
    );
    if (!confirmed) return;

    setRemovingStudentId(student.student_id);
    onBanner(null);
    try {
      const result = await removeClassStudentMemberAction({
        class_id: classId,
        student_id: student.student_id,
      });
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      setStudentRoster((prev) =>
        prev.filter((item) => item.student_id !== student.student_id)
      );
      onBanner({ type: "success", text: result.message });
    } finally {
      setRemovingStudentId(null);
    }
  };

  return (
    <section className="animate-iee-fade-up flex flex-col gap-5">
      {/* ====================================================================
       * SECTION 1: TIM DOSEN PENGAMPU (TEAM TEACHING)
       * ==================================================================== */}
      <div className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#DCE4EE] bg-[#F4F7FA]/80 px-4 py-3 sm:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]">
          <div className="flex items-center gap-2">
            <UserCheck
              className="h-4 w-4 text-[#0B5AA2] dark:text-[#38BDF8]"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Tim Dosen Pengampu
            </h2>
            <Badge variant="primary">{teachingLecturers.length} Dosen</Badge>
          </div>

          {isDosen && (
            <div className="flex flex-wrap items-center gap-2">
              {!isCurrentRegisteredInTeam && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSelfJoining}
                  onClick={handleSelfJoinTeam}
                >
                  {isSelfJoining ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus aria-hidden="true" />
                  )}
                  <span>Ikut Mengampu</span>
                </Button>
              )}

              {canManageDestructiveActions && unassignedLecturers.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setSelectedLecturerId(unassignedLecturers[0]?.id ?? "");
                    setAddModalOpen(true);
                  }}
                >
                  <UserPlus aria-hidden="true" />
                  <span>Tambah Rekan Dosen</span>
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#EEF2F7] md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-[#1E293B]">
          {teachingLecturers.map((lec) => {
            const isSelf = lec.isRegisteredAccount && lec.id === currentUserId;
            const canRemove =
              isDosen &&
              lec.isRegisteredAccount &&
              !lec.isPrimaryCreator &&
              (canManageDestructiveActions || isSelf);

            return (
              <div
                key={lec.id}
                className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B5AA2] font-mono text-xs font-bold text-white dark:bg-[#1D6FBF]">
                    {getAcademicAvatarInitials(lec.full_name)}
                  </span>

                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        {lec.full_name}
                      </span>
                      {lec.role_label === "koordinator" ? (
                        <Badge variant="primary">Koordinator</Badge>
                      ) : lec.role_label === "jadwal_prodi" ? (
                        <Badge variant="gold">Jadwal Prodi</Badge>
                      ) : (
                        <Badge variant="muted">Tim Pengajar</Badge>
                      )}
                      {isSelf && <Badge variant="success">Anda</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#606F86] dark:text-[#94A3B8]">
                      {lec.nim_nip && (
                        <span className="font-mono tabular-nums">
                          NIP {lec.nim_nip}
                        </span>
                      )}
                      {lec.email ? (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{lec.email}</span>
                        </span>
                      ) : (
                        <span>Tersinkronisasi dari Jadwal Resmi Prodi</span>
                      )}
                    </div>
                  </div>
                </div>

                {canRemove && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={
                      isSelf
                        ? "Keluar dari tim pengampu"
                        : `Hapus ${lec.full_name} dari tim pengampu`
                    }
                    disabled={removingLecturerId === lec.id}
                    onClick={() => handleRemoveLecturer(lec)}
                    className="shrink-0 text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                  >
                    {removingLecturerId === lec.id ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 aria-hidden="true" />
                    )}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
       * SECTION 2: DAFTAR MAHASISWA PESERTA KELAS
       * ==================================================================== */}
      <div className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="flex flex-col gap-2.5 border-b border-[#DCE4EE] bg-[#F4F7FA]/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]">
          <div className="flex items-center gap-2">
            <Users
              className="h-4 w-4 text-[#0B5AA2] dark:text-[#38BDF8]"
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Mahasiswa Peserta Kelas
            </h2>
            <Badge variant="muted">{studentRoster.length} Mahasiswa</Badge>
          </div>

          {studentRoster.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Cari mahasiswa berdasarkan nama atau NIM"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NIM..."
                className="h-9 pl-8 text-xs"
              />
            </div>
          )}
        </div>

        {studentRoster.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <GraduationCap
              className="h-5 w-5 text-[#606F86] dark:text-[#94A3B8]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
              Belum ada mahasiswa yang bergabung pada ruang kelas ini. Bagikan
              kode 6 karakter atau QR Code kelas kepada mahasiswa.
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="px-6 py-8 text-center text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Tidak ada mahasiswa yang cocok dengan pencarian &ldquo;{searchQuery}
            &rdquo;.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <TableContainer className="border-0 rounded-none shadow-none">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-center">No</TableHead>
                      <TableHead>Nama Mahasiswa</TableHead>
                      <TableHead>NIM</TableHead>
                      {isDosen && <TableHead>Email Kampus</TableHead>}
                      {isDosen && (
                        <TableHead className="text-center">
                          Progres Tugas
                        </TableHead>
                      )}
                      <TableHead>Bergabung</TableHead>
                      {isDosen && canManageDestructiveActions && (
                        <TableHead className="text-right">Aksi</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((student, idx) => (
                      <TableRow key={student.student_id}>
                        <TableCell className="text-center font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          {idx + 1}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF4FB] font-mono text-[11px] font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                              {getAcademicAvatarInitials(student.full_name)}
                            </span>
                            <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                              {student.full_name}
                            </span>
                            {student.isCurrentUser && (
                              <Badge variant="success">Anda</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-medium tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                          {student.nim_nip}
                        </TableCell>
                        {isDosen && (
                          <TableCell className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                            {student.email ?? "-"}
                          </TableCell>
                        )}
                        {isDosen && (
                          <TableCell className="text-center">
                            <Badge
                              variant={
                                (student.totalAssignments ?? 0) > 0 &&
                                student.submittedCount ===
                                  student.totalAssignments
                                  ? "success"
                                  : "muted"
                              }
                            >
                              {student.submittedCount ?? 0} /{" "}
                              {student.totalAssignments ?? 0} Tugas
                            </Badge>
                          </TableCell>
                        )}
                        <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          {formatShortJoinDate(student.joined_at)}
                        </TableCell>
                        {isDosen && canManageDestructiveActions && (
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Keluarkan ${student.full_name}`}
                              disabled={
                                removingStudentId === student.student_id
                              }
                              onClick={() => handleRemoveStudent(student)}
                              className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                            >
                              {removingStudentId === student.student_id ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#EEF2F7] md:hidden dark:divide-[#1E293B]">
              {filteredStudents.map((student) => (
                <div
                  key={student.student_id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF4FB] font-mono text-xs font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                      {getAcademicAvatarInitials(student.full_name)}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                          {student.full_name}
                        </span>
                        {student.isCurrentUser && (
                          <Badge variant="success">Anda</Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#606F86] dark:text-[#94A3B8]">
                        <span className="font-mono tabular-nums">
                          NIM {student.nim_nip}
                        </span>
                        {isDosen && (
                          <span>
                            • {student.submittedCount ?? 0}/
                            {student.totalAssignments ?? 0} Tugas
                          </span>
                        )}
                      </div>
                      {isDosen && student.email && (
                        <span className="truncate text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                          {student.email}
                        </span>
                      )}
                    </div>
                  </div>

                  {isDosen && canManageDestructiveActions && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={`Keluarkan ${student.full_name}`}
                      disabled={removingStudentId === student.student_id}
                      onClick={() => handleRemoveStudent(student)}
                      className="shrink-0 text-[#C81E1E] dark:text-[#F87171]"
                    >
                      {removingStudentId === student.student_id ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 aria-hidden="true" />
                      )}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add Co-Lecturer Modal */}
      {isDosen && (
        <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Tambah Rekan Dosen Pengampu</DialogTitle>
              <DialogDescription>
                Pilih akun Dosen Teknik Industri ITERA untuk ditampilkan pada
                Tim Dosen Pengampu kelas ini.
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={handleAddColleague}
              className="flex flex-col gap-3.5"
            >
              <div className="flex flex-col gap-1.5 px-4 py-3 sm:px-5">
                <Label htmlFor="co-lecturer-select">Pilih Dosen</Label>
                <Select
                  id="co-lecturer-select"
                  value={selectedLecturerId}
                  onChange={(e) => setSelectedLecturerId(e.target.value)}
                >
                  {unassignedLecturers.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.full_name} ({opt.email})
                    </option>
                  ))}
                </Select>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isAddingLecturer || !selectedLecturerId}
                >
                  {isAddingLecturer ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>Menambahkan...</span>
                    </>
                  ) : (
                    <span>Tambahkan ke Tim</span>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
