import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// PATCH /api/blocks/reorder  { lessonId, orderedIds: string[] }
export async function PATCH(req: NextRequest) {
  const { lessonId, orderedIds } = await req.json();

  await Promise.all(
    orderedIds.map((blockId: string, i: number) =>
      prisma.block.update({ where: { id: blockId }, data: { order: i } })
    )
  );

  const blocks = await prisma.block.findMany({
    where: { lessonId },
    orderBy: { order: "asc" },
  });
  return NextResponse.json(blocks);
}
