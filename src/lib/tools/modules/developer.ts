import crypto from "crypto";
import { z } from "zod";
import type { ToolDefinition } from "../types";

export const jsonFormatterTool: ToolDefinition<
  { input: string; mode: "format" | "minify" | "sort_keys"; indent?: number },
  { valid: boolean; output: string; stats: { keys: number; bytes: number; lines: number }; error?: string }
> = {
  id: "json-formatter",
  name: "JSON Formatter & Validator",
  description: "Validate, pretty-print, minify, or recursively sort JSON keys with structural diagnostics.",
  category: "DEVELOPER",
  version: "1.1.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 5,
  inputSchema: z.object({
    input: z.string().min(1, "JSON input is required").max(500_000),
    mode: z.enum(["format", "minify", "sort_keys"]).default("format"),
    indent: z.number().int().min(2).max(8).optional().default(2),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    output: z.string(),
    stats: z.object({ keys: z.number(), bytes: z.number(), lines: z.number() }),
    error: z.string().optional(),
  }),
  async execute(input) {
    const sortRecursive = (val: unknown): unknown => {
      if (Array.isArray(val)) return val.map(sortRecursive);
      if (val && typeof val === "object") {
        const sorted: Record<string, unknown> = {};
        for (const k of Object.keys(val as Record<string, unknown>).sort()) {
          sorted[k] = sortRecursive((val as Record<string, unknown>)[k]);
        }
        return sorted;
      }
      return val;
    };

    const countKeys = (val: unknown): number => {
      if (Array.isArray(val)) return val.reduce((acc, item) => acc + countKeys(item), 0);
      if (val && typeof val === "object") {
        const entries = Object.entries(val as Record<string, unknown>);
        return entries.length + entries.reduce((acc, [, v]) => acc + countKeys(v), 0);
      }
      return 0;
    };

    try {
      const parsed = JSON.parse(input.input);
      const target = input.mode === "sort_keys" ? sortRecursive(parsed) : parsed;
      const output =
        input.mode === "minify"
          ? JSON.stringify(target)
          : JSON.stringify(target, null, input.indent ?? 2);
      return {
        valid: true,
        output,
        stats: {
          keys: countKeys(parsed),
          bytes: Buffer.byteLength(output, "utf8"),
          lines: output.split("\n").length,
        },
      };
    } catch (err) {
      return {
        valid: false,
        output: "",
        stats: { keys: 0, bytes: 0, lines: 0 },
        error: err instanceof Error ? err.message : "Invalid JSON syntax",
      };
    }
  },
};

export const base64CodecTool: ToolDefinition<
  { input: string; mode: "encode" | "decode"; urlSafe?: boolean },
  { output: string; inputBytes: number; outputBytes: number }
> = {
  id: "base64-codec",
  name: "Base64 Encoder / Decoder",
  description: "UTF-8 safe Base64 and URL-safe Base64 encoding and decoding.",
  category: "DEVELOPER",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 5,
  inputSchema: z.object({
    input: z.string().min(1, "Input text is required").max(500_000),
    mode: z.enum(["encode", "decode"]).default("encode"),
    urlSafe: z.boolean().optional().default(false),
  }),
  outputSchema: z.object({
    output: z.string(),
    inputBytes: z.number(),
    outputBytes: z.number(),
  }),
  async execute(input) {
    let output = "";
    if (input.mode === "encode") {
      output = Buffer.from(input.input, "utf8").toString(input.urlSafe ? "base64url" : "base64");
    } else {
      const normalized = input.urlSafe
        ? input.input.replace(/-/g, "+").replace(/_/g, "/")
        : input.input.trim();
      output = Buffer.from(normalized, "base64").toString("utf8");
    }
    return {
      output,
      inputBytes: Buffer.byteLength(input.input, "utf8"),
      outputBytes: Buffer.byteLength(output, "utf8"),
    };
  },
};

export const urlCodecTool: ToolDefinition<
  { input: string; mode: "encode" | "decode" | "parse" },
  { output: string; parsed?: { protocol: string; host: string; pathname: string; params: Record<string, string> } }
> = {
  id: "url-codec",
  name: "URL Encoder / Decoder & Parser",
  description: "Encode/decode URL components or parse full URLs into protocol, host, path, and query parameters.",
  category: "DEVELOPER",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    input: z.string().min(1, "Input is required").max(100_000),
    mode: z.enum(["encode", "decode", "parse"]).default("encode"),
  }),
  outputSchema: z.object({
    output: z.string(),
    parsed: z
      .object({
        protocol: z.string(),
        host: z.string(),
        pathname: z.string(),
        params: z.record(z.string(), z.string()),
      })
      .optional(),
  }),
  async execute(input) {
    if (input.mode === "encode") {
      return { output: encodeURIComponent(input.input) };
    }
    if (input.mode === "decode") {
      return { output: decodeURIComponent(input.input) };
    }
    const url = new URL(input.input);
    const params: Record<string, string> = {};
    url.searchParams.forEach((v, k) => {
      params[k] = v;
    });
    return {
      output: JSON.stringify(
        { protocol: url.protocol, host: url.host, pathname: url.pathname, params },
        null,
        2
      ),
      parsed: {
        protocol: url.protocol,
        host: url.host,
        pathname: url.pathname,
        params,
      },
    };
  },
};

