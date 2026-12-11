import { decodeHTML } from "entities";
import { z } from "zod";

import dayjs from "@kalo/dayjs";
import { FeaturesRepository } from "@kalo/features/flags/features.repository";
import isSmsCalEmail from "@kalo/lib/isSmsCalEmail";
import { serverConfig } from "@kalo/lib/serverConfig";
import { getServerErrorFromUnknown } from "@kalo/lib/server/getServerErrorFromUnknown";
import { setTestEmail } from "@kalo/lib/testEmails";
import { prisma } from "@kalo/prisma";
import { decryptMpesaSecret } from "@kalo/lib/credentials/encryption";

import { sanitizeDisplayName } from "../lib/sanitizeDisplayName";

export default class BaseEmail {
  name = "";

  protected getTimezone() {
    return "";
  }

  protected getLocale(): string {
    return "";
  }

  protected getFormattedRecipientTime({ time, format }: { time: string; format: string }) {
    return dayjs(time).tz(this.getTimezone()).locale(this.getLocale()).format(format);
  }

  protected async getNodeMailerPayload(): Promise<Record<string, unknown>> {
    return {};
  }
  private async getResolvedMailerOptions() {
    const event = this as unknown as {
      calEvent?: { organizationId?: number | null };
      calendarEvent?: { organizationId?: number | null };
    };
    const organizationId = event.calEvent?.organizationId ?? event.calendarEvent?.organizationId ?? null;

    let settings: {
      smtpHost: string | null;
      smtpPort: number | null;
      smtpUsername: string | null;
      smtpPassword: string | null;
      smtpFromEmail: string | null;
      smtpFromName: string | null;
      smtpSecure: boolean;
    } | null = null;

    try {
      const tenantSettings = organizationId
        ? await prisma.vendorProfile.findUnique({
            where: { teamId: organizationId },
            select: {
              smtpHost: true, smtpPort: true, smtpUsername: true, smtpPassword: true,
              smtpFromEmail: true, smtpFromName: true, smtpSecure: true,
            },
          })
        : null;
      const platform = tenantSettings?.smtpHost && tenantSettings.smtpFromEmail
        ? null
        : await prisma.platformSettings.findFirst({
            select: {
              platformSmtpHost: true,
              platformSmtpPort: true,
              platformSmtpUsername: true,
              platformSmtpPassword: true,
              platformSmtpFromEmail: true,
              platformSmtpFromName: true,
              platformSmtpSecure: true,
            },
          });
      settings = tenantSettings?.smtpHost && tenantSettings.smtpFromEmail
        ? tenantSettings
        : platform
          ? {
              smtpHost: platform.platformSmtpHost,
              smtpPort: platform.platformSmtpPort,
              smtpUsername: platform.platformSmtpUsername,
              smtpPassword: platform.platformSmtpPassword,
              smtpFromEmail: platform.platformSmtpFromEmail,
              smtpFromName: platform.platformSmtpFromName,
              smtpSecure: platform.platformSmtpSecure,
            }
          : null;
    } catch (error) {
      // Bootstrap and account-recovery email must not depend on Platform Admin SMTP settings.
      // If the settings table/schema is unavailable, use deployment-level mailer configuration.
      console.error("Unable to load tenant/platform SMTP settings; falling back to deployment mailer configuration.", error);
    }

    if (!settings?.smtpHost || !settings.smtpFromEmail) return this.getMailerOptions();

    const password = settings.smtpPassword
      ? decryptMpesaSecret(settings.smtpPassword).plaintext
      : undefined;
    return {
      transport: {
        host: settings.smtpHost,
        port: settings.smtpPort ?? 587,
        secure: settings.smtpSecure,
        ...(settings.smtpUsername ? { auth: { user: settings.smtpUsername, pass: password ?? "" } } : {}),
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      },
      from: settings.smtpFromName
        ? `"${settings.smtpFromName.replace(/["\\r\\n]/g, "")}" <${settings.smtpFromEmail}>`
        : settings.smtpFromEmail,
      headers: this.getMailerOptions().headers,
    };
  }

  public async sendEmail() {
    const featuresRepository = new FeaturesRepository(prisma);
    const emailsDisabled = await featuresRepository.checkIfFeatureIsEnabledGlobally("emails");
    /** If email kill switch exists and is active, we prevent emails being sent. */
    if (emailsDisabled) {
      console.warn("Skipped Sending Email due to active Kill Switch");
      return new Promise((r) => r("Skipped Sending Email due to active Kill Switch"));
    }

    if (process.env.INTEGRATION_TEST_MODE === "true") {
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      //@ts-expect-error
      setTestEmail(await this.getNodeMailerPayload());
      console.log(
        "Skipped Sending Email as process.env.NEXT_PUBLIC_UNIT_TESTS is set. Emails are available in globalThis.testEmails"
      );
      return new Promise((r) => r("Skipped sendEmail for Unit Tests"));
    }

    const payload = await this.getNodeMailerPayload();
    const mailerOptions = await this.getResolvedMailerOptions();

    const requestedFrom = "from" in payload ? String(payload.from ?? "") : "";
    const from = mailerOptions.from
      ? requestedFrom.includes("<")
        ? requestedFrom.replace(/<[^>]*>/, `<${mailerOptions.from.match(/<([^>]+)>/)?.[1] ?? mailerOptions.from}>`)
        : mailerOptions.from
      : requestedFrom;
    const to = "to" in payload ? (payload.to as string) : "";

    if (isSmsCalEmail(to)) {
      console.log(`Skipped Sending Email to faux email: ${to}`);
      return new Promise((r) => r(`Skipped Sending Email to faux email: ${to}`));
    }

    const sanitizedFrom = sanitizeDisplayName(from);
    const sanitizedTo = sanitizeDisplayName(to);

    const parseSubject = z.string().safeParse(payload?.subject);
    const payloadWithUnEscapedSubject = {
      headers: mailerOptions.headers,
      ...payload,
      ...{
        from: sanitizedFrom,
        to: sanitizedTo,
      },
      ...(parseSubject.success && { subject: decodeHTML(parseSubject.data) }),
    };
    const { createTransport } = await import("nodemailer");
    const deliveryResult = await new Promise((resolve, reject) =>
      createTransport(mailerOptions.transport).sendMail(
        payloadWithUnEscapedSubject,
        (_err, info) => {
          if (_err) {
            const err = getServerErrorFromUnknown(_err);
            this.printNodeMailerError(err);
            reject(err);
          } else {
            resolve(info);
          }
        }
      )
    ).then(() => "sent" as const).catch((e) => {
      console.error(
        "sendEmail",
        `from: ${"from" in payloadWithUnEscapedSubject ? payloadWithUnEscapedSubject.from : ""}`,
        `subject: ${"subject" in payloadWithUnEscapedSubject ? payloadWithUnEscapedSubject.subject : ""}`,
        e
      );
      return "failed" as const;
    });
    return deliveryResult;
  }
  protected getMailerOptions() {
    return {
      transport: serverConfig.transport,
      from: serverConfig.from,
      headers: serverConfig.headers,
    };
  }
  protected printNodeMailerError(error: Error): void {
    /** Don't clog the logs with unsent emails in E2E */
    if (process.env.NEXT_PUBLIC_IS_E2E) return;
    console.error(`${this.name}_ERROR`, error);
  }
}
