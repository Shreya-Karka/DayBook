import { apiFetch, jsonBody } from "@/lib/http-client";
import type { CreateWorkspaceInput } from "./workspace.schemas";
import type { WorkspaceDto } from "./workspace.types";

/** Browser-side client for the workspace endpoints. */
export const workspaceApi = {
  list: () => apiFetch<WorkspaceDto[]>("/api/workspaces"),
  create: (input: CreateWorkspaceInput) =>
    apiFetch<WorkspaceDto>("/api/workspaces", { method: "POST", body: jsonBody(input) }),
};
