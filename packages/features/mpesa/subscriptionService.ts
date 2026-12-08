import { DarajaClient, isDarajaStkOutcomeUncertain } from "./darajaClient";
import { normalizeKenyanPhone } from "./normalizePhone";
import { z } from "zod";
import prisma from "@kalo/prisma";
import type { AlertType } from "@kalo/prisma/client";
import { getVendorPlan, getVendorPlanSlug, type VendorPlanSlug } from "@kalo/features/vendor/planEntitlements";
import { decryptMpesaSecret } from "./credentials";

const requiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
};

const callbackUrl = () => {
  const url = new URL(requiredEnv("DARAJA_CALLBACK_URL"));
  url.searchParams.set("secret", requiredEnv("DARAJA_CALLBACK_SECRET"));
  return url.toString();
};

async function initiateSubscriptionStkPush(input: {
  subscriptionId: string;
  transactionId: string;
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
  failureStatus: "PAYMENT_FAILED" | "PAST_DUE";
}) {
  let response: Awaited<ReturnType<typeof DarajaClient.initiateStkPush>>;
  try {
    // Platform subscription collection must use Platform Owner receiving settings,
    // never a tenant's booking-payment shortcode or credentials.
    const platformSettings = await prisma.platformSettings.findFirst({
      select: {
        platformMpesaShortcode: true,
        platformMpesaShortcodeType: true,
        platformMpesaTillNumber: true,
        platformMpesaPasskey: true,
      },
    });
    if (!platformSettings?.platformMpesaShortcode || !platformSettings.platformMpesaPasskey || (platformSettings.platformMpesaShortcodeType === "BUY_GOODS" && !platformSettings.platformMpesaTillNumber)) {
      throw new Error("Platform M-Pesa receiving account is not configured");
    }
    const passkey = decryptMpesaSecret(platformSettings.platformMpesaPasskey).plaintext;
    response = await DarajaClient.initiateStkPush({
      consumerKey: requiredEnv("DARAJA_CONSUMER_KEY"),
      consumerSecret: requiredEnv("DARAJA_CONSUMER_SECRET"),
      businessShortCode: platformSettings.platformMpesaShortcode,
      transactionType: platformSettings.platformMpesaShortcodeType === "BUY_GOODS"
        ? "CustomerBuyGoodsOnline"
        : "CustomerPayBillOnline",
      partyB: platformSettings.platformMpesaShortcodeType === "BUY_GOODS"
        ? platformSettings.platformMpesaTillNumber ?? undefined
        : undefined,
      passkey,
      phoneNumber: input.phoneNumber,
      amount: input.amountKes,
      accountReference: input.accountReference,
      transactionDesc: input.transactionDesc,
      callbackUrl: callbackUrl(),
      isSandbox: process.env.DARAJA_ENVIRONMENT !== "production",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daraja STK Push failed";
    if (isDarajaStkOutcomeUncertain(error)) {
      const subscription = await prisma.mPesaSubscription.findUnique({
        where: { id: input.subscriptionId },
        select: { userId: true, teamId: true, subscriptionType: true },
      });
      const recipients = subscription?.userId
        ? [subscription.userId]
        : subscription?.teamId
          ? (
              await prisma.membership.findMany({
                where: {
                  teamId: subscription.teamId,
                  accepted: true,
                  role: { in: ["OWNER", "ADMIN"] },
                },
                select: { userId: true },
              })
            ).map((membership) => membership.userId)
          : [];

      await prisma.$transaction(async (tx) => {
        await tx.mPesaTransaction.update({
          where: { id: input.transactionId },
          data: { status: "RECONCILIATION_REQUIRED", resultDesc: message },
        });
        await tx.mPesaSubscription.update({
          where: { id: input.subscriptionId },
          data: { status: "RECONCILIATION_REQUIRED" },
        });
        if (recipients.length) {
          await tx.alert.createMany({
            data: recipients.map((userId) => ({
              userId,
              type: "PAYMENT_RECONCILIATION_REQUIRED" as AlertType,
              channel: "IN_APP",
              title: "M-Pesa subscription needs verification",
              body: "Daraja returned an uncertain STK result. Verify the payment before requesting another prompt.",
              metadata: {
                subscriptionId: input.subscriptionId,
                transactionId: input.transactionId,
                subscriptionType: subscription?.subscriptionType ?? null,
              },
            })),
          });
        }
      });
      return { subscriptionId: input.subscriptionId, status: "RECONCILIATION_REQUIRED" as const };
    }
    await prisma.$transaction([
      prisma.mPesaTransaction.update({
        where: { id: input.transactionId },
        data: { status: "FAILED", resultDesc: message },
      }),
      prisma.mPesaSubscription.update({
        where: { id: input.subscriptionId },
        data: { status: input.failureStatus },
      }),
    ]);
    throw new Error("M-Pesa subscription payment could not be started");
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.mPesaTransaction.update({
        where: { id: input.transactionId },
        data: {
          checkoutRequestId: response.CheckoutRequestID,
          merchantRequestId: response.MerchantRequestID,
          status: "PENDING",
        },
      });
      await tx.mPesaSubscription.update({
        where: { id: input.subscriptionId },
        data: { status: "PAYMENT_PENDING" },
      });
    });
    return { subscriptionId: input.subscriptionId, status: "PAYMENT_PENDING" as const };
  } catch (error) {
    console.error("Daraja accepted a subscription prompt but local checkout persistence failed.", {
      subscriptionId: input.subscriptionId,
      transactionId: input.transactionId,
      checkoutRequestId: response.CheckoutRequestID,
      error: error instanceof Error ? error.message : "Unknown persistence error",
    });
    try {
      // Save the callback identifiers even when the first atomic update fails;
      // the callback handler can then reconcile the customer's actual payment.
      await prisma.$transaction(async (tx) => {
        await tx.mPesaTransaction.update({
          where: { id: input.transactionId },
          data: {
            checkoutRequestId: response.CheckoutRequestID,
            merchantRequestId: response.MerchantRequestID,
            status: "RECONCILIATION_REQUIRED",
            resultDesc: "Daraja accepted STK push; subscription checkout requires reconciliation",
          },
        });
        await tx.mPesaSubscription.update({
          where: { id: input.subscriptionId },
          data: { status: "RECONCILIATION_REQUIRED" },
        });
      });
      return { subscriptionId: input.subscriptionId, status: "RECONCILIATION_REQUIRED" as const };
    } catch (reconciliationError) {
      console.error("Could not persist subscription reconciliation identifiers.", {
        subscriptionId: input.subscriptionId,
        transactionId: input.transactionId,
        error: reconciliationError instanceof Error ? reconciliationError.message : "Unknown error",
      });
      throw new Error("M-Pesa prompt was sent but its subscription record requires manual reconciliation");
    }
  }
}

