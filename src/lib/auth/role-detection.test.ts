import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyIteraEmailDomain,
  detectIteraRoleFromEmail,
  LoginFormSchema,
  RegisterFormSchema,
} from "./role-detection.ts";

test("classifyIteraEmailDomain membedakan student, dosen/subdomain, dan eksternal", () => {
  assert.equal(
    classifyIteraEmailDomain("Budi.122190045@student.itera.ac.id").domainKind,
    "student_itera"
  );
  assert.equal(
    classifyIteraEmailDomain("dosen.ti@itera.ac.id").domainKind,
    "dosen_itera"
  );
  assert.equal(
    classifyIteraEmailDomain("kaprodi@ti.itera.ac.id").domainKind,
    "dosen_itera"
  );
  assert.equal(
    classifyIteraEmailDomain("uji.coba@gmail.com").domainKind,
    "external"
  );
  assert.equal(
    classifyIteraEmailDomain("bukan-email").domainKind,
    "invalid_format"
  );
});

test("detectIteraRoleFromEmail menegakkan aturan domain kampus saat ALLOW_DEV_EMAILS=false", () => {
  const mhs = detectIteraRoleFromEmail("budi.122190045@student.itera.ac.id", {
    allowDevEmails: false,
    initialProdiAdminEmails: ["prodi.ti@itera.ac.id"],
  });
  assert.equal(mhs.isValid, true);
  assert.equal(mhs.role, "mahasiswa");
  assert.equal(mhs.isProdiAdmin, false);

  const dosen = detectIteraRoleFromEmail("andi.saputra@itera.ac.id", {
    allowDevEmails: false,
    initialProdiAdminEmails: ["prodi.ti@itera.ac.id"],
  });
  assert.equal(dosen.isValid, true);
  assert.equal(dosen.role, "dosen");
  assert.equal(dosen.isProdiAdmin, false);

  const prodiAdmin = detectIteraRoleFromEmail("prodi.ti@itera.ac.id", {
    allowDevEmails: false,
    initialProdiAdminEmails: ["prodi.ti@itera.ac.id"],
  });
  assert.equal(prodiAdmin.isValid, true);
  assert.equal(prodiAdmin.role, "dosen");
  assert.equal(prodiAdmin.isProdiAdmin, true);

  const externalBlocked = detectIteraRoleFromEmail("tester@gmail.com", {
    allowDevEmails: false,
    devRole: "dosen_prodi_admin",
    useDevRoleOverride: true,
    initialProdiAdminEmails: ["prodi.ti@itera.ac.id"],
  });
  assert.equal(externalBlocked.isValid, false);
  assert.equal(externalBlocked.role, null);
});

test("detectIteraRoleFromEmail mengizinkan email bebas & pemilih peran saat ALLOW_DEV_EMAILS=true", () => {
  const devDosen = detectIteraRoleFromEmail("tester@localhost.test", {
    allowDevEmails: true,
    devRole: "dosen",
  });
  assert.equal(devDosen.isValid, true);
  assert.equal(devDosen.role, "dosen");
  assert.equal(devDosen.isProdiAdmin, false);

  const devAdmin = detectIteraRoleFromEmail("admin.dev@localhost.test", {
    allowDevEmails: true,
    devRole: "mahasiswa",
    initialProdiAdminEmails: ["admin.dev@localhost.test"],
  });
  assert.equal(devAdmin.isValid, true);
  assert.equal(devAdmin.role, "dosen");
  assert.equal(devAdmin.isProdiAdmin, true);

  const explicitOverride = detectIteraRoleFromEmail(
    "budi.122190045@student.itera.ac.id",
    {
      allowDevEmails: true,
      devRole: "dosen_prodi_admin",
      useDevRoleOverride: true,
    }
  );
  assert.equal(explicitOverride.isValid, true);
  assert.equal(explicitOverride.role, "dosen");
  assert.equal(explicitOverride.isProdiAdmin, true);
});

test("Zod schemas memvalidasi input Login & Register dengan benar", () => {
  assert.equal(
    LoginFormSchema.safeParse({
      email: "budi@student.itera.ac.id",
      password: "Password123",
    }).success,
    true
  );

  assert.equal(
    RegisterFormSchema.safeParse({
      fullName: "Budi Santoso",
      nimNip: "122190045",
      email: "budi.122190045@student.itera.ac.id",
      password: "Password123",
    }).success,
    true
  );

  assert.equal(
    RegisterFormSchema.safeParse({
      fullName: "A",
      nimNip: "12",
      email: "invalid",
      password: "123",
    }).success,
    false
  );
});
