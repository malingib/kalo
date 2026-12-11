import { TRPCError } from "@trpc/server";
import prisma from "@kalo/prisma";
import { serverConfig } from "@kalo/lib/serverConfig";
import { decryptMpesaSecret, encryptMpesaSecret } from "@kalo/features/mpesa";
import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";

export const testPlatformSmtpHandler = async ({ ctx }: { ctx: TRPCAuthedContext }) => {
  const recipient = ctx.user.email;
  if (!recipient) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Your account does not have an email address for the test." });
  }

  const settings = await prisma.platformSettings.findFirst({
    select: {
      id: true,
      platformSmtpHost: true,
      platformSmtpPort: true,
      platformSmtpUsername: true,
      platformSmtpPassword: true,
      platformSmtpFromEmail: true,
      platformSmtpFromName: true,
      platformSmtpSecure: true,
    },
  });

  const usePlatformSettings = Boolean(settings?.platformSmtpHost && settings.platformSmtpFromEmail);
  if (!usePlatformSettings && !serverConfig.from) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Configure platform SMTP settings or deployment-level EMAIL_SERVER settings before testing delivery." });
  }
  if (usePlatformSettings && settings?.platformSmtpUsername && !settings.platformSmtpPassword) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Save the SMTP password for this authenticated account before testing delivery." });
  }

  try {
    let transportOptions = serverConfig.transport;
    let from: string | { name: string; address: string } | undefined = serverConfig.from;
    if (usePlatformSettings && settings) {
      let password: string | undefined;
      if (settings.platformSmtpPassword) {
        const storedPassword = decryptMpesaSecret(settings.platformSmtpPassword);
        password = storedPassword.plaintext;
        if (!storedPassword.encrypted) {
          await prisma.platformSettings.update({
            where: { id: settings.id },
            data: { platformSmtpPassword: encryptMpesaSecret(storedPassword.plaintext) },
          });
        }
      }
      transportOptions = {
        host: settings.platformSmtpHost!,
        port: settings.platformSmtpPort ?? 587,
        secure: settings.platformSmtpSecure,
        ...(settings.platformSmtpUsername
          ? { auth: { user: settings.platformSmtpUsername, pass: password ?? "" } }
          : {}),
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      };
      from = {
        name: settings.platformSmtpFromName ?? "Kalo",
        address: settings.platformSmtpFromEmail!,
      };
    }
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(transportOptions);
    await transport.verify();
    await transport.sendMail({
      from,
      to: recipient,
      subject: "Kalo platform SMTP test",
      text: "This is a test email confirming that the Kalo platform SMTP configuration can deliver messages.",
    });
    return { success: true, recipient, source: usePlatformSettings ? "platform" : "deployment" };
  } catch (_error) {
    // Never include SMTP credentials or provider response bodies in API errors.
    console.error("Platform SMTP test failed.");
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "SMTP verification or test delivery failed. Check the host, port, TLS and credentials." });
  }
};
