import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { AIProviderType } from "@/types/database";
import {
  normalizeAndClampAIGradingResult,
  parseRawAIGradingJson,
  type AIGradingResult,
  type QuestionWeight,
} from "./schema.ts";

export interface NineRouterConfig {
  gatewayMode: string;
  baseUrl: string;
  apiKey: string;
  modelGemini: string;
  modelGpt: string;
  modelCombo: string;
  timeoutMs: number;
}

export interface NineRouterCandidate {
  provider: AIProviderType;
  model: string;
  isFallback: boolean;
}

export interface NineRouterCompletionClient {
  chat: {
    completions: {
      create: (params: {
        model: string;
        temperature?: number;
        stream?: false;
        messages: ChatCompletionMessageParam[];
      }) => Promise<{
        model?: string | null;
        choices: Array<{
          message?: {
            content?: string | Array<{ type?: string; text?: string }> | null;
          } | null;
        }>;
      }>;
    };
  };
}

export interface NineRouterAttemptError {
  provider: AIProviderType;
  model: string;
  reason: string;
}

export interface NineRouterGradingOutput {
  result: AIGradingResult;
  providerUsed: AIProviderType;
  modelName: string;
  usedFallback: boolean;
  attempts: NineRouterAttemptError[];
}

export class NineRouterGradingError extends Error {
  public readonly attempts: NineRouterAttemptError[];
  public readonly isGatewayOffline: boolean;

  constructor(
    message: string,
    attempts: NineRouterAttemptError[],
    isGatewayOffline: boolean
  ) {
    super(message);
    this.name = "NineRouterGradingError";
    this.attempts = attempts;
    this.isGatewayOffline = isGatewayOffline;
  }
}

export function getNineRouterConfig(
  env: Record<string, string | undefined> = process.env
): NineRouterConfig {
  return {
    gatewayMode: (env.AI_GATEWAY_MODE || "9router").trim(),
    baseUrl: (env.NINEROUTER_BASE_URL || "http://localhost:20128/v1")
      .trim()
      .replace(/\/+$/, ""),
    apiKey: (env.NINEROUTER_API_KEY || "9router-local-key").trim(),
    modelGemini: (
      env.NINEROUTER_MODEL_GEMINI || "gemini/gemini-2.5-flash"
    ).trim(),
    modelGpt: (env.NINEROUTER_MODEL_GPT || "openai/gpt-4o").trim(),
    modelCombo: (env.NINEROUTER_MODEL_COMBO || "").trim(),
    timeoutMs: 48_000,
  };
}

export function inferProviderFromModelName(
  modelName: string,
  fallbackProvider: AIProviderType
): AIProviderType {
  const lower = modelName.toLowerCase();
  if (
    lower.includes("openai") ||
    lower.includes("gpt") ||
    lower.startsWith("o1") ||
    lower.startsWith("o3") ||
    lower.startsWith("o4")
  ) {
    return "openai";
  }
  if (lower.includes("gemini") || lower.includes("google")) {
    return "gemini";
  }
  return fallbackProvider;
}

/**
 * Builds an ordered, deduplicated list of 9Router Vision models to try:
 * - Uses NINEROUTER_MODEL_COMBO first only when configured and no explicit manual provider override was requested.
 * - Places the preferred provider model next (Gemini or GPT), then automatically appends the companion model as fallback.
 */
