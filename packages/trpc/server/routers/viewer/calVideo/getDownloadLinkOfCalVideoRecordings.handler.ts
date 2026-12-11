import { TRPCError } from "@trpc/server";

import type { GetDownloadLinkOfCalVideoRecordingsHandlerOptions } from "./types";

export const getDownloadLinkOfCalVideoRecordingsHandler = async (
  _options: GetDownloadLinkOfCalVideoRecordingsHandlerOptions
) => {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Video recording integrations are no longer available.",
  });
};
