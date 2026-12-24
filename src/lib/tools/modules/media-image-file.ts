import crypto from "crypto";
import sharp from "sharp";
import { z } from "zod";
import { runAiCompletion } from "@/lib/ai/provider";
import type { ToolDefinition } from "../types";

export const imageProcessorTool: ToolDefinition<
  {
    base64Data: string;
    fileName?: string;
    action: "inspect" | "compress" | "convert" | "resize";
    targetFormat?: "webp" | "jpeg" | "png" | "avif";
    quality?: number;
    width?: number;
    height?: number;
  },
  {
    format: string;
    width: number;
    height: number;
    originalBytes: number;
    outputBytes: number;
    savingsPercent: number;
    hasAlpha: boolean;
    colorSpace: string;
    outputDataUrl?: string;
  }
> = {
  id: "image-processor",
  name: "Image Compressor, Converter & Inspector",
  description: "Inspect image metadata or compress, resize, and convert images (WebP, JPEG, PNG, AVIF) server-side via Sharp.",
  category: "IMAGE",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 1,
  processingMode: "SERVER",
  maxFileSizeMb: 15,
  inputSchema: z.object({
    base64Data: z.string().min(16, "Image data is required"),
    fileName: z.string().optional(),
    action: z.enum(["inspect", "compress", "convert", "resize"]).default("compress"),
    targetFormat: z.enum(["webp", "jpeg", "png", "avif"]).optional().default("webp"),
    quality: z.number().int().min(10).max(100).optional().default(80),
    width: z.number().int().min(16).max(8000).optional(),
    height: z.number().int().min(16).max(8000).optional(),
  }),
  outputSchema: z.object({
    format: z.string(),
    width: z.number(),
    height: z.number(),
    originalBytes: z.number(),
    outputBytes: z.number(),
    savingsPercent: z.number(),
    hasAlpha: z.boolean(),
    colorSpace: z.string(),
    outputDataUrl: z.string().optional(),
  }),
  async execute(input) {
    const cleanBase64 = input.base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    const buffer = Buffer.from(cleanBase64, "base64");
    const originalBytes = buffer.byteLength;

    if (originalBytes > 15 * 1024 * 1024) {
      throw new Error("Image exceeds 15 MB limit.");
    }

    const image = sharp(buffer);
    const meta = await image.metadata();

    if (input.action === "inspect") {
      return {
        format: meta.format || "unknown",
        width: meta.width ?? 0,
        height: meta.height ?? 0,
        originalBytes,
        outputBytes: originalBytes,
        savingsPercent: 0,
        hasAlpha: Boolean(meta.hasAlpha),
        colorSpace: meta.space || "unknown",
      };
    }

    let pipeline = sharp(buffer);
    if (input.action === "resize" || input.width || input.height) {
      pipeline = pipeline.resize({
        width: input.width,
        height: input.height,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const fmt = input.targetFormat ?? "webp";
    const quality = input.quality ?? 80;
    if (fmt === "webp") pipeline = pipeline.webp({ quality });
    else if (fmt === "jpeg") pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    else if (fmt === "png") pipeline = pipeline.png({ compressionLevel: 9 });
    else if (fmt === "avif") pipeline = pipeline.avif({ quality });

    const outBuffer = await pipeline.toBuffer();
    const outMeta = await sharp(outBuffer).metadata();
    const savingsPercent =
      originalBytes > 0 ? Number((((originalBytes - outBuffer.byteLength) / originalBytes) * 100).toFixed(1)) : 0;

    return {
      format: fmt,
      width: outMeta.width ?? meta.width ?? 0,
      height: outMeta.height ?? meta.height ?? 0,
      originalBytes,
      outputBytes: outBuffer.byteLength,
      savingsPercent,
      hasAlpha: Boolean(outMeta.hasAlpha),
      colorSpace: outMeta.space || meta.space || "srgb",
      outputDataUrl: `data:image/${fmt};base64,${outBuffer.toString("base64")}`,
    };
  },
};

export const fileInspectorTool: ToolDefinition<
  { base64Data: string; fileName: string; declaredMime?: string },
  {
    fileName: string;
    sizeBytes: number;
    sha256: string;
    detectedType: string;
    magicHex: string;
    mimeMatch: boolean;
    isTextBased: boolean;
    lineCount?: number;
  }
> = {
  id: "file-inspector",
  name: "File & Document Magic-Byte Inspector",
  description: "Verify true file signatures (magic bytes), compute SHA-256 checksums, and detect MIME spoofing.",
  category: "FILE",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "SERVER",
  maxFileSizeMb: 20,
  inputSchema: z.object({
    base64Data: z.string().min(4, "File data is required"),
    fileName: z.string().min(1),
    declaredMime: z.string().optional(),
  }),
  outputSchema: z.object({
    fileName: z.string(),
    sizeBytes: z.number(),
    sha256: z.string(),
    detectedType: z.string(),
    magicHex: z.string(),
    mimeMatch: z.boolean(),
    isTextBased: z.boolean(),
    lineCount: z.number().optional(),
  }),
  async execute(input) {
    const cleanBase64 = input.base64Data.replace(/^data:[^;]+;base64,/, "");
    const buf = Buffer.from(cleanBase64, "base64");
    const magicHex = buf.subarray(0, 12).toString("hex").toUpperCase();
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

    let detectedType = "application/octet-stream (Unknown binary)";
    let isTextBased = false;

    if (magicHex.startsWith("25504446")) detectedType = "application/pdf (PDF Document)";
    else if (magicHex.startsWith("89504E470D0A1A0A")) detectedType = "image/png (PNG Image)";
    else if (magicHex.startsWith("FFD8FF")) detectedType = "image/jpeg (JPEG Image)";
    else if (magicHex.startsWith("52494646") && buf.subarray(8, 12).toString("ascii") === "WEBP")
      detectedType = "image/webp (WebP Image)";
    else if (magicHex.startsWith("504B0304")) detectedType = "application/zip (ZIP / DOCX / XLSX Archive)";
    else if (magicHex.startsWith("1A45DFA3")) detectedType = "video/webm (WebM / Matroska)";
    else if (buf.subarray(4, 8).toString("ascii") === "ftyp") detectedType = "video/mp4 (ISO Base Media / MP4 / MOV)";
    else {
      // Heuristic check for UTF-8 text
      const sample = buf.subarray(0, Math.min(buf.length, 4096));
      const nonPrintable = sample.filter((b) => b < 9 || (b > 13 && b < 32)).length;
      if (nonPrintable === 0) {
        isTextBased = true;
        detectedType = "text/plain (UTF-8 / ASCII Text)";
      }
    }

    const mimePrefix = detectedType.split(" ")[0];
    const mimeMatch = !input.declaredMime || input.declaredMime === mimePrefix || (isTextBased && input.declaredMime.startsWith("text/"));

    return {
      fileName: input.fileName,
      sizeBytes: buf.byteLength,
      sha256,
      detectedType,
      magicHex,
      mimeMatch,
      isTextBased,
      lineCount: isTextBased ? buf.toString("utf8").split("\n").length : undefined,
    };
  },
};

export const videoInspectorTool: ToolDefinition<
  {
    fileName: string;
    sizeBytes: number;
    durationSeconds: number;
    width: number;
    height: number;
    mimeType?: string;
    estimatedFps?: number;
  },
  {
    resolutionLabel: string;
    aspectRatio: string;
    estimatedBitrateMbps: number;
    tiktokHdReady: boolean;
    recommendations: string[];
  }
> = {
  id: "video-inspector",
  name: "Video Quality & Bitrate Analyzer",
  description: "Inspect video resolution, aspect ratio, bitrate, and platform upload readiness (4K/1080p/HDR/TikTok HD).",
  category: "MEDIA",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "HYBRID",
  maxFileSizeMb: 500,
  inputSchema: z.object({
    fileName: z.string().min(1),
    sizeBytes: z.number().positive(),
    durationSeconds: z.number().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    mimeType: z.string().optional(),
    estimatedFps: z.number().positive().optional(),
  }),
  outputSchema: z.object({
    resolutionLabel: z.string(),
    aspectRatio: z.string(),
    estimatedBitrateMbps: z.number(),
    tiktokHdReady: z.boolean(),
    recommendations: z.array(z.string()),
  }),
  async execute(input) {
    const minDim = Math.min(input.width, input.height);
    const maxDim = Math.max(input.width, input.height);
    let resolutionLabel = `${input.width}x${input.height} (SD)`;
    if (minDim >= 2160 || maxDim >= 3840) resolutionLabel = `${input.width}x${input.height} (4K UHD)`;
    else if (minDim >= 1440 || maxDim >= 2560) resolutionLabel = `${input.width}x${input.height} (2K QHD)`;
    else if (minDim >= 1080 || maxDim >= 1920) resolutionLabel = `${input.width}x${input.height} (1080p Full HD)`;
    else if (minDim >= 720) resolutionLabel = `${input.width}x${input.height} (720p HD)`;

    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const d = gcd(input.width, input.height);
    const aspectRatio = `${input.width / d}:${input.height / d}`;

    const bitrateMbps = Number((((input.sizeBytes * 8) / input.durationSeconds) / 1_000_000).toFixed(2));
    const recommendations: string[] = [];

    if (bitrateMbps < 8) {
      recommendations.push("Bitrate is below 8 Mbps; social platforms may re-compress aggressively. Target 10–25 Mbps.");
    } else if (bitrateMbps > 35) {
      recommendations.push("Bitrate exceeds 35 Mbps; consider compressing to 15–25 Mbps to prevent server-side downscaling.");
    } else {
      recommendations.push("Bitrate is in the optimal 10–30 Mbps window for HD social uploads.");
    }

    if (minDim < 1080) {
      recommendations.push("Resolution is below 1080p; upscale or export at 1080x1920 (vertical) or 1920x1080 (landscape).");
    }
    if (input.estimatedFps && input.estimatedFps < 50) {
      recommendations.push(`Frame rate (${input.estimatedFps} FPS) can be exported at 60 FPS for smoother motion.`);
    }

    return {
      resolutionLabel,
      aspectRatio,
      estimatedBitrateMbps: bitrateMbps,
      tiktokHdReady: minDim >= 1080 && bitrateMbps >= 8 && bitrateMbps <= 35,
      recommendations,
    };
  },
};

export const socialFormatterTool: ToolDefinition<
  { caption: string; hashtags?: string; platform: "tiktok" | "instagram" | "x" | "linkedin" },
  { formatted: string; characterCount: number; maxLimit: number; withinLimit: boolean; hashtagCount: number }
> = {
  id: "social-formatter",
  name: "Social Caption & Hashtag Formatter",
  description: "Format captions with clean spacing, deduplicate hashtags, and validate character limits for TikTok, Instagram, X, and LinkedIn.",
  category: "SOCIAL",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 1,
  inputSchema: z.object({
    caption: z.string().min(1, "Caption is required").max(10_000),
    hashtags: z.string().optional().default(""),
    platform: z.enum(["tiktok", "instagram", "x", "linkedin"]).default("tiktok"),
  }),
  outputSchema: z.object({
    formatted: z.string(),
    characterCount: z.number(),
    maxLimit: z.number(),
    withinLimit: z.boolean(),
    hashtagCount: z.number(),
  }),
  async execute(input) {
    const limits: Record<string, number> = {
      tiktok: 2200,
      instagram: 2200,
      x: 280,
      linkedin: 3000,
    };

    const rawTags = (input.hashtags || "")
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`));
    const uniqueTags = Array.from(new Set(rawTags));

    const cleanCaption = input.caption
      .split("\n")
      .map((l) => l.trimEnd())
      .join("\n")
      .trim();

    const formatted = uniqueTags.length > 0 ? `${cleanCaption}\n\n${uniqueTags.join(" ")}` : cleanCaption;
    const maxLimit = limits[input.platform] ?? 2200;

    return {
      formatted,
      characterCount: formatted.length,
      maxLimit,
      withinLimit: formatted.length <= maxLimit,
      hashtagCount: uniqueTags.length,
    };
  },
};

export const aiStudioTool: ToolDefinition<
  { task: "summarize" | "rewrite" | "translate" | "caption"; text: string; targetLanguage?: string; tone?: string },
  { result: string; provider: string; model: string; totalTokens: number }
> = {
  id: "ai-studio",
  name: "AI Writing, Summarizer & Translator",
  description: "Modular AI assistant for summarizing documents, rewriting copy, translating languages, and generating hooks.",
  category: "AI",
  version: "1.0.0",
  defaultAccessTier: "PRO",
  defaultCreditCost: 2,
  processingMode: "SERVER",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    task: z.enum(["summarize", "rewrite", "translate", "caption"]).default("summarize"),
    text: z.string().min(10, "Provide at least 10 characters").max(20_000),
    targetLanguage: z.string().optional().default("Indonesian"),
    tone: z.string().optional().default("professional"),
  }),
  outputSchema: z.object({
    result: z.string(),
    provider: z.string(),
    model: z.string(),
    totalTokens: z.number(),
  }),
  async execute(input) {
    const prompts: Record<string, string> = {
      summarize: `Summarize the following text clearly with key bullet points in a ${input.tone} tone:`,
      rewrite: `Rewrite and improve the clarity and flow of the following text in a ${input.tone} tone:`,
      translate: `Translate the following text accurately into ${input.targetLanguage} while preserving meaning and tone:`,
      caption: `Create 3 engaging social media captions with relevant hashtags in a ${input.tone} tone based on:`,
    };

    const completion = await runAiCompletion({
      systemPrompt: "You are DEKA POST AI Assistant. Be concise, accurate, and directly useful.",
      userPrompt: `${prompts[input.task]}\n\n${input.text}`,
    });

    return {
      result: completion.text,
      provider: completion.provider,
      model: completion.model,
      totalTokens: completion.totalTokens,
    };
  },
};
