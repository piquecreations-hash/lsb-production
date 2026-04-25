import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { lessonId, title = "", body: blockBody = "", minutes = 5, section = "core", order = 0 } = body;

  const block = await prisma.block.create({
    data: { lessonId, title, body: blockBody, minutes, section, order },
  });
  return NextResponse.json(block);
}
