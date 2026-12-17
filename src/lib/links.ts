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
 * Identificador de posto como a API o emite. Qualquer outra coisa num link
 * recebido de fora não abre a ficha: vai para o início.
 */
const PADRAO_POSTO_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** `as_of` mais longo que a API emite tem 32 caracteres (microssegundos e fuso). */
export const AS_OF_TAMANHO_MAXIMO = 40;
const PADRAO_AS_OF =
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,6})?)?(Z|[+-]([01]\d|2[0-3]):?[0-5]\d)?)?$/;

/** Para onde vai todo link recebido que não é rota permitida. */
export const ROTA_INICIO = "/";

/**
 * Rotas que um link recebido de fora (esquema `picverifica://` ou link
 * universal) pode abrir, além da ficha: início, busca, sobre e guia. O resto
 * (abas pessoais, histórico, boas-vindas, rota inexistente) vai para o início:
 * link de terceiro não escolhe tela arbitrária do app.
 */
export const ROTAS_PERMITIDAS_NO_LINK: readonly string[] = [
  ROTA_INICIO,
  "/postos",
  "/sobre",
  "/guia/canais",
  "/guia/qualidade",
];

export function postoIdValido(valor: string): boolean {
  return PADRAO_POSTO_ID.test(valor);
}

/** Data ou data/hora ISO 8601, com tamanho máximo. */
export function asOfValido(valor: string): boolean {
  return valor.length <= AS_OF_TAMANHO_MAXIMO && PADRAO_AS_OF.test(valor);
}

/** Segmentos do caminho do link, ou `null` se não for URL legível. */
function segmentosDoLink(entrada: string): { partes: string[]; url: URL } | null {
  if (typeof entrada !== "string" || entrada.length > 2048) return null;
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
  return { partes: caminho.split("/").filter(Boolean), url };
}

function asOfDoLink(url: URL): string | null {
  // `+` do fuso sem codificar chega como espaço na query.
  const bruto = url.searchParams.get("as_of")?.trim().replace(/ (\d{2}:?\d{2})$/, "+$1");
  return bruto && asOfValido(bruto) ? bruto : null;
}

/**
 * APP-33 — link recebido de fora (link universal do portal ou esquema do app)
 * convertido no caminho interno da ficha.
 *
 * O caminho é o mesmo nas duas pontas, então o Expo Router já abriria a ficha
 * sozinho; esta função existe para o que ele não faz:
 * - validar o `postoId` no formato da API (inválido: `null`, e quem chama
 *   manda para o início);
 * - deixar passar da query só o `as_of` (o link permanente), e só se for
 *   data/hora ISO de tamanho limitado; inválido é descartado e a ficha abre
 *   na visão atual. Parâmetros de campanha ou de terceiros não viram
 *   parâmetro de rota;
 * - aceitar a barra final e o id percent-codificado sem abrir rota inexistente.
 *
 * Aceita URL absoluta (`https://dominio/postos/x`, `picverifica://postos/x`)
 * ou caminho (`/postos/x`). O host não é conferido: quem decide que domínio
 * entrega links ao app é a associação (portal + `app.config.ts`).
 */
export function caminhoDaFichaNoLink(entrada: string): string | null {
  const link = segmentosDoLink(entrada);
  if (!link || link.partes.length !== 2 || link.partes[0] !== "postos") return null;
  let postoId: string;
  try {
    postoId = decodeURIComponent(link.partes[1]!).trim();
  } catch {
    return null;
  }
  if (!postoIdValido(postoId)) return null;
  const asOf = asOfDoLink(link.url);
  const base = `/postos/${postoId}`;
  return asOf ? `${base}?as_of=${encodeURIComponent(asOf)}` : base;
}

/**
 * Qualquer link recebido → rota interna. Ficha válida abre a ficha; rota da
 * lista permitida abre sem query; todo o resto (inclusive ficha com id
 * inválido) vai para o início.
 */
export function rotaDoLinkRecebido(entrada: string): string {
  const ficha = caminhoDaFichaNoLink(entrada);
  if (ficha) return ficha;
  const link = segmentosDoLink(entrada);
  if (!link) return ROTA_INICIO;
  const caminho = `/${link.partes.join("/")}`;
  return ROTAS_PERMITIDAS_NO_LINK.includes(caminho) ? caminho : ROTA_INICIO;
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
