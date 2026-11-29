"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getMetaBrowserData, identifyMetaCustomer, trackInitiateCheckout, trackPurchase } from "../lib/analytics";
import { SupportWhatsApp } from "../components/SupportWhatsApp";
import css from "./whats-quiz.module.css";

const questions = [
  { key: "recipient", label: "Para quem é a música?", choices: ["Meu amor", "Minha mãe", "Meu pai", "Uma amizade", "Outra pessoa especial"] },
  { key: "style", label: "Qual estilo combina com essa história?", choices: ["Romântico", "Sertanejo", "Gospel", "MPB", "Pop acústico", "Samba", "Pagode"] },
  { key: "voiceGender", label: "Qual voz você prefere?", choices: ["Voz feminina", "Voz masculina"] },
  { key: "honoree", label: "Qual nome você quer ouvir na canção?", placeholder: "Nome da pessoa" },
  { key: "story", label: "Agora me conta a história. Como tudo começou? Que lembrança, apelido ou frase não pode faltar?", placeholder: "Escreva sua história…" },
  { key: "buyerName", label: "Qual é o seu nome?", placeholder: "Seu nome" },
  { key: "buyerPhone", label: "Qual WhatsApp deve receber as músicas? Informe o DDD e o número, sem o +55.", placeholder: "(22) 99999-9999" },
] as const;

type Answers = Partial<Record<(typeof questions)[number]["key"], string>>;
type Message = { text: string; from: "bot" | "you"; lyric?: boolean };
type Pix = { orderId: string; qrCode: string; pixPayload: string };
type Phase = "quiz" | "generate" | "preview" | "pix" | "waiting" | "paid";

