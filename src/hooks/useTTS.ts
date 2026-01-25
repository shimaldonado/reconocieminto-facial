"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type UseTTSOptions = {
  lang?: string;            // "es-ES" | "en-US"
  rate?: number;            // 0.1..10
  pitch?: number;           // 0..2
  volume?: number;          // 0..1
  autoCancel?: boolean;     // cancela antes de hablar
};

export function useTTS(opts?: UseTTSOptions) {
  const options = useMemo(
    () => ({
      lang: opts?.lang ?? "es-ES",
      rate: opts?.rate ?? 1,
      pitch: opts?.pitch ?? 1,
      volume: opts?.volume ?? 1,
      autoCancel: opts?.autoCancel ?? true,
    }),
    [opts?.lang, opts?.rate, opts?.pitch, opts?.volume, opts?.autoCancel]
  );

  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  const cancel = useCallback(() => {
    if (!supported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {}
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported) return;

      const t = (text ?? "").trim();
      if (!t) return;

      if (options.autoCancel) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }

      const u = new SpeechSynthesisUtterance(t);
      u.lang = options.lang;
      u.rate = options.rate;
      u.pitch = options.pitch;
      u.volume = options.volume;

      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);

      utterRef.current = u;

      try {
        window.speechSynthesis.speak(u);
      } catch {
        setSpeaking(false);
      }
    },
    [supported, options]
  );

  useEffect(() => {
    return () => {
      cancel();
      utterRef.current = null;
    };
  }, [cancel]);

  return { supported, speaking, speak, cancel };
}
