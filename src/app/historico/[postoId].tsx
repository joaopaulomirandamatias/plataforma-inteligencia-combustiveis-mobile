import { router, useLocalSearchParams } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FalhaDeConsulta } from "@/api/cliente";
import { useHistorico } from "@/api/consultas";
import { ItemDaLinhaDoTempo } from "@/ficha/LinhaDoTempo";
import { dataBr } from "@/lib/formato";
import { MENSAGENS, mensagemDeFalha } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Botao } from "@/ui/Botao";
import { Etiqueta } from "@/ui/Etiqueta";
import { Carregando, EsqueletoLista, EstadoMensagem } from "@/ui/Estados";
import { Cartao } from "@/ui/Superficies";
import { BarraTopo, Tela } from "@/ui/Tela";
import { Texto } from "@/ui/Texto";

function parametro(valor: string | string[] | undefined): string | undefined {
  const unico = Array.isArray(valor) ? valor[0] : valor;
  return unico?.trim() || undefined;
}

export default function LinhaDoTempo() {
  const margens = useSafeAreaInsets();
  const bruto = useLocalSearchParams<{ postoId: string; as_of?: string }>();
  const postoId = parametro(bruto.postoId);
  const asOf = parametro(bruto.as_of) ?? null;
  const consulta = useHistorico(postoId, asOf);
  const itens = consulta.data?.pages.flatMap((pagina) => pagina.itens) ?? [];
  const falha = consulta.error instanceof FalhaDeConsulta ? consulta.error : null;

  let conteudo;
  if (consulta.isPending && postoId) {
    conteudo = (
      <View style={{ padding: 16 }}>
        <EsqueletoLista mensagem={MENSAGENS.carregando} />
      </View>
    );
  } else if (!postoId || (consulta.isError && itens.length === 0)) {
    // Rota ainda não servida (404 sem código de posto) = recurso indisponível.
    const postoAusente = falha?.codigo === "posto_nao_encontrado";
    const mensagem = postoAusente
      ? MENSAGENS.postoNaoEncontrado
      : falha?.motivo === "nao_encontrado" || !postoId
        ? { titulo: "Linha do tempo indisponível", corpo: MENSAGENS.historico.indisponivel }
        : mensagemDeFalha(falha?.motivo ?? "indisponivel");
    conteudo = (
      <EstadoMensagem icone="relogio" titulo={mensagem.titulo} corpo={mensagem.corpo} alerta>
        <Botao rotulo="Voltar para a ficha" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      </EstadoMensagem>
    );
  } else {
    conteudo = (
      <FlatList
        data={itens}
        keyExtractor={(item, indice) => `${item.tipo}-${item.data_validade}-${indice}`}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 + margens.bottom }}
        ListHeaderComponent={
          <Texto variante="pequeno" cor={cores.tintaSuave}>
            {MENSAGENS.historico.explicacao}
          </Texto>
        }
        ListEmptyComponent={
          <Cartao tipo="vazio">
            <Etiqueta tipo="vazia">Sem registro no recorte</Etiqueta>
            <Texto variante="corpo" style={{ fontSize: 14 }}>
              {MENSAGENS.historico.vazio}
            </Texto>
          </Cartao>
        }
        renderItem={({ item }) => <ItemDaLinhaDoTempo item={item} />}
        ListFooterComponent={
          consulta.isFetchingNextPage ? (
            <Carregando mensagem={MENSAGENS.carregando} />
          ) : consulta.hasNextPage ? (
            <Botao rotulo="Ver registros mais antigos" variante="secundario" onPress={() => void consulta.fetchNextPage()} />
          ) : undefined
        }
      />
    );
  }

  return (
    <Tela>
      <BarraTopo titulo={MENSAGENS.historico.titulo} subtitulo={asOf ? `Visão em ${dataBr(asOf)}` : "Visão atual"} />
      {conteudo}
    </Tela>
  );
}