export async function startPremiumUsernameSubscription(input: {
  userId: number;
  username: string;
  phoneNumber: string;
}) {
  const amountKes = Number(requiredEnv("MPESA_PREMIUM_MONTHLY_AMOUNT_KES"));
  if (!Number.isSafeInteger(amountKes) || amountKes <= 0) {
    throw new Error("MPESA_PREMIUM_MONTHLY_AMOUNT_KES must be a positive whole KES amount");
  }
  const phoneNumber = normalizeKenyanPhone(input.phoneNumber);
  if (!phoneNumber) throw new Error("A valid Kenyan mobile number is required");

  const { subscription, transaction } = await prisma.$transaction(async (tx) => {
    // Serialize first-time purchase attempts for this user. Without the
    // transaction-scoped lock, two simultaneous signup requests could both
    // pass the active-subscription check and create duplicate subscriptions.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:mpesa:premium-username'), ${input.userId})`;
    const existing = await tx.mPesaSubscription.findFirst({
      where: {
        userId: input.userId,
        subscriptionType: "PREMIUM_USERNAME",
        status: { in: ["PENDING", "PAYMENT_PENDING", "RENEWAL_INITIATING", "RECONCILIATION_REQUIRED", "ACTIVE", "PAST_DUE"] },
      },
      select: { id: true },
    });
    if (existing) throw new Error("An active or pending premium subscription already exists");

    const subscription = await tx.mPesaSubscription.create({
      data: {
        userId: input.userId,
        subscriptionType: "PREMIUM_USERNAME",
        planName: "Premium username",
        username: input.username,
        amountKes,
        phoneNumber,
        status: "PENDING",
      },
    });
    const transaction = await tx.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber,
        amount: amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
    return { subscription, transaction };
  });

  return initiateSubscriptionStkPush({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber,
    amountKes,
    accountReference: input.username,
    transactionDesc: "Premium subscription",
    failureStatus: "PAYMENT_FAILED",
  });
}
/** Start or upgrade a vendor subscription using the platform Daraja account. */
export async function startVendorSubscription(input: {
  userId: number;
  planSlug: string;
  phoneNumber: string;
}) {
  const planSlug = getVendorPlanSlug(input.planSlug);
  if (!planSlug) throw new Error("The selected vendor plan is not available");
  const plan = getVendorPlan(planSlug);
  const vendor = await prisma.vendorProfile.findUnique({
    where: { userId: input.userId },
    select: { userId: true },
  });
  if (!vendor) throw new Error("Create your vendor profile before selecting a subscription");

  if (plan.amountKes === 0) {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.mPesaSubscription.findFirst({
        where: { userId: input.userId, subscriptionType: "VENDOR", status: { in: ["PENDING", "PAYMENT_PENDING", "RENEWAL_INITIATING", "RECONCILIATION_REQUIRED"] } },
        select: { id: true },
      });
      if (existing) throw new Error("A vendor subscription payment is pending or requires reconciliation; resolve it before switching to Starter.");
      await tx.mPesaSubscription.updateMany({
        where: { userId: input.userId, subscriptionType: "VENDOR", status: { in: ["ACTIVE", "PAST_DUE"] } },
        data: { status: "CANCELLED" },
      });
      const vendorProfile = await tx.vendorProfile.findUnique({
        where: { userId: input.userId },
        select: { suspensionReason: true },
      });
      await tx.vendorProfile.update({
        where: { userId: input.userId },
        data: {
          planSlug,
          ...(vendorProfile?.suspensionReason !== "ADMIN" ? { isActive: true, suspensionReason: null } : {}),
        },
      });
    });
    return { status: "ACTIVE" as const, planSlug, amountKes: 0 };
  }

  const phoneNumber = normalizeKenyanPhone(input.phoneNumber);
  if (!phoneNumber) throw new Error("A valid Kenyan mobile number is required");

  const { subscription, transaction } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:mpesa:vendor-subscription'), ${input.userId})`;
    const existing = await tx.mPesaSubscription.findFirst({
      where: {
        userId: input.userId,
        subscriptionType: "VENDOR",
        status: { in: ["PENDING", "PAYMENT_PENDING", "RENEWAL_INITIATING", "RECONCILIATION_REQUIRED", "ACTIVE", "PAST_DUE"] },
      },
      select: { id: true, status: true },
    });
    if (existing && ["PENDING", "PAYMENT_PENDING", "RENEWAL_INITIATING", "RECONCILIATION_REQUIRED"].includes(existing.status)) {
      throw new Error("A vendor subscription payment is already pending or requires reconciliation");
    }

    const subscription = existing
      ? await tx.mPesaSubscription.update({
          where: { id: existing.id },
          data: {
            planName: planSlug,
            amountKes: plan.amountKes,
            phoneNumber,
            status: "PENDING",
          },
        })
      : await tx.mPesaSubscription.create({
          data: {
            userId: input.userId,
            subscriptionType: "VENDOR",
            planName: planSlug,
            amountKes: plan.amountKes,
            phoneNumber,
            status: "PENDING",
          },
        });
    const transaction = await tx.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber,
        amount: plan.amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
    return { subscription, transaction };
  });

  const result = await initiateSubscriptionStkPush({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber,
    amountKes: plan.amountKes,
    accountReference: `KALO-${input.userId}`,
    transactionDesc: `Kalo ${plan.name} subscription`,
    failureStatus: subscription.currentPeriodEnd ? "PAST_DUE" : "PAYMENT_FAILED",
  });
  return { ...result, planSlug, amountKes: plan.amountKes };
}

