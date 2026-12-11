import { TRPCError } from "@trpc/server";

import type { WithSession } from "../../../createContext";
import type { TGetDownloadLinkOfCalVideoRecordingsInputSchema } from "./getDownloadLinkOfCalVideoRecordings.schema";

type GetDownloadLinkOfCalVideoRecordingsHandlerOptions = {
  ctx: WithSession;
  input: TGetDownloadLinkOfCalVideoRecordingsInputSchema;
};

export const getDownloadLinkOfCalVideoRecordingsHandler = async (
  _options: GetDownloadLinkOfCalVideoRecordingsHandlerOptions
) => {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Video recording integrations are no longer available.",
  });
};
