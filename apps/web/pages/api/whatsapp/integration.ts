import { createHash, randomBytes } from "node:crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import prisma from "@kalo/prisma";
import { encryptIntegrationSecret } from "@kalo/features/whatsapp-bot/src/integrationCredentials";

function isSameOriginMutation(req: NextApiRequest): boolean {
  const origin = req.headers.origin;
  if (typeof origin !== "string") return false;
  try {
    const parsed = new URL(origin);
    const host = req.headers.host;
    return Boolean(host && parsed.host.toLowerCase() === host.toLowerCase());
  } catch {
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getServerSession({ req });
  const userId = Number(session?.user?.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ message: "You must be logged in to manage WhatsApp integration" });
  }

  if (req.method === "GET") {
    const integration = await prisma.whatsAppIntegration.findUnique({
      where: { userId },
      select: { id: true, status: true, createdAt: true, updatedAt: true },
    });
    return res.status(200).json({ connected: Boolean(integration && integration.status === "ACTIVE"), integration });
  }

  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ message: "Method Not Allowed" });
  }
  if (!isSameOriginMutation(req)) {
    return res.status(403).json({ message: "Cross-origin integration changes are not allowed" });
  }

  if (req.method === "DELETE") {
    await prisma.whatsAppIntegration.updateMany({
      where: { userId },
      data: { status: "DISCONNECTED", webhookTokenHash: "revoked_" + randomBytes(24).toString("hex") },
    });
    return res.status(200).json({ connected: false });
  }

  const body = req.body as Record<string, unknown> | undefined;
  const apiKey = body?.apiKey;
  const webhookSecret = body?.webhookSecret;
  if (
    typeof apiKey !== "string" || apiKey.length < 16 || apiKey.length > 512 ||
    typeof webhookSecret !== "string" || webhookSecret.length < 16 || webhookSecret.length > 512
  ) {
    return res.status(400).json({ message: "A valid MobiWave API key and webhook signing secret are required" });
  }

  let apiKeyEncrypted: string;
  let webhookSecretEncrypted: string;
  try {
    apiKeyEncrypted = encryptIntegrationSecret(apiKey);
    webhookSecretEncrypted = encryptIntegrationSecret(webhookSecret);
  } catch (error) {
    console.error("WhatsApp integration encryption is unavailable.", error);
    return res.status(503).json({ message: "Secure credential storage is not configured" });
  }

  const token = randomBytes(32).toString("base64url");
  const webhookTokenHash = createHash("sha256").update(token).digest("hex");
  const integration = await prisma.whatsAppIntegration.upsert({
    where: { userId },
    create: { userId, apiKeyEncrypted, webhookSecretEncrypted, webhookTokenHash, status: "ACTIVE" },
    update: { apiKeyEncrypted, webhookSecretEncrypted, webhookTokenHash, status: "ACTIVE" },
    select: { id: true, status: true, updatedAt: true },
  });

  return res.status(200).json({
    connected: true,
    integration,
    webhookPath: "/api/whatsapp/webhook/" + token,
    message: "Copy the webhook path into your MobiWave WA webhook configuration. It is shown only once; reconnect to rotate it.",
  });
}