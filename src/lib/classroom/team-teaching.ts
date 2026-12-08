const LEADING_TITLE_TOKENS = new Set([
  "prof",
  "dr",
  "ir",
  "drs",
  "dra",
  "eng",
  "h",
  "hj",
]);

const TRAILING_DEGREE_TOKENS = new Set([
  "st",
  "mt",
  "msc",
  "meng",
  "mba",
  "mm",
  "msi",
  "mkom",
  "skom",
  "ssi",
  "spd",
  "mpd",
  "phd",
  "dea",
  "ipm",
  "asean",
  "eng",
]);

/**
 * Memecah string nama tim dosen (misal dipisahkan oleh "/", ";", "|", baris baru,
 * atau " & " / " dan ") menjadi daftar nama individu dosen tanpa merusak koma
 * pada gelar akademik (contoh: "Dr. Eng. Ratna Dewi, S.T., M.T. / Ir. Ahmad Fauzi, M.Sc.").
 */
export function splitLecturerTeamNames(
  raw: string | null | undefined
): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/\s*(?:\/|;|\||\r?\n|\s&\s|\sdan\s)\s*/i)
    .map((item) => item.trim().replace(/\s+/g, " "))
    .filter((item) => item.length >= 2);

  const unique: string[] = [];
  const seenLower = new Set<string>();
  for (const p of parts) {
    const k = p.toLowerCase();
    if (!seenLower.has(k)) {
      seenLower.add(k);
      unique.push(p);
    }
  }
  return unique;
}

export function normalizeExactLecturerKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Mengekstrak inti nama dosen tanpa gelar depan/belakang (mis. "Dr. Eng. Ratna Dewi, S.T., M.T." -> "ratna dewi")
 * agar pencocokan akun dosen & deteksi tabrakan tetap akurat meski penulisan gelar sedikit berbeda.
 */
export function extractCoreLecturerName(name: string): string {
  // Potong bagian gelar setelah koma pertama bila ada (mis. ", S.T., M.T.")
  const beforeComma = name.split(",")[0] ?? name;
  const rawTokens = beforeComma
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let start = 0;
  while (
    start < rawTokens.length &&
    LEADING_TITLE_TOKENS.has(rawTokens[start])
  ) {
    start++;
  }

  let end = rawTokens.length;
  while (
    end > start &&
    TRAILING_DEGREE_TOKENS.has(rawTokens[end - 1])
  ) {
    end--;
  }

  const core = rawTokens.slice(start, end).join(" ").trim();
  return core.length >= 3 ? core : normalizeExactLecturerKey(name);
}

export function isSameLecturerIdentity(nameA: string, nameB: string): boolean {
  const exactA = normalizeExactLecturerKey(nameA);
  const exactB = normalizeExactLecturerKey(nameB);
  if (!exactA || !exactB) return false;
  if (exactA === exactB) return true;

  const coreA = extractCoreLecturerName(nameA);
  const coreB = extractCoreLecturerName(nameB);
  return coreA.length >= 4 && coreA === coreB;
}

/**
 * Mencari irisan dosen yang sama di antara dua kolom Dosen Pengampu
 * (mendukung kelas tunggal maupun kelas Team Teaching multi-dosen).
 */
export function findOverlappingLecturers(
  rawA: string | null | undefined,
  rawB: string | null | undefined
): string[] {
  const listA = splitLecturerTeamNames(rawA);
  const listB = splitLecturerTeamNames(rawB);
  if (listA.length === 0 || listB.length === 0) return [];

  const overlaps: string[] = [];
  for (const a of listA) {
    if (listB.some((b) => isSameLecturerIdentity(a, b))) {
      overlaps.push(a);
    }
  }
  return overlaps;
}

export function formatTeachingTeamSummary(
  names: (string | null | undefined)[]
): string {
  const cleaned: string[] = [];
  for (const raw of names) {
    for (const part of splitLecturerTeamNames(raw)) {
      if (!cleaned.some((existing) => isSameLecturerIdentity(existing, part))) {
        cleaned.push(part);
      }
    }
  }
  return cleaned.length > 0 ? cleaned.join(" • ") : "Tim Dosen TI ITERA";
}

export function getAcademicAvatarInitials(fullName: string): string {
  const core = extractCoreLecturerName(fullName);
  const words = core
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  if (words.length === 0) {
    return (fullName.trim().slice(0, 2) || "TI").toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
