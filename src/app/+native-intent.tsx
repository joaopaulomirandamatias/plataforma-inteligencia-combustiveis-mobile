import { ROTA_INICIO, rotaDoLinkRecebido } from "@/lib/links";

/**
 * APP-33 — todo link que o sistema entrega ao app passa por aqui antes do
 * roteador. Link de ficha (universal do portal ou esquema `picverifica://`)
 * com `postoId` válido vira `/postos/{id}` com, no máximo, um `as_of` ISO
 * válido. Início, busca, sobre e guia passam sem query; o resto vai para o
 * início. Nunca lança: erro aqui derruba o app na abertura.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return rotaDoLinkRecebido(path);
  } catch {
    return ROTA_INICIO;
  }
}
