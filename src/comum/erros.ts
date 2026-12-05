/** Human-readable reasons for Chromium network error codes (net_error_list.h). */
export function motivoErro(codigo: number, descricao: string, local: boolean): string {
  switch (codigo) {
    case -102: // CONNECTION_REFUSED
    case -15: // SOCKET_NOT_CONNECTED
      return local ? 'Conexão recusada. O servidor local não está rodando?' : 'O servidor recusou a conexão.'
    case -100: // CONNECTION_CLOSED
    case -101: // CONNECTION_RESET
      return local ? 'A conexão caiu. O servidor local reiniciou?' : 'A conexão foi interrompida pelo servidor.'
    case -105: // NAME_NOT_RESOLVED
    case -137: // NAME_RESOLUTION_FAILED
      return 'Endereço não encontrado (falha de DNS). Confira se está escrito certo.'
    case -106: // INTERNET_DISCONNECTED
      return 'Sem conexão com a internet.'
    case -7: // TIMED_OUT
    case -118: // CONNECTION_TIMED_OUT
      return local ? 'O servidor local não respondeu a tempo.' : 'O servidor demorou demais para responder.'
    case -109: // ADDRESS_UNREACHABLE
    case -108: // ADDRESS_INVALID
      return local ? 'Endereço inalcançável. O IP da rede local mudou?' : 'Endereço inalcançável.'
    case -21: // NETWORK_CHANGED
      return 'A rede mudou durante o carregamento.'
    case -107: // SSL_PROTOCOL_ERROR
      return local ? 'Erro de SSL. O servidor local usa http:// em vez de https://?' : 'Erro de SSL ao conectar.'
    case -501: // INSECURE_RESPONSE
      return 'Resposta insegura bloqueada.'
    case -324: // EMPTY_RESPONSE
      return 'O servidor fechou a conexão sem responder.'
    default:
      if (codigo <= -200 && codigo > -300) return 'Certificado de segurança inválido para este endereço.'
      return descricao ? `Falha ao carregar (${descricao}).` : `Falha ao carregar (código ${codigo}).`
  }
}
