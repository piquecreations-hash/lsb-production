import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importToBlocks } from "@/lib/parser";

export async function GET() {
  const lessons = await prisma.lesson.findMany({
    orderBy: { updatedAt: "desc" },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json(lessons);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { title = "Untitled Lesson", rawText } = body;

  const lesson = await prisma.lesson.create({
    data: { title },
  });

  if (rawText) {
    const parsed = importToBlocks(rawText);
    await prisma.block.createMany({
      data: parsed.map((b, i) => ({
        ...b,
        order: i,
        lessonId: lesson.id,
      })),
    });
  }

  const full = await prisma.lesson.findUnique({
    where: { id: lesson.id },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json(full);
}
