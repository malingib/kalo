import { z } from "zod";

const domainSchema = z.string().trim().toLowerCase().max(253).regex(
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
  "Enter a valid fully-qualified domain name"
);

export const ZRegisterOrganizationDomainSchema = z.object({ domain: domainSchema });
export const ZOrganizationDomainSchema = z.object({ domain: domainSchema });
export const ZSetPrimaryOrganizationDomainSchema = z.object({ domain: domainSchema });
