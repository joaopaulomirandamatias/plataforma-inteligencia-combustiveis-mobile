/**
 * Consultas dos alertas (APP-31). A chave começa por `CHAVE_ALERTAS`, que o
 * cache offline NÃO grava (`podeGravar`): assinaturas e central são do
 * aparelho, e a credencial não entra em chave nenhuma — só o `aparelho_id`
 * opaco, para separar registros.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/api/cliente";
import type { CredencialAparelho, ListaAssinaturas, TipoAlerta } from "@/api/tipos";
import { tratarFalhaDoAparelho } from "@/alertas/aparelho";
import { CHAVE_ALERTAS } from "@/offline/consultas";

export function chaveAssinaturas(credencial: CredencialAparelho | null) {
  return [CHAVE_ALERTAS, "assinaturas", credencial?.aparelho_id ?? null] as const;
}

export function useAssinaturas(credencial: CredencialAparelho | null) {
  return useQuery({
    queryKey: chaveAssinaturas(credencial),
    queryFn: async ({ signal }) => {
      try {
        return await api.assinaturas(credencial as CredencialAparelho, signal);
      } catch (erro) {
        throw tratarFalhaDoAparelho(erro);
      }
    },
    enabled: credencial !== null,
    retry: false,
  });
}

export function useCentralDeAlertas(credencial: CredencialAparelho | null) {
  return useInfiniteQuery({
    queryKey: [CHAVE_ALERTAS, "central", credencial?.aparelho_id ?? null],
    queryFn: async ({ pageParam, signal }) => {
      try {
        return await api.alertas(credencial as CredencialAparelho, pageParam, signal);
      } catch (erro) {
        throw tratarFalhaDoAparelho(erro);
      }
    },
    initialPageParam: null as string | null,
    getNextPageParam: (ultima) => ultima.proximo_cursor,
    enabled: credencial !== null,
    retry: false,
  });
}

export interface PedidoDeAssinatura {
  postoId: string;
  tipo: TipoAlerta;
  ligar: boolean;
}

/** Liga ou desliga um tipo de aviso para um posto. Idempotente dos dois lados. */
export function useAlternarAssinatura(credencial: CredencialAparelho | null) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async ({ postoId, tipo, ligar }: PedidoDeAssinatura) => {
      if (!credencial) throw new Error("aparelho sem registro");
      try {
        if (ligar) await api.assinar(credencial, postoId, tipo);
        else await api.desassinar(credencial, postoId, tipo);
      } catch (erro) {
        throw tratarFalhaDoAparelho(erro);
      }
    },
    onSuccess: (_resultado, { postoId, tipo, ligar }) => {
      // Atualiza a lista sem esperar nova leitura; a revalidação confirma.
      cliente.setQueryData<ListaAssinaturas>(chaveAssinaturas(credencial), (atual) => {
        if (!atual) return atual;
        const sem = atual.itens.filter((item) => !(item.posto_id === postoId && item.tipo === tipo));
        return {
          ...atual,
          itens: ligar
            ? [...sem, { posto_id: postoId, tipo, tipo_rotulo: tipo, criada_em: new Date().toISOString() }]
            : sem,
        };
      });
      void cliente.invalidateQueries({ queryKey: chaveAssinaturas(credencial) });
    },
  });
}
