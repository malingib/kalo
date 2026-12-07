import { startVendorSubscription } from "@kalo/features/mpesa/subscriptionService";
import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import prisma from "@kalo/prisma";
import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

const inputSchema = z.object({
  planSlug: z.enum(["starter", "basic", "professional", "business"]),
  phoneNumber: z.string().trim().min(8).max(20).optional().default(""),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const session = await getServerSession({ req });
  const userId = session?.user?.id;
  if (!userId) return res.status(401).json({ message: "Not authenticated" });

  const parsed = inputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid vendor subscription request" });

  const vendor = await prisma.vendorProfile.findUnique({
    where: { userId },
    select: { userId: true },
  });
  if (!vendor) return res.status(404).json({ message: "Vendor profile not found" });

  try {
    const result = await startVendorSubscription({
      userId,
      planSlug: parsed.data.planSlug,
      phoneNumber: parsed.data.phoneNumber,
    });
    return res.status(result.status === "ACTIVE" ? 200 : 202).json({
      ...result,
      message: result.status === "ACTIVE"
        ? "Starter plan activated."
        : result.status === "RECONCILIATION_REQUIRED"
          ? "Safaricom accepted the payment prompt, but the transaction needs reconciliation. Do not retry."
          : "M-Pesa payment prompt sent. Enter your PIN to authorize the subscription.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Vendor subscription could not be started";
    const status = message.includes("already pending") || message.includes("reconciliation") ? 409
      : message.includes("not configured") ? 503 : 400;
    return res.status(status).json({
      message: status === 503
        ? "M-Pesa billing is temporarily unavailable."
        : message,
    });
  }
}
