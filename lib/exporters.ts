import type { Block } from "@prisma/client";

export function toMarkdown(lessonTitle: string, blocks: Block[]): string {
  const sections: Record<string, Block[]> = { intro: [], core: [], closing: [] };
  for (const b of blocks) {
    const s = b.section as "intro" | "core" | "closing";
    sections[s].push(b);
  }

  let md = `# ${lessonTitle}\n\n`;
  const labels: Record<string, string> = { intro: "Intro", core: "Core", closing: "Closing" };

  for (const [key, label] of Object.entries(labels)) {
    const sectionBlocks = sections[key];
    if (sectionBlocks.length === 0) continue;
    md += `## ${label}\n\n`;
    for (const b of sectionBlocks) {
      md += `### ${b.title} (${b.minutes} min)\n\n`;
      if (b.body) md += `${b.body}\n\n`;
    }
  }
  return md.trim();
}

export function toJSON(lessonTitle: string, blocks: Block[]): string {
  return JSON.stringify(
    {
      title: lessonTitle,
      exportedAt: new Date().toISOString(),
      blocks: blocks.map((b) => ({
        id: b.id,
        section: b.section,
        order: b.order,
        title: b.title,
        body: b.body,
        minutes: b.minutes,
      })),
    },
    null,
    2
  );
}

export function toPrintHTML(lessonTitle: string, blocks: Block[]): string {
  const sections: Record<string, Block[]> = { intro: [], core: [], closing: [] };
  for (const b of blocks) {
    const s = b.section as string;
    if (!sections[s]) sections[s] = [];
    sections[s].push(b);
  }

  const totalMinutes = blocks.reduce((sum, b) => sum + b.minutes, 0);

  const sectionHTML = (key: string, label: string) => {
    const sBlocks = sections[key] || [];
    if (sBlocks.length === 0) return "";
    const rows = sBlocks
      .map(
        (b) => `
      <div class="block">
        <div class="block-header">
          <span class="block-title">${escapeHtml(b.title)}</span>
          <span class="block-mins">${b.minutes} min</span>
        </div>
        ${b.body ? `<div class="block-body">${escapeHtml(b.body).replace(/\n/g, "<br>")}</div>` : ""}
      </div>`
      )
      .join("");
    return `<section><h2>${label}</h2>${rows}</section>`;
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(lessonTitle)}</title>
<style>
  body { font-family: Georgia, serif; max-width: 720px; margin: 40px auto; color: #111; line-height: 1.6; }
  h1 { font-size: 1.8rem; border-bottom: 2px solid #111; padding-bottom: 8px; }
  h2 { font-size: 1.2rem; text-transform: uppercase; letter-spacing: .1em; margin-top: 2rem; color: #333; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
  .block { margin: 1rem 0; padding: .75rem; border: 1px solid #ddd; border-radius: 4px; page-break-inside: avoid; }
  .block-header { display: flex; justify-content: space-between; font-weight: bold; }
  .block-mins { color: #555; font-weight: normal; font-size: .9rem; white-space: nowrap; }
  .block-body { margin-top: .5rem; font-size: .95rem; color: #333; }
  .meta { color: #666; font-size: .9rem; margin-top: .5rem; }
  @media print { body { margin: 20px; } }
</style>
</head>
<body>
<h1>${escapeHtml(lessonTitle)}</h1>
<p class="meta">Total: ${totalMinutes} min &bull; ${blocks.length} blocks</p>
${sectionHTML("intro", "Intro")}
${sectionHTML("core", "Core")}
${sectionHTML("closing", "Closing")}
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