async function call<T>(endpoint: string, body: object, signal?: AbortSignal): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("O serviço está indisponível no momento.");
  const response = await fetch(url + "/functions/v1/" + endpoint, {
    method: "POST", signal,
    headers: { "content-type": "application/json", apikey: key, Authorization: "Bearer " + key },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Não consegui concluir. Tente novamente.");
  return data as T;
}

export default function WhatsQuiz() {
  const [messages, setMessages] = useState<Message[]>([
    { from: "bot", text: "Oi! Eu sou a assistente da Felicidade em Música. Vamos transformar sua história numa canção? Você confere a letra antes de decidir se quer comprar. 🎶" },
    { from: "bot", text: questions[0].label },
  ]);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState("");
  const [phase, setPhase] = useState<Phase>("quiz");
  const [lyrics, setLyrics] = useState("");
  const [pix, setPix] = useState<Pix>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDetailsElement>(null);
  const eventId = useRef<string | null>(null);
  const inFlight = useRef(false);
  const shop = typeof window !== "undefined" && /^(www\.)?felicidadeemmusica\.shop$/i.test(window.location.hostname);
  const cents = shop ? 1200 : Number(process.env.NEXT_PUBLIC_MUSIC_PRICE_CENTS ?? 1990);
  const price = (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const question = questions[step];

  function say(text: string) {
    setMessages((items) => [...items, { from: "bot", text }]);
  }

  useEffect(() => {
    if (phase === "preview" && !busy && preview.current) {
      preview.current.scrollIntoView({ block: "start" });
    } else {
      bottom.current?.scrollIntoView({ block: "end" });
    }
  }, [messages, phase, busy, error]);

  useEffect(() => {
    if (!pix || phase !== "waiting") return;
    const controller = new AbortController();
    let timer: number;
    async function check(order: Pix) {
      try {
        const data = await call<{ status: string }>("get-payment-status", { orderId: order.orderId }, controller.signal);
        if (controller.signal.aborted) return;
        if (["paid", "generating", "ready"].includes(data.status)) {
          setPhase("paid");
          setMessages((items) => [...items, { from: "bot", text: "Pagamento aprovado! 💚 Vamos preparar as duas versões da sua música e enviar para o WhatsApp que você informou." }]);
          trackPurchase(order.orderId, cents);
          return;
        }
      } catch { /* A próxima consulta tenta novamente. */ }
      if (!controller.signal.aborted) timer = window.setTimeout(() => void check(order), 3000);
    }
    void check(pix);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [pix, phase, cents]);

  async function generate(next: Answers) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase("generate"); setBusy(true); setError("");
    try {
      const result = await call<{ lyrics?: string }>("generate-lyrics", next);
      const text = result.lyrics;
      if (!text) throw new Error("A letra não ficou pronta. Tente novamente.");
      setLyrics(text);
      setMessages((items) => [...items,
        { from: "bot", text: "A letra ficou pronta! Leia a prévia e, se gostar, você pode pedir as duas versões cantadas." },
        { from: "bot", text, lyric: true },
      ]);
      setPhase("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally { setBusy(false); inFlight.current = false; }
  }

  async function generatePix(next: Answers) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase("pix"); setBusy(true); setError("");
    try {
      if (!next.buyerPhone || !next.buyerName) throw new Error("Informe seu nome e WhatsApp para gerar o Pix.");
      identifyMetaCustomer(next.buyerPhone, next.buyerName);
      if (!eventId.current) {
        eventId.current = "initiate_" + crypto.randomUUID();
        trackInitiateCheckout(eventId.current, cents);
      }
      const result = await call<Pix>("create-pix", {
        ...next, name: next.honoree, lyricText: lyrics, deliveryMode: "whatsapp",
        productVariant: shop ? "felicidadeemmusica_shop" : undefined,
        metaEventId: eventId.current, metaBrowserData: getMetaBrowserData(),
      });
      if (!result.orderId || !result.qrCode || !result.pixPayload) throw new Error("Não recebi um Pix válido. Tente novamente.");
      setPix(result);
      say("Aqui está seu Pix de " + price + ". Assim que o pagamento for confirmado, vamos preparar sua música.");
      setPhase("waiting");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally { setBusy(false); inFlight.current = false; }
  }

  function answer(value: string) {
    const text = value.trim();
    if (!text || phase !== "quiz") return;
    const key = question.key;
    const phone = text.replace(/\D/g, "");
    if (key === "buyerPhone" && !/^\d{10,11}$/.test(phone)) { setError("Informe um WhatsApp válido, com DDD e sem o código do país."); return; }
    if (key === "story" && text.split(/\s+/).length < 2) { setError("Conte mais um pouquinho da história para eu criar a letra."); return; }
    if ((key === "buyerName" || key === "honoree") && text.length < 2) { setError("Digite um nome válido."); return; }
    const next = { ...answers, [key]: key === "voiceGender" ? (text === "Voz feminina" ? "f" : "m") : key === "buyerPhone" ? phone : text };
    setAnswers(next); setDraft(""); setError("");
    setMessages((items) => [...items, { from: "you", text }]);
    if (key === "story") { void generate(next); return; }
    if (key === "buyerPhone") { void generatePix(next); return; }
    setStep(step + 1);
    say(questions[step + 1].label);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    answer(draft);
  }

  async function copyPix() {
    if (!pix) return;
    try { await navigator.clipboard.writeText(pix.pixPayload); setCopied(true); }
    catch { setError("Não consegui copiar. Selecione o código exibido e copie manualmente."); }
  }

  return <main className={css.shell}>
    <section className={css.chat} aria-label="Conversa para criar sua música">
      <header className={css.header}>
        <span className={css.avatar} aria-hidden="true">♫</span>
        <div><h1>Felicidade em Música</h1><p>Assistente virtual · Música personalizada</p></div>
        <span className={css.badge}>CHAT</span>
      </header>
      <div className={css.thread} role="log" aria-label="Mensagens" aria-live="polite">
        <div className={css.day}>Sua história começa aqui</div>
        {messages.map((message, i) => <div key={i} className={message.from === "you" ? css.sent : css.received}>
          {message.lyric ? <details ref={preview} open={phase === "preview"}><summary>Letra da sua música</summary><p className={css.lyrics}>{message.text}</p></details> : message.text}
        </div>)}
        {phase === "waiting" && pix && <div className={css.received}>
          <img className={css.qr} src={pix.qrCode} alt="QR Code do pagamento Pix" />
          <label className={css.code}>Pix copia e cola<input readOnly value={pix.pixPayload} onFocus={(e) => e.target.select()} /></label>
          <button type="button" className={css.primary} onClick={() => void copyPix()}>{copied ? "✓ Copiado!" : "Copiar código Pix"}</button>
          <p className={css.note}>Aguardando confirmação automática.</p>
        </div>}
        {phase === "paid" && <SupportWhatsApp compact />}
        {busy && <p role="status" className={css.received}>{phase === "generate" ? "♫ Escrevendo sua letra…" : "Preparando o Pix…"}</p>}
        {error && <p role="alert" className={css.error}>{error}</p>}
        <div ref={bottom} />
      </div>
      {phase === "quiz" && <footer className={css.composer}>
        {"choices" in question ? <div className={css.choices}>{question.choices.map((choice) => <button type="button" key={choice} onClick={() => answer(choice)}>{choice}</button>)}</div>
        : <form onSubmit={submit} className={css.form}>
          {question.key === "story" ? <textarea aria-label={question.placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={question.placeholder} rows={2} maxLength={4000} />
          : <input aria-label={question.placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={question.placeholder} inputMode={question.key === "buyerPhone" ? "tel" : "text"} maxLength={question.key === "buyerPhone" ? 18 : 100} />}
          <button className={css.primary} disabled={!draft.trim()}>Enviar</button>
        </form>}
      </footer>}
      {phase === "preview" && <footer className={css.composer}>
        <button className={css.primary} type="button" onClick={() => { setStep(5); setPhase("quiz"); say("Você vai receber as duas versões completas pelo WhatsApp. " + questions[5].label); }}>Quero minha música · {price}</button>
      </footer>}
      {!busy && (phase === "generate" || phase === "pix") && <footer className={css.composer}>
        <button className={css.primary} type="button" onClick={() => phase === "generate" ? void generate(answers) : void generatePix(answers)}>Tentar novamente</button>
      </footer>}
    </section>
  </main>;
}
