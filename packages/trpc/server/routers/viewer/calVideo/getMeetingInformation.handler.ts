import type { TrpcSessionUser } from "@kalo/trpc/server/types";

import { TRPCError } from "@trpc/server";

import type { TGetMeetingInformationInputSchema } from "./getMeetingInformation.schema";

type GetMeetingInformationOptions = {
  ctx: {
    user: NonNullable<TrpcSessionUser>;
  };
  input: TGetMeetingInformationInputSchema;
};

export const getMeetingInformationHandler = async (_options: GetMeetingInformationOptions) => {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Video conferencing integrations are no longer available.",
  });
};
