import dotEnv from "dotenv";
import { exec as execCb } from "node:child_process";
import { promisify } from "node:util";


dotEnv.config({ path: "../../.env" });

const exec = promisify(execCb);

/**
 * TODO: re-write this when Prisma.io gets a programmatic migration API
 * Thanks to @olalonde for the idea.
 * @see https://github.com/prisma/prisma/issues/4703#issuecomment-1447354363
 */
async function main(): Promise<void> {
  if (process.env.SKIP_DB_MIGRATIONS === "1") {
    console.info("SKIP_DB_MIGRATIONS set, skipping migrations");
    return;
  }
  // Vercel builds are immutable build steps, not database release steps.
  // Running migrations while compiling a deployment couples availability to
  // the production DB and can mutate it before the new build is ready. Apply
  // migrations through the dedicated release workflow instead.
  if (process.env.VERCEL === "1") {
    console.info("Vercel build detected, skipping database migrations");
    return;
  }
  // Preview deployments must never run schema migrations against production data.
  // A preview database is intentionally not provisioned for this project, so
  // Preview builds stop here even if inherited environment variables are present.
  if (process.env.VERCEL_ENV === "preview") {
    console.info("Vercel Preview detected, skipping database migrations");
    return;
  }
  if (!process.env.DATABASE_URL) {
    console.info("No DATABASE_URL found, skipping migrations");
    return;
  }
  if (!process.env.DATABASE_DIRECT_URL) {
    console.info("No DATABASE_DIRECT_URL found, skipping migrations");
    return;
  }
  // Load Prisma only after the build-environment guards above. This keeps
  // Vercel compilation independent of database adapters and generated client
  // initialization.
  const { isPrismaAvailableCheck } = await import("./is-prisma-available-check");
  if (!(await isPrismaAvailableCheck())) {
    console.info("Prisma can't be initialized, skipping migrations");
    return;
  }
  // throws an error if migration fails
  const { stdout, stderr } = await exec("yarn prisma migrate deploy", {
    env: {
      ...process.env,
    },
  });
  console.log(stdout);
  console.error(stderr);
}

main().catch((e) => {
  console.error(e.stdout || e.stderr || e.message);
  process.exit(1);
});
