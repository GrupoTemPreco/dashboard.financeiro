import type { Notification } from '../hooks/useNotifications';

/**
 * Guarda as notificações no localStorage sem estourar a cota (~5 MB).
 * Notificações de importação guardavam todas as linhas inválidas/ignoradas da planilha,
 * e o setItem passou a falhar (QuotaExceededError). Agora: no máximo as 50 mais
 * recentes e até 200 linhas de detalhe por notificação. Se ainda assim não couber,
 * salva sem os detalhes de linhas.
 */
const MAX_NOTIFICACOES = 50;
const MAX_LINHAS_DETALHE = 200;

function enxugar(n: Notification, semLinhas: boolean): Notification {
  if (!n.data) return n;
  const data = { ...n.data };
  if (data.invalidRows) data.invalidRows = semLinhas ? undefined : data.invalidRows.slice(0, MAX_LINHAS_DETALHE);
  if (data.skippedRows) data.skippedRows = semLinhas ? undefined : data.skippedRows.slice(0, MAX_LINHAS_DETALHE);
  return { ...n, data };
}

export function salvarNotificacoes(chave: string, notificacoes: Notification[]): void {
  const recentes = [...notificacoes]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, MAX_NOTIFICACOES);
  for (const semLinhas of [false, true]) {
    try {
      localStorage.setItem(chave, JSON.stringify(recentes.map((n) => enxugar(n, semLinhas))));
      return;
    } catch {
      // tenta de novo sem as linhas de detalhe
    }
  }
  try {
    localStorage.removeItem(chave);
  } catch {
    // localStorage indisponível: segue só em memória
  }
}
