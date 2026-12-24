import { z } from "zod";

export type ToolCategory =
  | "MEDIA"
  | "IMAGE"
  | "FILE"
  | "AI"
  | "SOCIAL"
  | "DEVELOPER"
  | "PRODUCTIVITY";

export type ToolAccessTier = "FREE" | "PRO" | "PREMIUM";

export type ToolProcessingMode = "CLIENT" | "SERVER" | "HYBRID";

export type JobStatus =
  | "IDLE"
  | "UPLOADING"
  | "VALIDATING"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

export interface ToolCategoryMeta {
  id: ToolCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export const TOOL_CATEGORIES: Record<ToolCategory, ToolCategoryMeta> = {
  MEDIA: {
    id: "MEDIA",
    label: "Media & Video",
    shortLabel: "Media",
    description: "Video metadata inspection, bitrate, FPS, and HDR readiness diagnostics.",
  },
  IMAGE: {
    id: "IMAGE",
    label: "Image Processing",
    shortLabel: "Image",
    description: "Lossless/lossy compression, format conversion, resizing, and EXIF inspection.",
  },
  FILE: {
    id: "FILE",
    label: "File & Document",
    shortLabel: "Files",
    description: "Magic-byte inspection, checksums, MIME verification, and document analysis.",
  },
  AI: {
    id: "AI",
    label: "AI Studio",
    shortLabel: "AI",
    description: "Modular AI writing assistant, summarization, and multi-language translation.",
  },
  SOCIAL: {
    id: "SOCIAL",
    label: "Content & Social",
    shortLabel: "Social",
    description: "Caption formatting, hashtag organization, and platform character limit checks.",
  },
  DEVELOPER: {
    id: "DEVELOPER",
    label: "Developer Utilities",
    shortLabel: "Dev",
    description: "JSON formatting, Base64/URL codecs, UUID/Hash generation, Regex, and Text Diff.",
  },
  PRODUCTIVITY: {
    id: "PRODUCTIVITY",
    label: "Productivity & Utilities",
    shortLabel: "Utils",
    description: "QR code generation, secure passwords, word/reading analytics, and unit math.",
  },
};

export interface ToolExecutionContext {
  userId?: string | null;
  jobId: string;
}

export interface ToolDefinition<TInput = Record<string, unknown>, TOutput = Record<string, unknown>> {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  version: string;
  defaultAccessTier: ToolAccessTier;
  defaultCreditCost: number;
  processingMode: ToolProcessingMode;
  maxFileSizeMb: number;
  inputSchema: z.ZodType<TInput>;
  outputSchema: z.ZodType<TOutput>;
  execute: (input: TInput, ctx: ToolExecutionContext) => Promise<TOutput>;
}
