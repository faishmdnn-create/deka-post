import crypto from "crypto";
import QRCode from "qrcode";
import { z } from "zod";
import type { ToolDefinition } from "../types";

export const qrGeneratorTool: ToolDefinition<
  { content: string; size?: number; errorCorrectionLevel?: "L" | "M" | "Q" | "H" },
  { dataUrl: string; svg: string; byteLength: number }
> = {
  id: "qr-generator",
  name: "QR Code Generator",
  description: "Generate crisp PNG & SVG QR codes for URLs, Wi-Fi, payments, or text with configurable error correction.",
  category: "PRODUCTIVITY",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "SERVER",
  maxFileSizeMb: 1,
  inputSchema: z.object({
    content: z.string().min(1, "Content is required").max(2048),
    size: z.number().int().min(128).max(1024).optional().default(320),
    errorCorrectionLevel: z.enum(["L", "M", "Q", "H"]).optional().default("M"),
  }),
  outputSchema: z.object({
    dataUrl: z.string(),
    svg: z.string(),
    byteLength: z.number(),
  }),
  async execute(input) {
    const opts = {
      width: input.size ?? 320,
      margin: 2,
      errorCorrectionLevel: input.errorCorrectionLevel ?? "M",
      color: { dark: "#0A0F1C", light: "#FFFFFF" },
    };
    const dataUrl = await QRCode.toDataURL(input.content, opts);
    const svg = await QRCode.toString(input.content, { ...opts, type: "svg" });
    return {
      dataUrl,
      svg,
      byteLength: Buffer.byteLength(input.content, "utf8"),
    };
  },
};

export const passwordGeneratorTool: ToolDefinition<
  { length?: number; uppercase?: boolean; lowercase?: boolean; numbers?: boolean; symbols?: boolean; count?: number },
  { passwords: string[]; entropyBits: number; strength: "FAIR" | "STRONG" | "VERY_STRONG" }
> = {
  id: "password-generator",
  name: "Secure Password Generator",
  description: "Generate cryptographically random passwords with Shannon entropy estimation.",
  category: "PRODUCTIVITY",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "SERVER",
  maxFileSizeMb: 1,
  inputSchema: z.object({
    length: z.number().int().min(8).max(128).optional().default(16),
    uppercase: z.boolean().optional().default(true),
    lowercase: z.boolean().optional().default(true),
    numbers: z.boolean().optional().default(true),
    symbols: z.boolean().optional().default(true),
    count: z.number().int().min(1).max(20).optional().default(3),
  }),
  outputSchema: z.object({
    passwords: z.array(z.string()),
    entropyBits: z.number(),
    strength: z.enum(["FAIR", "STRONG", "VERY_STRONG"]),
  }),
  async execute(input) {
    let charset = "";
    if (input.uppercase ?? true) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (input.lowercase ?? true) charset += "abcdefghijklmnopqrstuvwxyz";
    if (input.numbers ?? true) charset += "0123456789";
    if (input.symbols ?? true) charset += "!@#$%^&*()-_=+[]{}";
    if (!charset) charset = "abcdefghijklmnopqrstuvwxyz0123456789";

    const len = input.length ?? 16;
    const count = input.count ?? 3;
    const passwords: string[] = [];

    for (let c = 0; c < count; c++) {
      let pwd = "";
      for (let i = 0; i < len; i++) {
        pwd += charset[crypto.randomInt(0, charset.length)];
      }
      passwords.push(pwd);
    }

    const entropyBits = Math.round(len * Math.log2(charset.length));
    const strength = entropyBits >= 80 ? "VERY_STRONG" : entropyBits >= 55 ? "STRONG" : "FAIR";
    return { passwords, entropyBits, strength };
  },
};

export const wordCounterTool: ToolDefinition<
  { text: string },
  {
    words: number;
    characters: number;
    charactersNoSpaces: number;
    sentences: number;
    paragraphs: number;
    readingTimeMinutes: number;
    topKeywords: Array<{ word: string; count: number }>;
  }
> = {
  id: "word-counter",
  name: "Word, Character & Readability Counter",
  description: "Analyze word count, character limits, sentences, reading time, and top keyword frequency.",
  category: "PRODUCTIVITY",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    text: z.string().min(1, "Text is required").max(200_000),
  }),
  outputSchema: z.object({
    words: z.number(),
    characters: z.number(),
    charactersNoSpaces: z.number(),
    sentences: z.number(),
    paragraphs: z.number(),
    readingTimeMinutes: z.number(),
    topKeywords: z.array(z.object({ word: z.string(), count: z.number() })),
  }),
  async execute(input) {
    const trimmed = input.text.trim();
    const wordList = trimmed ? trimmed.split(/\s+/) : [];
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;

    const freq = new Map<string, number>();
    for (const w of wordList) {
      const clean = w.toLowerCase().replace(/[^a-z0-9\u00C0-\u024F]/g, "");
      if (clean.length >= 3) {
        freq.set(clean, (freq.get(clean) ?? 0) + 1);
      }
    }
    const topKeywords = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([word, count]) => ({ word, count }));

    return {
      words: wordList.length,
      characters: input.text.length,
      charactersNoSpaces: input.text.replace(/\s/g, "").length,
      sentences,
      paragraphs,
      readingTimeMinutes: Math.max(1, Math.ceil(wordList.length / 200)),
      topKeywords,
    };
  },
};

export const unitCalculatorTool: ToolDefinition<
  { mode: "data_size" | "percentage"; value: number; fromUnit?: string; toUnit?: string; secondValue?: number },
  { result: number; formatted: string; formula: string }
> = {
  id: "unit-calculator",
  name: "Unit & Percentage Calculator",
  description: "Convert digital storage units (B, KB, MB, GB, TB) or compute percentage ratios and deltas.",
  category: "PRODUCTIVITY",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 1,
  inputSchema: z.object({
    mode: z.enum(["data_size", "percentage"]).default("data_size"),
    value: z.number(),
    fromUnit: z.string().optional().default("MB"),
    toUnit: z.string().optional().default("GB"),
    secondValue: z.number().optional().default(100),
  }),
  outputSchema: z.object({
    result: z.number(),
    formatted: z.string(),
    formula: z.string(),
  }),
  async execute(input) {
    if (input.mode === "percentage") {
      const base = input.secondValue || 1;
      const pct = (input.value / base) * 100;
      const rounded = Number(pct.toFixed(4));
      return {
        result: rounded,
        formatted: `${rounded}%`,
        formula: `(${input.value} / ${base}) * 100`,
      };
    }

    const units: Record<string, number> = {
      B: 1,
      KB: 1024,
      MB: 1024 ** 2,
      GB: 1024 ** 3,
      TB: 1024 ** 4,
    };
    const from = units[input.fromUnit || "MB"] ?? 1024 ** 2;
    const to = units[input.toUnit || "GB"] ?? 1024 ** 3;
    const result = Number(((input.value * from) / to).toFixed(6));
    return {
      result,
      formatted: `${result} ${input.toUnit || "GB"}`,
      formula: `${input.value} ${input.fromUnit || "MB"} → ${input.toUnit || "GB"}`,
    };
  },
};
