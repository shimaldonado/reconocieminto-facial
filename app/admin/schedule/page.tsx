"use client";

import { useEffect, useMemo, useState } from "react";
import CalendarHeatmap from "@/components/schedule/CalendarHeatmap";
import { DayAvailability } from "@/types";
import { scheduleService } from "@/services/schedule.service";
import AdminGuard from "@/components/admin/AdminGuard";
import AdminHeader from "@/components/admin/AdminHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Skeleton from "@/components/ui/Skeleton";
import Input from "@/components/ui/Input";
import { FadeIn } from "@/components/ui/Motion";

type AdminSlot = {
  id: number;
  time: string;
  enabled: boolean;
};

function toHHMMSS(t: string) {
  if (!t) return t;
  if (t.length === 5) return `${t}:00`;
  return t.slice(0, 8);
}

export default function AdminSchedulePage() {
  const today = useMemo(() => new Date(), []);
  const year = today.getFullYear();
  const month1 = today.getMonth() + 1;

  const [days, setDays] = useState<DayAvailability[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | undefined>();
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [loadingDay, setLoadingDay] = useState(false);
  const [slots, setSlots] = useState<AdminSlot[]>([]);
  const [newTime, setNewTime] = useState("09:00:00");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingMonth(true);
      setMsg("");
      try {
        const d = await scheduleService.getMonthlyAvailability(year, month1);
        if (mounted) setDays(d);
      } catch (e: any) {
        setMsg(`❌ No se pudo cargar calendario: ${e?.message ?? "Error"}`);
      } finally {
        if (mounted) setLoadingMonth(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [year, month1]);

  async function loadDay(dateISO: string) {
    setSelectedDate(dateISO);
    setLoadingDay(true);
    setMsg("");
    try {
      const resp = await scheduleService.adminGetSlots(dateISO);
      setSlots(
        (resp.slots || []).map((s: any) => ({
          id: s.id,
          time: toHHMMSS(s.time),
          enabled: s.enabled,
        }))
      );
    } catch (e: any) {
      setMsg(`❌ No se pudo cargar slots del día: ${e?.message ?? "Error"}`);
      setSlots([]);
    } finally {
      setLoadingDay(false);
    }
  }

  async function upsertSlot(time: string, enabled: boolean) {
    if (!selectedDate) return;
    setMsg("");
    try {
      await scheduleService.adminUpsertSlot({
        date: selectedDate,
        time: toHHMMSS(time),
        enabled,
      });
      await loadDay(selectedDate);
      const d = await scheduleService.getMonthlyAvailability(year, month1);
      setDays(d);
    } catch (e: any) {
      setMsg(`❌ Error: ${e?.message ?? "Error"}`);
    }
  }

  async function deleteSlot(id: number) {
    if (!selectedDate) return;
    setMsg("");
    try {
      await scheduleService.adminDeleteSlot(id);
      await loadDay(selectedDate);
      const d = await scheduleService.getMonthlyAvailability(year, month1);
      setDays(d);
    } catch (e: any) {
      setMsg(`❌ Error: ${e?.message ?? "Error"}`);
    }
  }

  async function addNew() {
    if (!selectedDate) return;
    const t = toHHMMSS(newTime);
    await upsertSlot(t, true);
  }

  return (
    <AdminGuard>
      <main className="min-h-screen p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <AdminHeader title="Horarios (Admin)" />

          {msg && (
            <p
              className={
                msg.startsWith("❌")
                  ? "text-sm text-red-700"
                  : "text-sm text-green-700"
              }
            >
              {msg}
            </p>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <FadeIn>
              <Card className="shadow-sm">
                {loadingMonth ? (
                  <div className="space-y-3">
                    <Skeleton className="h-5 w-40" />
                    <div className="grid grid-cols-7 gap-2">
                      {Array.from({ length: 28 }).map((_, i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  </div>
                ) : (
                  <CalendarHeatmap
                    monthLabel={`${year}-${String(month1).padStart(2, "0")}`}
                    days={days}
                    selectedDate={selectedDate}
                    onSelect={loadDay}
                  />
                )}
              </Card>
            </FadeIn>

            <FadeIn>
              <Card className="shadow-sm space-y-3">
                <h2 className="text-lg font-semibold">Editar día</h2>
                {!selectedDate ? (
                  <p className="text-sm text-gray-800">
                    Selecciona un día del calendario.
                  </p>
                ) : loadingDay ? (
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <>
                    <div className="text-sm">
                      <div className="text-gray-800">Fecha</div>
                      <div className="font-medium">{selectedDate}</div>
                    </div>

                    <div className="border rounded-lg p-3 space-y-2">
                      <div className="text-sm font-medium">
                        Slots configurados
                      </div>
                      {slots.length === 0 ? (
                        <p className="text-sm text-gray-600">
                          No hay slots configurados para este día.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {slots.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between gap-2 border rounded-md p-2"
                            >
                              <div className="text-sm font-mono">{s.time}</div>
                              <div className="flex items-center gap-2">
                                <label className="text-sm flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={s.enabled}
                                    onChange={(e) =>
                                      upsertSlot(s.time, e.target.checked)
                                    }
                                  />
                                  <span>
                                    {s.enabled ? "Enabled" : "Disabled"}
                                  </span>
                                </label>
                                <Button
                                  variant="outline"
                                  onClick={() => deleteSlot(s.id)}
                                >
                                  Borrar
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border rounded-lg p-3 space-y-2">
                      <div className="text-sm font-medium">Agregar slot</div>
                      <div className="text-xs text-gray-600">
                        Formato: HH:MM:SS
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          placeholder="09:00:00"
                        />
                        <Button onClick={addNew}>Agregar</Button>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500">
                      La capacidad diaria se calcula como cantidad de slots
                      enabled.
                    </p>
                  </>
                )}
              </Card>
            </FadeIn>
          </div>
        </div>
      </main>
    </AdminGuard>
  );
}