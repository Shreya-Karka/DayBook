import "server-only";
import { prisma } from "@/server/db/prisma";

const settingsSelect = {
  workdayStartMin: true,
  workdayEndMin: true,
  workDays: true,
  lunchStartMin: true,
  lunchEndMin: true,
  timeZone: true,
  timeZoneSetByUser: true,
  locale: true,
  clock: true,
  weekStart: true,
} as const;

export function findSettings(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, select: settingsSelect });
}

export function saveSettings(
  userId: string,
  data: Partial<{
    workdayStartMin: number;
    workdayEndMin: number;
    workDays: number[];
    lunchStartMin: number | null;
    lunchEndMin: number | null;
    timeZone: string;
    timeZoneSetByUser: boolean;
    locale: string | null;
    clock: string | null;
    weekStart: number | null;
  }>,
) {
  return prisma.user.update({ where: { id: userId }, data, select: settingsSelect });
}
