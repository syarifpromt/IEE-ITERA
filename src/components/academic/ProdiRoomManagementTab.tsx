"use client";

import * as React from "react";
import {
  Building2,
  CheckCircle2,
  Database,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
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
  deleteCampusRoomAction,
  saveCampusRoomAction,
  seedCampusRoomsAction,
} from "@/app/dosen/prodi/actions";
import {
  normalizeRoomKey,
  recommendRoomsForTimeSlot,
  type OccupiedSlotBooking,
} from "@/lib/academic/prodi-conflict-engine";
import { CAMPUS_ROOM_TYPES } from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  CampusRoomRow,
  CampusRoomType,
  ExamScheduleRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

const QUICK_BUILDINGS = [
  "Gedung Kuliah 1",
  "Gedung Kuliah 2",
  "Gedung Kuliah Umum 1",
  "Gedung Kuliah Umum 2",
  "Gedung Labtek 2",
] as const;

export interface RoomAvailabilityPickerProps {
  campusRooms: CampusRoomRow[];
  bookings: OccupiedSlotBooking[];
  dayOrDate: string;
  startTime: string;
  endTime: string;
  selectedRoom: string;
  onSelectRoom: (roomCode: string) => void;
  excludeBookingId?: string;
  maxChips?: number;
}

export function RoomAvailabilityPicker({
  campusRooms,
  bookings,
  dayOrDate,
  startTime,
  endTime,
  selectedRoom,
  onSelectRoom,
  excludeBookingId,
  maxChips = 8,
}: RoomAvailabilityPickerProps) {
  const availability = React.useMemo(
    () =>
      recommendRoomsForTimeSlot({
        campusRooms,
        bookings,
        dayOrDate,
        startTime,
        endTime,
        excludeBookingId,
      }),
    [campusRooms, bookings, dayOrDate, startTime, endTime, excludeBookingId]
  );

  const selectedKey = normalizeRoomKey(selectedRoom);
  const currentCollision = React.useMemo(
    () =>
      availability.occupiedRooms.find(
        (item) => normalizeRoomKey(item.room.room_code) === selectedKey
      ) ?? null,
    [availability.occupiedRooms, selectedKey]
  );

  if (campusRooms.length === 0) return null;

  const visibleAvailable = availability.availableRooms.slice(0, maxChips);

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] p-2.5 dark:border-[#1E293B] dark:bg-[#0F172A]/80">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
          Rekomendasi Ruangan Kosong ({availability.availableRooms.length} ruang
          tersedia di slot jam ini):
        </span>
        {currentCollision && (
          <span className="text-[11px] font-semibold text-[#C81E1E] dark:text-[#FCA5A5]">
            Ruang {selectedRoom} terpakai oleh{" "}
            {currentCollision.usedByLabels.join(", ")}
          </span>
        )}
      </div>

      {visibleAvailable.length === 0 ? (
        <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
          Seluruh ruangan aktif pada Master Ruangan sedang terpakai di jam ini.
          Silakan geser jam atau tanggal.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {visibleAvailable.map((r) => {
            const isSelected = normalizeRoomKey(r.room_code) === selectedKey;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRoom(r.room_code)}
                title={`${r.building} · ${r.room_type} · Kapasitas ${r.capacity} kursi`}
                className={cn(
                  "inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors",
                  isSelected
                    ? "border-[#059669] bg-[#ECFDF5] font-semibold text-[#065F46] dark:border-[#34D399]/60 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
                    : "border-[#DCE4EE] bg-white text-slate-700 hover:border-[#3288C8] hover:bg-[#EAF4FB] hover:text-[#0B5AA2] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:border-[#38BDF8]"
                )}
              >
                <CheckCircle2
                  className="h-3 w-3 shrink-0 text-emerald-600 dark:text-[#34D399]"
                  aria-hidden="true"
                />
                <span>{r.room_code}</span>
                <span className="font-sans text-[10px] text-slate-500 dark:text-[#94A3B8]">
                  ({r.capacity})
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface ProdiRoomManagementTabProps {
  rooms: CampusRoomRow[];
  setRooms: React.Dispatch<React.SetStateAction<CampusRoomRow[]>>;
  schedules: AcademicScheduleRow[];
  exams: ExamScheduleRow[];
  onBanner: (banner: { type: "success" | "error"; text: string } | null) => void;
}

export function ProdiRoomManagementTab({
  rooms,
  setRooms,
  schedules,
  exams,
  onBanner,
}: ProdiRoomManagementTabProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<string>("ALL");
  const [isSeeding, setIsSeeding] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [draftId, setDraftId] = React.useState<string | undefined>(undefined);
  const [roomCode, setRoomCode] = React.useState("");
  const [building, setBuilding] = React.useState("Gedung Kuliah 2");
  const [roomType, setRoomType] = React.useState<CampusRoomType>("Kelas Teori");
  const [capacity, setCapacity] = React.useState("50");
  const [isActive, setIsActive] = React.useState(true);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const usageByRoomKey = React.useMemo(() => {
    const map = new Map<string, { classes: number; exams: number }>();
    for (const s of schedules) {
      const k = normalizeRoomKey(s.room);
      if (!k) continue;
      const cur = map.get(k) ?? { classes: 0, exams: 0 };
      cur.classes += 1;
      map.set(k, cur);
    }
    for (const e of exams) {
      const k = normalizeRoomKey(e.room);
      if (!k) continue;
      const cur = map.get(k) ?? { classes: 0, exams: 0 };
      cur.exams += 1;
      map.set(k, cur);
    }
    return map;
  }, [schedules, exams]);

  const filteredRooms = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...rooms]
      .filter((r) => {
        if (typeFilter !== "ALL" && r.room_type !== typeFilter) return false;
        if (!q) return true;
        return (
          r.room_code.toLowerCase().includes(q) ||
          r.building.toLowerCase().includes(q) ||
          r.room_type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const bCmp = a.building.localeCompare(b.building);
        if (bCmp !== 0) return bCmp;
        return a.room_code.localeCompare(b.room_code);
      });
  }, [rooms, searchQuery, typeFilter]);

  const activeCount = React.useMemo(
    () => rooms.filter((r) => r.is_active).length,
    [rooms]
  );
  const totalSeats = React.useMemo(
    () =>
      rooms
        .filter((r) => r.is_active)
        .reduce((acc, item) => acc + item.capacity, 0),
    [rooms]
  );

  const openCreateModal = () => {
    setDraftId(undefined);
    setRoomCode("");
    setBuilding("Gedung Kuliah 2");
    setRoomType("Kelas Teori");
    setCapacity("50");
    setIsActive(true);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEditModal = (row: CampusRoomRow) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(row.id);
    setDraftId(isUuid ? row.id : undefined);
    setRoomCode(row.room_code);
    setBuilding(row.building);
    setRoomType(row.room_type);
    setCapacity(String(row.capacity));
    setIsActive(row.is_active);
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSaveRoom = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    onBanner(null);

    try {
      const result = await saveCampusRoomAction({
        id: draftId,
        room_code: roomCode,
        building,
        room_type: roomType,
        capacity: Number(capacity),
        is_active: isActive,
      });

      if (!result.ok || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        onBanner({ type: "error", text: result.message });
        return;
      }

      const saved = result.data;
      setRooms((prev) => {
        const rest = prev.filter(
          (r) =>
            r.id !== saved.id &&
            normalizeRoomKey(r.room_code) !== normalizeRoomKey(saved.room_code)
        );
        return [...rest, saved];
      });
      setModalOpen(false);
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRoom = async (row: CampusRoomRow) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(row.id)) {
      onBanner({
        type: "error",
        text: "Data ruangan contoh bawaan belum disimpan ke database. Klik Muat Ruangan ITERA terlebih dahulu.",
      });
      return;
    }

    const confirmed = window.confirm(
      `Hapus ruangan ${row.room_code} (${row.building}) dari Master Ruangan Prodi?`
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    onBanner(null);
    try {
      const result = await deleteCampusRoomAction(row.id);
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      setRooms((prev) => prev.filter((item) => item.id !== row.id));
      onBanner({ type: "success", text: result.message });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeedRooms = async () => {
    setIsSeeding(true);
    onBanner(null);
    try {
      const result = await seedCampusRoomsAction();
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      if (result.data && result.data.length > 0) {
        setRooms(result.data);
      }
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Compact Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{activeCount} Ruang Aktif</Badge>
          <Badge variant="muted">
            Total Kapasitas: {totalSeats.toLocaleString("id-ID")} Kursi
          </Badge>
        </div>
        <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
          Daftar ini dipakai untuk rekomendasi otomatis{" "}
          <span className="font-medium text-slate-700 dark:text-[#CBD5E1]">
            Ruangan Kosong
          </span>{" "}
          &amp; Sheet Referensi pada Template Excel Prodi.
        </p>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              aria-label="Cari kode ruangan atau gedung"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode ruang (GK2-304), gedung, laboratorium..."
              className="pl-9"
            />
          </div>

          <Select
            aria-label="Filter tipe ruangan"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            wrapperClassName="sm:w-48"
          >
            <option value="ALL">Semua Tipe Ruang</option>
            {CAMPUS_ROOM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSeeding}
            onClick={handleSeedRooms}
          >
            {isSeeding ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Database aria-hidden="true" />
            )}
            <span>Muat Ruangan ITERA</span>
          </Button>
          <Button type="button" size="sm" onClick={openCreateModal}>
            <Plus aria-hidden="true" />
            <span>Tambah Ruangan</span>
          </Button>
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="rounded-xl border border-[#DCE4EE] bg-white px-6 py-10 text-center text-[13px] text-slate-500 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
          Belum ada ruangan yang sesuai filter pencarian.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <TableContainer className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode Ruang</TableHead>
                  <TableHead>Gedung</TableHead>
                  <TableHead>Tipe Ruang</TableHead>
                  <TableHead className="text-center">Kapasitas</TableHead>
                  <TableHead>Pemakaian Jadwal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRooms.map((row) => {
                  const usage = usageByRoomKey.get(
                    normalizeRoomKey(row.room_code)
                  ) ?? { classes: 0, exams: 0 };
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:border-[#334155] dark:bg-[#162032] dark:text-[#38BDF8]">
                          {row.room_code}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                        {row.building}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            row.room_type === "Laboratorium" ? "gold" : "muted"
                          }
                        >
                          {row.room_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-mono text-xs tabular-nums">
                        {row.capacity} kursi
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 dark:text-[#CBD5E1]">
                        {usage.classes} sesi kuliah · {usage.exams} sesi ujian
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.is_active ? "success" : "muted"}>
                          {row.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ruangan ${row.room_code}`}
                            onClick={() => openEditModal(row)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Hapus ruangan ${row.room_code}`}
                            disabled={deletingId === row.id}
                            onClick={() => handleDeleteRoom(row)}
                            className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                          >
                            {deletingId === row.id ? (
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
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-2.5 md:hidden">
            {filteredRooms.map((row) => {
              const usage = usageByRoomKey.get(
                normalizeRoomKey(row.room_code)
              ) ?? { classes: 0, exams: 0 };
              return (
                <article
                  key={row.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#DCE4EE] bg-white p-3.5 dark:border-[#1E293B] dark:bg-[#111827]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:border-[#334155] dark:bg-[#162032] dark:text-[#38BDF8]">
                        {row.room_code}
                      </span>
                      <Badge variant={row.is_active ? "success" : "muted"}>
                        {row.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(row)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={deletingId === row.id}
                        onClick={() => handleDeleteRoom(row)}
                        className="text-[#C81E1E] dark:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-[#CBD5E1]">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-[#F1F5F9]">
                      <Building2 className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>{row.building}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>{row.room_type}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Users className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>{row.capacity} kursi</span>
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Terpakai di {usage.classes} sesi kuliah · {usage.exams} sesi
                    ujian
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Create / Edit Room Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {draftId ? "Edit Master Ruangan" : "Tambah Ruangan Kuliah / Lab"}
            </DialogTitle>
            <DialogDescription>
              Ruangan aktif akan otomatis disarankan saat Pengelola Prodi
              mencari slot ruangan kosong untuk jadwal kuliah maupun UTS/UAS.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveRoom}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid grid-cols-1 gap-3.5 overflow-y-auto px-4 py-4 sm:grid-cols-2 sm:px-5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="room-code">Kode Ruangan</Label>
                <Input
                  id="room-code"
                  required
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="GK2-304"
                  className="font-mono uppercase"
                />
                {fieldErrors.room_code && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.room_code}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="room-capacity">Kapasitas Kursi</Label>
                <Input
                  id="room-capacity"
                  type="number"
                  min={5}
                  max={500}
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="font-mono tabular-nums"
                />
                {fieldErrors.capacity && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.capacity}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="room-building">Nama Gedung</Label>
                <Input
                  id="room-building"
                  required
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  placeholder="Gedung Kuliah 2"
                />
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {QUICK_BUILDINGS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBuilding(b)}
                      className={cn(
                        "cursor-pointer rounded border px-2 py-0.5 text-[11px] transition-colors",
                        building === b
                          ? "border-[#3288C8]/50 bg-[#EAF4FB] font-medium text-[#0B5AA2] dark:border-[#38BDF8]/50 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                          : "border-[#DCE4EE] bg-white text-slate-600 hover:bg-slate-50 dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
                      )}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="room-type">Tipe Ruangan</Label>
                <Select
                  id="room-type"
                  value={roomType}
                  onChange={(e) =>
                    setRoomType(e.target.value as CampusRoomType)
                  }
                >
                  {CAMPUS_ROOM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="room-active"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#0B5AA2] focus:ring-[#0B5AA2]"
                />
                <Label htmlFor="room-active" className="cursor-pointer text-xs">
                  Ruangan aktif &amp; dapat dijadwalkan untuk perkuliahan maupun
                  ujian UTS/UAS
                </Label>
              </div>
            </div>

            <DialogFooter className="shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Ruangan</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
