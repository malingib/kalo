import process from "node:process";
import logger from "@kalo/lib/logger";
import { addDnsRecord, deleteDnsRecord } from "./deploymentServices/cloudflare";
import {
  createDomain as createVercelDomain,
  deleteDomain as deleteVercelDomain,
} from "./deploymentServices/vercel";

const log = logger.getSubLogger({ prefix: ["domainManager/organization"] });
export const deleteDomain = async (slug: string) => {
  const domain = `${slug}.${subdomainSuffix()}`;
  // We must have some domain deleted
  let isDomainDeleted = false;

  // TODO: Ideally we should start storing the DNS and domain entries in DB for each organization
  // A separate DNS record is optional but if we have it, we must have it deleted
  let isDnsRecordDeleted = true;
  if (process.env.VERCEL_URL) {
    isDomainDeleted = await deleteVercelDomain(domain);
  }

  if (process.env.CLOUDFLARE_DNS) {
    isDnsRecordDeleted = await deleteDnsRecord(domain);
  }
  return isDomainDeleted && isDnsRecordDeleted;
};

export const createDomain = async (slug: string) => {
  const domain = `${slug}.${subdomainSuffix()}`;

  // We must have some domain configured
  let domainConfigured = false;

  // A separate DNS record is optional but if we have it, we must have it configured
  let dnsConfigured = true;

  if (process.env.VERCEL_URL) {
    domainConfigured = await createVercelDomain(domain);
  }

  if (process.env.CLOUDFLARE_DNS) {
    dnsConfigured = await addDnsRecord(domain);
  }

  return domainConfigured && dnsConfigured;
};

export const renameDomain = async (oldSlug: string | null, newSlug: string) => {
  // Never remove the currently working domain unless the replacement is confirmed.
  // createDomain can return false when one of the configured providers fails.
  const replacementCreated = await createDomain(newSlug);
  if (!replacementCreated) {
    throw new Error(`Could not configure replacement domain for organisation slug: ${newSlug}`);
  }

  if (oldSlug && oldSlug !== newSlug) {
    try {
      const oldDomainDeleted = await deleteDomain(oldSlug);
      if (!oldDomainDeleted) {
        log.error(`renameDomain: Replacement domain ${newSlug} is active, but old domain ${oldSlug} still needs manual cleanup`);
      }
    } catch (_e) {
      log.error(`renameDomain: Replacement domain ${newSlug} is active, but failed to delete old domain ${oldSlug}. Do a manual deletion if needed`);
    }
  }
};
