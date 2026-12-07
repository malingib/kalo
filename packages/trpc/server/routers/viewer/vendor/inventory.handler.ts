import { TRPCError } from "@trpc/server";

import prisma from "@kalo/prisma";
import { getVendorPlan } from "@kalo/features/vendor/planEntitlements";

import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import type {
  TCreateInventoryItemSchema,
  TRecordStockTransactionSchema,
  TUpdateInventoryItemSchema,
} from "./inventory.schema";

type Ctx = { ctx: TRPCAuthedContext };
type CreateOpts = { ctx: TRPCAuthedContext; input: TCreateInventoryItemSchema };
type UpdateOpts = { ctx: TRPCAuthedContext; input: TUpdateInventoryItemSchema };
type TxOpts = { ctx: TRPCAuthedContext; input: TRecordStockTransactionSchema };

const ITEM_SELECT = {
  id: true,
  name: true,
  sku: true,
  description: true,
  unit: true,
  quantity: true,
  lowStockAlert: true,
  costPrice: true,
  salePrice: true,
  imageUrl: true,
  isActive: true,
  eventTypeId: true,
  createdAt: true,
  updatedAt: true,
} as const;

const assertInventoryEntitlement = async (userId: number) => {
  const profile = await prisma.vendorProfile.findUnique({
    where: { userId },
    select: { planSlug: true, isApproved: true, isActive: true },
  });
  if (!profile || !profile.isApproved || !profile.isActive) {
    throw new TRPCError({ code: "FORBIDDEN", message: "An active, approved vendor account is required." });
  }
  if (!getVendorPlan(profile.planSlug).inventory) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Inventory management is available on Basic, Professional and Business plans." });
  }
};

export const listInventoryHandler = async ({ ctx }: Ctx) => {
  await assertInventoryEntitlement(ctx.user.id);
  return prisma.inventoryItem.findMany({
    where: { vendorUserId: ctx.user.id },
    select: ITEM_SELECT,
    orderBy: { name: "asc" },
  });
};

export const createInventoryItemHandler = async ({ ctx, input }: CreateOpts) => {
  await assertInventoryEntitlement(ctx.user.id);
  return prisma.inventoryItem.create({
    data: { vendorUserId: ctx.user.id, ...input },
    select: ITEM_SELECT,
  });
};

export const updateInventoryItemHandler = async ({ ctx, input }: UpdateOpts) => {
  await assertInventoryEntitlement(ctx.user.id);
  const { id, ...data } = input;

  // Ownership guard
  const existing = await prisma.inventoryItem.findFirst({
    where: { id, vendorUserId: ctx.user.id },
    select: { id: true },
  });
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });

  return prisma.inventoryItem.update({ where: { id }, data, select: ITEM_SELECT });
};

export const deleteInventoryItemHandler = async ({
  ctx,
  input,
}: {
  ctx: TRPCAuthedContext;
  input: { id: string };
}) => {
  await assertInventoryEntitlement(ctx.user.id);
  const existing = await prisma.inventoryItem.findFirst({
    where: { id: input.id, vendorUserId: ctx.user.id },
    select: { id: true },
  });
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });

  await prisma.inventoryItem.delete({ where: { id: input.id } });
  return { success: true };
};

export const recordStockTransactionHandler = async ({ ctx, input }: TxOpts) => {
  await assertInventoryEntitlement(ctx.user.id);
  // Stock movements must serialize on the inventory row. A read followed by an
  // absolute quantity update can otherwise lose a concurrent sale/restock.
  const result = await prisma.$transaction(async (tx) => {
    const [item] = await tx.$queryRaw<
      Array<{ id: string; quantity: number; lowStockAlert: number; name: string }>
    >`SELECT "id", "quantity", "lowStockAlert", "name"
      FROM "InventoryItem"
      WHERE "id" = ${input.itemId} AND "vendorUserId" = ${ctx.user.id}
      FOR UPDATE`;

    if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });

    if (input.bookingUid) {
      const booking = await tx.booking.findFirst({
        where: { uid: input.bookingUid, userId: ctx.user.id },
        select: { uid: true },
      });
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
    }

    const absQty = Math.abs(input.quantity);
    const signedQty =
      input.type === "STOCK_IN"
        ? absQty
        : input.type === "ADJUSTMENT"
          ? input.quantity
          : -absQty;

    const newQuantity = item.quantity + signedQty;
    if (newQuantity < 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Insufficient stock. Available: ${item.quantity} units`,
      });
    }

    const stockTransaction = await tx.inventoryTransaction.create({
      data: {
        itemId: input.itemId,
        type: input.type as any,
        quantity: signedQty,
        note: input.note,
        bookingUid: input.bookingUid,
      },
    });
    await tx.inventoryItem.update({
      where: { id: input.itemId },
      data: { quantity: newQuantity },
    });

    return { stockTransaction, item, newQuantity };
  });

  // Alert creation happens after the stock transaction commits; a notification
  // failure must not roll back a valid stock movement.
  if (result.newQuantity <= result.item.lowStockAlert) {
    await prisma.alert.create({
      data: {
        userId: ctx.user.id,
        type: "LOW_STOCK",
        channel: "IN_APP",
        title: `Low Stock: ${result.item.name}`,
        body: `Only ${result.newQuantity} units remaining (threshold: ${result.item.lowStockAlert}).`,
        metadata: {
          itemId: input.itemId,
          inventoryItemName: result.item.name,
          quantity: result.newQuantity,
        },
      },
    });
  }

  return result.stockTransaction;
};
