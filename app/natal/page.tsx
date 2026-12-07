import type { Metadata } from "next";
import Home from "../page";
import styles from "./natal.module.css";

export const metadata: Metadata = {
  title: "Natal em Família | Felicidade em Música",
  description: "Crie uma música de Natal com os nomes e as lembranças da sua família. Confira a letra antes de decidir.",
  openGraph: { title: "O Natal da sua família virou canção", description: "Uma música de Natal com os nomes de quem faz a sua ceia ser única.", images: ["/natal-ceia.webp"] },
};

export default function NatalPage() {
  return <div className={styles.theme}><Home quizStorageScope="natal" /></div>;
}
