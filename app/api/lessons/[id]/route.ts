import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importToBlocks } from "@/lib/parser";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  if (!lesson) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(lesson);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { title, rawText } = body;

  const updates: { title?: string } = {};
  if (title !== undefined) updates.title = title;

  const lesson = await prisma.lesson.update({ where: { id }, data: updates });

  // If rawText is provided, re-import and replace blocks
  if (rawText !== undefined) {
    await prisma.block.deleteMany({ where: { lessonId: id } });
    const parsed = importToBlocks(rawText);
    await prisma.block.createMany({
      data: parsed.map((b, i) => ({ ...b, order: i, lessonId: id })),
    });
  }

  const full = await prisma.lesson.findUnique({
    where: { id },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json(full);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.lesson.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
