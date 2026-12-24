"use client";

import React, { useState } from "react";
import {
  Play,
  RotateCcw,
  Download,
  Copy,
  Check,
  Bookmark,
  Upload,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Clock,
  Cpu,
} from "lucide-react";

export interface ToolMeta {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  accessTier: string;
  creditCost: number;
  isActive: boolean;
  processingMode: string;
  maxFileSizeMb: number;
  isSaved?: boolean;
}

type Lifecycle = "IDLE" | "VALIDATING" | "PROCESSING" | "COMPLETED" | "FAILED";

export function ToolWorkspace({ tool }: { tool: ToolMeta }) {
  const [lifecycle, setLifecycle] = useState<Lifecycle>("IDLE");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(Boolean(tool.isSaved));

  // Shared flexible form state
  const [textInput, setTextInput] = useState("");
  const [secondText, setSecondText] = useState("");
  const [mode, setMode] = useState<string>("");
  const [extraA, setExtraA] = useState<string>("");
  const [extraB, setExtraB] = useState<string>("");
  const [numA, setNumA] = useState<number>(80);
  const [fileBase64, setFileBase64] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [fileMime, setFileMime] = useState<string>("");
  const [videoMeta, setVideoMeta] = useState<{
    sizeBytes: number;
    durationSeconds: number;
    width: number;
    height: number;
  } | null>(null);

  const toggleSave = async () => {
    const res = await fetch(`/api/tools/${tool.id}/save`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setSaved(Boolean(data.saved));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setFileMime(file.type);
    setError(null);

    if (tool.id === "video-inspector") {
      const url = URL.createObjectURL(file);
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.onloadedmetadata = () => {
        setVideoMeta({
          sizeBytes: file.size,
          durationSeconds: Math.max(0.1, vid.duration || 1),
          width: vid.videoWidth || 1920,
          height: vid.videoHeight || 1080,
        });
        URL.revokeObjectURL(url);
      };
      vid.onerror = () => {
        setError("Could not read video metadata in browser. Ensure MP4/WebM/MOV format.");
        URL.revokeObjectURL(url);
      };
      vid.src = url;
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFileBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const buildPayload = (): Record<string, unknown> => {
    switch (tool.id) {
      case "json-formatter":
        return { input: textInput, mode: mode || "format", indent: 2 };
      case "base64-codec":
        return { input: textInput, mode: mode || "encode", urlSafe: extraA === "urlSafe" };
      case "url-codec":
        return { input: textInput, mode: mode || "encode" };
      case "uuid-hash-generator":
        return {
          mode: mode || "uuid",
          count: Math.min(100, Math.max(1, numA || 5)),
          text: textInput,
          algorithm: extraA || "sha256",
        };
      case "regex-tester":
        return { pattern: extraA, flags: extraB || "g", testText: textInput };
      case "text-diff":
        return { original: textInput, modified: secondText };
      case "qr-generator":
        return {
          content: textInput,
          size: Math.min(1024, Math.max(128, numA || 320)),
          errorCorrectionLevel: (extraA as "L" | "M" | "Q" | "H") || "M",
        };
      case "password-generator":
        return { length: Math.min(128, Math.max(8, numA || 16)), count: 4 };
      case "word-counter":
        return { text: textInput };
      case "unit-calculator":
        return {
          mode: mode || "data_size",
          value: Number(textInput) || 0,
          fromUnit: extraA || "MB",
          toUnit: extraB || "GB",
          secondValue: numA || 100,
        };
      case "image-processor":
        return {
          base64Data: fileBase64,
          fileName,
          action: mode || "compress",
          targetFormat: extraA || "webp",
          quality: Math.min(100, Math.max(10, numA || 80)),
          width: extraB ? Number(extraB) : undefined,
        };
      case "file-inspector":
        return { base64Data: fileBase64, fileName, declaredMime: fileMime || undefined };
      case "video-inspector":
        return {
          fileName: fileName || "sample.mp4",
          sizeBytes: videoMeta?.sizeBytes ?? 15_000_000,
          durationSeconds: videoMeta?.durationSeconds ?? 10,
          width: videoMeta?.width ?? 1920,
          height: videoMeta?.height ?? 1080,
          mimeType: fileMime || "video/mp4",
        };
      case "social-formatter":
        return {
          caption: textInput,
          hashtags: secondText,
          platform: mode || "tiktok",
        };
      case "ai-studio":
        return {
          task: mode || "summarize",
          text: textInput,
          targetLanguage: extraA || "Indonesian",
          tone: extraB || "professional",
        };
      default:
        return { input: textInput };
    }
  };

  const runTool = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setResult(null);
    setLifecycle("VALIDATING");

    try {
      const payload = buildPayload();
      setLifecycle("PROCESSING");

      const res = await fetch(`/api/tools/${tool.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setLifecycle("FAILED");
        setError(data.error || "Execution failed.");
        return;
      }

      setDurationMs(data.durationMs ?? null);
      setResult(data.output ?? data);
      setLifecycle("COMPLETED");
    } catch (err) {
      setLifecycle("FAILED");
      setError(err instanceof Error ? err.message : "Network error.");
    }
  };

  const copyOutput = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const resetAll = () => {
    setLifecycle("IDLE");
    setError(null);
    setResult(null);
    setDurationMs(null);
  };

  const renderInputs = () => {
    if (tool.id === "image-processor" || tool.id === "file-inspector" || tool.id === "video-inspector") {
      return (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="tool-file-input"
              className="block text-sm font-medium mb-1.5"
            >
              Select File {tool.id === "image-processor" ? "(PNG, JPEG, WebP, AVIF)" : tool.id === "video-inspector" ? "(MP4, MOV, WebM)" : "(Any file up to 20 MB)"}
            </label>
            <label
              htmlFor="tool-file-input"
              className="flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer transition-colors hover:border-blue-500"
              style={{ borderColor: "var(--dp-border-strong)", backgroundColor: "var(--dp-surface-2)" }}
            >
              <Upload className="w-6 h-6 text-blue-500" aria-hidden="true" />
              <span className="text-sm font-medium">
                {fileName ? `Selected: ${fileName}` : "Click to choose file from device"}
              </span>
              <span className="text-xs" style={{ color: "var(--dp-text-muted)" }}>
                Max {tool.maxFileSizeMb} MB · Validated server-side
              </span>
              <input
                id="tool-file-input"
                type="file"
                className="sr-only"
                accept={
                  tool.id === "image-processor"
                    ? "image/*"
                    : tool.id === "video-inspector"
                    ? "video/*"
                    : undefined
                }
                onChange={handleFileChange}
              />
            </label>
          </div>

          {tool.id === "image-processor" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="img-action" className="block text-xs font-medium mb-1">Action</label>
                <select
                  id="img-action"
                  className="dp-input w-full px-3"
                  value={mode || "compress"}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="compress">Compress</option>
                  <option value="convert">Convert Format</option>
                  <option value="resize">Resize & Optimize</option>
                  <option value="inspect">Inspect Metadata Only</option>
                </select>
              </div>
              <div>
                <label htmlFor="img-format" className="block text-xs font-medium mb-1">Target Format</label>
                <select
                  id="img-format"
                  className="dp-input w-full px-3"
                  value={extraA || "webp"}
                  onChange={(e) => setExtraA(e.target.value)}
                >
                  <option value="webp">WebP</option>
                  <option value="jpeg">JPEG</option>
                  <option value="png">PNG</option>
                  <option value="avif">AVIF</option>
                </select>
              </div>
              <div>
                <label htmlFor="img-quality" className="block text-xs font-medium mb-1">Quality (10–100)</label>
                <input
                  id="img-quality"
                  type="number"
                  min={10}
                  max={100}
                  className="dp-input w-full px-3"
                  value={numA}
                  onChange={(e) => setNumA(Number(e.target.value))}
                />
              </div>
            </div>
          )}

          {tool.id === "video-inspector" && videoMeta && (
            <div className="dp-card-subtle p-3 text-xs grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span style={{ color: "var(--dp-text-muted)" }}>Resolution:</span>{" "}
                <strong>{videoMeta.width}×{videoMeta.height}</strong>
              </div>
              <div>
                <span style={{ color: "var(--dp-text-muted)" }}>Duration:</span>{" "}
                <strong>{videoMeta.durationSeconds.toFixed(1)}s</strong>
              </div>
              <div>
                <span style={{ color: "var(--dp-text-muted)" }}>Size:</span>{" "}
                <strong>{(videoMeta.sizeBytes / (1024 * 1024)).toFixed(2)} MB</strong>
              </div>
              <div>
                <span style={{ color: "var(--dp-text-muted)" }}>Type:</span>{" "}
                <strong>{fileMime || "video"}</strong>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Mode / Option Controls */}
        {(tool.id === "json-formatter" ||
          tool.id === "base64-codec" ||
          tool.id === "url-codec" ||
          tool.id === "uuid-hash-generator" ||
          tool.id === "unit-calculator" ||
          tool.id === "social-formatter" ||
          tool.id === "ai-studio") && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="tool-mode" className="block text-xs font-medium mb-1">
                Operation Mode
              </label>
              <select
                id="tool-mode"
                className="dp-input w-full px-3"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                {tool.id === "json-formatter" && (
                  <>
                    <option value="format">Pretty Format</option>
                    <option value="minify">Minify</option>
                    <option value="sort_keys">Sort Keys</option>
                  </>
                )}
                {(tool.id === "base64-codec" || tool.id === "url-codec") && (
                  <>
                    <option value="encode">Encode</option>
                    <option value="decode">Decode</option>
                    {tool.id === "url-codec" && <option value="parse">Parse URL</option>}
                  </>
                )}
                {tool.id === "uuid-hash-generator" && (
                  <>
                    <option value="uuid">Generate UUID v4</option>
                    <option value="hash">Compute Hash</option>
                  </>
                )}
                {tool.id === "unit-calculator" && (
                  <>
                    <option value="data_size">Data Size Converter</option>
                    <option value="percentage">Percentage Ratio</option>
                  </>
                )}
                {tool.id === "social-formatter" && (
                  <>
                    <option value="tiktok">TikTok (2,200 chars)</option>
                    <option value="instagram">Instagram (2,200 chars)</option>
                    <option value="x">X / Twitter (280 chars)</option>
                    <option value="linkedin">LinkedIn (3,000 chars)</option>
                  </>
                )}
                {tool.id === "ai-studio" && (
                  <>
                    <option value="summarize">Summarize</option>
                    <option value="rewrite">Rewrite & Polish</option>
                    <option value="translate">Translate</option>
                    <option value="caption">Generate Captions</option>
                  </>
                )}
              </select>
            </div>

            {tool.id === "uuid-hash-generator" && (mode === "hash") && (
              <div>
                <label htmlFor="hash-alg" className="block text-xs font-medium mb-1">Algorithm</label>
                <select
                  id="hash-alg"
                  className="dp-input w-full px-3"
                  value={extraA || "sha256"}
                  onChange={(e) => setExtraA(e.target.value)}
                >
                  <option value="sha256">SHA-256</option>
                  <option value="sha512">SHA-512</option>
                  <option value="sha1">SHA-1</option>
                  <option value="md5">MD5</option>
                </select>
              </div>
            )}

            {tool.id === "ai-studio" && (
              <div>
                <label htmlFor="ai-lang" className="block text-xs font-medium mb-1">Target Language / Tone</label>
                <input
                  id="ai-lang"
                  type="text"
                  className="dp-input w-full px-3"
                  placeholder="Indonesian"
                  value={extraA}
                  onChange={(e) => setExtraA(e.target.value)}
                />
              </div>
            )}
          </div>
        )}

        {tool.id === "regex-tester" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="regex-pattern" className="block text-xs font-medium mb-1">Regex Pattern</label>
              <input
                id="regex-pattern"
                type="text"
                className="dp-input w-full px-3 font-mono text-sm"
                placeholder="e.g. \b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b"
                value={extraA}
                onChange={(e) => setExtraA(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="regex-flags" className="block text-xs font-medium mb-1">Flags</label>
              <input
                id="regex-flags"
                type="text"
                className="dp-input w-full px-3 font-mono text-sm"
                placeholder="gi"
                value={extraB}
                onChange={(e) => setExtraB(e.target.value)}
              />
            </div>
          </div>
        )}

        {tool.id === "password-generator" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pwd-len" className="block text-xs font-medium mb-1">Password Length (8–128)</label>
              <input
                id="pwd-len"
                type="number"
                min={8}
                max={128}
                className="dp-input w-full px-3"
                value={numA}
                onChange={(e) => setNumA(Number(e.target.value))}
              />
            </div>
          </div>
        )}

        {tool.id === "qr-generator" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qr-size" className="block text-xs font-medium mb-1">Size (px)</label>
              <input
                id="qr-size"
                type="number"
                min={128}
                max={1024}
                className="dp-input w-full px-3"
                value={numA || 320}
                onChange={(e) => setNumA(Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="qr-ecl" className="block text-xs font-medium mb-1">Error Correction</label>
              <select
                id="qr-ecl"
                className="dp-input w-full px-3"
                value={extraA || "M"}
                onChange={(e) => setExtraA(e.target.value)}
              >
                <option value="L">L (7%)</option>
                <option value="M">M (15%)</option>
                <option value="Q">Q (25%)</option>
                <option value="H">H (30%)</option>
              </select>
            </div>
          </div>
        )}

        {tool.id !== "password-generator" && (
          <div>
            <label htmlFor="tool-main-input" className="block text-sm font-medium mb-1.5">
              {tool.id === "text-diff" ? "Original Text" : tool.id === "unit-calculator" ? "Value" : "Input"}
            </label>
            <textarea
              id="tool-main-input"
              rows={tool.id === "qr-generator" || tool.id === "unit-calculator" ? 3 : 6}
              className="dp-input w-full p-3 font-mono text-sm resize-y"
              placeholder={
                tool.id === "json-formatter"
                  ? '{"platform": "DEKA POST", "version": 1}'
                  : tool.id === "qr-generator"
                  ? "https://dekapost.com"
                  : "Enter input..."
              }
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
            />
          </div>
        )}

        {(tool.id === "text-diff" || tool.id === "social-formatter") && (
          <div>
            <label htmlFor="tool-second-input" className="block text-sm font-medium mb-1.5">
              {tool.id === "text-diff" ? "Modified Text" : "Hashtags (comma or space separated)"}
            </label>
            <textarea
              id="tool-second-input"
              rows={4}
              className="dp-input w-full p-3 font-mono text-sm resize-y"
              placeholder={tool.id === "social-formatter" ? "dekapost, creator, digitaltools" : "Enter modified text..."}
              value={secondText}
              onChange={(e) => setSecondText(e.target.value)}
            />
          </div>
        )}
      </div>
    );
  };

  const renderOutput = () => {
    if (!result) return null;

    const qrDataUrl = typeof result.dataUrl === "string" ? result.dataUrl : null;
    const imgOutputUrl = typeof result.outputDataUrl === "string" ? result.outputDataUrl : null;
    const formattedJson = JSON.stringify(result, null, 2);

    return (
      <div className="dp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <span>Output Result</span>
            {durationMs !== null && (
              <span className="text-xs font-normal px-2 py-0.5 rounded-md" style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-text-muted)" }}>
                {durationMs} ms
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {(qrDataUrl || imgOutputUrl) && (
              <a
                href={qrDataUrl || imgOutputUrl || "#"}
                download={`${tool.id}-output.${qrDataUrl ? "png" : (result.format as string) || "webp"}`}
                className="dp-btn-secondary px-3 text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download
              </a>
            )}
            <button
              type="button"
              onClick={() => copyOutput(typeof result.output === "string" ? result.output : typeof result.result === "string" ? result.result : formattedJson)}
              className="dp-btn-secondary px-3 text-xs flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {qrDataUrl && (
          <div className="flex justify-center p-4 rounded-xl bg-white border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="Generated QR Code" className="w-56 h-56 object-contain" />
          </div>
        )}

        {imgOutputUrl && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="dp-card-subtle p-2.5">
                <div style={{ color: "var(--dp-text-muted)" }}>Original</div>
                <div className="font-bold">{((result.originalBytes as number) / 1024).toFixed(1)} KB</div>
              </div>
              <div className="dp-card-subtle p-2.5">
                <div style={{ color: "var(--dp-text-muted)" }}>Processed</div>
                <div className="font-bold">{((result.outputBytes as number) / 1024).toFixed(1)} KB</div>
              </div>
              <div className="dp-card-subtle p-2.5">
                <div style={{ color: "var(--dp-text-muted)" }}>Savings</div>
                <div className="font-bold text-emerald-500">{String(result.savingsPercent)}%</div>
              </div>
              <div className="dp-card-subtle p-2.5">
                <div style={{ color: "var(--dp-text-muted)" }}>Dimensions</div>
                <div className="font-bold">{String(result.width)}×{String(result.height)}</div>
              </div>
            </div>
            <div className="flex justify-center p-3 rounded-xl" style={{ backgroundColor: "var(--dp-surface-2)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgOutputUrl} alt="Processed output" className="max-h-72 rounded-lg object-contain" />
            </div>
          </div>
        )}

        {!qrDataUrl && !imgOutputUrl && (
          <pre
            className="p-4 rounded-lg text-xs font-mono overflow-x-auto max-h-96"
            style={{ backgroundColor: "var(--dp-surface-2)" }}
          >
            {typeof result.output === "string"
              ? result.output
              : typeof result.result === "string"
              ? result.result
              : typeof result.formatted === "string"
              ? result.formatted
              : formattedJson}
          </pre>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Tool Header */}
      <div className="dp-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span
              className="px-2 py-0.5 rounded uppercase"
              style={{ backgroundColor: "var(--dp-accent-soft)", color: "var(--dp-accent)" }}
            >
              {tool.category}
            </span>
            <span className="px-2 py-0.5 rounded" style={{ backgroundColor: "var(--dp-surface-2)" }}>
              {tool.accessTier}
            </span>
            <span className="px-2 py-0.5 rounded" style={{ backgroundColor: "var(--dp-surface-2)" }}>
              {tool.creditCost === 0 ? "Free (0 Credits)" : `${tool.creditCost} Credits / run`}
            </span>
            <span className="px-2 py-0.5 rounded flex items-center gap-1" style={{ backgroundColor: "var(--dp-surface-2)", color: "var(--dp-text-muted)" }}>
              <Cpu className="w-3 h-3" aria-hidden="true" />
              {tool.processingMode} · v{tool.version}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{tool.name}</h1>
          <p className="text-sm" style={{ color: "var(--dp-text-muted)" }}>
            {tool.description}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleSave}
          className="dp-btn-secondary px-4 text-sm flex items-center gap-2 self-start sm:self-center shrink-0"
        >
          <Bookmark className={`w-4 h-4 ${saved ? "fill-blue-500 text-blue-500" : ""}`} aria-hidden="true" />
          <span>{saved ? "Saved" : "Save Tool"}</span>
        </button>
      </div>

      {/* Lifecycle Telemetry Bar */}
      <div className="dp-card-subtle px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-medium">
          <span>Engine Status:</span>
          <span
            className="px-2 py-0.5 rounded font-mono font-semibold"
            style={{
              backgroundColor:
                lifecycle === "COMPLETED"
                  ? "rgba(34, 197, 94, 0.14)"
                  : lifecycle === "FAILED"
                  ? "rgba(239, 68, 68, 0.14)"
                  : "var(--dp-accent-soft)",
              color:
                lifecycle === "COMPLETED"
                  ? "var(--dp-success)"
                  : lifecycle === "FAILED"
                  ? "var(--dp-danger)"
                  : "var(--dp-accent)",
            }}
          >
            {lifecycle}
          </span>
        </div>
        <div className="flex items-center gap-4" style={{ color: "var(--dp-text-muted)" }}>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Max file: {tool.maxFileSizeMb} MB
          </span>
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={runTool} className="dp-card p-6 space-y-5">
        {renderInputs()}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg border text-sm flex items-start gap-2.5"
            style={{
              borderColor: "var(--dp-danger)",
              backgroundColor: "rgba(239, 68, 68, 0.08)",
              color: "var(--dp-danger)",
            }}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={lifecycle === "VALIDATING" || lifecycle === "PROCESSING"}
            className="dp-btn-primary px-6 text-sm flex items-center gap-2"
          >
            {lifecycle === "PROCESSING" || lifecycle === "VALIDATING" ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {lifecycle === "PROCESSING" ? "Processing..." : `Run ${tool.name}`}
            </span>
          </button>

          <button
            type="button"
            onClick={resetAll}
            className="dp-btn-secondary px-4 text-sm flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </form>

      {renderOutput()}
    </div>
  );
}
