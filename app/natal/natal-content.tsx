import Image from "next/image";
import { parseFamilyNames, validFamilyNames } from "../../supabase/functions/generate-lyrics/natal-names";
import styles from "./natal.module.css";

const moods = [
  ["Natal acústico", "Violão e sinos", "Aconchegante, como uma conversa na sala."],
  ["Natal emocionante", "Piano e cordas", "Para uma homenagem de arrepiar."],
  ["Pop natalino", "Pop festivo", "Leve, alegre e gostoso de cantar junto."],
];

export function NatalLanding({ price, onStart }: { price: string; onStart: () => void }) {
  return <main className={styles.landing}>
    <header className={styles.top}>
      <a className={styles.brand} href="/">Felicidade <i>em</i> Música</a>
      <span className={styles.edition}><span aria-hidden="true">✧</span> Especial de Natal</span>
    </header>
    <section className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>UM PRESENTE PARA TOCAR NA CEIA</p>
        <h1>Na ceia, dê o play.<br /> <em>Deixe sua família<br className={styles.desktopBreak} /> se ouvir.</em></h1>
        <p className={styles.lead}>O nome da vó, a piada do tio, o abraço de quem veio de longe. Transforme os detalhes que só a sua família conhece em uma <strong>música de Natal feita para vocês.</strong></p>
        <button className={styles.gold} onClick={onStart}>Criar nossa música de Natal</button>
        <p className={styles.reassurance}>Confira a letra antes de decidir. Sem pagar para começar.</p>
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
      <button className={styles.gold} onClick={onStart}>Escrever a música da minha família</button>
    </section>
    <footer className={styles.footer}>Felicidade em Música · Especial de Natal</footer>
  </main>;
}

export function NatalQuiz({ step, setStep, names, story, mood, voice, setNames, setStory, setMood, setVoice, onBack, onGenerate, error }: {
  step: number; setStep: (step: number) => void; names: string; story: string; mood: string; voice: string;
  setNames: (value: string) => void; setStory: (value: string) => void; setMood: (value: string) => void; setVoice: (value: "m" | "f") => void;
  onBack: () => void; onGenerate: () => void; error: string;
}) {
  const family = parseFamilyNames(names);
  const ready = step === 0 ? validFamilyNames(family) : step === 1 ? story.trim().split(/\s+/).length >= 2 : Boolean(mood && voice);
  const titles = ["Quem precisa aparecer na letra?", "Qual lembrança tem a cara da sua família?", "Como você imagina essa música?"];
  return <main className={styles.quiz}>
    <button type="button" className={styles.back} onClick={step ? () => setStep(step - 1) : onBack}>Voltar</button>
    <p className={styles.eyebrow}>ESPECIAL DE NATAL · ETAPA {step + 1} DE 3</p>
    <div className={styles.progress} aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} data-active={i <= step} />)}</div>
    <h1>{titles[step]}</h1>
    <form onSubmit={(event) => { event.preventDefault(); if (ready) step < 2 ? setStep(step + 1) : onGenerate(); }}>
      {step === 0 && <>
        <p>Escreva até 8 nomes ou apelidos, separados por vírgula. Não precisa colocar sobrenome.</p>
        <label htmlFor="family-names">Nomes da família</label>
        <textarea id="family-names" value={names} onChange={(e) => setNames(e.target.value)} rows={3} maxLength={350} placeholder="Ex.: Vó Helena, Miguel, Ana Clara" />
        {family.length > 0 && <p className={styles.hint}>{family.length} de 8 nomes · até 40 caracteres por nome</p>}
      </>}
      {step === 1 && <>
        <p>Pode ser uma tradição da ceia, uma frase que sempre faz todo mundo rir ou algo que você gostaria de dizer a eles.</p>
        <label htmlFor="family-story">Sua lembrança ou mensagem</label>
        <textarea id="family-story" value={story} onChange={(e) => setStory(e.target.value)} rows={6} maxLength={2500} placeholder="Ex.: Todo Natal a vó Helena faz rabanada e o Miguel aparece na cozinha para provar antes de todo mundo…" />
      </>}
      {step === 2 && <>
        <fieldset><legend>Clima da canção</legend><div className={styles.options}>{moods.map(([value, title, detail]) => <label key={value}><input name="natal-mood" type="radio" checked={mood === value} onChange={() => setMood(value)} /><span><b>{title}</b><small>{detail}</small></span></label>)}</div></fieldset>
        <fieldset><legend>Voz principal</legend><div className={styles.voices}>{(["f", "m"] as const).map((value) => <label key={value}><input name="natal-voice" type="radio" checked={voice === value} onChange={() => setVoice(value)} />{value === "f" ? "Feminina" : "Masculina"}</label>)}</div></fieldset>
      </>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.gold} disabled={!ready}>{step === 2 ? "Criar a letra de Natal" : "Continuar"}</button>
    </form>
  </main>;
}
