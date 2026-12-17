/**
 * Hooks de consulta: uma função por operação `implemented` da API.
 *
 * As chaves seguem `[recurso, ...parâmetros]`. A chave `CHAVE_PROXIMOS` é a
 * única que NÃO vai para o disco (ver `offline/consultas.ts`).
 */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api, BUSCA_MINIMA, type FiltroPostos, type FiltrosDeclarados } from "@/api/cliente";
import { periodoDaSerie } from "@/lib/serie";
import { CHAVE_PROXIMOS } from "@/offline/consultas";

export function useSaude() {
  return useQuery({
    queryKey: ["saude"],
    queryFn: ({ signal }) => api.saude(signal),
    staleTime: 30 * 60 * 1000,
  });
}

export type FiltroBusca = Pick<FiltroPostos, "q" | "uf" | "municipio">;

/** Busca só dispara com termo válido ou com recorte geográfico. */
export function buscaValida(filtro: FiltroBusca): boolean {
  const termo = filtro.q?.trim() ?? "";
  if (termo.length > 0) return termo.length >= BUSCA_MINIMA;
  return Boolean(filtro.uf);
}

export function usePostos(filtro: FiltroBusca, declarados: FiltrosDeclarados = {}) {
  const q = filtro.q?.trim() || undefined;
  const uf = filtro.uf?.trim().toUpperCase() || undefined;
  const municipio = filtro.municipio?.trim() || undefined;
  // Só entram na chave (e na URL) os filtros escolhidos: sem nenhum, a
  // consulta é idêntica à de antes do APP-02.
  const extras: FiltrosDeclarados = {
    produto: declarados.produto?.trim() || undefined,
    bandeira: declarados.bandeira?.trim() || undefined,
    com_resultado_qualidade: declarados.com_resultado_qualidade,
    com_preco_ultima_pesquisa: declarados.com_preco_ultima_pesquisa,
    com_posicao_anp: declarados.com_posicao_anp,
    ordem: declarados.ordem === "nome" ? "nome" : undefined,
  };
  return useInfiniteQuery({
    queryKey: ["postos", { q, uf, municipio, ...extras }],
    queryFn: ({ pageParam, signal }) => api.postos({ q, uf, municipio, ...extras, cursor: pageParam }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.proximo_cursor,
    enabled: buscaValida({ q, uf, municipio }),
  });
}

export function usePosto(postoId: string | undefined, asOf?: string | null) {
  return useQuery({
    queryKey: ["posto", postoId, asOf ?? null],
    queryFn: ({ signal }) => api.posto(postoId as string, asOf, signal),
    enabled: Boolean(postoId),
  });
}

export function useContextoRegional(postoId: string | undefined, asOf?: string | null) {
  return useQuery({
    queryKey: ["contexto-regional", postoId, asOf ?? null],
    queryFn: ({ signal }) => api.contextoRegional(postoId as string, asOf, signal),
    enabled: Boolean(postoId),
  });
}

/** Lista de cidades da UF para o seletor (APP-08). 404 = rota ainda não servida. */
export function useMunicipios(uf: string | undefined) {
  const sigla = uf?.trim().toUpperCase() || undefined;
  return useQuery({
    queryKey: ["municipios", sigla],
    queryFn: ({ signal }) => api.municipios(sigla as string, signal),
    enabled: Boolean(sigla),
    staleTime: 24 * 60 * 60 * 1000,
  });
}

/**
 * Observações de preço do posto nas oito semanas que terminam na semana do
 * `as_of` pedido ou, na visão atual, do `as_of` que a FICHA ecoou — a mesma
 * data que a tela mostra como "dados conhecidos até" (APP-03). Só consulta
 * depois de saber essa data, para não pedir duas janelas diferentes.
 */
export function useSerieDePrecos(postoId: string | undefined, asOf: string | null, asOfDaFicha: string | undefined) {
  const referencia = (asOf ?? asOfDaFicha ?? "").slice(0, 10);
  const periodo = referencia ? periodoDaSerie(referencia) : { semana_de: "", semana_ate: "" };
  return useQuery({
    queryKey: ["serie-precos", postoId, asOf ?? null, periodo.semana_ate],
    queryFn: ({ signal }) => api.precosDoPosto(postoId as string, periodo, asOf, signal),
    enabled: Boolean(postoId) && Boolean(referencia),
    select: (itens) => ({ itens, periodo }),
  });
}

/** Histórico tipado do posto, paginado por cursor (APP-04). */
export function useHistorico(postoId: string | undefined, asOf?: string | null) {
  return useInfiniteQuery({
    queryKey: ["historico", postoId, asOf ?? null],
    queryFn: ({ pageParam, signal }) => api.historico(postoId as string, asOf, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.proximo_cursor,
    enabled: Boolean(postoId),
  });
}

export interface Centro {
  latitude: number;
  longitude: number;
}

export function usePostosProximos(centro: Centro | null, raioMetros: number) {
  return useQuery({
    queryKey: [CHAVE_PROXIMOS, centro?.latitude, centro?.longitude, raioMetros],
    queryFn: ({ signal }) => api.postosProximos(centro as Centro, raioMetros, signal),
    enabled: centro !== null,
    // APP-12: no modo raio o contrato declara a ordem (distância crescente,
    // desempate por `posto_id`). O app mostra os itens NA ORDEM RECEBIDA e
    // não reordena.
    // A coordenada não deve sobreviver à sessão: sem persistência (ver
    // `podeGravar`) e coletada da memória logo depois de sair da tela.
    gcTime: 60 * 1000,
  });
}
