import crypto from "crypto";
import { prisma } from "@/lib/db";
import { hasRequiredRole } from "@/lib/auth";
import { deductCreditsAtomic, grantCreditsAtomic } from "@/lib/credits";
import type { ToolDefinition } from "./types";
import {
  jsonFormatterTool,
  base64CodecTool,
  urlCodecTool,
  uuidHashTool,
  regexTesterTool,
  textDiffTool,
} from "./modules/developer";
import {
  qrGeneratorTool,
  passwordGeneratorTool,
  wordCounterTool,
  unitCalculatorTool,
} from "./modules/productivity";
import {
  imageProcessorTool,
  fileInspectorTool,
  videoInspectorTool,
  socialFormatterTool,
  aiStudioTool,
} from "./modules/media-image-file";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TOOL_REGISTRY: Record<string, ToolDefinition<any, any>> = {
  [jsonFormatterTool.id]: jsonFormatterTool,
  [base64CodecTool.id]: base64CodecTool,
  [urlCodecTool.id]: urlCodecTool,
  [uuidHashTool.id]: uuidHashTool,
  [regexTesterTool.id]: regexTesterTool,
  [textDiffTool.id]: textDiffTool,
  [qrGeneratorTool.id]: qrGeneratorTool,
  [passwordGeneratorTool.id]: passwordGeneratorTool,
  [wordCounterTool.id]: wordCounterTool,
  [unitCalculatorTool.id]: unitCalculatorTool,
  [imageProcessorTool.id]: imageProcessorTool,
  [fileInspectorTool.id]: fileInspectorTool,
  [videoInspectorTool.id]: videoInspectorTool,
  [socialFormatterTool.id]: socialFormatterTool,
  [aiStudioTool.id]: aiStudioTool,
};

export function getAllRegisteredTools() {
  return Object.values(TOOL_REGISTRY);
}

export class ToolExecutionError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ToolExecutionError";
    this.statusCode = statusCode;
  }
}

export async function executeToolWithEngine(params: {
  toolId: string;
  rawInput: unknown;
  userId?: string | null;
  userRole?: string | null;
}) {
  const tool = TOOL_REGISTRY[params.toolId];
  if (!tool) {
    throw new ToolExecutionError(`Tool "${params.toolId}" not found.`, 404);
  }

  const dbConfig = await prisma.toolConfig.findUnique({ where: { id: params.toolId } });
  const isActive = dbConfig ? dbConfig.isActive : true;
  if (!isActive) {
    throw new ToolExecutionError(`Tool "${tool.name}" is currently disabled by administrator.`, 403);
  }

  const accessTier = dbConfig?.accessTier ?? tool.defaultAccessTier;
  const creditCost = dbConfig?.creditCost ?? tool.defaultCreditCost;

  if (accessTier !== "FREE") {
    if (!params.userId) {
      throw new ToolExecutionError(`Sign in required to use ${tool.name} (${accessTier} tier).`, 401);
    }
    if (!hasRequiredRole(params.userRole, accessTier)) {
      throw new ToolExecutionError(
        `${tool.name} requires a ${accessTier} membership or higher.`,
        403
      );
    }
  }

  if (creditCost > 0 && !params.userId) {
    throw new ToolExecutionError(`Sign in required for credit-based tool (${creditCost} credits).`, 401);
  }

  // Create job in VALIDATING state
  const job = await prisma.processingJob.create({
    data: {
      userId: params.userId ?? null,
      toolId: tool.id,
      status: "VALIDATING",
      creditsCharged: 0,
      inputSummary: `${tool.name} execution`,
    },
  });

  const parsed = tool.inputSchema.safeParse(params.rawInput);
  if (!parsed.success) {
    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        errorMessage: parsed.error.issues.map((i) => i.message).join("; "),
      },
    });
    throw new ToolExecutionError(
      `Validation error: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
      400
    );
  }

  let creditsCharged = 0;
  if (creditCost > 0 && params.userId) {
    const idempotencyKey = `job-${job.id}-charge-${crypto.randomUUID()}`;
    await deductCreditsAtomic({
      userId: params.userId,
      amount: creditCost,
      referenceId: job.id,
      idempotencyKey,
      description: `Used ${tool.name}`,
    });
    creditsCharged = creditCost;
  }

  await prisma.processingJob.update({
    where: { id: job.id },
    data: { status: "PROCESSING", creditsCharged },
  });

  const start = Date.now();
  try {
    const result = await tool.execute(parsed.data, { userId: params.userId, jobId: job.id });
    const durationMs = Date.now() - start;

    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        durationMs,
        outputSummary: `Completed in ${durationMs}ms`,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return {
      jobId: job.id,
      status: "COMPLETED" as const,
      durationMs,
      creditsCharged,
      output: result,
    };
  } catch (err) {
    const durationMs = Date.now() - start;
    const message = err instanceof Error ? err.message : "Tool execution failed";

    let refunded = false;
    if (creditsCharged > 0 && params.userId) {
      await grantCreditsAtomic({
        userId: params.userId,
        amount: creditsCharged,
        type: "REFUND",
        referenceId: job.id,
        idempotencyKey: `job-${job.id}-refund`,
        description: `Automatic refund for failed ${tool.name} job`,
      });
      refunded = true;
    }

    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        durationMs,
        creditsRefunded: refunded,
        errorMessage: message,
      },
    });

    throw new ToolExecutionError(
      refunded ? `${message} (Credits automatically refunded)` : message,
      500
    );
  }
}
