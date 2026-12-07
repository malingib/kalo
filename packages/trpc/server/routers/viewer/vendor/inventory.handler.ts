import { TRPCError } from "@trpc/server";

import prisma from "@kalo/prisma";
import { getVendorPlan } from "@kalo/features/vendor/planEntitlements";
import { getVendorTenantScope } from "./tenantScope";

import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import type { TCreateInventoryItemSchema, TRecordStockTransactionSchema, TUpdateInventoryItemSchema } from "./inventory.schema";

type Ctx = { ctx: TRPCAuthedContext };
type CreateOpts = { ctx: TRPCAuthedContext; input: TCreateInventoryItemSchema };
type UpdateOpts = { ctx: TRPCAuthedContext; input: TUpdateInventoryItemSchema };
type TxOpts = { ctx: TRPCAuthedContext; input: TRecordStockTransactionSchema };

const ITEM_SELECT = {
  id: true, name: true, sku: true, description: true, unit: true, quantity: true,
  lowStockAlert: true, costPrice: true, salePrice: true, imageUrl: true, isActive: true,
  eventTypeId: true, createdAt: true, updatedAt: true,
} as const;

const assertInventoryEntitlement = async (ctx: TRPCAuthedContext) => {
  const scope = await getVendorTenantScope(ctx);
  if (!getVendorPlan(scope.planSlug).inventory) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Inventory management is available on Basic, Professional and Business plans." });
  }
  return scope;
};

const itemScope = (scope: { teamId: number | null; vendorUserId: number }) =>
  scope.teamId ? { teamId: scope.teamId } : { vendorUserId: scope.vendorUserId, teamId: null };

export const listInventoryHandler = async ({ ctx }: Ctx) => {
  const scope = await assertInventoryEntitlement(ctx);
  return prisma.inventoryItem.findMany({ where: itemScope(scope), select: ITEM_SELECT, orderBy: { name: "asc" } });
};

export const createInventoryItemHandler = async ({ ctx, input }: CreateOpts) => {
  const scope = await assertInventoryEntitlement(ctx);
  return prisma.inventoryItem.create({
    data: { vendorUserId: scope.vendorUserId, ...(scope.teamId ? { teamId: scope.teamId } : {}), ...input },
    select: ITEM_SELECT,
  });
};

export const updateInventoryItemHandler = async ({ ctx, input }: UpdateOpts) => {
  const scope = await assertInventoryEntitlement(ctx);
  const { id, ...data } = input;
  const existing = await prisma.inventoryItem.findFirst({ where: { id, ...itemScope(scope) }, select: { id: true } });
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });
  return prisma.inventoryItem.update({ where: { id }, data, select: ITEM_SELECT });
};

export const deleteInventoryItemHandler = async ({ ctx, input }: { ctx: TRPCAuthedContext; input: { id: string } }) => {
  const scope = await assertInventoryEntitlement(ctx);
  const existing = await prisma.inventoryItem.findFirst({ where: { id: input.id, ...itemScope(scope) }, select: { id: true } });
  if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });
  await prisma.inventoryItem.delete({ where: { id: input.id } });
  return { success: true };
};

export const recordStockTransactionHandler = async ({ ctx, input }: TxOpts) => {
  const scope = await assertInventoryEntitlement(ctx);
  const result = await prisma.$transaction(async (tx) => {
    const [item] = scope.teamId
      ? await tx.$queryRaw<Array<{ id: string; quantity: number; lowStockAlert: number; name: string }>>`SELECT "id", "quantity", "lowStockAlert", "name" FROM "InventoryItem" WHERE "id" = ${input.itemId} AND "teamId" = ${scope.teamId} FOR UPDATE`
      : await tx.$queryRaw<Array<{ id: string; quantity: number; lowStockAlert: number; name: string }>>`SELECT "id", "quantity", "lowStockAlert", "name" FROM "InventoryItem" WHERE "id" = ${input.itemId} AND "vendorUserId" = ${scope.vendorUserId} AND "teamId" IS NULL FOR UPDATE`;

    if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Inventory item not found" });
    if (input.bookingUid) {
      const booking = await tx.booking.findFirst({
        where: { uid: input.bookingUid, ...(scope.teamId ? { eventType: { teamId: scope.teamId } } : { userId: scope.vendorUserId }) },
        select: { uid: true },
      });
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Booking not found" });
    }

    const absQty = Math.abs(input.quantity);
    const signedQty = input.type === "STOCK_IN" ? absQty : input.type === "ADJUSTMENT" ? input.quantity : -absQty;
    const newQuantity = item.quantity + signedQty;
    if (newQuantity < 0) throw new TRPCError({ code: "BAD_REQUEST", message: `Insufficient stock. Available: ${item.quantity} units` });

    const stockTransaction = await tx.inventoryTransaction.create({
      data: { itemId: input.itemId, type: input.type as any, quantity: signedQty, note: input.note, bookingUid: input.bookingUid },
    });
    await tx.inventoryItem.update({ where: { id: input.itemId }, data: { quantity: newQuantity } });
    return { stockTransaction, item, newQuantity };
  });

  if (result.newQuantity <= result.item.lowStockAlert) {
    await prisma.alert.create({
      data: {
        userId: scope.vendorUserId, type: "LOW_STOCK", channel: "IN_APP",
        title: `Low Stock: ${result.item.name}`,
        body: `Only ${result.newQuantity} units remaining (threshold: ${result.item.lowStockAlert}).`,
        metadata: { itemId: input.itemId, inventoryItemName: result.item.name, quantity: result.newQuantity },
      },
    });
  }
  return result.stockTransaction;
};
