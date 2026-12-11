import { TRPCError } from "@trpc/server";

import type { GetCalVideoRecordingsOptions } from "./types";

export const getCalVideoRecordingsHandler = async (_options: GetCalVideoRecordingsOptions) => {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Video recording integrations are no longer available.",
  });
};