/** Send a user-authorized renewal prompt for a due vendor subscription. */
export async function initiateVendorSubscriptionRenewal(input: {
  subscriptionId: string;
  userId: number;
}) {
  const subscription = await prisma.mPesaSubscription.findFirst({
    where: {
      id: input.subscriptionId,
      userId: input.userId,
      subscriptionType: "VENDOR",
      status: { in: ["ACTIVE", "PAST_DUE"] },
    },
  });
  if (!subscription) throw new Error("No renewable vendor subscription was found");

  const claimed = await prisma.mPesaSubscription.updateMany({
    where: { id: subscription.id, userId: input.userId, status: { in: ["ACTIVE", "PAST_DUE"] } },
    data: { status: "RENEWAL_INITIATING" },
  });
  if (claimed.count !== 1) throw new Error("Vendor subscription renewal is already being processed");

  let transaction: { id: string };
  try {
    transaction = await prisma.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber: subscription.phoneNumber,
        amount: subscription.amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
  } catch (error) {
    await prisma.mPesaSubscription.updateMany({
      where: { id: subscription.id, status: "RENEWAL_INITIATING" },
      data: { status: "PAST_DUE" },
    });
    throw error;
  }

  const result = await initiateSubscriptionStkPush({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber: subscription.phoneNumber,
    amountKes: subscription.amountKes,
    accountReference: `KALO-${input.userId}`,
    transactionDesc: "Kalo vendor subscription renewal",
    failureStatus: "PAST_DUE",
  });
  return { ...result, planSlug: getVendorPlanSlug(subscription.planName) as VendorPlanSlug | null };
}