export function resolveNineRouterCandidates(
  preferredProvider: AIProviderType,
  config: NineRouterConfig,
  options?: { explicitProviderOverride?: boolean }
): NineRouterCandidate[] {
  const rawList: Array<{ provider: AIProviderType; model: string }> = [];

  if (config.modelCombo && !options?.explicitProviderOverride) {
    rawList.push({
      provider: inferProviderFromModelName(config.modelCombo, preferredProvider),
      model: config.modelCombo,
    });
  }

  if (preferredProvider === "openai") {
    if (config.modelGpt) {
      rawList.push({ provider: "openai", model: config.modelGpt });
    }
    if (config.modelGemini) {
      rawList.push({ provider: "gemini", model: config.modelGemini });
    }
  } else {
    if (config.modelGemini) {
      rawList.push({ provider: "gemini", model: config.modelGemini });
    }
    if (config.modelGpt) {
      rawList.push({ provider: "openai", model: config.modelGpt });
    }
  }

  const seen = new Set<string>();
  const deduped: NineRouterCandidate[] = [];
  for (const item of rawList) {
    const key = item.model.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push({
      provider: item.provider,
      model: key,
      isFallback: deduped.length > 0,
    });
  }

  return deduped;
}

function extractMessageText(
  content: string | Array<{ type?: string; text?: string }> | null | undefined
): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("\n")
      .trim();
  }
  return "";
}

function looksLikeConnectionFailure(reason: string): boolean {
  const lower = reason.toLowerCase();
  return (
    lower.includes("econnrefused") ||
    lower.includes("fetch failed") ||
    lower.includes("connection error") ||
    lower.includes("connect etimedout") ||
    lower.includes("enotfound") ||
    lower.includes("network") ||
    lower.includes("timeout")
  );
}

export async function gradeWithNineRouter(params: {
  messages: ChatCompletionMessageParam[];
  questionWeights: QuestionWeight[];
  preferredProvider: AIProviderType;
  explicitProviderOverride?: boolean;
  config?: NineRouterConfig;
  client?: NineRouterCompletionClient;
}): Promise<NineRouterGradingOutput> {
  const config = params.config ?? getNineRouterConfig();
  const candidates = resolveNineRouterCandidates(
    params.preferredProvider,
    config,
    { explicitProviderOverride: params.explicitProviderOverride }
  );

  if (candidates.length === 0) {
    throw new NineRouterGradingError(
      "Konfigurasi model 9Router kosong. Isi NINEROUTER_MODEL_GEMINI atau NINEROUTER_MODEL_GPT pada .env.local.",
      [],
      false
    );
  }

  const client: NineRouterCompletionClient =
    params.client ??
    new OpenAI({
      baseURL: config.baseUrl,
      apiKey: config.apiKey,
      timeout: config.timeoutMs,
      maxRetries: 0,
    });

  const attempts: NineRouterAttemptError[] = [];

  for (const candidate of candidates) {
    try {
      const response = await client.chat.completions.create({
        model: candidate.model,
        temperature: 0.1,
        stream: false,
        messages: params.messages,
      });

      const rawText = extractMessageText(response.choices?.[0]?.message?.content);
      const parsed = parseRawAIGradingJson(rawText);
      const normalized = normalizeAndClampAIGradingResult(
        parsed,
        params.questionWeights
      );
      const actualModelName = (response.model || candidate.model).trim();
      const providerUsed = inferProviderFromModelName(
        actualModelName,
        candidate.provider
      );

      return {
        result: normalized,
        providerUsed,
        modelName: actualModelName,
        usedFallback: candidate.isFallback,
        attempts,
      };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : "Kesalahan tidak diketahui";
      attempts.push({
        provider: candidate.provider,
        model: candidate.model,
        reason,
      });
    }
  }

  const allOffline =
    attempts.length > 0 &&
    attempts.every((a) => looksLikeConnectionFailure(a.reason));

  const summaryDetail = attempts
    .map((a) => `${a.model}: ${a.reason}`)
    .join(" | ");

  const friendlyMessage = allOffline
    ? `Tidak dapat terhubung ke jembatan AI lokal 9Router (${config.baseUrl}). Pastikan aplikasi 9Router sedang berjalan lalu klik "Analisis Ulang AI".`
    : `Evaluasi AI gagal pada seluruh model 9Router (${summaryDetail}). Silakan coba tombol "Analisis Ulang AI" atau pilih model lain.`;

  throw new NineRouterGradingError(friendlyMessage, attempts, allOffline);
}
