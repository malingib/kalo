import { z } from "zod";

import type { TRPCError } from "@trpc/server";

type ErrorShape = {
  message: string;
  code: number;
  data: {
    code: string;
    httpStatus: number;
    path?: string;
    [key: string]: unknown;
  };
};

type ErrorFormatterOptions = {
  shape: ErrorShape;
  error: TRPCError;
  type: "query" | "mutation" | "subscription" | "unknown";
  path: string | undefined;
  input: unknown;
  ctx: unknown;
};

export function errorFormatter({ shape, error }: ErrorFormatterOptions): ErrorShape {
  const zodError = asZodError(error.cause);
  if (zodError) {
    return {
      message: "Invalid input",
      code: 400,
      data: {
        code: "BAD_REQUEST",
        httpStatus: 400,
        path: shape.data.path,
        zodError: z.flattenError(zodError),
      },
    };
  }
  return shape;
}

// Zod 4's ZodError no longer extends Error, so tRPC's TRPCError re-wraps it as an
// UnknownCauseError and `instanceof z.ZodError` no longer holds. Detect it
// structurally instead: a real parse error carries an `issues` array, while an
// empty ZodError constructed directly keeps only its `name`.
function asZodError(cause: unknown): z.core.$ZodError | null {
  if (cause instanceof z.ZodError) {
    return cause;
  }
  if (typeof cause !== "object" || cause === null) {
    return null;
  }
  const candidate = cause as { name?: unknown; issues?: unknown };
  if (Array.isArray(candidate.issues)) {
    return cause as z.core.$ZodError;
  }
  if (candidate.name === "ZodError") {
    return new z.core.$ZodError([]);
  }
  return null;
}
