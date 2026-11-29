import type { Metadata } from "next";
import WhatsQuiz from "./whats-quiz";

export const metadata: Metadata = {
  title: "Crie sua música pelo chat | Felicidade em Música",
  description: "Conte sua história em uma conversa e transforme suas lembranças em uma música personalizada.",
};

export default function WhatsQuizPage() {
  return <WhatsQuiz />;
}
