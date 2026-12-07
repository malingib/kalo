export const VENDOR_GRACE_PERIOD_DAYS = 7;

export const VENDOR_PLANS = {
  starter: { name: "Starter", amountKes: 0, maxServices: 3, whatsappAutomation: false, inventory: false },
  basic: { name: "Basic", amountKes: 1000, maxServices: 10, whatsappAutomation: false, inventory: true },
  professional: { name: "Professional", amountKes: 2500, maxServices: 30, whatsappAutomation: true, inventory: true },
  business: { name: "Business", amountKes: 5000, maxServices: null, whatsappAutomation: true, inventory: true },
} as const;

export type VendorPlanSlug = keyof typeof VENDOR_PLANS;

export function getVendorPlan(planSlug: string) {
  return VENDOR_PLANS[planSlug as VendorPlanSlug] ?? VENDOR_PLANS.starter;
}

export function getVendorPlanSlug(planName: string): VendorPlanSlug | null {
  const normalized = planName.trim().toLowerCase();
  const match = Object.entries(VENDOR_PLANS).find(([slug, plan]) =>
    slug === normalized || plan.name.toLowerCase() === normalized
  );
  return match ? (match[0] as VendorPlanSlug) : null;
}

export function getVendorGraceDeadline(periodEnd: Date) {
  return new Date(periodEnd.getTime() + VENDOR_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
}

export function canCreateVendorService(planSlug: string, currentServiceCount: number) {
  const limit = getVendorPlan(planSlug).maxServices;
  return limit === null || currentServiceCount < limit;
}
