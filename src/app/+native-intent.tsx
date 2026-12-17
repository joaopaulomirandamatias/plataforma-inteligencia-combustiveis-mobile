import { caminhoDaFichaNoLink } from "@/lib/links";

/**
 * APP-33 — todo link que o sistema entrega ao app passa por aqui antes do
 * roteador. Link de ficha (universal do portal ou esquema `picverifica://`)
 * vira `/postos/{id}` com, no máximo, `as_of`. O resto segue como veio.
 * Nunca lança: erro aqui derruba o app na abertura.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return caminhoDaFichaNoLink(path) ?? path;
  } catch {
    return path;
  }
}
