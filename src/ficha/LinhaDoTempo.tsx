import { View } from "react-native";

import type { ItemHistorico } from "@/api/tipos";
import { cnpjBr, dataBr, nomeProprio, precoBr, rotuloFonte, rotuloProduto, semanaBr, unidadeCurta } from "@/lib/formato";
import { MENSAGENS } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Classificacao, Etiqueta } from "@/ui/Etiqueta";
import { Cartao } from "@/ui/Superficies";
import { Texto } from "@/ui/Texto";

const ETIQUETA_DO_TIPO: Record<ItemHistorico["tipo"], string> = {
  cadastro: "Cadastro",
  pmqc: "Qualidade",
  preco: "Preço",
};

/**
 * Um fato do histórico tipado (APP-04), montado só com campos estruturados.
 * Ensaio não conforme é fato sobre o ensaio, naquela coleta — o rótulo fica
 * no ensaio, nunca no posto.
 */
export function ItemDaLinhaDoTempo({ item }: { item: ItemHistorico }) {
  let corpo;
  if (item.tipo === "cadastro") {
    corpo = (
      <>
        <Texto variante="corpoMedio" style={{ fontSize: 14 }}>
          {MENSAGENS.historico.versaoCadastro(dataBr(item.data_validade))}
        </Texto>
        <Texto variante="corpo" style={{ fontSize: 14 }}>
          {nomeProprio(item.razao_social) || "Razão social não informada"} · CNPJ {cnpjBr(item.cnpj)}
        </Texto>
        <Texto variante="pequeno" cor={cores.tintaSuave}>
          {[nomeProprio(item.bandeira) || "Sem bandeira declarada", nomeProprio(item.endereco), nomeProprio(item.municipio), item.uf]
            .filter(Boolean)
            .join(" · ")}
        </Texto>
      </>
    );
  } else if (item.tipo === "pmqc") {
    const resultado = item.resultado
      ? `${item.resultado}${item.unidade ? ` ${item.unidade}` : " · unidade não informada"}`
      : "resultado não informado";
    corpo = (
      <>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Texto variante="corpoMedio" style={{ fontSize: 14, flex: 1 }}>
            {item.ensaio} · {rotuloProduto(item)}
          </Texto>
          <Classificacao classificacao={item.classificacao} />
        </View>
        <Texto variante="mono" style={{ fontSize: 13 }}>
          {resultado}
        </Texto>
        {item.classificacao === "não conforme" ? (
          <Texto variante="pequeno" cor={cores.tintaSuave}>
            {MENSAGENS.historico.ensaioAviso}
          </Texto>
        ) : null}
      </>
    );
  } else {
    corpo = (
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Texto variante="corpoMedio" style={{ fontSize: 14, flex: 1 }}>
          {rotuloProduto(item)}
        </Texto>
        <Texto variante="mono">
          {item.valor_venda === null
            ? MENSAGENS.historico.precoSemValor
            : `${precoBr(item.valor_venda)}${item.unidade ? ` ${unidadeCurta(item.unidade)}` : ""}`}
        </Texto>
      </View>
    );
  }

  const quando =
    item.tipo === "preco"
      ? semanaBr(item.semana_inicio, item.semana_fim)
      : item.tipo === "pmqc"
        ? `coleta em ${dataBr(item.data_coleta)}`
        : dataBr(item.data_validade);

  return (
    <Cartao style={{ gap: 4 }}>
      <Etiqueta>{ETIQUETA_DO_TIPO[item.tipo]}</Etiqueta>
      {corpo}
      <Texto variante="fonte">
        {rotuloFonte(item)} · {quando}
      </Texto>
    </Cartao>
  );
}

