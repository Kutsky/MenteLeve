// Convite por link (RF02): https://seu-site/?convite=ABC123
// O código fica guardado na sessão até a pessoa criar a conta / entrar no grupo.

const CHAVE_CODIGO = 'ml_convite';
const CHAVE_PENDENTE = 'ml_pos_cadastro';

export function capturarConviteDaUrl() {
  try {
    const url = new URL(window.location.href);
    const codigo = url.searchParams.get('convite');
    if (codigo) {
      sessionStorage.setItem(CHAVE_CODIGO, codigo.trim().toUpperCase());
      url.searchParams.delete('convite');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // sem sessionStorage: o código só não é lembrado
  }
}

export function conviteSalvo() {
  try {
    return sessionStorage.getItem(CHAVE_CODIGO) || '';
  } catch {
    return '';
  }
}

export function limparConviteSalvo() {
  try {
    sessionStorage.removeItem(CHAVE_CODIGO);
  } catch {
    // tudo bem
  }
}

/**
 * Depois de criar a conta, o que fazer com o grupo ({ modo, nomeFamilia | codigo }).
 * Quem executa é a tela GrupoSetup — assim, se o código estiver errado, a pessoa
 * cai numa tela com formulário (e não numa tela vazia, como acontecia no app).
 */
export function guardarPendencia(pendencia) {
  try {
    sessionStorage.setItem(CHAVE_PENDENTE, JSON.stringify(pendencia));
  } catch {
    // tudo bem
  }
}

export function consumirPendencia() {
  try {
    const bruto = sessionStorage.getItem(CHAVE_PENDENTE);
    sessionStorage.removeItem(CHAVE_PENDENTE);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}
