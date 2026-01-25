"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import CalendarHeatmap from "@/components/schedule/CalendarHeatmap";
import DaySlotsPanel from "@/components/schedule/DaySlotsPanel";

import { scheduleService } from "@/services/schedule.service";
import { DayAvailability, Slot } from "@/types";

import Card from "@/components/ui/Card";
import Skeleton from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/Motion";
import Button from "@/components/ui/Button";

export default function SchedulePage() {
  const router = useRouter();

  const today = useMemo(() => new Date(), []);
  const year = today.getFullYear();
  const month1 = today.getMonth() + 1;

  const [days, setDays] = useState<DayAvailability[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedTime, setSelectedTime] = useState<string | undefined>(undefined);

  const [loadingMonth, setLoadingMonth] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let mounted = true;

    (async () => {
      const email = localStorage.getItem("candidate_email");
      if (!email) {
        router.replace("/login");
        return;
      }

      // ✅ BLOQUEO: si ya tiene booking, no mostrar schedule
      try {
        const mb = await scheduleService.getMyBooking(email);
        if (mb?.hasBooking && mb.date && mb.time) {
          // guardamos para el flujo
          localStorage.setItem("interview_date", mb.date);
          localStorage.setItem("interview_time", mb.time.slice(0, 5)); // HH:MM

          router.replace("/face-capture");
          return;
        }
      } catch (e: any) {
        // si falla, no bloqueamos, solo seguimos
        console.warn("my-booking check failed", e);
      }

      setLoadingMonth(true);
      try {
        const data = await scheduleService.getMonthlyAvailability(year, month1);
        if (mounted) setDays(data);
      } catch (e: any) {
        setMsg(`❌ No se pudo cargar calendario: ${e?.message ?? "Error"}`);
      } finally {
        // setLoadingMonth(false);
        if (mounted) setLoadingMonth(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [router, year, month1]);

  async function onPickDate(dateISO: string) {
    setMsg("");
    setSelectedDate(dateISO);
    setSelectedTime(undefined);

    setLoadingSlots(true);
    try {
      const s = await scheduleService.getSlots(dateISO);
      setSlots(s);
    // ✅ Mensaje si no hay slots configurados
      if (s.length === 0) {
        setMsg("ℹ️ No hay horarios disponibles para este día. El administrador aún no los ha configurado.");
      }
    } catch (e: any) {
      setMsg(`❌ No se pudieron cargar horas: ${e?.message ?? "Error"}`);
    } finally {
      setLoadingSlots(false);
    }
  }
  

  const canConfirm = Boolean(selectedDate && selectedTime && !saving);

  async function onConfirm() {
    setMsg("");
    if (!selectedDate || !selectedTime) return;

    const email = localStorage.getItem("candidate_email");
    if (!email) {
      router.push("/login");
      return;
    }

    setSaving(true);
    try {
      await scheduleService.confirmSchedule({
        candidate_email: email,
        date: selectedDate,
        time: selectedTime,
      });

      localStorage.setItem("interview_date", selectedDate);
      localStorage.setItem("interview_time", selectedTime);

      setTimeout(() => {
        router.push("/face-capture");
      }, 1000);
    } catch (e: any) {
      setMsg(`❌ No se pudo confirmar: ${e?.message ?? "Error"}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Agendar entrevista</h1>
          <Link className="px-4 py-2 rounded-md border text-sm hover:bg-gray-50" href="/">
            Volver
          </Link>
        </div>

        {msg && (
          <p className={msg.startsWith("❌") ? "text-sm text-red-700" : "text-sm text-green-700"}>
            {msg}
          </p>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <FadeIn>
            <Card variant="soft" className="shadow-sm">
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
                  onSelect={onPickDate}
                />
              )}
            </Card>
          </FadeIn>

          <div className="space-y-4">
            <FadeIn>
              {loadingSlots ? (
                <Card variant="soft" className="shadow-sm">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <div className="flex gap-2 flex-wrap">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-28" />
                      ))}
                    </div>
                  </div>
                </Card>
              ) : (
                <Card variant="soft" className="shadow-sm">
                  <DaySlotsPanel
                    dateISO={selectedDate}
                    slots={slots}
                    selectedTime={selectedTime}
                    onSelectTime={setSelectedTime}
                  />
                </Card>
              )}
            </FadeIn>

            <FadeIn>
              <Card variant="soft" className="shadow-sm flex items-center justify-between gap-4">
                <div className="text-sm">
                  <div className="font-medium">Confirmación</div>
                  <div className="text-gray-600">
                    Selecciona día y hora. Luego pasarás a captura de rostro.
                  </div>
                </div>

                <Button onClick={onConfirm} disabled={!canConfirm}>
                  {saving ? "Guardando..." : "Confirmar"}
                </Button>
              </Card>
            </FadeIn>

            <p className="text-xs text-gray-500">Si ya tienes booking, esta pantalla se bloquea automáticamente.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
