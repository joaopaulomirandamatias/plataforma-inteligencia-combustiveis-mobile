/**
 * Links que saem do app.
 *
 * O link compartilhado aponta para o PORTAL, não para o esquema do app: quem
 * recebe pode não ter o app instalado, e a ficha tem de abrir do mesmo jeito.
 * O caminho `/postos/{id}` é o mesmo nas duas pontas, então o mesmo endereço
 * serve de link universal quando o domínio próprio estiver configurado.
 */
import { Linking, Platform } from "react-native";

const SITE_PADRAO = "https://pic-web-production.up.railway.app";

export function origemDoSite(): string {
  const configurada = process.env.EXPO_PUBLIC_PIC_SITE_URL?.trim().replace(/\/+$/, "");
  return configurada || SITE_PADRAO;
}

/**
 * `asOf` presente = link permanente do recorte (abre sempre a mesma data).
 * Ausente = ficha sempre atualizada. O instante vai como a API o devolveu,
 * sem recalcular a representação.
 */
export function linkDaFicha(postoId: string, asOf?: string | null): string {
  const base = `${origemDoSite()}/postos/${encodeURIComponent(postoId)}`;
  return asOf ? `${base}?as_of=${encodeURIComponent(asOf)}` : base;
}

/**
 * APP-33 — link recebido de fora (link universal do portal ou esquema do app)
 * convertido no caminho interno da ficha.
 *
 * O caminho é o mesmo nas duas pontas, então o Expo Router já abriria a ficha
 * sozinho; esta função existe para três coisas que ele não faz:
 * - deixar passar da query só o `as_of` (o link permanente). Parâmetros de
 *   campanha ou de terceiros não viram parâmetro de rota;
 * - aceitar a barra final e o id percent-codificado sem abrir rota inexistente;
 * - devolver `null` quando o link não é de ficha, para o chamador seguir o
 *   caminho padrão.
 *
 * Aceita URL absoluta (`https://dominio/postos/x`, `picverifica://postos/x`)
 * ou caminho (`/postos/x`). O host não é conferido: quem decide que domínio
 * entrega links ao app é a associação (portal + `app.config.ts`).
 */
export function caminhoDaFichaNoLink(entrada: string): string | null {
  let url: URL;
  try {
    // Base fictícia só para resolver caminho relativo; nunca sai daqui.
    url = new URL(entrada, "https://link.invalido");
  } catch {
    return null;
  }
  // `picverifica://postos/x`: o "postos" vira host. Junta de volta.
  const caminho =
    url.protocol === "http:" || url.protocol === "https:" ? url.pathname : `/${url.host}${url.pathname}`;
  const partes = caminho.split("/").filter(Boolean);
  if (partes.length !== 2 || partes[0] !== "postos") return null;
  let postoId: string;
  try {
    postoId = decodeURIComponent(partes[1]!).trim();
  } catch {
    return null;
  }
  if (!postoId) return null;
  const asOf = url.searchParams.get("as_of")?.trim();
  const base = `/postos/${encodeURIComponent(postoId)}`;
  return asOf ? `${base}?as_of=${encodeURIComponent(asOf)}` : base;
}

/** Abre a rota no app de mapas do aparelho. Só o destino é enviado. */
export function linkDeRota(destino: { latitude: number; longitude: number } | { endereco: string }): string {
  const alvo = "endereco" in destino ? encodeURIComponent(destino.endereco) : `${destino.latitude},${destino.longitude}`;
  if (Platform.OS === "ios") return `http://maps.apple.com/?daddr=${alvo}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${alvo}`;
}

export async function abrirFora(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
