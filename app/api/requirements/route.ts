import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const requirements = await prisma.requirement.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(requirements);
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  if (!body.title || !body.description) {
    return NextResponse.json(
      { error: "Title and description are required" },
      { status: 400 }
    );
  }

  const created = await prisma.requirement.create({
    data: {
      title: body.title,
      description: body.description,
    },
  });

  return NextResponse.json(created, { status: 201 });
}
