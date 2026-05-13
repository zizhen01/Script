/**
 * Lightweight subtitle parser for SRT, WebVTT, and ASS/SSA.
 * Normalizes cues into timecoded transcript segments.
 */

export type SubtitleCue = {
  index: number;
  timeStartMs: number;
  timeEndMs: number;
  text: string;
};

function msFromSrtTime(time: string): number {
  const match = time.match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) return 0;
  const [, h, m, s, ms] = match;
  return (
    parseInt(h, 10) * 3600000 +
    parseInt(m, 10) * 60000 +
    parseInt(s, 10) * 1000 +
    parseInt(ms, 10)
  );
}

function msFromVttTime(time: string): number {
  const match = time.match(/^(\d{2}):(\d{2}):(\d{2}\.\d{3})$/);
  if (!match) {
    const short = time.match(/^(\d{2}):(\d{2}\.\d{3})$/);
    if (!short) return 0;
    const [, m, s] = short;
    return parseInt(m, 10) * 60000 + parseFloat(s) * 1000;
  }
  const [, h, m, s] = match;
  return parseInt(h, 10) * 3600000 + parseInt(m, 10) * 60000 + parseFloat(s) * 1000;
}

function stripAssTags(text: string): string {
  return text
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\[Nn]/g, "\n")
    .replace(/\\h/g, " ")
    .trim();
}

function cleanText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

export function parseSrt(source: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const blocks = source.trim().split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim());
    const timingLine = lines.find((line) => line.includes(" --> "));
    if (!timingLine) continue;

    const index = parseInt(lines[0], 10);
    const [startRaw, endRaw] = timingLine.split(" --> ");
    const textLines = lines.slice(lines.indexOf(timingLine) + 1);
    const text = cleanText(textLines.join("\n"));
    if (!text) continue;

    cues.push({
      index: Number.isFinite(index) ? index : cues.length + 1,
      timeStartMs: msFromSrtTime(startRaw.trim()),
      timeEndMs: msFromSrtTime(endRaw.trim().split(/\s/)[0]),
      text
    });
  }

  return cues;
}

export function parseVtt(source: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = source.trim().split("\n");
  if (lines[0]?.startsWith("WEBVTT")) {
    lines.shift();
  }

  let index = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.includes(" --> ")) continue;

    index++;
    const [startRaw, endRaw] = line.split(" --> ");
    const textLines: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      const t = lines[j].trim();
      if (t === "") break;
      textLines.push(t);
    }

    const text = cleanText(textLines.join("\n"));
    if (!text) continue;

    cues.push({
      index,
      timeStartMs: msFromVttTime(startRaw.trim()),
      timeEndMs: msFromVttTime(endRaw.trim().split(/\s/)[0]),
      text
    });
  }

  return cues;
}

export function parseAss(source: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const lines = source.split("\n");
  let inEvents = false;
  let formatFields: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("[Events]")) {
      inEvents = true;
      continue;
    }
    if (line.startsWith("[") && inEvents) {
      inEvents = false;
      continue;
    }
    if (!inEvents) continue;

    if (line.startsWith("Format:")) {
      formatFields = line
        .slice(7)
        .split(",")
        .map((f) => f.trim().toLowerCase());
      continue;
    }

    if (!line.startsWith("Dialogue:")) continue;

    const values = line.slice(9).split(",");
    const startRaw = values[formatFields.indexOf("start")]?.trim() ?? "";
    const endRaw = values[formatFields.indexOf("end")]?.trim() ?? "";
    const textFieldIndex = formatFields.indexOf("text");
    const textRaw = values.slice(textFieldIndex).join(",");

    const text = cleanText(stripAssTags(textRaw));
    if (!text) continue;

    cues.push({
      index: cues.length + 1,
      timeStartMs: msFromSrtTime(startRaw) || msFromVttTime(startRaw),
      timeEndMs: msFromSrtTime(endRaw) || msFromVttTime(endRaw),
      text
    });
  }

  return cues;
}

export function detectSubtitleFormat(source: string): "srt" | "vtt" | "ass" | null {
  const trimmed = source.trim();
  if (trimmed.startsWith("WEBVTT")) return "vtt";
  if (trimmed.startsWith("[Script Info]") || trimmed.includes("[Events]")) return "ass";
  if (/^\d+\s*\n\d{1,2}:\d{2}:\d{2}/m.test(trimmed)) return "srt";
  return null;
}

export function parseSubtitle(source: string): SubtitleCue[] {
  const format = detectSubtitleFormat(source);
  if (format === "srt") return parseSrt(source);
  if (format === "vtt") return parseVtt(source);
  if (format === "ass") return parseAss(source);

  // Fallback: try SRT first, then VTT
  try {
    const srt = parseSrt(source);
    if (srt.length > 0) return srt;
  } catch {
    // ignore
  }

  try {
    const vtt = parseVtt(source);
    if (vtt.length > 0) return vtt;
  } catch {
    // ignore
  }

  return [];
}
