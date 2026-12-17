import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import type { DisponibilidadeDeDado } from "@/api/tipos";
import { dataBr, nomeProprio } from "@/lib/formato";
import { MENSAGENS } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Etiqueta } from "@/ui/Etiqueta";
import { Cartao } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

/**
 * Os campos de `DisponibilidadeDeDado` (APP-01) são opcionais: favoritos e
 * recentes guardados no aparelho não os têm, e a API de produção ainda não os
 * serve. Campo ausente = etiqueta ausente; `null` = etiqueta de ausência.
 */
export interface PostoListado extends DisponibilidadeDeDado {
  posto_id: string;
  razao_social: string | null;
  bandeira?: string | null;
  municipio: string | null;
  uf: string | null;
}

export function localDoPosto(posto: Pick<PostoListado, "municipio" | "uf">): string {
  const cidade = nomeProprio(posto.municipio);
  return [cidade, posto.uf].filter(Boolean).join("/") || "Local não informado na fonte";
}

/**
 * Etiquetas de disponibilidade: dizem SE e QUANDO há dado público vinculado,
 * nunca o conteúdo (sem preço, sem resultado de ensaio). `null` vira etiqueta
 * tracejada de ausência — ausência de registro, não atestado.
 */
export function etiquetasDeDisponibilidade(
  posto: DisponibilidadeDeDado,
): { texto: string; tipo: "neutra" | "vazia" }[] {
  const etiquetas: { texto: string; tipo: "neutra" | "vazia" }[] = [];
  if (posto.ultima_coleta_pmqc !== undefined) {
    etiquetas.push(
      posto.ultima_coleta_pmqc
        ? { texto: MENSAGENS.cartao.qualidadeEm(dataBr(posto.ultima_coleta_pmqc)), tipo: "neutra" }
        : { texto: MENSAGENS.cartao.semQualidade, tipo: "vazia" },
    );
  }
  if (posto.ultima_pesquisa_preco !== undefined) {
    etiquetas.push(
      posto.ultima_pesquisa_preco
        ? { texto: MENSAGENS.cartao.precoEm(dataBr(posto.ultima_pesquisa_preco)), tipo: "neutra" }
        : { texto: MENSAGENS.cartao.semPreco, tipo: "vazia" },
    );
  }
  return etiquetas;
}

/**
 * Cartão de posto para listas. Mostra só o que a coleção da API devolve:
 * nome, bandeira, endereço, município e as datas de dado vinculado. Sem
 * preço, sem contagem e sem cor de juízo — uma lista com números lado a lado
 * seria lida como ranking.
 */
export function CartaoPosto({
  posto,
  complemento,
  rodape,
}: {
  posto: PostoListado;
  /** Linha extra sob o local (distância, data em que foi salvo). */
  complemento?: string | null;
  rodape?: ReactNode;
}) {
  const nome = nomeProprio(posto.razao_social) || "Nome não informado na fonte";
  const endereco = nomeProprio(posto.endereco);
  const etiquetas = etiquetasDeDisponibilidade(posto);
  const rotuloAcessivel = [nome, endereco, localDoPosto(posto), ...etiquetas.map((e) => e.texto)]
    .filter(Boolean)
    .join(", ");
  return (
    <Cartao>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${rotuloAcessivel}. Abrir ficha`}
        onPress={() => router.push(`/postos/${encodeURIComponent(posto.posto_id)}`)}
        style={({ pressed }) => [{ gap: 6, minHeight: 44 }, pressed ? { opacity: 0.7 } : null]}
      >
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <View style={{ flex: 1, gap: 1 }}>
            <Texto variante="destaque" accessibilityRole="header">
              {nome}
            </Texto>
            {endereco ? (
              <Texto variante="pequeno" cor={cores.tintaSuave}>
                {endereco}
              </Texto>
            ) : null}
            <Texto variante="pequeno" cor={cores.tintaSuave}>
              {localDoPosto(posto)}
            </Texto>
            {complemento ? <Texto variante="fonte">{complemento}</Texto> : null}
          </View>
          {posto.bandeira ? <Etiqueta>{nomeProprio(posto.bandeira)}</Etiqueta> : null}
        </View>
        {etiquetas.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {etiquetas.map((etiqueta) => (
              <Etiqueta key={etiqueta.texto} tipo={etiqueta.tipo}>
                {etiqueta.texto}
              </Etiqueta>
            ))}
          </View>
        ) : null}
      </Pressable>
      {rodape}
    </Cartao>
  );
}
