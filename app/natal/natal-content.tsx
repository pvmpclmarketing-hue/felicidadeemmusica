import Image from "next/image";
import { parseFamilyNames, validFamilyNames } from "../../supabase/functions/generate-lyrics/natal-names";
import styles from "./natal.module.css";

const natalExamples = [
  {
    title: "A estrela na mesa",
    story: "Clara e Miguel faziam rabanadas com a vó Lúcia quando a estrela caiu do pinheiro. Ela foi parar no centro da mesa — e na foto da ceia.",
    src: "/natal-estrela-na-mesa.mp3",
  },
  {
    title: "Um abraço na porta",
    story: "Elisa e Bento estavam com saudade do vovô Antônio. Na noite de Natal, ele chegou de surpresa com biscoitos de canela e um abraço apertado.",
    src: "/natal-abraco-na-porta.mp3",
  },
] as const;

function NatalProgress({ step }: { step: number }) {
  return <>
    <p className={styles.eyebrow}>ETAPA {step} DE 2</p>
    <div className={styles.progress} aria-hidden="true">{[1, 2].map((i) => <span key={i} data-active={i <= step} />)}</div>
  </>;
}

export function NatalLanding({ price, names, onNamesChange, onContinue, onResume }: {
  price: string; names: string; onNamesChange: (value: string) => void; onContinue: () => void; onResume?: () => void;
}) {
  const family = parseFamilyNames(names);
  const ready = validFamilyNames(family);
  return <main className={styles.landing}>
    <header className={styles.top}>
      <a className={styles.brand} href="/">Felicidade <i>em</i> Música</a>
      <span className={styles.edition}><span aria-hidden="true">✧</span> Especial de Natal</span>
    </header>
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>UM PRESENTE PARA TOCAR NA CEIA</p>
        <h1>Na ceia, dê o play.<br /> <em>Deixe sua família<br className={styles.desktopBreak} /> se ouvir.</em></h1>
        <p className={styles.lead}>Crie uma música de Natal com os nomes e as lembranças que só a sua família conhece.</p>
        <a className={styles.examplesLink} href="#exemplos-natal">Ouvir exemplos de músicas de Natal</a>
        <form id="comecar" className={styles.startQuiz} onSubmit={(event) => { event.preventDefault(); if (ready) onContinue(); }}>
          <NatalProgress step={1} />
          <label htmlFor="family-names">Quem vai aparecer na música?</label>
          <p className={styles.fieldHint} id="family-names-hint">Até 8 nomes ou apelidos, separados por vírgula.</p>
          <textarea id="family-names" value={names} onChange={(e) => onNamesChange(e.target.value)} aria-describedby="family-names-hint family-names-status" aria-invalid={family.length > 0 && !ready} rows={2} maxLength={350} placeholder="Ex.: Vó Helena, Miguel, Ana Clara" />
          <p className={styles.fieldStatus} id="family-names-status" aria-live="polite">{family.length > 0 && (ready ? `${family.length} de 8 nomes` : "Use até 8 nomes, com no máximo 40 caracteres cada.")}</p>
          <button type="submit" className={styles.gold} disabled={!ready}>Continuar para a lembrança</button>
          <p className={styles.reassurance}>Você ouve uma prévia antes de decidir.</p>
          {onResume && <button type="button" className={styles.resume} onClick={onResume}>Voltar para minha letra salva</button>}
        </form>
      </div>
      <figure className={styles.photo}>
        <Image src="/natal-ceia.webp" alt="Família reunida à mesa na noite de Natal" width={1000} height={1250} priority sizes="(max-width: 720px) 95vw, 48vw" unoptimized />
        <figcaption><span aria-hidden="true">♫</span><div><small>FEITA COM OS NOMES DA FAMÍLIA</small><strong>A canção da nossa ceia</strong></div><span className={styles.bars} aria-hidden="true">▂▅▃▆▂</span></figcaption>
      </figure>
    </section>
    <section id="exemplos-natal" className={styles.paper} aria-labelledby="exemplos-natal-titulo">
      <div className={styles.examplesInner}>
        <p className={styles.eyebrow}>EXEMPLOS PARA OUVIR</p>
        <h2 id="exemplos-natal-titulo">Quando uma lembrança de Natal vira música</h2>
        <p>Dois trechos inspirados em histórias fictícias. Dê o play e imagine os nomes da sua família no refrão.</p>
        <div className={styles.examplesGrid} onPlay={(event) => {
          for (const player of event.currentTarget.querySelectorAll("audio")) {
            if (player !== event.target) player.pause();
          }
        }}>
          {natalExamples.map(({ title, story, src }) => <article key={src} className={styles.exampleCard}>
            <span className={styles.exampleIcon} aria-hidden="true">♫</span>
            <h3>{title}</h3>
            <p>{story}</p>
            <audio controls controlsList="nodownload" preload="none" src={src} aria-label={`Ouvir ${title}`} />
          </article>)}
        </div>
        <a className={styles.gold} href="#comecar">Criar a música da minha família</a>
      </div>
    </section>
    <section className={styles.steps}>
      <p className={styles.eyebrow}>DO PRIMEIRO NOME AO PRIMEIRO PLAY</p>
      <h2>Como a música fica pronta</h2>
      <ol>
        <li><span>01</span><h3>Conte quem faz parte</h3><p>Inclua os nomes e compartilhe uma memória, uma tradição ou um desejo para a família.</p></li>
        <li><span>02</span><h3>Ouça a prévia</h3><p>Escute até 1 minuto da sua música em uma única reprodução.</p></li>
        <li><span>03</span><h3>Receba pelo WhatsApp</h3><p>Após a confirmação do Pix, preparamos duas versões cantadas da mesma homenagem.</p></li>
      </ol>
    </section>
    <section className={styles.offer}>
      <p className={styles.eyebrow}>NATAL EM FAMÍLIA</p>
      <h2>Faça essa surpresa na próxima reunião.</h2>
      <p>Uma letra personalizada, duas versões cantadas e uma lembrança que dá para ouvir de novo.</p>
      <strong>{price}</strong>
      <small>Pagamento único, só se você gostar da prévia.</small>
      <a className={styles.gold} href="#comecar">Escrever a música da minha família</a>
    </section>
    <footer className={styles.footer}>Felicidade em Música · Especial de Natal</footer>
  </main>;
}

export function NatalQuiz({ story, setStory, onBack, onGenerate, error }: {
  story: string; setStory: (value: string) => void;
  onBack: () => void; onGenerate: () => void; error: string;
}) {
  const ready = story.trim().split(/\s+/).length >= 2;
  return <main className={styles.quiz}>
    <button type="button" className={styles.back} onClick={onBack}>Voltar aos nomes</button>
    <NatalProgress step={2} />
    <h1>Qual lembrança tem a cara da sua família?</h1>
    <form onSubmit={(event) => { event.preventDefault(); if (ready) onGenerate(); }}>
        <p>Pode ser uma tradição da ceia, uma frase que sempre faz todo mundo rir ou algo que você gostaria de dizer a eles.</p>
        <label htmlFor="family-story">Sua lembrança ou mensagem</label>
        <textarea id="family-story" value={story} onChange={(e) => setStory(e.target.value)} rows={6} maxLength={2500} placeholder="Ex.: Todo Natal a vó Helena faz rabanada e o Miguel aparece na cozinha para provar antes de todo mundo…" />
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.gold} disabled={!ready}>Criar nossa música de Natal</button>
    </form>
  </main>;
}
