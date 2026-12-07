import Image from "next/image";
import { parseFamilyNames, validFamilyNames } from "../../supabase/functions/generate-lyrics/natal-names";
import styles from "./natal.module.css";

const moods = [
  ["Natal acústico", "Violão e sinos", "Aconchegante, como uma conversa na sala."],
  ["Natal emocionante", "Piano e cordas", "Para uma homenagem de arrepiar."],
  ["Pop natalino", "Pop festivo", "Leve, alegre e gostoso de cantar junto."],
];

function NatalProgress({ step }: { step: number }) {
  return <>
    <p className={styles.eyebrow}>ETAPA {step} DE 3</p>
    <div className={styles.progress} aria-hidden="true">{[1, 2, 3].map((i) => <span key={i} data-active={i <= step} />)}</div>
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
        <form id="comecar" className={styles.startQuiz} onSubmit={(event) => { event.preventDefault(); if (ready) onContinue(); }}>
          <NatalProgress step={1} />
          <label htmlFor="family-names">Quem vai aparecer na música?</label>
          <p className={styles.fieldHint} id="family-names-hint">Até 8 nomes ou apelidos, separados por vírgula.</p>
          <textarea id="family-names" value={names} onChange={(e) => onNamesChange(e.target.value)} aria-describedby="family-names-hint family-names-status" aria-invalid={family.length > 0 && !ready} rows={2} maxLength={350} placeholder="Ex.: Vó Helena, Miguel, Ana Clara" />
          <p className={styles.fieldStatus} id="family-names-status" aria-live="polite">{family.length > 0 && (ready ? `${family.length} de 8 nomes` : "Use até 8 nomes, com no máximo 40 caracteres cada.")}</p>
          <button type="submit" className={styles.gold} disabled={!ready}>Continuar para a lembrança</button>
          <p className={styles.reassurance}>Você só paga se gostar da letra.</p>
          {onResume && <button type="button" className={styles.resume} onClick={onResume}>Voltar para minha letra salva</button>}
        </form>
      </div>
      <figure className={styles.photo}>
        <Image src="/natal-ceia.webp" alt="Família reunida à mesa na noite de Natal" width={1000} height={1250} priority sizes="(max-width: 720px) 95vw, 48vw" unoptimized />
        <figcaption><span aria-hidden="true">♫</span><div><small>FEITA COM OS NOMES DA FAMÍLIA</small><strong>A canção da nossa ceia</strong></div><span className={styles.bars} aria-hidden="true">▂▅▃▆▂</span></figcaption>
      </figure>
    </section>
    <section className={styles.paper}>
      <div className={styles.paperInner}>
        <div>
          <p className={styles.eyebrow}>SÓ A SUA FAMÍLIA PODERIA CANTAR ASSIM</p>
          <h2>Uma letra com detalhes que ninguém mais saberia escrever.</h2>
          <p>A receita que passa de geração em geração, um apelido que pegou, a cadeira que sempre guardam para alguém. Você conta o que faz essa noite ser de vocês. Esses detalhes viram versos, e os nomes entram na letra.</p>
        </div>
        <blockquote className={styles.sample}>
          <small>EXEMPLO ILUSTRATIVO DE LETRA</small>
          <p>“Helena acende as luzes,<br /> Miguel já puxa o refrão.<br /> E quando a Ana abre a porta,<br /> cabe mais um coração.”</p>
        </blockquote>
      </div>
    </section>
    <section className={styles.steps}>
      <p className={styles.eyebrow}>DO PRIMEIRO NOME AO PRIMEIRO PLAY</p>
      <h2>Como a música fica pronta</h2>
      <ol>
        <li><span>01</span><h3>Conte quem faz parte</h3><p>Inclua os nomes e compartilhe uma memória, uma tradição ou um desejo para a família.</p></li>
        <li><span>02</span><h3>Leia a letra</h3><p>Confira os nomes e veja como a história ficou antes de decidir se quer seguir.</p></li>
        <li><span>03</span><h3>Receba pelo WhatsApp</h3><p>Após a confirmação do Pix, preparamos duas versões cantadas da mesma homenagem.</p></li>
      </ol>
    </section>
    <section className={styles.offer}>
      <p className={styles.eyebrow}>NATAL EM FAMÍLIA</p>
      <h2>Faça essa surpresa na próxima reunião.</h2>
      <p>Uma letra personalizada, duas versões cantadas e uma lembrança que dá para ouvir de novo.</p>
      <strong>{price}</strong>
      <small>Pagamento único, só se você aprovar a letra.</small>
      <a className={styles.gold} href="#comecar">Escrever a música da minha família</a>
    </section>
    <footer className={styles.footer}>Felicidade em Música · Especial de Natal</footer>
  </main>;
}

export function NatalQuiz({ step, setStep, story, mood, voice, setStory, setMood, setVoice, onBack, onGenerate, error }: {
  step: number; setStep: (step: number) => void; story: string; mood: string; voice: string;
  setStory: (value: string) => void; setMood: (value: string) => void; setVoice: (value: "m" | "f") => void;
  onBack: () => void; onGenerate: () => void; error: string;
}) {
  const isStory = step < 2;
  const ready = isStory ? story.trim().split(/\s+/).length >= 2 : Boolean(mood && voice);
  return <main className={styles.quiz}>
    <button type="button" className={styles.back} onClick={isStory ? onBack : () => setStep(1)}>{isStory ? "Voltar aos nomes" : "Voltar à lembrança"}</button>
    <NatalProgress step={isStory ? 2 : 3} />
    <h1>{isStory ? "Qual lembrança tem a cara da sua família?" : "Como você imagina essa música?"}</h1>
    <form onSubmit={(event) => { event.preventDefault(); if (ready) isStory ? setStep(2) : onGenerate(); }}>
      {isStory ? <>
        <p>Pode ser uma tradição da ceia, uma frase que sempre faz todo mundo rir ou algo que você gostaria de dizer a eles.</p>
        <label htmlFor="family-story">Sua lembrança ou mensagem</label>
        <textarea id="family-story" value={story} onChange={(e) => setStory(e.target.value)} rows={6} maxLength={2500} placeholder="Ex.: Todo Natal a vó Helena faz rabanada e o Miguel aparece na cozinha para provar antes de todo mundo…" />
      </> : <>
        <fieldset><legend>Clima da canção</legend><div className={styles.options}>{moods.map(([value, title, detail]) => <label key={value}><input name="natal-mood" type="radio" checked={mood === value} onChange={() => setMood(value)} /><span><b>{title}</b><small>{detail}</small></span></label>)}</div></fieldset>
        <fieldset><legend>Voz principal</legend><div className={styles.voices}>{(["f", "m"] as const).map((value) => <label key={value}><input name="natal-voice" type="radio" checked={voice === value} onChange={() => setVoice(value)} />{value === "f" ? "Feminina" : "Masculina"}</label>)}</div></fieldset>
      </>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.gold} disabled={!ready}>{isStory ? "Continuar para o estilo" : "Criar a letra de Natal"}</button>
    </form>
  </main>;
}
