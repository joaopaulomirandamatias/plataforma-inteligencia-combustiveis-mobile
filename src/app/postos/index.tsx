import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FalhaDeConsulta, type FiltrosDeclarados } from "@/api/cliente";
import type { FiltrosPostos } from "@/api/tipos";
import { FolhaFiltros } from "@/busca/FolhaFiltros";
import { filtrosNaoConfirmados, lerBooleano, ROTULOS_DOS_FILTROS, temFiltroDeclarado } from "@/lib/filtros";
import { buscaValida, usePostos } from "@/api/consultas";
import { nomeProprio } from "@/lib/formato";
import { MENSAGENS, mensagemDeFalha } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Botao, BotaoIcone } from "@/ui/Botao";
import { CartaoPosto } from "@/ui/CartaoPosto";
import { Carregando, EsqueletoLista, EstadoMensagem } from "@/ui/Estados";
import { Etiqueta } from "@/ui/Etiqueta";
import { atrasoDoItem, Entrada } from "@/ui/Movimento";
import { BarraTopo, Tela } from "@/ui/Tela";
import { Texto } from "@/ui/Texto";

function parametro(valor: string | string[] | undefined): string {
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? "";
}

type ParametrosDaRota = {
  q?: string;
  uf?: string;
  municipio?: string;
  produto?: string;
  bandeira?: string;
  qualidade?: string;
  preco?: string;
  posicao?: string;
  ordem?: string;
};

/** Resumo do recorte que a API ECOOU — nunca do que foi pedido. */
function resumoDoEco(eco: FiltrosPostos, ordemNome: boolean): string[] {
  const partes: string[] = [];
  if (eco.produto) partes.push(`${ROTULOS_DOS_FILTROS.produto}: ${eco.produto}`);
  if (eco.bandeira) partes.push(`${ROTULOS_DOS_FILTROS.bandeira}: ${nomeProprio(eco.bandeira)}`);
  const existencia = [
    ["com_resultado_qualidade", "coleta de qualidade vinculada"],
    ["com_preco_ultima_pesquisa", "preço na última pesquisa"],
    ["com_posicao_anp", "posição publicada pela ANP"],
  ] as const;
  for (const [chave, texto] of existencia) {
    if (eco[chave] === true) partes.push(`Com ${texto}`);
    if (eco[chave] === false) partes.push(`Sem ${texto}`);
  }
  if (ordemNome) partes.push("Por nome");
  return partes;
}

