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
const installRawQueryMock = (instance: any) => {
  Object.defineProperty(instance, "$queryRaw", {
    value: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const sql = Array.from(strings).join("?");
      if (sql.includes('FROM "Webhook"') && sql.includes('"eventTriggers"')) {
        const [
          platformTrigger,
          userIdNotNull,
          userId,
          userTrigger,
          eventTypeIdNotNull,
          eventTypeId,
          eventTrigger,
          parentEventTypeIdNotNull,
          parentEventTypeId,
          parentTrigger,
          teamIdsNotNull,
          teamIdsNonEmpty,
          teamIds,
          teamTrigger,
          oauthClientIdNotNull,
          oauthClientId,
          oauthTrigger,
        ] = values;
        const rows = await instance.webhook.findMany();
        console.info("[Prismock webhook raw query]", {
          valuesCount: values.length,
          rowCount: rows.length,
          values: values.map((value) =>
            Array.isArray(value) ? `array:${value.length}` : value
          ),
          rows: rows.slice(0, 5).map((row: any) => ({
            id: row.id,
            active: row.active,
            platform: row.platform,
            userId: row.userId,
            eventTypeId: row.eventTypeId,
            teamId: row.teamId,
            eventTriggers: row.eventTriggers,
          })),
        });
        const matchesTrigger = (row: any, trigger: unknown) =>
          Array.isArray(row.eventTriggers) && row.eventTriggers.includes(trigger);
        const matches: Array<{ row: any; priority: number }> = [];

        for (const row of rows) {
          if (row.active === false) continue;
          if (row.platform === true && matchesTrigger(row, platformTrigger)) {
            matches.push({ row, priority: 1 });
          }
          if (
            userIdNotNull != null &&
            userId != null &&
            row.userId === userId &&
            row.platform !== true &&
            matchesTrigger(row, userTrigger)
          ) {
            matches.push({ row, priority: 2 });
          }
          if (
            eventTypeIdNotNull != null &&
            eventTypeId != null &&
            row.eventTypeId === eventTypeId &&
            row.platform !== true &&
            matchesTrigger(row, eventTrigger)
          ) {
            matches.push({ row, priority: 3 });
          }
          if (
            parentEventTypeIdNotNull != null &&
            parentEventTypeId != null &&
            row.eventTypeId === parentEventTypeId &&
            row.platform !== true &&
            matchesTrigger(row, parentTrigger)
          ) {
            matches.push({ row, priority: 4 });
          }
          if (
            teamIdsNotNull != null &&
            teamIdsNonEmpty != null &&
            Array.isArray(teamIds) &&
            teamIds.length > 0 &&
            teamIds.includes(row.teamId) &&
            row.platform !== true &&
            matchesTrigger(row, teamTrigger)
          ) {
            matches.push({ row, priority: 5 });
          }
          if (
            oauthClientIdNotNull != null &&
            oauthClientId != null &&
            row.platformOAuthClientId === oauthClientId &&
            row.platform !== true &&
            matchesTrigger(row, oauthTrigger)
          ) {
            matches.push({ row, priority: 6 });
          }
        }

        matches.sort(
          (a, b) => a.priority - b.priority || String(a.row.id).localeCompare(String(b.row.id))
        );
        return matches.map(({ row, priority }) => ({
          id: row.id,
          subscriberUrl: row.subscriberUrl,
          payloadTemplate: row.payloadTemplate ?? null,
          appId: row.appId ?? null,
          secret: row.secret ?? null,
          time: row.time ?? null,
          timeUnit: row.timeUnit ?? null,
          eventTriggers: row.eventTriggers,
          version: row.version ?? "2021-10-20",
          priority,
        }));
      }
      return [];
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
};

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

  // Prismock cannot execute raw SQL; install the fixture-aware query contract.
  installRawQueryMock(prismockInstance);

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
    installRawQueryMock(prismockInstance);
  }
});

export default prismaMockProxy;