export const uuidHashTool: ToolDefinition<
  { mode: "uuid" | "hash"; count?: number; text?: string; algorithm?: "sha256" | "sha512" | "sha1" | "md5" },
  { items: string[]; algorithm: string }
> = {
  id: "uuid-hash-generator",
  name: "UUID & Cryptographic Hash Generator",
  description: "Generate cryptographically random UUID v4 batches or compute SHA-256, SHA-512, SHA-1, and MD5 digests.",
  category: "DEVELOPER",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "SERVER",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    mode: z.enum(["uuid", "hash"]).default("uuid"),
    count: z.number().int().min(1).max(100).optional().default(5),
    text: z.string().max(200_000).optional().default(""),
    algorithm: z.enum(["sha256", "sha512", "sha1", "md5"]).optional().default("sha256"),
  }),
  outputSchema: z.object({
    items: z.array(z.string()),
    algorithm: z.string(),
  }),
  async execute(input) {
    if (input.mode === "uuid") {
      const items = Array.from({ length: input.count ?? 5 }, () => crypto.randomUUID());
      return { items, algorithm: "uuid-v4" };
    }
    const alg = input.algorithm ?? "sha256";
    const digest = crypto.createHash(alg).update(input.text ?? "", "utf8").digest("hex");
    return { items: [digest], algorithm: alg };
  },
};

export const regexTesterTool: ToolDefinition<
  { pattern: string; flags?: string; testText: string },
  { matchCount: number; matches: Array<{ match: string; index: number; groups: string[] }> }
> = {
  id: "regex-tester",
  name: "Regex Pattern Tester",
  description: "Test regular expressions with flags and inspect full match indices and capture groups.",
  category: "DEVELOPER",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    pattern: z.string().min(1, "Pattern is required").max(1000),
    flags: z.string().max(10).optional().default("g"),
    testText: z.string().max(100_000),
  }),
  outputSchema: z.object({
    matchCount: z.number(),
    matches: z.array(
      z.object({
        match: z.string(),
        index: z.number(),
        groups: z.array(z.string()),
      })
    ),
  }),
  async execute(input) {
    const safeFlags = input.flags?.includes("g") ? input.flags : `${input.flags ?? ""}g`;
    const regex = new RegExp(input.pattern, safeFlags);
    const matches: Array<{ match: string; index: number; groups: string[] }> = [];
    for (const m of input.testText.matchAll(regex)) {
      matches.push({
        match: m[0],
        index: m.index ?? 0,
        groups: m.slice(1).map((g) => g ?? ""),
      });
      if (matches.length >= 200) break;
    }
    return { matchCount: matches.length, matches };
  },
};

export const textDiffTool: ToolDefinition<
  { original: string; modified: string },
  { added: number; removed: number; unchanged: number; diffLines: Array<{ type: "same" | "add" | "remove"; line: string }> }
> = {
  id: "text-diff",
  name: "Text Diff Analyzer",
  description: "Compare two text blocks line-by-line to inspect additions, deletions, and unchanged lines.",
  category: "DEVELOPER",
  version: "1.0.0",
  defaultAccessTier: "FREE",
  defaultCreditCost: 0,
  processingMode: "CLIENT",
  maxFileSizeMb: 2,
  inputSchema: z.object({
    original: z.string().max(100_000),
    modified: z.string().max(100_000),
  }),
  outputSchema: z.object({
    added: z.number(),
    removed: z.number(),
    unchanged: z.number(),
    diffLines: z.array(z.object({ type: z.enum(["same", "add", "remove"]), line: z.string() })),
  }),
  async execute(input) {
    const a = input.original.split("\n");
    const b = input.modified.split("\n");
    const maxLen = Math.max(a.length, b.length);
    const diffLines: Array<{ type: "same" | "add" | "remove"; line: string }> = [];
    let added = 0;
    let removed = 0;
    let unchanged = 0;

    for (let i = 0; i < maxLen; i++) {
      const lineA = a[i];
      const lineB = b[i];
      if (lineA === lineB && lineA !== undefined) {
        unchanged++;
        diffLines.push({ type: "same", line: lineA });
      } else {
        if (lineA !== undefined) {
          removed++;
          diffLines.push({ type: "remove", line: lineA });
        }
        if (lineB !== undefined) {
          added++;
          diffLines.push({ type: "add", line: lineB });
        }
      }
    }

    return { added, removed, unchanged, diffLines };
  },
};