/** Initiate a user-authorized renewal for an existing subscription. */
export async function initiatePremiumSubscriptionRenewal(input: {
  subscriptionId: string;
  userId: number;
}) {
  const subscription = await prisma.mPesaSubscription.findFirst({
    where: {
      id: input.subscriptionId,
      userId: input.userId,
      subscriptionType: "PREMIUM_USERNAME",
      status: { in: ["ACTIVE", "PAST_DUE"] },
    },
  });
  if (!subscription) throw new Error("No renewable subscription was found");

  const claimed = await prisma.mPesaSubscription.updateMany({
    where: { id: subscription.id, userId: input.userId, status: { in: ["ACTIVE", "PAST_DUE"] } },
    data: { status: "RENEWAL_INITIATING" },
  });
  if (claimed.count !== 1) throw new Error("Subscription renewal is already being processed");

  let transaction: { id: string };
  try {
    transaction = await prisma.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber: subscription.phoneNumber,
        amount: subscription.amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
  } catch (error) {
    await prisma.mPesaSubscription.updateMany({
      where: { id: subscription.id, status: "RENEWAL_INITIATING" },
      data: { status: "PAST_DUE" },
    });
    throw error;
  }

  return initiateSubscriptionStkPush({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber: subscription.phoneNumber,
    amountKes: subscription.amountKes,
    accountReference: subscription.username || subscription.id,
    transactionDesc: "Premium renewal",
    failureStatus: "PAST_DUE",
  });
}


const workspaceSubscriptionPlansSchema = z.partialRecord(
  z.enum(["TEAM", "ORGANIZATION"]),
  z.record(
    z.string().min(1),
    z.partialRecord(z.enum(["MONTHLY", "ANNUALLY"]), z.number().int().positive())
  )
);

export type WorkspaceSubscriptionType = "TEAM" | "ORGANIZATION";
export type WorkspaceBillingPeriod = "MONTHLY" | "ANNUALLY";

function loadWorkspaceSubscriptionPlans() {
  let raw: unknown;
  try {
    raw = JSON.parse(requiredEnv("MPESA_SUBSCRIPTION_PLANS_JSON"));
  } catch {
    throw new Error("MPESA_SUBSCRIPTION_PLANS_JSON must contain valid server-side plan pricing");
  }
  const parsed = workspaceSubscriptionPlansSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("MPESA_SUBSCRIPTION_PLANS_JSON has an invalid plan pricing structure");
  }
  return parsed.data;
}

/** Resolve prices only from server configuration; never trust a client-supplied amount. */
export function getWorkspaceSubscriptionAmount(
  subscriptionType: WorkspaceSubscriptionType,
  planName: string,
  billingPeriod: WorkspaceBillingPeriod
): number {
  const amount = loadWorkspaceSubscriptionPlans()[subscriptionType]?.[planName]?.[billingPeriod];
  if (!amount || !Number.isSafeInteger(amount)) {
    throw new Error("The requested M-Pesa subscription plan is not configured");
  }
  return amount;
}

export function listWorkspaceSubscriptionPlans(subscriptionType: WorkspaceSubscriptionType) {
  const plans = loadWorkspaceSubscriptionPlans()[subscriptionType] ?? {};
  return Object.entries(plans).flatMap(([planName, periods]) =>
    Object.entries(periods).map(([billingPeriod, amountKes]) => ({
      planName,
      billingPeriod: billingPeriod as WorkspaceBillingPeriod,
      amountKes,
    }))
  );
}

async function sendWorkspaceSubscriptionPrompt(input: {
  subscriptionId: string;
  transactionId: string;
  phoneNumber: string;
  amountKes: number;
  accountReference: string;
  transactionDesc: string;
}) {
  return initiateSubscriptionStkPush({
    subscriptionId: input.subscriptionId,
    transactionId: input.transactionId,
    phoneNumber: input.phoneNumber,
    amountKes: input.amountKes,
    accountReference: input.accountReference,
    transactionDesc: input.transactionDesc,
    failureStatus: "PAST_DUE",
  });
}

