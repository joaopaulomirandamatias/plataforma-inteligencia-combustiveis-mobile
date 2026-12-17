/**
 * Filtros declarados da coleção de postos (APP-02).
 *
 * Os filtros falam de EXISTÊNCIA de dado público vinculado ao posto, nunca do
 * conteúdo: não há filtro nem ordem por preço ou por resultado de ensaio.
 *
 * O app só aceita um filtro como aplicado quando a API o ECOA em `filtros`.
 * A API de produção ainda não conhece esses parâmetros; se ela os ignorasse,
 * a lista voltaria inteira, e mostrá-la como resultado do filtro seria a pior
 * resposta possível.
 */
import type { FiltrosDeclarados } from "@/api/cliente";
import type { FiltrosPostos, OrdemPostos } from "@/api/tipos";

export type ChaveFiltro = keyof FiltrosDeclarados;

/** Rótulo de cada filtro para o resumo e para a mensagem de filtro não aplicado. */
export const ROTULOS_DOS_FILTROS: Record<ChaveFiltro, string> = {
  produto: "Produto",
  bandeira: "Bandeira",
  com_resultado_qualidade: "Resultado de qualidade",
  com_preco_ultima_pesquisa: "Preço na última pesquisa",
  com_posicao_anp: "Posição publicada pela ANP",
  ordem: "Ordem",
};

/** Normalização mínima para comparar o pedido com o eco (caixa e acento). */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toUpperCase();
}

export function temFiltroDeclarado(filtros: FiltrosDeclarados): boolean {
  return (
    Boolean(filtros.produto?.trim()) ||
    Boolean(filtros.bandeira?.trim()) ||
    filtros.com_resultado_qualidade !== undefined ||
    filtros.com_preco_ultima_pesquisa !== undefined ||
    filtros.com_posicao_anp !== undefined ||
    filtros.ordem === "nome"
  );
}

/**
 * Filtros pedidos que a resposta NÃO confirma. Lista vazia = tudo aplicado.
 * Sem `filtros` no corpo, nenhum filtro declarado foi aplicado.
 */
export function filtrosNaoConfirmados(
  pedido: FiltrosDeclarados,
  eco: FiltrosPostos | undefined,
  ordemEcoada: OrdemPostos | undefined,
): ChaveFiltro[] {
  const faltando: ChaveFiltro[] = [];
  const textos = ["produto", "bandeira"] as const;
  for (const chave of textos) {
    const valor = pedido[chave]?.trim();
    if (!valor) continue;
    const ecoado = eco?.[chave];
    if (!ecoado || normalizar(ecoado) !== normalizar(valor)) faltando.push(chave);
  }
  const booleanos = ["com_resultado_qualidade", "com_preco_ultima_pesquisa", "com_posicao_anp"] as const;
  for (const chave of booleanos) {
    if (pedido[chave] === undefined) continue;
    if (eco?.[chave] !== pedido[chave]) faltando.push(chave);
  }
  if (pedido.ordem === "nome" && ordemEcoada !== "nome") faltando.push("ordem");
  return faltando;
}

/** Parâmetros de rota ("true"/"false"/"") → filtro booleano. */
export function lerBooleano(valor: string | undefined): boolean | undefined {
  if (valor === "true") return true;
  if (valor === "false") return false;
  return undefined;
}
