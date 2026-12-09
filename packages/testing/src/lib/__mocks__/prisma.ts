import { readFileSync } from "node:fs";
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

    // Prismock does not correctly evaluate the combined OR + AND filter
    // used by getWebhooks. Evaluate that filter against fixture rows instead
    // of dropping it (which would include unrelated or inactive webhooks).
    if (where?.OR && where.AND) {
      const orConditions = Array.isArray(where.OR) ? where.OR : [where.OR];
      const andConditions = Array.isArray(where.AND) ? where.AND : [where.AND];
      const selectedFields = args.select ? Object.keys(args.select) : [];
      const filterFields = [
        ...new Set([
          ...orConditions.flatMap((condition: Record<string, unknown>) => Object.keys(condition)),
          ...andConditions.flatMap((condition: Record<string, unknown>) => Object.keys(condition)),
        ]),
      ];
      const select = args.select
        ? {
            ...args.select,
            ...Object.fromEntries(filterFields.map((field) => [field, true])),
          }
        : undefined;

      // Query each OR branch independently so Prismock applies the simple
      // branch predicate natively. Merge by primary key, then apply the AND
      // predicates below. This preserves Prisma's OR/AND semantics without
      // dropping either side of the filter.
      const branchRows = await Promise.all(
        orConditions.map((condition: Record<string, unknown>) =>
          __findManyWebhook(
            {
              ...args,
              where: condition,
              ...(select ? { select } : {}),
            },
            ...rest.slice(1)
          )
        )
      );
      const rows = Array.from(
        new Map(
          branchRows
            .flat()
            .map((row: Record<string, unknown>) => [row.id, row])
        ).values()
      );

      const matchesCondition = (row: Record<string, any>, condition: Record<string, any>) =>
        Object.entries(condition).every(([field, filter]) => {
          if (filter && typeof filter === "object") {
            if ("has" in filter) {
              return Array.isArray(row[field]) && row[field].includes(filter.has);
            }
            if ("in" in filter) {
              return Array.isArray(filter.in) && filter.in.includes(row[field]);
            }
            if ("equals" in filter) {
              return row[field] === filter.equals;
            }
            if ("not" in filter) {
              return row[field] !== filter.not;
            }
            return false;
          }
          return row[field] === filter;
        });

      const filteredRows = rows.filter((row: Record<string, any>) =>
        andConditions.every((condition: Record<string, any>) => matchesCondition(row, condition))
      );

      if (!args.select) return filteredRows;
      return filteredRows.map((row: Record<string, unknown>) =>
        Object.fromEntries(selectedFields.map((field) => [field, row[field]]))
      );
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

  // Prisma interactive transactions receive a transaction-scoped client.
  // Keep its raw-query behaviour aligned with the root mock (including
  // per-test spies) so tenant lifecycle checks see the same fixture result.
  const originalTransaction = prismockInstance.$transaction.bind(prismockInstance);
  Object.defineProperty(prismockInstance, "$transaction", {
    value: (transaction: unknown, ...rest: unknown[]) => {
      if (typeof transaction !== "function") {
        return originalTransaction(transaction, ...rest);
      }

      return originalTransaction(
        (tx: Record<string, unknown>) => {
          if (tx !== prismockInstance) {
            Object.defineProperty(tx, "$queryRaw", {
              value: (...args: unknown[]) => (prismaMockProxy as any).$queryRaw(...args),
              writable: true,
              configurable: true,
            });
          }
          return transaction(tx);
        },
        ...rest
      );
    },
    writable: true,
    configurable: true,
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
