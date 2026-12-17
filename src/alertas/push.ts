/**
 * Token de push, isolado atrás de uma interface (APP-31).
 *
 * O app NÃO pede permissão de notificação nativa nem obtém token real hoje:
 * o projeto não tem `expo-notifications`, e os testes nunca tocam o sistema
 * de notificações. Sem token, o aparelho é registrado sem push e os alertas
 * aparecem na central da aba Alertas — o contrato trata os dois casos igual.
 *
 * Quando o push entrar, a implementação real (pedir permissão SÓ depois do
 * consentimento na tela de Alertas, depois `getExpoPushTokenAsync`) substitui
 * `semPush` aqui, e nada mais muda.
 */
export interface ProvedorDePush {
  /** Token Expo do aparelho, ou `null` quando não há push. Nunca pede permissão sozinho. */
  obterToken(): Promise<string | null>;
}

export const semPush: ProvedorDePush = {
  async obterToken() {
    return null;
  },
};
