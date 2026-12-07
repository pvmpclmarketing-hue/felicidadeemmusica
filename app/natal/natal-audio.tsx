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

const previewLimit = 60;

export function NatalPreviews({ previewId, audioUrls }: { previewId: string; audioUrls: string[] }) {
  const active = useRef<HTMLAudioElement>(null);
  return <div className="preview-list">
    {audioUrls.map((src, index) => {
      const id = index === 0 ? previewId : `${previewId}:2`;
      return <NatalPlayer key={id} id={id} src={src} version={index + 1} selectAudio={(node) => {
        if (active.current !== node) active.current?.pause();
        active.current = node;
      }} />;
    })}
  </div>;
}

function NatalPlayer({ id, src, version, selectAudio }: {
  id: string; src: string; version: number; selectAudio: (node: HTMLAudioElement) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const position = useRef(0);
  const lastSaved = useRef(-1);
  const finished = useRef(false);
  const key = `fem:natal:played:${id}`;
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused" | "ended" | "error">("idle");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored === "1") { finished.current = true; setState("ended"); }
      else if (stored?.startsWith("position:")) {
        const previous = Number(stored.slice(9));
        if (Number.isFinite(previous) && previous > 0 && previous < previewLimit) {
          position.current = previous;
          setSeconds(previous);
          setState("paused");
        }
      }
    } catch {}
    setReady(true);
    const node = audio.current;
    node?.setAttribute("disableremoteplayback", "");
    return () => node?.pause();
  }, [key]);

  function save(complete = false) {
    try { localStorage.setItem(key, complete ? "1" : `position:${position.current}`); } catch {}
  }

  function finish(node: HTMLAudioElement) {
    finished.current = true;
    save(true);
    node.pause();
    setState("ended");
  }

  function toggle() {
    const node = audio.current;
    if (!node || finished.current) return;
    if (!node.paused) { node.pause(); return; }
    selectAudio(node);
    setState("loading");
    void node.play().catch((error: unknown) => {
      if (!finished.current && !(error instanceof DOMException && error.name === "AbortError")) setState("error");
    });
  }

  const label = state === "loading" ? "Carregando áudio…" : state === "playing" ? "Pausar"
    : state === "ended" ? "Prévia encerrada" : state === "error" ? "Tentar ouvir novamente"
    : state === "paused" ? "Continuar ouvindo" : `Ouvir versão ${version}`;

  return <div className="v2-player natal-preview-player" onContextMenu={(event) => event.preventDefault()}>
    <audio ref={audio} src={ready && state !== "ended" ? src : undefined} preload="none"
      onLoadedMetadata={({ currentTarget }) => {
        if (position.current > 0 && position.current < currentTarget.duration) currentTarget.currentTime = position.current;
      }}
      onWaiting={({ currentTarget }) => { if (!currentTarget.paused && !finished.current) setState("loading"); }}
      onPlaying={({ currentTarget }) => { if (!currentTarget.paused && !finished.current) setState("playing"); }}
      onPause={({ currentTarget }) => {
        if (finished.current) return;
        position.current = Math.min(previewLimit, Math.max(position.current, currentTarget.currentTime));
        if (position.current >= previewLimit) { finish(currentTarget); return; }
        save();
        setSeconds(position.current);
        setState("paused");
      }}
      onError={() => { if (!finished.current) setState("error"); }}
      onEnded={({ currentTarget }) => finish(currentTarget)}
      onTimeUpdate={({ currentTarget }) => {
        if (finished.current || currentTarget.seeking) return;
        position.current = Math.min(previewLimit, Math.max(position.current, currentTarget.currentTime));
        setSeconds(position.current);
        if (position.current >= previewLimit) { finish(currentTarget); return; }
        const wholeSecond = Math.floor(position.current);
        if (wholeSecond !== lastSaved.current) { lastSaved.current = wholeSecond; save(); }
      }} />
    <p className="v2-player-label">Versão {version} · Prévia de até 1 minuto</p>
    <div className="natal-play-progress" role="progressbar" aria-valuenow={Math.floor(seconds)}
      aria-valuemin={0} aria-valuemax={previewLimit} aria-label={`Progresso da prévia ${version}`}>
      <span className="natal-play-fill" style={{ width: `${seconds / previewLimit * 100}%` }} />
      {state === "loading" && <span className="natal-play-buffer" style={{ left: `min(${seconds / previewLimit * 100}%, 85%)` }} />}
    </div>
    <p className="natal-play-time">{seconds >= previewLimit ? "1:00" : `0:${String(Math.floor(seconds)).padStart(2, "0")}`} / 1:00</p>
    <button className="primary" type="button" disabled={!ready || state === "ended"} onClick={toggle}
      aria-label={state === "loading" ? `Pausar carregamento da versão ${version}` : undefined}>
      <span aria-hidden="true">{state === "loading" ? <span className="natal-play-spinner" /> : state === "playing" ? "Ⅱ" : state === "ended" ? "✓" : "▶"}</span> {label}
    </button>
  </div>;
}
