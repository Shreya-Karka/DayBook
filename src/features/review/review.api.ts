import { apiFetch } from "@/lib/http-client";
import { reviewKey, type WeekReviewDto } from "./review.types";

/** Browser-side client for the weekly review (DB-201). */
export const reviewApi = {
  get: (workspaceId: string, week: string) => apiFetch<WeekReviewDto>(reviewKey(workspaceId, week)),
};
