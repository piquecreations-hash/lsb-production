import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPrintHTML, toMarkdown, toJSON } from "@/lib/exporters";

// GET /api/export?lessonId=xxx&format=html|md|json|pdf
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lessonId = searchParams.get("lessonId");
  const format = searchParams.get("format") || "html";

  if (!lessonId) {
    return NextResponse.json({ error: "lessonId required" }, { status: 400 });
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { blocks: { orderBy: { order: "asc" } } },
  });

  if (!lesson) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const safeTitle = lesson.title.replace(/[^a-z0-9_\-]/gi, "_");

  if (format === "html") {
    const html = toPrintHTML(lesson.title, lesson.blocks);
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeTitle}.html"`,
      },
    });
  }

  if (format === "md") {
    const md = toMarkdown(lesson.title, lesson.blocks);
    return new NextResponse(md, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeTitle}.md"`,
      },
    });
  }

  if (format === "json") {
    const json = toJSON(lesson.title, lesson.blocks);
    return new NextResponse(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${safeTitle}.json"`,
      },
    });
  }

  if (format === "pdf") {
    // Return print-ready HTML; browser handles Ctrl+P → Save as PDF
    // Server-side Puppeteer works if `npx puppeteer browsers install chrome` was run
    try {
      // Dynamic import so the server doesn't crash if Puppeteer binary is absent
      const puppeteer = await import("puppeteer");
      const html = toPrintHTML(lesson.title, lesson.blocks);
      const browser = await puppeteer.default.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        margin: { top: "20mm", right: "20mm", bottom: "20mm", left: "20mm" },
        printBackground: true,
      });
      await browser.close();

      return new NextResponse(Buffer.from(pdfBuffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeTitle}.pdf"`,
        },
      });
    } catch {
      // Puppeteer binary not available — open print-HTML in new tab instead
      const html = toPrintHTML(lesson.title, lesson.blocks);
      return new NextResponse(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": "inline",
        },
      });
    }
  }

  return NextResponse.json({ error: "Unknown format" }, { status: 400 });
}
