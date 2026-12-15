import { apiFetch, jsonBody } from "@/lib/http-client";
import type { PlanItemsInput } from "./scheduling.schemas";
import type { PlanPreviewDto, PlanResultDto } from "./scheduling.types";
import { planKey } from "./scheduling.types";

/** Browser-side client for "Plan it for me" (DB-31). */
export const planApi = {
  preview: (workspaceId: string, missed = false) =>
    apiFetch<PlanPreviewDto>(`${planKey(workspaceId)}${missed ? "?missed=1" : ""}`),
  apply: (workspaceId: string, input: PlanItemsInput) =>
    apiFetch<PlanResultDto>(planKey(workspaceId), { method: "POST", body: jsonBody(input) }),
  undo: (workspaceId: string, input: PlanItemsInput) =>
    apiFetch<PlanResultDto>(`${planKey(workspaceId)}/undo`, {
      method: "POST",
      body: jsonBody(input),
    }),
};
