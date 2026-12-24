import { prisma } from "@/lib/db";

export type AiProviderName = "gemini" | "openai";

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  provider?: AiProviderName;
  model?: string;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface AiCompletionResult {
  text: string;
  provider: AiProviderName;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
}

export class AiProviderUnconfiguredError extends Error {
  constructor(provider: string) {
    super(
      `AI provider "${provider}" is not configured. Add ${provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} to your server environment variables.`
    );
    this.name = "AiProviderUnconfiguredError";
  }
}

export async function getActiveAiConfig(): Promise<{
  defaultProvider: AiProviderName;
  geminiModel: string;
  openaiModel: string;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
}> {
  const settings = await prisma.systemSetting.findMany({
    where: {
      key: {
        in: ["ai_default_provider", "ai_gemini_model", "ai_openai_model"],
      },
    },
  });

  const map = new Map(settings.map((s) => [s.key, s.value]));
  return {
    defaultProvider: (map.get("ai_default_provider") as AiProviderName) || "gemini",
    geminiModel: map.get("ai_gemini_model") || "gemini-2.5-flash",
    openaiModel: map.get("ai_openai_model") || "gpt-4o-mini",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
  };
}

async function callGemini(
  req: AiCompletionRequest,
  model: string,
  apiKey: string
): Promise<AiCompletionResult> {
  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: req.userPrompt }] }],
        generationConfig: {
          maxOutputTokens: req.maxTokens ?? 1200,
          temperature: 0.5,
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("") || "";
    const usage = data?.usageMetadata || {};

    return {
      text,
      provider: "gemini",
      model,
      promptTokens: usage.promptTokenCount ?? 0,
      completionTokens: usage.candidatesTokenCount ?? 0,
      totalTokens: usage.totalTokenCount ?? 0,
      latencyMs: Date.now() - start,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAI(
  req: AiCompletionRequest,
  model: string,
  apiKey: string
): Promise<AiCompletionResult> {
  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs ?? 25000);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        max_tokens: req.maxTokens ?? 1200,
        temperature: 0.5,
        messages: [
          { role: "system", content: req.systemPrompt },
          { role: "user", content: req.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || "";
    const usage = data?.usage || {};

    return {
      text,
      provider: "openai",
      model,
      promptTokens: usage.prompt_tokens ?? 0,
      completionTokens: usage.completion_tokens ?? 0,
      totalTokens: usage.total_tokens ?? 0,
      latencyMs: Date.now() - start,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runAiCompletion(req: AiCompletionRequest): Promise<AiCompletionResult> {
  const config = await getActiveAiConfig();
  const primary = req.provider || config.defaultProvider;

  const tryProvider = async (provider: AiProviderName): Promise<AiCompletionResult> => {
    if (provider === "gemini") {
      const key = process.env.GEMINI_API_KEY;
      if (!key) throw new AiProviderUnconfiguredError("gemini");
      return callGemini(req, req.model || config.geminiModel, key);
    }
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new AiProviderUnconfiguredError("openai");
    return callOpenAI(req, req.model || config.openaiModel, key);
  };

  try {
    return await tryProvider(primary);
  } catch (err) {
    // Fallback to secondary provider if configured and primary failed due to transient error
    const fallback: AiProviderName = primary === "gemini" ? "openai" : "gemini";
    const fallbackKey = fallback === "gemini" ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY;
    if (fallbackKey && !(err instanceof AiProviderUnconfiguredError)) {
      return tryProvider(fallback);
    }
    throw err;
  }
}
