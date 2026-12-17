import { useState } from "react";
import { View } from "react-native";

import type { FiltrosDeclarados } from "@/api/cliente";
import { ROTULOS_DOS_FILTROS } from "@/lib/filtros";
import { MENSAGENS } from "@/lib/mensagens";
import { cores } from "@/tema/tokens";
import { Botao } from "@/ui/Botao";
import { Campo, Chip } from "@/ui/Controles";
import { Folha } from "@/ui/Folha";
import { Texto } from "@/ui/Texto";

type Existencia = "com_resultado_qualidade" | "com_preco_ultima_pesquisa" | "com_posicao_anp";

/** Rótulos das três escolhas de cada filtro de existência. Nenhum fala de conteúdo. */
const ESCOLHAS: Record<Existencia, { com: string; sem: string }> = {
  com_resultado_qualidade: { com: "Com coleta vinculada", sem: "Sem coleta vinculada" },
  com_preco_ultima_pesquisa: { com: "Com preço publicado", sem: "Sem preço publicado" },
  com_posicao_anp: { com: "Com posição ANP", sem: "Sem posição ANP" },
};

function GrupoExistencia({
  chave,
  valor,
  aoMudar,
}: {
  chave: Existencia;
  valor: boolean | undefined;
  aoMudar: (novo: boolean | undefined) => void;
}) {
  const opcoes: { rotulo: string; valor: boolean | undefined }[] = [
    { rotulo: "Indiferente", valor: undefined },
    { rotulo: ESCOLHAS[chave].com, valor: true },
    { rotulo: ESCOLHAS[chave].sem, valor: false },
  ];
  return (
    <View style={{ gap: 6 }} accessibilityLabel={ROTULOS_DOS_FILTROS[chave]}>
      <Texto variante="pequenoForte">{ROTULOS_DOS_FILTROS[chave]}</Texto>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {opcoes.map((opcao) => (
          <Chip
            key={opcao.rotulo}
            rotulo={opcao.rotulo}
            ativo={valor === opcao.valor}
            onPress={() => aoMudar(opcao.valor)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Filtros declarados da coleção (APP-02). Rascunho local até "Aplicar": a
 * consulta só muda quando a pessoa confirma.
 */
export function FolhaFiltros({
  visivel,
  atuais,
  aoFechar,
  aoAplicar,
}: {
  visivel: boolean;
  atuais: FiltrosDeclarados;
  aoFechar: () => void;
  aoAplicar: (filtros: FiltrosDeclarados) => void;
}) {
  // Quem usa a folha a remonta a cada abertura (`key`), então o rascunho
  // sempre começa no que está aplicado.
  const [rascunho, setRascunho] = useState<FiltrosDeclarados>(atuais);

  const mudar = <K extends keyof FiltrosDeclarados>(chave: K, valor: FiltrosDeclarados[K]) =>
    setRascunho((atual) => ({ ...atual, [chave]: valor }));

  return (
    <Folha visivel={visivel} titulo="Filtros" aoFechar={aoFechar}>
      <Texto variante="pequeno" cor={cores.tintaSuave}>
        {MENSAGENS.filtros.explicacao}
      </Texto>

      <View style={{ gap: 6 }}>
        <Texto variante="pequenoForte">{ROTULOS_DOS_FILTROS.ordem}</Texto>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip rotulo="Padrão da consulta" ativo={rascunho.ordem !== "nome"} onPress={() => mudar("ordem", undefined)} />
          <Chip rotulo="Por nome" ativo={rascunho.ordem === "nome"} onPress={() => mudar("ordem", "nome")} />
        </View>
      </View>

      {(Object.keys(ESCOLHAS) as Existencia[]).map((chave) => (
        <GrupoExistencia key={chave} chave={chave} valor={rascunho[chave]} aoMudar={(novo) => mudar(chave, novo)} />
      ))}

      <Campo
        rotulo={ROTULOS_DOS_FILTROS.produto}
        value={rascunho.produto ?? ""}
        onChangeText={(texto) => mudar("produto", texto)}
        autoCapitalize="characters"
        autoCorrect={false}
        ajuda={MENSAGENS.filtros.produtoAjuda}
      />
      <Campo
        rotulo={ROTULOS_DOS_FILTROS.bandeira}
        value={rascunho.bandeira ?? ""}
        onChangeText={(texto) => mudar("bandeira", texto)}
        autoCapitalize="characters"
        autoCorrect={false}
        ajuda={MENSAGENS.filtros.bandeiraAjuda}
      />

      <View style={{ gap: 10 }}>
        <Botao rotulo="Aplicar filtros" onPress={() => aoAplicar(rascunho)} />
        <Botao rotulo="Limpar filtros" variante="secundario" onPress={() => aoAplicar({})} />
      </View>
    </Folha>
  );
}
