/**
 * Ponte com o Hub (contrato combinado com o projeto do Hub em 15/12/2026).
 *
 * O financeiro abre dentro do Hub, num iframe. Ao carregar, manda ao pai
 * { tipo: 'financeiro-pronto' }. O Hub responde, e reenvia a cada SIGNED_IN / TOKEN_REFRESHED:
 *   { tipo: 'hub-sessao', access_token: '<jwt>' | null, tema?: 'escuro' | 'claro' }
 * e, quando o tema muda: { tipo: 'hub-tema', tema: 'escuro' | 'claro' }.
 *
 * Regras:
 * - Só aceita mensagens de origens da lista exata abaixo e vindas de window.parent.
 * - O token fica só em memória (nada de localStorage) e nunca é renovado aqui: o Hub renova e reenvia.
 * - access_token null = logout no Hub: a tela para e limpa os dados.
 */

export type TemaHub = 'escuro' | 'claro';

export type HubEstado =
  /** Aberto direto no navegador, fora de um iframe. */
  | { situacao: 'fora-do-hub' }
  /** Dentro de um iframe, esperando a primeira sessão do Hub. */
  | { situacao: 'aguardando'; tema: TemaHub | null }
  /** Sessão recebida. */
  | { situacao: 'conectado'; token: string; tema: TemaHub | null }
  /** O Hub avisou logout (token null). */
  | { situacao: 'sem-sessao'; tema: TemaHub | null };

/** Origens do Hub que podem mandar a sessão. Lista exata: nada de padrão com curinga. */
const ORIGENS_FIXAS = [
  'https://hub-tempreco.vercel.app',
  'https://hub-temprego-git-ponte-financeiro-grupotemprecos-projects.vercel.app',
  'http://localhost:3000'
];

/** Origens extras (prévias do Hub), separadas por vírgula, na variável de build VITE_HUB_ORIGENS. */
const ORIGENS_EXTRAS = String(import.meta.env.VITE_HUB_ORIGENS ?? '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

export const ORIGENS_DO_HUB: readonly string[] = [...ORIGENS_FIXAS, ...ORIGENS_EXTRAS];

const dentroDeIframe = (() => {
  try {
    return window.parent !== window;
  } catch {
    return true;
  }
})();

let estado: HubEstado = dentroDeIframe ? { situacao: 'aguardando', tema: null } : { situacao: 'fora-do-hub' };
let tokenAtual: string | null = null;
const ouvintes = new Set<() => void>();

function publicar(novo: HubEstado) {
  estado = novo;
  ouvintes.forEach(fn => fn());
}

function temaValido(v: unknown): TemaHub | null {
  return v === 'escuro' || v === 'claro' ? v : null;
}

function aoReceberMensagem(event: MessageEvent) {
  if (!ORIGENS_DO_HUB.includes(event.origin)) return;
  if (event.source !== window.parent) return;
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  const temaAnterior = estado.situacao === 'fora-do-hub' ? null : estado.tema;

  if (msg.tipo === 'hub-sessao') {
    const tema = temaValido(msg.tema) ?? temaAnterior;
    if (typeof msg.access_token === 'string' && msg.access_token) {
      tokenAtual = msg.access_token;
      publicar({ situacao: 'conectado', token: msg.access_token, tema });
    } else if (msg.access_token === null) {
      tokenAtual = null;
      publicar({ situacao: 'sem-sessao', tema });
    }
    return;
  }

  if (msg.tipo === 'hub-tema') {
    const tema = temaValido(msg.tema);
    if (!tema || estado.situacao === 'fora-do-hub') return;
    publicar({ ...estado, tema });
  }
}

let iniciado = false;

/** Liga a ponte uma vez (chamado no carregamento do app). Fora de iframe não faz nada. */
export function iniciarPonteHub() {
  if (iniciado || !dentroDeIframe) return;
  iniciado = true;
  window.addEventListener('message', aoReceberMensagem);
  // Não leva dado nenhum, por isso pode ir com '*' (combinado com o Hub).
  window.parent.postMessage({ tipo: 'financeiro-pronto' }, '*');
}

export function lerEstadoHub(): HubEstado {
  return estado;
}

export function assinarEstadoHub(fn: () => void): () => void {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}

/** Token mais recente do Hub, ou null (aí o client usa a anon key). */
export function tokenDoHub(): string | null {
  return tokenAtual;
}

/** Fora do Hub: true faz a tela pedir para abrir pelo Hub. Liga quando o RLS fechar. */
export const EXIGIR_HUB = import.meta.env.VITE_EXIGIR_HUB === 'true';