export default function Resultados() {
  const margens = useSafeAreaInsets();
  const bruto = useLocalSearchParams<ParametrosDaRota>();
  const q = parametro(bruto.q);
  const uf = parametro(bruto.uf).toUpperCase();
  const municipio = parametro(bruto.municipio);
  const declarados: FiltrosDeclarados = {
    produto: parametro(bruto.produto) || undefined,
    bandeira: parametro(bruto.bandeira) || undefined,
    com_resultado_qualidade: lerBooleano(parametro(bruto.qualidade)),
    com_preco_ultima_pesquisa: lerBooleano(parametro(bruto.preco)),
    com_posicao_anp: lerBooleano(parametro(bruto.posicao)),
    ordem: parametro(bruto.ordem) === "nome" ? "nome" : undefined,
  };
  const comFiltros = temFiltroDeclarado(declarados);
  const [folhaAberta, setFolhaAberta] = useState(false);

  const consulta = usePostos({ q, uf, municipio }, declarados);
  const paginas = consulta.data?.pages ?? [];
  const postos = paginas.flatMap((pagina) => pagina.itens);

  function aplicar(filtros: FiltrosDeclarados) {
    setFolhaAberta(false);
    const texto = (valor: string | undefined) => valor?.trim() || "";
    const booleano = (valor: boolean | undefined) => (valor === undefined ? "" : String(valor));
    router.setParams({
      produto: texto(filtros.produto),
      bandeira: texto(filtros.bandeira),
      qualidade: booleano(filtros.com_resultado_qualidade),
      preco: booleano(filtros.com_preco_ultima_pesquisa),
      posicao: booleano(filtros.com_posicao_anp),
      ordem: filtros.ordem === "nome" ? "nome" : "",
    });
  }

  /**
   * APP-02, mesmo contrato antifalha-silenciosa da busca: filtro pedido e não
   * ecoado em `filtros` NÃO foi aplicado. A API de produção ainda não conhece
   * esses parâmetros; a lista que ela devolver não é o resultado do filtro.
   */
  const primeira = paginas[0];
  const naoConfirmados =
    comFiltros && primeira ? filtrosNaoConfirmados(declarados, primeira.filtros, primeira.ordem) : [];
  const falhaDeFiltro =
    comFiltros &&
    consulta.error instanceof FalhaDeConsulta &&
    (consulta.error.codigo === "parametro_desconhecido" || consulta.error.codigo === "parametro_invalido");
  const filtrosNaoAplicados = naoConfirmados.length > 0 || falhaDeFiltro;
  const eco = comFiltros && primeira?.filtros ? resumoDoEco(primeira.filtros, primeira.ordem === "nome") : [];

  const titulo = q ? `“${q}”` : [nomeProprio(municipio), uf].filter(Boolean).join(" · ") || "Postos";
  const subtitulo = q ? [nomeProprio(municipio), uf].filter(Boolean).join(" · ") || "Todo o país" : "Cadastro vigente na ANP";

  /**
   * Contrato antifalha-silenciosa: se pedimos busca textual e a API não ecoou
   * o termo em `busca`, a lista NÃO é resultado da busca. Mostrar a lista
   * inteira como se fosse seria a pior resposta possível.
   */
  const buscaNaoAplicada = q.length > 0 && paginas.length > 0 && paginas[0]?.busca === null;

  let conteudo;
  if (!buscaValida({ q, uf, municipio })) {
    conteudo = (
      <EstadoMensagem icone="busca" titulo="Busca incompleta" corpo={MENSAGENS.buscaSemRecorte}>
        <Botao rotulo="Voltar para a busca" onPress={() => router.replace("/")} />
      </EstadoMensagem>
    );
  } else if (consulta.isPending) {
    conteudo = (
      <View style={{ padding: 16 }}>
        <EsqueletoLista mensagem={MENSAGENS.carregando} />
      </View>
    );
  } else if (filtrosNaoAplicados) {
    conteudo = (
      <EstadoMensagem
        icone="filtro"
        titulo={MENSAGENS.filtros.naoAplicados.titulo}
        corpo={MENSAGENS.filtros.naoAplicados.corpo}
        detalhe={naoConfirmados.map((chave) => ROTULOS_DOS_FILTROS[chave]).join(" · ") || undefined}
        alerta
      >
        <Botao rotulo="Ver a lista sem filtros" onPress={() => aplicar({})} />
        <Botao rotulo="Tentar novamente" icone="recarregar" variante="secundario" onPress={() => void consulta.refetch()} />
      </EstadoMensagem>
    );
  } else if (consulta.isError && postos.length === 0) {
    const falha = consulta.error instanceof FalhaDeConsulta ? consulta.error : null;
    const mensagem =
      falha?.codigo === "busca_curta"
        ? { titulo: "Busca muito curta", corpo: MENSAGENS.buscaCurta(3) }
        : mensagemDeFalha(falha?.motivo ?? "indisponivel");
    conteudo = (
      <EstadoMensagem
        icone={falha?.motivo === "sem_conexao" ? "semConexao" : "info"}
        titulo={mensagem.titulo}
        corpo={mensagem.corpo}
        alerta
      >
        <Botao rotulo="Tentar novamente" icone="recarregar" onPress={() => void consulta.refetch()} />
        <Botao rotulo="Ver favoritos guardados" variante="secundario" onPress={() => router.replace("/favoritos")} />
      </EstadoMensagem>
    );
  } else if (buscaNaoAplicada) {
    conteudo = (
      <EstadoMensagem icone="info" titulo={MENSAGENS.buscaNaoAplicada.titulo} corpo={MENSAGENS.buscaNaoAplicada.corpo} alerta>
        <Botao rotulo="Tentar novamente" icone="recarregar" onPress={() => void consulta.refetch()} />
        <Botao rotulo="Voltar para a busca" variante="secundario" onPress={() => router.replace("/")} />
      </EstadoMensagem>
    );
  } else if (postos.length === 0) {
    conteudo = (
      <EstadoMensagem
        icone="busca"
        titulo={MENSAGENS.semResultados.titulo}
        corpo={MENSAGENS.semResultados.corpo}
        detalhe={MENSAGENS.semResultados.detalhe}
      >
        <Botao rotulo="Corrigir a busca" onPress={() => router.replace("/")} />
        {uf && q ? (
          <Botao
            rotulo={`Ver todos os postos de ${nomeProprio(municipio) || uf}`}
            variante="secundario"
            onPress={() => router.replace({ pathname: "/postos", params: { uf, municipio } })}
          />
        ) : null}
      </EstadoMensagem>
    );
  } else {
    conteudo = (
      <FlatList
        data={postos}
        keyExtractor={(posto) => posto.posto_id}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 + margens.bottom }}
        renderItem={({ item, index }) => (
          // Só a primeira página entra escalonada; as seguintes aparecem direto.
          <Entrada atraso={index < 30 ? atrasoDoItem(index) : 0}>
            <CartaoPosto posto={item} />
          </Entrada>
        )}
        ListHeaderComponent={
          <View style={{ gap: 8 }}>
            {eco.length > 0 ? (
              <View style={{ gap: 6 }} accessible accessibilityLabel={`${MENSAGENS.filtros.aplicados}: ${eco.join(", ")}`}>
                <Texto variante="pequenoForte">{MENSAGENS.filtros.aplicados}</Texto>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {eco.map((parte) => (
                    <Etiqueta key={parte}>{parte}</Etiqueta>
                  ))}
                </View>
              </View>
            ) : null}
            <Texto variante="pequeno" cor={cores.tintaSuave} accessibilityLiveRegion="polite">
              {postos.length} {postos.length === 1 ? "posto exibido" : "postos exibidos"}
              {consulta.hasNextPage ? " · há mais abaixo" : ""}
            </Texto>
          </View>
        }
        ListFooterComponent={
          consulta.isFetchingNextPage ? (
            <Carregando mensagem={MENSAGENS.carregando} />
          ) : consulta.hasNextPage ? (
            <Botao rotulo="Ver mais postos" variante="secundario" onPress={() => void consulta.fetchNextPage()} />
          ) : (
            <Texto variante="pequeno" cor={cores.tintaSuave} centro>
              Fim da lista. A lista não tem ordem por preço nem por resultado de ensaio.
            </Texto>
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
        }}
      />
    );
  }

  return (
    <Tela>
      <BarraTopo
        titulo={titulo}
        subtitulo={subtitulo}
        acoes={
          buscaValida({ q, uf, municipio }) ? (
            <BotaoIcone
              rotuloAcessivel={comFiltros ? "Filtros, com filtros escolhidos" : "Filtros"}
              icone="filtro"
              preenchimento={comFiltros ? cores.ambar : "none"}
              cor={comFiltros ? cores.ambar : cores.branco}
              onPress={() => setFolhaAberta(true)}
            />
          ) : null
        }
      />
      {conteudo}
      <FolhaFiltros
        key={folhaAberta ? "aberta" : "fechada"}
        visivel={folhaAberta}
        atuais={declarados}
        aoFechar={() => setFolhaAberta(false)}
        aoAplicar={aplicar}
      />
    </Tela>
  );
}
