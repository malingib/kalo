import { readCredentialKey } from "@kalo/features/credentials/services/CredentialDataService";
import { prisma } from "@kalo/prisma";

const apply = process.argv.includes("--apply");
const batchSize = 100;

async function main() {
  let cursor = 0;
  let scanned = 0;
  let migrated = 0;
  let rotated = 0;

  while (true) {
    const batch = await prisma.credential.findMany({
      where: { id: { gt: cursor } },
      orderBy: { id: "asc" },
      take: batchSize,
      select: { id: true, type: true, key: true, encryptedKey: true },
    });

    if (batch.length === 0) break;

    for (const credential of batch) {
      const result = readCredentialKey(credential);
      scanned += 1;

      if (!result.migratedLegacy && !result.rotated) continue;

      if (apply) {
        await prisma.credential.update({
          where: { id: credential.id },
          data: {
            key: {},
            encryptedKey: result.encryptedKey,
          },
        });
      }

      if (result.migratedLegacy) migrated += 1;
      if (result.rotated) rotated += 1;
    }

    cursor = batch[batch.length - 1].id;
    console.info(
      `Scanned ${scanned} credential records; ${migrated} legacy records to migrate; ${rotated} records to rotate`
    );
  }

  console.info(
    `${apply ? "Applied" : "Dry run complete"}: scanned=${scanned}, migrated=${migrated}, rotated=${rotated}`
  );
  if (!apply) console.info("Run again with --apply to persist encrypted envelopes and clear legacy plaintext values.");
}

main()
  .catch((error) => {
    console.error("Credential encryption migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
