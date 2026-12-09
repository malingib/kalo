import { readFileSync } from "node:fs";
import logger from "@kalo/lib/logger";
import type { PrismaClient } from "@kalo/prisma";
import * as selects from "@kalo/prisma/selects";
import type { DMMF } from "@prisma/client/runtime/client";
import { getDMMF } from "@prisma/internals";
import { createPrismock } from "prismock/build/main/lib/client";
import { beforeEach, vi } from "vitest";

vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost:5432/testdb");

const handlePrismockBugs = (prismock: any) => {
  const __findManyWebhook = prismock.webhook.findMany;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  prismock.webhook.findMany = async (...rest: any[]) => {
    const args = rest[0];
    const where = args?.where;

    // Prismock does not evaluate a combined OR + AND filter correctly.
    // Preserve the OR scope in Prismock, then apply the two simple AND
    // predicates used by getWebhooks. Never drop the where clause: doing so
    // leaks unrelated/inactive webhook fixtures into booking tests.
    if (where?.OR && where.AND) {
      const conditions = Array.isArray(where.AND) ? where.AND : [where.AND];
      const supportedConditions = conditions.every(
        (condition: Record<string, unknown>) =>
          condition &&
          Object.keys(condition).every((key) => key === "eventTriggers" || key === "active")
      );

      if (supportedConditions) {
        const selectedFields = args.select ? Object.keys(args.select) : [];
        const rows = await __findManyWebhook(
          {
            ...args,
            where: { OR: where.OR },
            ...(args.select
              ? {
                  select: {
                    ...args.select,
                    eventTriggers: true,
                    active: true,
                  },
                }
              : {}),
          },
          ...rest.slice(1)
        );

        const filteredRows = rows.filter((row: Record<string, unknown>) =>
          conditions.every((condition: Record<string, any>) =>
            Object.entries(condition).every(([field, filter]) => {
              if (field === "eventTriggers" && filter?.has !== undefined) {
                return Array.isArray(row.eventTriggers) && row.eventTriggers.includes(filter.has);
              }
              if (field === "active" && filter?.equals !== undefined) {
                return row.active === filter.equals;
              }
              return false;
            })
          )
        );

        if (!args.select) return filteredRows;
        return filteredRows.map((row: Record<string, unknown>) =>
          Object.fromEntries(selectedFields.map((field) => [field, row[field]]))
        );
      }
    }

    return __findManyWebhook(...rest);
  };
};

let prismockInstance: any;
const proxyTarget = {} as PrismaClient;

const prismaMockProxy = new Proxy(proxyTarget, {
  get(target, prop) {
    if (!prismockInstance) {
      throw new Error("Prismock not initialized yet");
    }
    if (prop in target) {
      return (target as any)[prop];
    }
    return prismockInstance[prop];
  },
  getOwnPropertyDescriptor(target, prop) {
    if (!prismockInstance) {
      return undefined;
    }
    const targetDescriptor = Object.getOwnPropertyDescriptor(target, prop);
    if (targetDescriptor) {
      return targetDescriptor;
    }
    return Object.getOwnPropertyDescriptor(prismockInstance, prop);
  },
  has(target, prop) {
    if (!prismockInstance) {
      return false;
    }
    if (prop in target) {
      return true;
    }
    return prop in prismockInstance;
  },
  ownKeys(_target) {
    if (!prismockInstance) {
      return [];
    }
    return Reflect.ownKeys(prismockInstance);
  },
  set(target, prop, value) {
    if (!prismockInstance) {
      throw new Error("Prismock not initialized yet");
    }
    (target as any)[prop] = value;
    return true;
  },
});

vi.mock("@kalo/prisma", async (importOriginal) => {
  const original = await importOriginal<typeof import("@kalo/prisma/client")>();
  const { Prisma } = original;

  const schemaContent = readFileSync("packages/prisma/schema.prisma", "utf-8");
  const dmmf = await getDMMF({ datamodel: schemaContent });
  const PrismaWithDMMF = { ...Prisma, dmmf };

  const PrismockClientClass = createPrismock(
    PrismaWithDMMF as unknown as typeof Prisma & { dmmf: DMMF.Document }
  );

  prismockInstance = new PrismockClientClass();

  // Prismock cannot execute raw SQL. Booking tests use fixtures without tenant lifecycle
  // records by default, so model the raw tenant lookup as an empty result. Tests that
  // exercise tenant suspension/archive must override $queryRaw with vi.spyOn and assert
  // that the booking write is rejected.
  Object.defineProperty(prismockInstance, "$queryRaw", {
    value: async () => [],
    writable: true,
    configurable: true,
    enumerable: false,
  });

  return {
    default: prismaMockProxy,
    prisma: prismaMockProxy,
    readonlyPrisma: prismaMockProxy,
    ...selects,
  };
});

beforeEach(() => {
  if (prismockInstance) {
    prismockInstance.reset();
    handlePrismockBugs(prismockInstance);
  }
});

export default prismaMockProxy;
