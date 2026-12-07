import { TRPCError } from "@trpc/server";

import prisma from "@kalo/prisma";
import type { Prisma } from "@kalo/prisma/client";

import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import type { TCreateReceiptSchema } from "./receipts.schema";
import { getVendorTenantScope } from "./tenantScope";

type Ctx = { ctx: TRPCAuthedContext };
type CreateOpts = { ctx: TRPCAuthedContext; input: TCreateReceiptSchema };

const RECEIPT_SELECT = {
  id: true,
  receiptNumber: true,
  bookingUid: true,
  customerPhone: true,
  customerName: true,
  customerEmail: true,
  lineItemsJson: true,
  subtotal: true,
  platformFee: true,
  depositPaid: true,
  totalAmount: true,
  currency: true,
  mpesaReceiptNumber: true,
  paymentMethod: true,
  issuedAt: true,
  sentViaWhatsapp: true,
  sentViaEmail: true,
  pdfUrl: true,
} as const;

/** Generate receipt numbers in Kenya time, serializing concurrent issuances per day. */
async function createReceiptNumber(tx: Prisma.TransactionClient): Promise<string> {
  const kenyaNow = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const date = kenyaNow.toISOString().slice(0, 10);
  const dateStr = date.replace(/-/g, "");
  const dayStart = new Date(`${date}T00:00:00+03:00`);
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:receipt-number'), hashtext(${date}))`;

  const prefix = `RCP-${dateStr}-`;
  const latest = await tx.receipt.findFirst({
    where: { receiptNumber: { startsWith: prefix } },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });
  const previousSequence = latest ? Number(latest.receiptNumber.slice(prefix.length)) : 0;
  if (!Number.isSafeInteger(previousSequence) || previousSequence < 0) {
    throw new Error("The latest receipt number is invalid; manual reconciliation is required");
  }
  return `${prefix}${String(previousSequence + 1).padStart(4, "0")}`;
}

export const listReceiptsHandler = async ({
  ctx,
  input,
}: {
  ctx: TRPCAuthedContext;
  input: { take: number; skip: number };
}) => {
  const scope = await getVendorTenantScope(ctx);
  return prisma.receipt.findMany({
    where: scope.teamId ? { teamId: scope.teamId } : { vendorUserId: scope.vendorUserId, teamId: null },
    select: RECEIPT_SELECT,
    orderBy: { issuedAt: "desc" },
    take: input.take,
    skip: input.skip,
  });
};

export const getReceiptHandler = async ({
  ctx,
  input,
}: {
  ctx: TRPCAuthedContext;
  input: { id: string };
}) => {
  const scope = await getVendorTenantScope(ctx);
  const receipt = await prisma.receipt.findFirst({
    where: scope.teamId ? { id: input.id, teamId: scope.teamId } : { id: input.id, vendorUserId: scope.vendorUserId, teamId: null },
    select: RECEIPT_SELECT,
  });
  if (!receipt) throw new TRPCError({ code: "NOT_FOUND", message: "Receipt not found" });
  return receipt;
};

export const createReceiptHandler = async ({ ctx, input }: CreateOpts) => {
  const scope = await getVendorTenantScope(ctx);
  const receipt = await prisma.$transaction(async (tx) => {
    if (input.bookingUid) {
      const booking = await tx.booking.findFirst({
        where: { uid: input.bookingUid, ...(scope.teamId ? { eventType: { teamId: scope.teamId } } : { userId: scope.vendorUserId }) },
        select: { uid: true },
      });
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
    }

    const receiptNumber = await createReceiptNumber(tx);
    return tx.receipt.create({
      data: {
        receiptNumber,
        vendorUserId: scope.vendorUserId,
        ...(scope.teamId ? { teamId: scope.teamId } : {}),
        bookingUid: input.bookingUid,
        customerPhone: input.customerPhone,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        lineItemsJson: input.lineItems,
        subtotal: input.subtotal,
        platformFee: input.platformFee,
        depositPaid: input.depositPaid,
        totalAmount: input.totalAmount,
        mpesaReceiptNumber: input.mpesaReceiptNumber,
        paymentMethod: input.paymentMethod,
        // Never claim delivery: receipt messaging is not yet wired to a provider.
        sentViaWhatsapp: false,
      },
      select: RECEIPT_SELECT,
    });
  });

  // Create a PAYMENT_RECEIVED alert for the vendor after the receipt commits.
  await prisma.alert.create({
    data: {
      userId: scope.vendorUserId,
      type: "PAYMENT_RECEIVED",
      channel: "IN_APP",
      title: `Payment Received — ${receipt.receiptNumber}`,
      body: `KES ${receipt.totalAmount.toLocaleString()} received from ${receipt.customerName ?? receipt.customerPhone ?? "Customer"} via ${receipt.paymentMethod}.`,
      metadata: {
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        mpesaReceiptNumber: receipt.mpesaReceiptNumber,
        bookingUid: receipt.bookingUid,
      },
    },
  });

  return receipt;
};
