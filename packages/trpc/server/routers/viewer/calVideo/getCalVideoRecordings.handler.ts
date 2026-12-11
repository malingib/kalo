import type { TrpcSessionUser } from "@kalo/trpc/server/types";

import { TRPCError } from "@trpc/server";

import type { TGetCalVideoRecordingsInputSchema } from "./getCalVideoRecordings.schema";

type GetCalVideoRecordingsOptions = {
  ctx: {
    user: NonNullable<TrpcSessionUser>;
  };
  input: TGetCalVideoRecordingsInputSchema;
};

export const getCalVideoRecordingsHandler = async (_options: GetCalVideoRecordingsOptions) => {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Video recording integrations are no longer available.",
  });
};
