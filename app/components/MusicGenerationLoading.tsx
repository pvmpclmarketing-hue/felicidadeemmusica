"use client";

import { useEffect, useState } from "react";

type Props = {
  kicker: string;
  title: string;
  description: string;
  phrases: readonly [string, string, string, string];
  trivia?: readonly string[];
};

function RotatingTrivia({ facts }: { facts: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = facts.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 8000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  return <aside className="music-loading-trivia" aria-label="Curiosidades de Natal">
    <div className="music-loading-trivia-header">
      <strong><span aria-hidden="true">✦ </span> Curiosidades de Natal</strong>
      {count > 1 && <button type="button" onClick={() => setPaused((current) => !current)}>{paused ? "Retomar" : "Pausar"}</button>}
    </div>
    <p key={index}>{facts[index % count]}</p>
  </aside>;
}

export function MusicGenerationLoading({ kicker, title, description, phrases, trivia }: Props) {
  const [progress, setProgress] = useState(5);

  useEffect(() => {
    const startedAt = Date.now();
    const update = () => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const target = elapsed < 20 ? 5 + elapsed * 2 : Math.min(94, 45 + (elapsed - 20) * 0.27);
      setProgress((current) => Math.max(current, Math.round(target)));
    };
    update();
    const timer = window.setInterval(update, 800);
    return () => window.clearInterval(timer);
  }, []);

  const phrase = progress < 30 ? phrases[0] : progress < 55 ? phrases[1] : progress < 78 ? phrases[2] : phrases[3];

  return <main className="flow v2-flow center music-loading" aria-live={trivia?.length ? undefined : "polite"}>
    <p className="kicker">{kicker}</p>
    <div className="music-loading-note" aria-hidden="true">♫</div>
    {!trivia?.length && <p className="music-loading-phrase">{phrase}</p>}
    <h1>{title}</h1>
    <p className="v2-copy">{description}</p>
    {!!trivia?.length && <RotatingTrivia facts={trivia} />}
    <div className="music-progress" role="progressbar" aria-label="Progresso estimado da geração" aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
    <b className="music-progress-number" aria-hidden="true">{progress}%</b>
  </main>;
}
