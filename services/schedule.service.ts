import { http } from "@/services/http";
import { DayAvailability, Slot } from "@/types";

type MonthlyResp = {
  year: number;
  month: number;
  capacity_per_day: number;
  days: Array<{
    date: string;
    booked: number;
    capacity: number;
    status: "green" | "yellow" | "red";
  }>;
};

type SlotsResp = {
  date: string;
  capacity_per_day: number;
  booked: number;
  slots: Array<{
    time: string;
    status: "available" | "booked";
  }>;
};

type MyBookingResp = {
  hasBooking: boolean;
  booking_id?: number;
  date?: string;
  time?: string;
};

// ✅ AGREGADO: Tipos para admin
type AdminSlotsResp = {
  date: string;
  slots: Array<{
    id: number;
    date: string;
    time: string;
    enabled: boolean;
  }>;
};

type AdminUpsertSlotReq = {
  date: string;
  time: string;
  enabled: boolean;
};

function toHHMM(t: string) {
  if (!t) return t;
  return t.length >= 5 ? t.slice(0, 5) : t;
}

export const scheduleService = {
  async getMonthlyAvailability(year: number, month: number): Promise<DayAvailability[]> {
    const res = await http.get<MonthlyResp>("/schedule/monthly", {
      params: { year, month },
    });
    return res.data.days as unknown as DayAvailability[];
  },

  async getSlots(dateISO: string): Promise<Slot[]> {
    const res = await http.get<SlotsResp>("/schedule/slots", {
      params: { date: dateISO },
    });
    return res.data.slots.map((s) => ({
      time: toHHMM(s.time),
      status: s.status,
    }));
  },

  async confirmSchedule(payload: {
    candidate_email: string;
    date: string;
    time: string;
  }) {
    const time = payload.time.length === 5 ? `${payload.time}:00` : payload.time;
    const res = await http.post("/schedule/confirm", {
      ...payload,
      time,
    });
    return res.data;
  },

  async getMyBooking(email: string): Promise<MyBookingResp> {
    const res = await http.get<MyBookingResp>("/schedule/my-booking", {
      params: { email },
    });
    return res.data;
  },

  // ✅ AGREGADO: Métodos para admin
  async adminGetSlots(dateISO: string): Promise<AdminSlotsResp> {
    const res = await http.get<AdminSlotsResp>("/admin/schedule/slots", {
      params: { date: dateISO },
    });
    return res.data;
  },

  async adminUpsertSlot(payload: AdminUpsertSlotReq) {
    const res = await http.post("/admin/schedule/slots", payload);
    return res.data;
  },

  async adminDeleteSlot(slotId: number) {
    const res = await http.delete(`/admin/schedule/slots/${slotId}`);
    return res.data;
  },
};