/** Start a first-party M-Pesa subscription for a team or organization. */
export async function startWorkspaceSubscription(input: {
  teamId: number;
  subscriptionType: WorkspaceSubscriptionType;
  planName: string;
  billingPeriod: WorkspaceBillingPeriod;
  phoneNumber: string;
}) {
  const phoneNumber = normalizeKenyanPhone(input.phoneNumber);
  if (!phoneNumber) throw new Error("A valid Kenyan mobile number is required");
  const amountKes = getWorkspaceSubscriptionAmount(
    input.subscriptionType,
    input.planName,
    input.billingPeriod
  );

  const { subscription, transaction } = await prisma.$transaction(async (tx) => {
    // Serialize checkout and lock the workspace lifecycle row. Archived tenants
    // cannot be reactivated through billing, but suspended tenants retain a
    // payment path so dues can be resolved before Platform Owner restoration.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:mpesa:workspace-subscription'), ${input.teamId})`;
    const workspaceRows = await tx.$queryRaw<Array<{ isOrganization: boolean; tenantLifecycleStatus: string }>>` 
      SELECT "isOrganization", "tenantLifecycleStatus"::TEXT AS "tenantLifecycleStatus"
      FROM "Team" WHERE "id" = ${input.teamId} FOR SHARE
    `;
    const workspace = workspaceRows[0];
    if (!workspace || workspace.tenantLifecycleStatus === "ARCHIVED") {
      throw new Error("Workspace is archived; subscription checkout is unavailable");
    }
    if ((input.subscriptionType === "ORGANIZATION") !== workspace.isOrganization) {
      throw new Error("Subscription type does not match the workspace");
    }
    const existing = await tx.mPesaSubscription.findFirst({
      where: {
        teamId: input.teamId,
        subscriptionType: input.subscriptionType,
        status: { in: ["PENDING", "PAYMENT_PENDING", "RENEWAL_INITIATING", "RECONCILIATION_REQUIRED", "ACTIVE", "PAST_DUE"] },
      },
      select: { id: true },
    });
    if (existing) throw new Error("A pending or active subscription already exists for this workspace");

    const subscription = await tx.mPesaSubscription.create({
      data: {
        teamId: input.teamId,
        subscriptionType: input.subscriptionType,
        planName: input.planName,
        amountKes,
        phoneNumber,
        billingPeriod: input.billingPeriod,
        billingMode: "SEATS",
        status: "PENDING",
      },
    });
    const transaction = await tx.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber,
        amount: amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
    return { subscription, transaction };
  });

  return sendWorkspaceSubscriptionPrompt({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber,
    amountKes,
    accountReference: `${input.subscriptionType === "ORGANIZATION" ? "ORG" : "TEAM"}-${input.teamId}`,
    transactionDesc: "KALO workspace subscription",
  });
}

/** Send a new customer-authorized STK prompt for a due workspace subscription. */
export async function initiateWorkspaceSubscriptionRenewal(input: { subscriptionId: string; teamId: number }) {
  const subscription = await prisma.mPesaSubscription.findFirst({
    where: {
      id: input.subscriptionId,
      teamId: input.teamId,
      subscriptionType: { in: ["TEAM", "ORGANIZATION"] },
      status: { in: ["ACTIVE", "PAST_DUE"] },
    },
  });
  if (!subscription) throw new Error("No renewable workspace subscription was found");
  const workspace = await prisma.team.findUnique({
    where: { id: input.teamId },
    select: { isOrganization: true, tenantLifecycleStatus: true },
  });
  if (!workspace || workspace.tenantLifecycleStatus === "ARCHIVED") {
    throw new Error("Workspace is archived; subscription renewal is unavailable");
  }
  if ((subscription.subscriptionType === "ORGANIZATION") !== workspace.isOrganization) {
    throw new Error("Subscription type does not match the workspace");
  }

  const claimed = await prisma.mPesaSubscription.updateMany({
    where: {
      id: subscription.id,
      teamId: input.teamId,
      status: { in: ["ACTIVE", "PAST_DUE"] },
    },
    data: { status: "RENEWAL_INITIATING" },
  });
  if (claimed.count !== 1) throw new Error("Subscription renewal is already being processed");

  let transaction: { id: string };
  try {
    transaction = await prisma.mPesaTransaction.create({
      data: {
        subscriptionId: subscription.id,
        phoneNumber: subscription.phoneNumber,
        amount: subscription.amountKes,
        source: "subscription-payment",
        status: "INITIATING",
      },
    });
  } catch (error) {
    await prisma.mPesaSubscription.updateMany({
      where: { id: subscription.id, status: "RENEWAL_INITIATING" },
      data: { status: "PAST_DUE" },
    });
    throw error;
  }

  return sendWorkspaceSubscriptionPrompt({
    subscriptionId: subscription.id,
    transactionId: transaction.id,
    phoneNumber: subscription.phoneNumber,
    amountKes: subscription.amountKes,
    accountReference: `${subscription.subscriptionType}-${subscription.teamId}`,
    transactionDesc: "KALO subscription renewal",
  });
}
