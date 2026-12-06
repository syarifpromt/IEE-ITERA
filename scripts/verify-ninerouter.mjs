/**
 * IEE ITERA — Verifikasi Jembatan AI Multimodal 9Router (MuPDF WASM -> JPEG -> /v1/chat/completions)
 * Jalankan: npm run verify:ai
 */
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const baseUrl = (
  process.env.NINEROUTER_BASE_URL || "http://127.0.0.1:20128/v1"
)
  .trim()
  .replace(/\/+$/, "");
const apiKey = (process.env.NINEROUTER_API_KEY || "").trim();
const modelGemini = (
  process.env.NINEROUTER_MODEL_GEMINI || "SandBase/google/gemini-3.8-flash"
).trim();
const modelGpt = (
  process.env.NINEROUTER_MODEL_GPT || "cx/gpt-5.6-luna"
).trim();
const modelCombo = (process.env.NINEROUTER_MODEL_COMBO || "").trim();

let passCount = 0;
let failCount = 0;

function pass(label, detail = "") {
  passCount += 1;
  console.log(`  [PASS] ${label}${detail ? ` — ${detail}` : ""}`);
}

function fail(label, detail = "") {
  failCount += 1;
  console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ""}`);
}

function renderSamplePageBase64() {
  const samplePath = path.join(
    process.cwd(),
    "public",
    "samples",
    "jadwal-uts-ganjil-2026.pdf"
  );
  const bytes = fs.readFileSync(samplePath);
  const doc = mupdf.Document.openDocument(bytes, "application/pdf");
  const page = doc.loadPage(0);
  const bounds = page.getBounds();
  const width = Math.max(1, bounds[2] - bounds[0]);
  const scale = Math.min(2, Math.max(0.75, 900 / width));
  const pixmap = page.toPixmap(
    mupdf.Matrix.scale(scale, scale),
    mupdf.ColorSpace.DeviceRGB,
    false,
    true
  );
  const jpeg = pixmap.asJPEG(80, false);
  return `data:image/jpeg;base64,${Buffer.from(jpeg).toString("base64")}`;
}

async function testVisionJsonCompletion(model, dataUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const start = Date.now();
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.1,
        max_tokens: 2048,
        messages: [
          {
            role: "system",
            content:
              'Balas HANYA JSON murni tanpa markdown: {"ok": true, "detected_title": "<judul singkat pada gambar dokumen>"}',
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Baca judul utama dokumen pada gambar ini lalu kembalikan JSON sesuai instruksi.",
              },
              {
                type: "image_url",
                image_url: { url: dataUrl, detail: "low" },
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    const elapsedMs = Date.now() - start;
    const rawText = await res.text();
    if (!res.ok) {
      fail(
        `Vision JSON test (${model})`,
        `HTTP ${res.status} — ${rawText.slice(0, 220)}`
      );
      return false;
    }

    const payload = JSON.parse(rawText);
    const content = payload?.choices?.[0]?.message?.content;
    const text =
      typeof content === "string"
        ? content.trim()
        : Array.isArray(content)
          ? content.map((p) => p?.text ?? "").join(" ").trim()
          : "";

    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    const parsed =
      firstBrace >= 0 && lastBrace > firstBrace
        ? JSON.parse(cleaned.slice(firstBrace, lastBrace + 1))
        : null;

    if (parsed && typeof parsed.detected_title === "string") {
      pass(
        `Vision JSON test (${model})`,
        `${elapsedMs}ms — terbaca: "${parsed.detected_title.slice(0, 80)}"`
      );
      return true;
    }

    fail(
      `Vision JSON test (${model})`,
      `Respons tidak sesuai format JSON: ${text.slice(0, 160)}`
    );
    return false;
  } catch (err) {
    fail(
      `Vision JSON test (${model})`,
      err instanceof Error ? err.message : String(err)
    );
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  console.log(`[verify:ai] Memeriksa 9Router di ${baseUrl}`);

  // 1. Cek konektivitas /v1/models
  let modelIds = new Set();
  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    });
    if (!res.ok) {
      fail("Koneksi GET /v1/models", `HTTP ${res.status}`);
      process.exit(1);
    }
    const json = await res.json();
    modelIds = new Set((json.data || []).map((m) => m.id));
    pass("Koneksi GET /v1/models", `${modelIds.size} model tersedia`);
  } catch (err) {
    fail(
      "Koneksi GET /v1/models",
      `9Router belum aktif (${err instanceof Error ? err.message : err}). Jalankan '9router' terlebih dahulu.`
    );
    process.exit(1);
  }

  // 2. Cek API key
  if (!apiKey || apiKey === "9router-local-key" || apiKey.includes("your-")) {
    fail(
      "NINEROUTER_API_KEY di .env.local",
      "Masih placeholder ('9router-local-key'). Salin API key (sk-...) dari dashboard 9Router (http://127.0.0.1:20128) ke .env.local."
    );
    process.exit(1);
  }
  pass("NINEROUTER_API_KEY di .env.local", "terisi");

  // 3. Cek ketersediaan model utama & fallback
  const targets = [
    { label: "NINEROUTER_MODEL_GEMINI", id: modelGemini },
    { label: "NINEROUTER_MODEL_GPT", id: modelGpt },
  ];
  if (modelCombo) {
    targets.unshift({ label: "NINEROUTER_MODEL_COMBO", id: modelCombo });
  }

  for (const t of targets) {
    if (modelIds.has(t.id)) {
      pass(`${t.label} (${t.id})`, "terdaftar di 9Router");
    } else {
      fail(
        `${t.label} (${t.id})`,
        "tidak ditemukan di daftar /v1/models 9Router"
      );
    }
  }

  // 4. Render 1 halaman PDF sampel -> JPEG base64 -> uji multimodal Vision + JSON
  console.log("\nMenguji pipeline MuPDF WASM -> JPEG -> 9Router Vision JSON:");
  const dataUrl = renderSamplePageBase64();
  pass(
    "Render MuPDF WASM -> JPEG base64",
    `${Math.round(dataUrl.length / 1024)} KB`
  );

  for (const t of targets) {
    if (modelIds.has(t.id)) {
      await testVisionJsonCompletion(t.id, dataUrl);
    }
  }

  console.log(`\nRingkasan Verifikasi 9Router: ${passCount} PASS, ${failCount} FAIL.`);
  if (failCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(
    "[verify:ai] GAGAL:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
