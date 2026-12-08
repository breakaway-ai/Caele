import { dataMode } from "@/lib/env";
import { MockRepo } from "./mock-repo";
import { SupabaseRepo } from "./supabase-repo";
import type { Repo } from "./types";

let repo: Repo | undefined;

export function getRepo(): Repo {
  if (!repo) repo = dataMode() === "supabase" ? new SupabaseRepo() : new MockRepo();
  return repo;
}

/** Tests and the demo reset swap the process-wide repository. */
export function setRepo(next: Repo | null) {
  repo = next ?? undefined;
}
