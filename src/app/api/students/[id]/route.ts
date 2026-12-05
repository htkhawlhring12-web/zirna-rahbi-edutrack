import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { updateStudentSchema } from "@/lib/validations/student";

type RouteParams = { params: Promise<{ id: string }> };

// GET /api/students/[id] -- full student detail: profile, subjects, parents.
export async function GET(_request: Request, { params }: RouteParams) {
  try {
    await requireRole(["ADMIN", "TEACHER", "ASSISTANT"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const student = await db.student.findUnique({
    where: { id },
    include: {
      subjects: { include: { subject: true, teacher: true } },
      parentLinks: { include: { parent: true } },
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  return NextResponse.json({ student });
}

// PATCH /api/students/[id] -- admin edits student profile fields.
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    await requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { dateOfBirth, admissionDate, ...rest } = parsed.data;

  const student = await db.student.update({
    where: { id },
    data: {
      ...rest,
      ...(dateOfBirth !== undefined && {
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
      }),
      ...(admissionDate !== undefined && {
        admissionDate: admissionDate ? new Date(admissionDate) : null,
      }),
    },
  });

  return NextResponse.json({ student });
}

// DELETE /api/students/[id] -- admin deletes a student. Their fee records
// are KEPT (so revenue stays correct): the student's name is copied onto
// each fee record first, then the link to the student is cleared by the
// database. Attendance, marks, report cards, subjects and parent links
// for this student are still deleted with them.
export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;

  const student = await db.student.findUnique({ where: { id } });
  if (!student) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  await db.$transaction([
    db.feePayment.updateMany({
      where: { studentId: id },
      data: { studentName: student.fullName },
    }),
    db.student.delete({ where: { id } }),
  ]);

  return NextResponse.json({ success: true });
}