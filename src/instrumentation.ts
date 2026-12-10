import { isBuildPhase, validateEnv } from "@/server/config/env";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs" && !isBuildPhase()) {
    validateEnv();
  }
}
