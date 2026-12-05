import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordFeePaymentSchema } from "@/lib/validations/fee";

type RouteParams = { params: Promise<{ id: string }> };

// PATCH /api/fee-payments/[id] -- record a payment against an existing
// due. amountPaid is the running TOTAL received so far (it replaces the
// old value rather than adding to it).
//
// Admin: can also correct the amount due / due date, and can lower a
// recorded payment. Assistant: can only record payments, and can only
// increase the total -- so a recorded payment can't be quietly removed.
export async function PATCH(request: Request, { params }: RouteParams) {
  let currentUser;
  try {
    currentUser = await requireRole(["ADMIN", "ASSISTANT"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const isAdmin = currentUser.role === "ADMIN";

  const { id } = await params;
  const existing = await db.feePayment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Fee payment not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = recordFeePaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const { amountPaid, paymentMethod, notes } = parsed.data;

  if (!isAdmin && amountPaid < Number(existing.amountPaid)) {
    return NextResponse.json(
      {
        error:
          "Enter the total paid so far (including earlier payments). Only an admin can reduce a recorded payment.",
      },
      { status: 403 }
    );
  }

  // Corrections to the due itself are admin-only.
  const amountDueRaw = body.amountDue;
  const dueDateRaw = body.dueDate;
  const amountDue =
    isAdmin && amountDueRaw !== undefined && amountDueRaw !== null && amountDueRaw !== ""
      ? Number(amountDueRaw)
      : Number(existing.amountDue);
  const dueDate = isAdmin && dueDateRaw ? new Date(dueDateRaw) : existing.dueDate;

  const status = amountPaid >= amountDue ? "PAID" : amountPaid > 0 ? "PARTIAL" : "PENDING";

  // Only move the paid date / "received by" when the payment amount
  // actually changed, so editing a due date doesn't rewrite receipts.
  const paymentChanged = amountPaid !== Number(existing.amountPaid);
  const paidDate =
    amountPaid > 0
      ? paymentChanged
        ? new Date()
        : existing.paidDate ?? new Date()
      : null;

  const feePayment = await db.feePayment.update({
    where: { id },
    data: {
      amountDue,
      dueDate,
      amountPaid,
      status,
      paidDate,
      paymentMethod: paymentMethod || existing.paymentMethod,
      notes: notes || existing.notes,
      ...(paymentChanged ? { recordedBy: currentUser.id } : {}),
    },
  });

  return NextResponse.json({ feePayment });
}

// DELETE /api/fee-payments/[id] -- remove a fee due entirely. Admin only.
// For fixing accidental duplicates -- use PATCH to correct an amount.
export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    await requireRole(["ADMIN"]);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await db.feePayment.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Fee payment not found" }, { status: 404 });
  }

  await db.feePayment.delete({ where: { id } });

  return NextResponse.json({ success: true });
}