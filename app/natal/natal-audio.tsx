"use client";

import { useEffect, useRef, useState } from "react";

export async function natalAudioRequest<T>(endpoint: string, body: object, signal?: AbortSignal): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("A prévia em áudio está indisponível.");
  const response = await fetch(`${url}/functions/v1/${endpoint}`, {
    method: "POST", signal, headers: {"content-type":"application/json", apikey:key, Authorization:`Bearer ${key}`}, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Não foi possível preparar a prévia.");
  return data as T;
}

export function NatalOnePlay({ id, src }: { id: string; src: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const started = useRef(false);
  const key = `fem:natal:played:${id}`;
  const [locked, setLocked] = useState(true);
  const [state, setState] = useState<"idle" | "playing" | "ended" | "error">("idle");
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    try {
      const played = localStorage.getItem(key) === "1";
      setLocked(played);
      if (played) setState("ended");
    } catch { setState("error"); }
    const node = audio.current;
    node?.setAttribute("disableremoteplayback", "");
    return () => node?.pause();
  }, [key]);

  async function play() {
    const node = audio.current;
    if (!node || started.current || locked) return;
    try {
      if (localStorage.getItem(key) === "1") { setState("ended"); setLocked(true); return; }
      localStorage.setItem(key, "1");
    } catch { setState("error"); return; }
    started.current = true;
    setLocked(true);
    try { await node.play(); setState("playing"); }
    catch { setState("error"); }
  }

  return <div className="v2-player">
    <audio ref={audio} src={locked && state === "ended" && !started.current ? undefined : src} preload="none"
      onEnded={() => setState("ended")} onError={() => { if (started.current) setState("error"); }}
      onTimeUpdate={(event) => {
        const node = event.currentTarget;
        setSeconds(Math.min(60, Math.floor(node.currentTime)));
        if (node.currentTime >= 60) { node.pause(); setState("ended"); }
      }} />
    <p>Prévia de até 1 minuto · Uma reprodução</p>
    <progress value={seconds} max={60} aria-label="Progresso da prévia" />
    <p>{seconds === 60 ? "1:00" : `0:${String(seconds).padStart(2, "0")}`} / 1:00</p>
    <button className="primary" type="button" disabled={locked} onClick={() => void play()}>
      {state === "playing" ? "Tocando sua prévia…" : state === "ended" ? "Prévia já ouvida" : state === "error" ? "Áudio indisponível" : "Ouvir minha música de Natal"}
    </button>
  </div>;
}
