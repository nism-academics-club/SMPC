import { missingEnvWarnings } from "@/lib/env";

/** Runs once when a server instance starts. Development works without any variables, so stay quiet there. */
export function register() {
  if (process.env.NODE_ENV !== "production") return;
  for (const warning of missingEnvWarnings()) console.warn(warning);
}
