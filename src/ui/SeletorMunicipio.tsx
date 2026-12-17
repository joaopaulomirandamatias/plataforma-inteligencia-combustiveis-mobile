import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMunicipios } from "@/api/consultas";
import { nomeProprio } from "@/lib/formato";
import { MENSAGENS } from "@/lib/mensagens";
import { cores, raio, TOQUE } from "@/tema/tokens";
import { BotaoIcone } from "@/ui/Botao";
import { Campo } from "@/ui/Controles";
import { Icone } from "@/ui/Icone";
import { Texto } from "@/ui/Texto";

/** Comparação de busca dentro da lista: sem acento e sem caixa. */
function chave(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
}

/**
 * Seletor de cidade (APP-08). A lista vem de `GET /v1/municipios?uf=`, com o
 * nome na grafia da fonte — o mesmo texto que o filtro `municipio` espera.
 *
 * Sem a rota (a API de produção ainda não a serve: 404) ou com qualquer outra
 * falha, o seletor volta a ser o campo de texto livre de antes. O filtro do
 * texto digitado dentro da lista é só de apresentação: a lista é a da API.
 */
export function SeletorMunicipio({
  uf,
  valor,
  aoMudar,
  aoConfirmar,
  corRotulo,
}: {
  uf: string;
  valor: string;
  aoMudar: (municipio: string) => void;
  /** Envio pelo teclado no modo texto livre. */
  aoConfirmar?: () => void;
  corRotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState("");
  const margens = useSafeAreaInsets();
  const municipios = useMunicipios(uf || undefined);
  const itens = useMemo(() => municipios.data?.itens ?? [], [municipios.data]);
  const visiveis = useMemo(() => {
    const termo = chave(filtro.trim());
    return termo ? itens.filter((item) => chave(item.nome).includes(termo)) : itens;
  }, [itens, filtro]);

  const rotulo = "Cidade (opcional)";

  // Recurso indisponível: o campo de texto livre de antes.
  if (uf && municipios.isError && !municipios.data) {
    return (
      <Campo
        rotulo={rotulo}
        corRotulo={corRotulo}
        placeholder="Como no cadastro da ANP"
        value={valor}
        onChangeText={aoMudar}
        onSubmitEditing={aoConfirmar}
        returnKeyType="search"
        autoCorrect={false}
        ajuda={MENSAGENS.municipios.livre}
        estilo={{ flex: 1 }}
      />
    );
  }

  const carregando = Boolean(uf) && municipios.isPending;
  const vazio = Boolean(municipios.data) && itens.length === 0;
  const desabilitado = !uf || carregando || vazio;
  const exibido = !uf
    ? MENSAGENS.municipios.escolhaUf
    : carregando
      ? MENSAGENS.carregando
      : valor
        ? nomeProprio(valor)
        : MENSAGENS.municipios.todas;

  const escolher = (nome: string) => {
    aoMudar(nome);
    setAberto(false);
    setFiltro("");
  };

  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Texto variante="pequenoForte" cor={corRotulo ?? cores.tinta}>
        {rotulo}
      </Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: ${exibido}${desabilitado ? "" : ". Trocar"}`}
        accessibilityState={{ disabled: desabilitado }}
        disabled={desabilitado}
        onPress={() => setAberto(true)}
        style={[estilos.campo, desabilitado ? { opacity: 0.7 } : null]}
      >
        <Texto
          variante="corpoMedio"
          cor={valor && !desabilitado ? cores.tinta : cores.tintaSuave}
          style={{ fontSize: 16, flex: 1 }}
          numberOfLines={1}
        >
          {exibido}
        </Texto>
        <Icone nome="abaixo" tamanho={16} cor={cores.tintaSuave} />
      </Pressable>
      {vazio ? (
        <Texto variante="pequeno" cor={corRotulo ?? cores.tintaSuave}>
          {MENSAGENS.municipios.vazio}
        </Texto>
      ) : null}

      <Modal visible={aberto} animationType="slide" transparent onRequestClose={() => setAberto(false)}>
        <Pressable style={estilos.veu} onPress={() => setAberto(false)} accessibilityLabel="Fechar" />
        <View style={[estilos.folha, { paddingBottom: margens.bottom + 8 }]} accessibilityViewIsModal>
          <View style={estilos.cabecalho}>
            <Texto variante="titulo2" accessibilityRole="header" style={{ flex: 1 }}>
              Cidade · {uf}
            </Texto>
            <BotaoIcone rotuloAcessivel="Fechar" icone="fechar" cor={cores.petroleo} onPress={() => setAberto(false)} />
          </View>
          <Campo
            rotulo={MENSAGENS.municipios.filtrar}
            icone="busca"
            value={filtro}
            onChangeText={setFiltro}
            autoCorrect={false}
          />
          <FlatList
            data={[{ nome: "", uf }, ...visiveis]}
            keyExtractor={(item) => item.nome || "todas"}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={
              visiveis.length === 0 ? (
                <Texto variante="pequeno" cor={cores.tintaSuave} style={{ paddingVertical: 12 }}>
                  {MENSAGENS.municipios.nenhumaNoFiltro}
                </Texto>
              ) : undefined
            }
            renderItem={({ item }) => {
              const marcado = item.nome === valor;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: marcado }}
                  onPress={() => escolher(item.nome)}
                  style={estilos.opcao}
                >
                  <Texto variante={marcado ? "corpoForte" : "corpo"} style={{ flex: 1 }}>
                    {item.nome ? nomeProprio(item.nome) : MENSAGENS.municipios.todas}
                  </Texto>
                  {marcado ? <Icone nome="marca" cor={cores.petroleo} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: cores.borda,
    borderRadius: raio.controle,
    backgroundColor: cores.branco,
  },
  veu: { flex: 1, backgroundColor: "rgba(12,39,51,0.55)" },
  folha: {
    maxHeight: "80%",
    backgroundColor: cores.branco,
    borderTopLeftRadius: raio.folha,
    borderTopRightRadius: raio.folha,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  cabecalho: { flexDirection: "row", alignItems: "center" },
  opcao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: TOQUE + 4,
    borderBottomWidth: 1,
    borderBottomColor: cores.linha,
  },
});
