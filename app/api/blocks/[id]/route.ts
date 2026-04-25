import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { title, body: blockBody, minutes, section, order } = body;

  const updates: Record<string, unknown> = {};
  if (title !== undefined) updates.title = title;
  if (blockBody !== undefined) updates.body = blockBody;
  if (minutes !== undefined) updates.minutes = Number(minutes);
  if (section !== undefined) updates.section = section;
  if (order !== undefined) updates.order = order;

  const block = await prisma.block.update({ where: { id }, data: updates });
  return NextResponse.json(block);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await prisma.block.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
