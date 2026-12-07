import { IS_PRODUCTION } from "@kalo/lib/constants";
import type { TaskHandler, TaskTypes } from "../tasker";

/**
 * This is a map of all the tasks that the Tasker can handle.
 * The keys are the TaskTypes and the values are the task handlers.
 * The task handlers are imported dynamically to avoid circular dependencies.
 */
const tasks: Record<TaskTypes, () => Promise<TaskHandler>> = {
  sendWebhook: () => import("./sendWebook").then((module) => module.sendWebhook),
  triggerHostNoShowWebhook: () =>
    import("./triggerNoShow/triggerHostNoShow").then((module) => module.triggerHostNoShow),
  triggerGuestNoShowWebhook: () =>
    import("./triggerNoShow/triggerGuestNoShow").then((module) => module.triggerGuestNoShow),
  sendSms: () => Promise.resolve(() => Promise.reject(new Error("Not implemented"))),
  translateEventTypeData: () =>
    import("./translateEventTypeData").then((module) => module.translateEventTypeData),
  // Legacy queued CRM tasks are intentionally consumed without dispatching to retired CRM providers.
  createCRMEvent: () => Promise.resolve(async () => undefined),
  // Analytics provider integrations have been retired; keep the task key for queued-job compatibility.
  sendAnalyticsEvent: () => Promise.resolve(async () => undefined),
  sendAwaitingPaymentEmail: () =>
    import("./sendAwaitingPaymentEmail").then((module) => module.sendAwaitingPaymentEmail),
  bookingAudit: () => import("./bookingAudit").then((module) => module.bookingAudit),
  webhookDelivery: () => import("./webhookDelivery").then((module) => module.webhookDelivery),
};

export const tasksConfig = {
  createCRMEvent: {
    minRetryIntervalMins: IS_PRODUCTION ? 10 : 1,
    maxAttempts: 10,
  },
  webhookDelivery: {
    minRetryIntervalMins: IS_PRODUCTION ? 5 : 1,
    maxAttempts: 3,
  },
};
export default tasks;
