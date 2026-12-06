import { Leaf } from 'lucide-react';

export default function ConfigNecessaria() {
  return (
    <div className="auth">
      <div className="auth-card">
        <div className="auth-cab">
          <div className="auth-icone">
            <Leaf size={32} />
          </div>
          <h1>Falta ligar o Firebase</h1>
          <p>O site está pronto, mas ainda não recebeu as chaves do seu projeto.</p>
        </div>
        <ol className="passos">
          <li>
            Copie o arquivo <code>.env.example</code> para <code>.env</code>.
          </li>
          <li>
            No Firebase Console, abra <b>Configurações do projeto → Seus apps → app Web</b> e copie os valores do <code>firebaseConfig</code> para o <code>.env</code>.
          </li>
          <li>
            Reinicie com <code>npm run dev</code>.
          </li>
        </ol>
        <p className="dica">
          Quer só ver o site funcionando agora? Rode <code>npm run demo</code> (usa dados de exemplo, sem Firebase).
        </p>
      </div>
    </div>
  );
}
