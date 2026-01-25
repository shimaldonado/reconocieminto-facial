// interview-filter-ui/lib/schedule-mock.ts
import { DayAvailability, Slot } from "@/types";

const CAPACITY = 3;

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

function isoDate(year: number, month1: number, day: number) {
  return `${year}-${pad(month1)}-${pad(day)}`;
}

function statusFromBooked(booked: number): "green" | "yellow" | "red" {
  if (booked >= CAPACITY) return "red";
  if (booked >= 2) return "yellow";
  return "green";
}

export function getMonthlyAvailabilityMock(year: number, month1: number): DayAvailability[] {
  const daysInMonth = new Date(year, month1, 0).getDate();
  const out: DayAvailability[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const booked = Math.floor(Math.random() * 4); // 0..3
    out.push({
      date: isoDate(year, month1, d),
      booked,
      capacity: CAPACITY,
      status: statusFromBooked(booked),
    });
  }

  return out;
}

export function getSlotsForDateMock(_dateISO: string): Slot[] {
  const base = ["09:00", "11:00", "15:00"];
  return base.map((t) => ({
    time: t,
    status: Math.random() > 0.55 ? "booked" : "available",
  }));
}
