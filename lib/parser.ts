export interface ParsedBlock {
  title: string;
  body: string;
  minutes: number;
  section: "intro" | "core" | "closing";
}

/** Normalize bullets, spacing, headings - no AI */
export function cleanFormatting(text: string): string {
  return (
    text
      // Normalize various bullet chars to -
      .replace(/^[\*•◦▸▶▷○●►→\-–—]+\s*/gm, "- ")
      // Normalize headings: strip markdown # symbols, keep text
      .replace(/^#{1,6}\s+/gm, "")
      // Collapse 3+ blank lines to 2
      .replace(/\n{3,}/g, "\n\n")
      // Trim trailing spaces per line
      .replace(/[ \t]+$/gm, "")
      // Normalize tabs to spaces
      .replace(/\t/g, "  ")
      .trim()
  );
}

/** Remove exact duplicate lines within a text block */
export function removeExactDuplicateLines(text: string): string {
  const lines = text.split("\n");
  const seen = new Set<string>();
  return lines
    .filter((line) => {
      const trimmed = line.trim();
      if (trimmed === "") return true; // keep blank separators
      if (seen.has(trimmed)) return false;
      seen.add(trimmed);
      return true;
    })
    .join("\n");
}

/** Remove exact duplicate blocks */
export function removeExactDuplicateBlocks(blocks: ParsedBlock[]): ParsedBlock[] {
  const seen = new Set<string>();
  return blocks.filter((b) => {
    const key = `${b.title.trim()}|||${b.body.trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Guess section from title/body text */
function guessSection(text: string, index: number, total: number): "intro" | "core" | "closing" {
  const lower = text.toLowerCase();
  if (/intro|welcome|opening|warm.?up|agenda|objective|goal/.test(lower)) return "intro";
  if (/close|closing|wrap|summary|recap|reflection|debrief|end|conclusion|homework|assignment/.test(lower))
    return "closing";
  // Positional fallback
  if (index === 0) return "intro";
  if (index >= total - 1 && total > 1) return "closing";
  return "core";
}

/** Extract a title from the first line of a chunk */
function extractTitle(chunk: string): { title: string; body: string } {
  const lines = chunk.split("\n").filter((l) => l.trim());
  if (lines.length === 0) return { title: "Block", body: "" };
  const firstLine = lines[0].replace(/^-\s*/, "").trim();
  const rest = lines.slice(1).join("\n").trim();
  // If first line is short enough to be a title (<=80 chars), use it
  if (firstLine.length <= 80) {
    return { title: firstLine, body: rest };
  }
  // Otherwise auto-title
  return { title: firstLine.slice(0, 60) + "…", body: chunk.trim() };
}

/** Main import function: split by blank lines or bullet-level reset */
export function importToBlocks(rawText: string): ParsedBlock[] {
  const cleaned = cleanFormatting(rawText);
  const deduped = removeExactDuplicateLines(cleaned);

  // Split by double newlines (blank-line separated paragraphs)
  const chunks = deduped
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const total = chunks.length;
  const blocks: ParsedBlock[] = chunks.map((chunk, i) => {
    const { title, body } = extractTitle(chunk);
    const section = guessSection(chunk, i, total);
    return { title, body, minutes: 5, section };
  });

  return removeExactDuplicateBlocks(blocks);
}
