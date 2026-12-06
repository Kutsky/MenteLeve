import { useState } from 'react';
import { Brain, Users, PieChart, MessageSquareText } from 'lucide-react';

const SLIDES = [
  {
    Icone: Brain,
    titulo: 'Bem-vindo ao MenteLeve',
    texto: 'Um espaço para tornar visível o trabalho invisível de organizar a casa e a família.',
  },
  {
    Icone: Users,
    titulo: 'Planejar não é o mesmo que executar',
    texto:
      'Quem pensa e organiza uma tarefa carrega um peso mental — mesmo quando outra pessoa faz o trabalho físico. Aqui você registra os dois papéis separadamente.',
  },
  {
    Icone: PieChart,
    titulo: 'Veja o equilíbrio da família',
    texto: 'Gráficos mostram, em tempo real, como a carga mental e o trabalho físico estão distribuídos entre todo mundo.',
  },
  {
    Icone: MessageSquareText,
    titulo: 'Mural, agenda e lembretes',
    texto: 'Recados, listas de compras e prazos ficam num só lugar — sem ninguém precisar ser o “lembrete humano” da casa.',
  },
];

export default function Onboarding({ onFinalizar }) {
  const [i, setI] = useState(0);
  const ultimo = i === SLIDES.length - 1;
  const { Icone, titulo, texto } = SLIDES[i];

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div key={i} className="onboarding-slide">
          <div className="onboarding-icone">
            <Icone size={44} strokeWidth={1.5} />
          </div>
          <h1>{titulo}</h1>
          <p>{texto}</p>
        </div>

        <div className="pontos" role="tablist" aria-label="Passos">
          {SLIDES.map((_, n) => (
            <button key={n} className={`ponto ${n === i ? 'on' : ''}`} onClick={() => setI(n)} aria-label={`Passo ${n + 1}`} aria-selected={n === i} role="tab" />
          ))}
        </div>

        <button className="btn btn-accent btn-bloco" onClick={() => (ultimo ? onFinalizar() : setI(i + 1))}>
          {ultimo ? 'Começar' : 'Próximo'}
        </button>
        {!ultimo && (
          <button className="btn-link" onClick={onFinalizar}>
            Pular
          </button>
        )}
      </div>
    </div>
  );
}
