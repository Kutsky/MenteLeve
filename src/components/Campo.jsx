import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/** Input com rótulo flutuante (equivale ao FloatingInput do app). */
export default function Campo({ label, type = 'text', value, onChange, ...resto }) {
  const id = useId();
  const [mostrar, setMostrar] = useState(false);
  const ehSenha = type === 'password';

  return (
    <div className="campo">
      <input
        id={id}
        type={ehSenha && mostrar ? 'text' : type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" "
        {...resto}
      />
      <label htmlFor={id}>{label}</label>
      {ehSenha && (
        <button type="button" className="campo-olho" onClick={() => setMostrar((v) => !v)} aria-label={mostrar ? 'Ocultar senha' : 'Mostrar senha'}>
          {mostrar ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      )}
    </div>
  );
}
