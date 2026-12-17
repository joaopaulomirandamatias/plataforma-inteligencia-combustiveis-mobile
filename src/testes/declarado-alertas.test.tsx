/**
 * APP-20 (declarado), APP-21 (contraditório), APP-31 (alertas) e a saída dos
 * atendimentos F06 da ficha pública (decisão de 2026-12-17).
 *
 * Cada recurso é conferido com o campo PRESENTE e AUSENTE: ausente, o app
 * faz o que fazia antes.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { alertasIndisponiveis, lerAparelho, prepararAparelhoParaTeste } from "@/alertas/aparelho";
import { AlertasDoPosto } from "@/alertas/AlertasDoPosto";
import { CHAVE_DO_COFRE } from "@/alertas/cofre";
import { api, FalhaDeConsulta } from "@/api/cliente";
import { paraAparelhoRegistrado, paraContextoRegional, paraPaginaAlertas, paraPosto } from "@/api/borda";
import Alertas from "@/app/(abas)/alertas";
import { SecaoDoPosto } from "@/ficha/Declarado";
import { SecaoPrecos } from "@/ficha/SecaoPrecos";
import { SecaoCadastro, SecaoFontes, SecaoResumo } from "@/ficha/Secoes";
import { MENSAGENS, todosOsTextos } from "@/lib/mensagens";
import { AVISO_INTERPRETACAO, termosBloqueados } from "@/lib/politica";
import { podeGravar } from "@/offline/consultas";
import { contextoDoFio, postoDoFio, VESTIGIOS_DE_AUDITORIA } from "@/testes/apoio";

jest.mock("expo-router", () => ({ router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn() } }));

jest.mock("react-native-maps", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const dubles = (nome: string) => {
    const Duble = (props: Record<string, unknown>) => React.createElement(View, { ...props, testID: nome });
    Duble.displayName = nome;
    return Duble;
  };
  return { __esModule: true, default: dubles("mapa"), Marker: dubles("marcador"), Circle: dubles("circulo") };
});

/* ------------------------------- amostras -------------------------------- */

const INSTANTE = "2026-12-10T13:00:00Z";
const ID_APARELHO = "Zq7mR2xVt9KcB4nLw0PfH6sJd1YgE3uA8oTiN5bXkQc";
const SEGREDO = "q8Vt3Jm0Yb2wXk6Lr1Nc9Pz4Hs7Ga5Fd0Ue3Ti8Oy2Wq";

function declaradoDoFio(sobrescrever: Record<string, unknown> = {}) {
  return {
    natureza: "declarado_pelo_estabelecimento",
    rotulo: "Informado pelo posto",
    aviso: "Informação publicada pelo próprio posto. Não é dado oficial.",
    versao: "v-opaca-1",
    publicado_em: INSTANTE,
    publicacao_id: "interno-123",
    autor_id: "interno-autor",
    horario: [{ dias: ["seg", "ter"], abre: "06:00", fecha: "22:00", excecoes: ["Feriados: 08:00 às 18:00"], declarado_em: "2026-12-01T10:00:00Z" }],
    servicos: [{ nome: "Calibragem", descricao: "<b>gratuita</b>", declarado_em: "2026-12-02T10:00:00Z" }],
    pagamento: [{ forma: "pix", rotulo: "Pix", declarado_em: "2026-12-03T10:00:00Z" }],
    precos: [
      {
        produto: "Gasolina comum",
        valor: 5.79,
        unidade: "R$/litro",
        forma_pagamento: "Pix",
        inicio: "2026-12-05",
        fim: null,
        declarado_em: "2026-12-04T10:00:00Z",
      },
    ],
    promocoes: [
      {
        titulo: "Lavagem com desconto",
        texto: "Na troca de óleo.",
        condicoes: "Só aos sábados.",
        valido_ate: "2026-12-31",
        publicidade: true,
        rotulo: "Publicidade",
        declarado_em: "2026-12-06T10:00:00Z",
      },
      // Sem a marca de publicidade: não é exibida.
      { titulo: "Sem marca", texto: "x", condicoes: null, valido_ate: null, rotulo: "Publicidade", declarado_em: INSTANTE },
    ],
    ...sobrescrever,
  };
}

const FATO_AUTUACAO = {
  tipo: "autuacao",
  data_validade: "2026-11-03",
  descricao: "Auto de infração publicado pela ANP em 2026-11-03.",
  fonte: "F01",
};

function contraditorioDoFio() {
  return [
    {
      fato_ref: "fatos_recentes:autuacao:2026-11-03",
      estado: "respondido",
      manifestacao: "O posto recorreu da decisão.",
      data: "2026-11-20",
      natureza: "declarado_pelo_estabelecimento",
      rotulo: "Manifestação do posto",
      aviso: "Texto do posto. Não altera o dado oficial.",
    },
    {
      fato_ref: "qualidade_combustivel",
      estado: "em_revisao",
      data: "2026-12-01",
      natureza: "declarado_pelo_estabelecimento",
      rotulo: "Manifestação do posto",
      aviso: "O posto pediu revisão e a plataforma aceitou analisar.",
    },
  ];
}

function textoDaTela(): string {
  return JSON.stringify(screen.toJSON());
}

function conferirPolitica() {
  const texto = textoDaTela();
  expect(termosBloqueados(texto)).toEqual([]);
  for (const vestigio of VESTIGIOS_DE_AUDITORIA) expect(texto).not.toContain(vestigio);
}

/* --------------------------------- borda --------------------------------- */

describe("borda · declarado (APP-20)", () => {
  it("campo ausente fica ausente; null continua null", () => {
    expect(paraPosto(postoDoFio()).declarado).toBeUndefined();
    expect("declarado" in paraPosto(postoDoFio())).toBe(false);
    expect(paraPosto(postoDoFio({ declarado: null })).declarado).toBeNull();
  });

  it("lista de permissão: identificador interno não atravessa", () => {
    const posto = paraPosto(postoDoFio({ declarado: declaradoDoFio() }));
    const gravado = JSON.stringify(posto);
    expect(gravado).not.toContain("interno-123");
    expect(gravado).not.toContain("interno-autor");
    expect(posto.declarado?.rotulo).toBe("Informado pelo posto");
    expect(posto.declarado?.precos).toHaveLength(1);
    expect(posto.declarado?.promocoes).toHaveLength(1);
  });

  it("item com termo bloqueado sai inteiro; o resto fica", () => {
    const posto = paraPosto(
      postoDoFio({
        declarado: declaradoDoFio({
          servicos: [
            { nome: "Calibragem", descricao: null, declarado_em: INSTANTE },
            { nome: "Combustível garantido", descricao: null, declarado_em: INSTANTE },
          ],
        }),
      }),
    );
    expect(posto.declarado?.servicos.map((s) => s.nome)).toEqual(["Calibragem"]);
  });

  it("bloco fora do contrato é tratado como não servido, sem derrubar a ficha", () => {
    const posto = paraPosto(postoDoFio({ declarado: { natureza: "oficial", rotulo: "x" } }));
    expect(posto.declarado).toBeUndefined();
    expect(posto.razao_social).toBe("POSTO EXEMPLO AVENIDA LTDA");
  });
});

describe("borda · contraditório (APP-21)", () => {
  it("ausente = undefined; em revisão sem texto; respondido sem texto sai", () => {
    expect(paraPosto(postoDoFio()).contraditorio).toBeUndefined();
    const itens = paraPosto(
      postoDoFio({
        contraditorio: [
          ...contraditorioDoFio(),
          { fato_ref: "fatos_recentes:preco:2026-11-03", estado: "respondido", data: "2026-11-20" },
          { fato_ref: "qualidade_combustivel", estado: "em_revisao", manifestacao: "texto indevido", data: "2026-12-01" },
        ],
      }),
    ).contraditorio;
    expect(itens).toHaveLength(3);
    expect(itens?.[1]).toMatchObject({ estado: "em_revisao", manifestacao: null });
    // Em revisão nunca carrega texto, mesmo que a resposta traga.
    expect(itens?.[2]?.manifestacao).toBeNull();
  });
});

describe("F06 fora da ficha pública (2026-12-17)", () => {
  const comF06 = postoDoFio({
    cargas: [
      { fonte: "F01", carga_id: 72, coletado_em: "2026-11-10T09:12:00Z" },
      { fonte: "F06", carga_id: 80, coletado_em: "2026-11-10T09:12:00Z" },
    ],
    fatos_recentes: [
      { tipo: "atendimento", data_validade: "2026-10-01", descricao: "Atendimento registrado no Sindec em 2026-10-01.", fonte: "F06" },
      { tipo: "cadastro", data_validade: "2026-11-10", descricao: "Cadastro vigente.", fonte: "F01" },
    ],
  });

  it("a borda descarta o fato de atendimento e a carga F06", () => {
    const posto = paraPosto(comF06);
    expect(posto.fatos_recentes.map((f) => f.tipo)).toEqual(["cadastro"]);
    expect(posto.cargas.map((c) => c.fonte)).toEqual(["F01"]);
  });

  it("nenhuma aba nem texto do app cita atendimento, Procons ou Sindec como dado exibido", async () => {
    const posto = paraPosto(comF06);
    await render(<SecaoCadastro posto={posto} />);
    expect(textoDaTela()).not.toMatch(/Sindec|Senacon|Atendimento/i);
    await render(<SecaoFontes posto={posto} salvoEm={Date.parse(INSTANTE)} />);
    expect(textoDaTela()).not.toMatch(/Sindec|Senacon|Atendimentos/i);
    expect(AVISO_INTERPRETACAO).not.toMatch(/Sindec|Senacon/);
    expect(todosOsTextos().join(" ")).not.toMatch(/Sindec|Senacon/);
  });
});

/* ------------------------------- aba Do posto ------------------------------ */

describe("aba Do posto", () => {
  it("campo não servido: comportamento anterior", async () => {
    await render(<SecaoDoPosto posto={paraPosto(postoDoFio())} />);
    expect(screen.getByText(MENSAGENS.doPosto.emBreve)).toBeTruthy();
  });

  it("null: nada publicado, sem juízo; na visão histórica explica a ausência", async () => {
    await render(<SecaoDoPosto posto={paraPosto(postoDoFio({ declarado: null }))} />);
    expect(screen.getByText(MENSAGENS.doPosto.nadaPublicadoCorpo)).toBeTruthy();
    await render(<SecaoDoPosto posto={paraPosto(postoDoFio({ declarado: null }))} asOf="2026-01-01" />);
    expect(screen.getByText(MENSAGENS.doPosto.nadaNaVisaoHistorica)).toBeTruthy();
  });

  it("mostra cada seção com rótulo de origem e data da declaração", async () => {
    const posto = paraPosto(postoDoFio({ declarado: declaradoDoFio() }));
    await render(<SecaoDoPosto posto={posto} contexto={paraContextoRegional(contextoDoFio())} />);
    expect(screen.getAllByText("Informado pelo posto").length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText(MENSAGENS.doPosto.publicadoEm("10/12/2026"))).toBeTruthy();
    expect(screen.getByText(MENSAGENS.doPosto.declaradoEm("01/12/2026"))).toBeTruthy();
    expect(screen.getByText(MENSAGENS.doPosto.declaradoEm("04/12/2026"))).toBeTruthy();
    expect(screen.getByText("06:00 às 22:00")).toBeTruthy();
    expect(screen.getByText("Pix")).toBeTruthy();
    conferirPolitica();
  });

  it("texto do posto é texto puro: marcação aparece literal", async () => {
    await render(<SecaoDoPosto posto={paraPosto(postoDoFio({ declarado: declaradoDoFio() }))} />);
    expect(screen.getByText("<b>gratuita</b>")).toBeTruthy();
  });

  it("promoção é publicidade e só aparece com a marca", async () => {
    await render(<SecaoDoPosto posto={paraPosto(postoDoFio({ declarado: declaradoDoFio() }))} />);
    expect(screen.getByText("Publicidade")).toBeTruthy();
    expect(screen.getByText("Lavagem com desconto")).toBeTruthy();
    expect(screen.queryByText("Sem marca")).toBeNull();
  });

  it("preço declarado e preço da ANP ficam em cartões separados, sem conta entre eles", async () => {
    const posto = paraPosto(postoDoFio({ declarado: declaradoDoFio() }));
    await render(<SecaoDoPosto posto={posto} contexto={paraContextoRegional(contextoDoFio())} />);
    const declarado = screen.getByTestId("precos-declarados");
    const anp = screen.getByTestId("precos-anp-ao-lado");
    expect(within(declarado).queryByText("ANP · preços")).toBeNull();
    expect(within(declarado).getByText(/5,79/)).toBeTruthy();
    expect(within(anp).getByText("ANP · preços")).toBeTruthy();
    expect(within(anp).queryByText(/5,79/)).toBeNull();
    expect(textoDaTela()).not.toMatch(/diferença de R\$|mais barato|mais caro/i);
  });

  it("manifestações do posto ficam numa seção própria, com o alvo e o rótulo", async () => {
    const posto = paraPosto(postoDoFio({ declarado: null, contraditorio: contraditorioDoFio() }));
    await render(<SecaoDoPosto posto={posto} />);
    expect(screen.getByText(MENSAGENS.manifestacao.secao)).toBeTruthy();
    expect(screen.getAllByText("Manifestação do posto")).toHaveLength(2);
    expect(screen.getByText(MENSAGENS.manifestacao.sobre("registro de fiscalização de 03/11/2026"))).toBeTruthy();
    expect(screen.getByText(MENSAGENS.manifestacao.emRevisao)).toBeTruthy();
    conferirPolitica();
  });
});

describe("contraditório junto do fato e preço declarado na aba Preços", () => {
  it("a manifestação aparece logo depois do fato oficial, que continua como a fonte publicou", async () => {
    const posto = paraPosto(postoDoFio({ fatos_recentes: [FATO_AUTUACAO], contraditorio: contraditorioDoFio() }));
    await render(<SecaoResumo posto={posto} contexto={undefined} irPara={jest.fn()} />);
    expect(screen.getByText(FATO_AUTUACAO.descricao)).toBeTruthy();
    expect(screen.getByText("O posto recorreu da decisão.")).toBeTruthy();
    expect(screen.getByText("Manifestação do posto")).toBeTruthy();
  });

  it("aba Preços: sem declarado, nada muda; com declarado, cartão próprio", async () => {
    const contexto = paraContextoRegional(contextoDoFio());
    await render(<SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={[]} />);
    expect(screen.queryByTestId("precos-declarados")).toBeNull();
    const declarado = paraPosto(postoDoFio({ declarado: declaradoDoFio() })).declarado;
    await render(<SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={[]} declarado={declarado} />);
    expect(screen.getByTestId("precos-declarados")).toBeTruthy();
  });
});

/* --------------------------------- alertas -------------------------------- */

interface Chamada {
  url: string;
  metodo: string;
  cabecalhos: Record<string, string>;
  corpo: string | undefined;
}

let chamadas: Chamada[] = [];
const fetchOriginal = global.fetch;

type Rota = (chamada: Chamada) => { status: number; corpo?: unknown } | undefined;

function servidor(rota: Rota) {
  chamadas = [];
  global.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const chamada: Chamada = {
      url,
      metodo: init.method ?? "GET",
      cabecalhos: (init.headers ?? {}) as Record<string, string>,
      corpo: init.body as string | undefined,
    };
    chamadas.push(chamada);
    const resposta = rota(chamada) ?? { status: 404, corpo: { codigo: "nao_encontrado" } };
    return { ok: resposta.status < 300, status: resposta.status, json: async () => resposta.corpo };
  }) as unknown as typeof fetch;
}

const ALERTA = {
  alerta_id: 812,
  posto_id: "posto-1",
  tipo: "qualidade_pmqc",
  tipo_rotulo: "Nova coleta de qualidade (PMQC)",
  titulo: "Nova coleta PMQC publicada",
  o_que_disparou: "A ANP publicou no PMQC uma nova coleta de amostra deste posto, feita em 03/12/2026.",
  cobertura: "O PMQC é amostral: o resultado vale para o produto e a data da coleta.",
  o_que_fazer: "Abra a ficha do posto para ver o resultado de cada ensaio, com fonte e data.",
  data_referencia: "2026-12-03",
  fonte: "F02",
  fonte_rotulo: "ANP · PMQC",
  criado_em: "2026-12-15T09:12:00Z",
};

/** Servidor de alertas ligado, com estado em memória. */
function servidorLigado() {
  const assinaturas: { posto_id: string; tipo: string }[] = [];
  servidor(({ url, metodo }) => {
    const caminho = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0]!;
    if (metodo === "POST" && caminho === "/v1/aparelhos") {
      return {
        status: 201,
        corpo: { aparelho_id: ID_APARELHO, push_registrado: false, assinaturas: 0, limite_assinaturas: 60, inatividade_expira_dias: 180, segredo: SEGREDO },
      };
    }
    if (caminho === `/v1/aparelhos/${ID_APARELHO}` && metodo === "DELETE") return { status: 204 };
    if (caminho === `/v1/aparelhos/${ID_APARELHO}/assinaturas`) {
      return {
        status: 200,
        corpo: {
          aparelho_id: ID_APARELHO,
          limite_assinaturas: 60,
          itens: assinaturas.map((a) => ({ ...a, tipo_rotulo: a.tipo, criada_em: INSTANTE })),
        },
      };
    }
    const assinatura = caminho.match(/^\/v1\/aparelhos\/[^/]+\/assinaturas\/([^/]+)\/([^/]+)$/);
    if (assinatura) {
      const [, posto_id, tipo] = assinatura as unknown as [string, string, string];
      if (metodo === "PUT") {
        assinaturas.push({ posto_id, tipo });
        return { status: 201, corpo: { posto_id, tipo, tipo_rotulo: tipo, criada_em: INSTANTE } };
      }
      if (metodo === "DELETE") {
        assinaturas.splice(assinaturas.findIndex((a) => a.posto_id === posto_id && a.tipo === tipo), 1);
        return { status: 204 };
      }
    }
    if (caminho === `/v1/aparelhos/${ID_APARELHO}/alertas`) {
      return { status: 200, corpo: { aparelho_id: ID_APARELHO, limite: 50, proximo_cursor: null, itens: [ALERTA] } };
    }
    return undefined;
  });
  return assinaturas;
}

let cliente: QueryClient;
function Envoltorio({ children }: { children: ReactNode }) {
  const metricas = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  return (
    <SafeAreaProvider initialMetrics={metricas}>
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    </SafeAreaProvider>
  );
}

const push = { obterToken: jest.fn(async () => null) };

beforeEach(async () => {
  cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  await AsyncStorage.clear();
  push.obterToken.mockClear();
  prepararAparelhoParaTeste({ push });
});
afterEach(async () => {
  global.fetch = fetchOriginal;
  // Desmonta antes de limpar: assim nenhum observador agenda coleta
  // depois da limpeza, e o jest encerra.
  await cleanup();
  cliente.clear();
});

describe("cliente e borda · alertas (APP-31)", () => {
  it("registro manda só o corpo vazio, sem segredo; operações seguintes levam o segredo no cabeçalho", async () => {
    servidorLigado();
    const { credencial } = await api.registrarAparelho(null);
    expect(chamadas[0]).toMatchObject({ metodo: "POST", corpo: "{}" });
    expect(chamadas[0]!.cabecalhos["X-Aparelho-Segredo"]).toBeUndefined();
    await api.assinar(credencial, "posto-1", "cadastro");
    expect(chamadas[1]!.metodo).toBe("PUT");
    expect(chamadas[1]!.url).toContain(`/v1/aparelhos/${ID_APARELHO}/assinaturas/posto-1/cadastro`);
    expect(chamadas[1]!.cabecalhos["X-Aparelho-Segredo"]).toBe(SEGREDO);
    // O segredo nunca vai na URL.
    expect(chamadas.every((c) => !c.url.includes(SEGREDO))).toBe(true);
  });

  it("id fora do formato é resposta fora do contrato", () => {
    expect(() => paraAparelhoRegistrado({ aparelho_id: "curto", segredo: "x", push_registrado: false, assinaturas: 0, limite_assinaturas: 1, inatividade_expira_dias: 1 })).toThrow();
  });

  it("alerta com termo bloqueado ou tipo desconhecido sai da central", () => {
    const pagina = paraPaginaAlertas({
      itens: [ALERTA, { ...ALERTA, alerta_id: 2, titulo: "Posto suspeito" }, { ...ALERTA, alerta_id: 3, tipo: "outro" }],
      proximo_cursor: null,
    });
    expect(pagina.itens.map((a) => a.alerta_id)).toEqual([812]);
  });

  it("503 alertas_desligados e 404 = indisponível; 409 não", () => {
    expect(alertasIndisponiveis(new FalhaDeConsulta("indisponivel", 503, "alertas_desligados"))).toBe(true);
    expect(alertasIndisponiveis(new FalhaDeConsulta("nao_encontrado", 404, null))).toBe(true);
    expect(alertasIndisponiveis(new FalhaDeConsulta("nao_encontrado", 404, "posto_nao_encontrado"))).toBe(false);
    expect(alertasIndisponiveis(new FalhaDeConsulta("recusada", 409, "limite_de_assinaturas"))).toBe(false);
  });

  it("consultas de alertas não vão para o cache em disco", () => {
    const sucesso = { status: "success" } as never;
    expect(podeGravar({ queryKey: ["alertas", "central", ID_APARELHO], state: sucesso })).toBe(false);
    expect(podeGravar({ queryKey: ["posto", "x", null], state: sucesso })).toBe(true);
  });
});

describe("tela de Alertas", () => {
  it("nasce desligada e não chama o servidor nem o push antes do consentimento", async () => {
    servidorLigado();
    await render(<Alertas />, { wrapper: Envoltorio });
    const chave = await screen.findByRole("switch", { name: MENSAGENS.alertas.consentimento });
    expect(chave.props.accessibilityState.checked).toBe(false);
    expect(chamadas).toHaveLength(0);
    expect(push.obterToken).not.toHaveBeenCalled();
  });

  it("ligar registra, guarda a credencial no cofre e mostra a central", async () => {
    servidorLigado();
    await render(<Alertas />, { wrapper: Envoltorio });
    await fireEvent.press(await screen.findByRole("switch", { name: MENSAGENS.alertas.consentimento }));
    expect(await screen.findByText("Nova coleta PMQC publicada")).toBeTruthy();
    expect(push.obterToken).toHaveBeenCalledTimes(1);
    expect(JSON.parse((await AsyncStorage.getItem(CHAVE_DO_COFRE)) as string)).toEqual({ aparelho_id: ID_APARELHO, segredo: SEGREDO });
    expect(screen.getByText(MENSAGENS.alertas.nenhumAcompanhado)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.alertas.semPush)).toBeTruthy();
    conferirPolitica();
    expect(textoDaTela()).not.toContain(SEGREDO);
  });

  it("apagar tudo chama o DELETE do aparelho e esvazia o cofre", async () => {
    servidorLigado();
    await render(<Alertas />, { wrapper: Envoltorio });
    await fireEvent.press(await screen.findByRole("switch", { name: MENSAGENS.alertas.consentimento }));
    await screen.findByText("Nova coleta PMQC publicada");
    await fireEvent.press(screen.getByText(MENSAGENS.alertas.apagar));
    await fireEvent.press(screen.getByText("Apagar tudo"));
    await waitFor(() => expect(screen.getByText(MENSAGENS.alertas.apagado)).toBeTruthy());
    expect(chamadas.some((c) => c.metodo === "DELETE" && c.url.endsWith(`/v1/aparelhos/${ID_APARELHO}`))).toBe(true);
    expect(await AsyncStorage.getItem(CHAVE_DO_COFRE)).toBeNull();
    expect(lerAparelho().credencial).toBeNull();
  });

  it.each([
    [503, { codigo: "alertas_desligados" }],
    [404, { codigo: "nao_encontrado" }],
  ])("serviço fora (%s): \"Alertas indisponíveis no momento\" e nada guardado", async (status, corpo) => {
    servidor(() => ({ status, corpo }));
    await render(<Alertas />, { wrapper: Envoltorio });
    await fireEvent.press(await screen.findByRole("switch", { name: MENSAGENS.alertas.consentimento }));
    expect(await screen.findByText("Alertas indisponíveis no momento")).toBeTruthy();
    expect(await AsyncStorage.getItem(CHAVE_DO_COFRE)).toBeNull();
  });
});

describe("alertas pela ficha", () => {
  it("sem aparelho registrado, só aponta para a aba Alertas", async () => {
    servidorLigado();
    await render(<AlertasDoPosto postoId="posto-1" />, { wrapper: Envoltorio });
    expect(await screen.findByText(MENSAGENS.alertas.naFicha.ligar)).toBeTruthy();
    expect(chamadas).toHaveLength(0);
  });

  it("com aparelho, liga e desliga um tipo de aviso do posto", async () => {
    const assinaturas = servidorLigado();
    await AsyncStorage.setItem(CHAVE_DO_COFRE, JSON.stringify({ aparelho_id: ID_APARELHO, segredo: SEGREDO }));
    await render(<AlertasDoPosto postoId="posto-1" />, { wrapper: Envoltorio });
    const chave = await screen.findByRole("switch", { name: "Mudança no cadastro" });
    expect(chave.props.accessibilityState.checked).toBe(false);
    await fireEvent.press(chave);
    await waitFor(() => expect(assinaturas).toEqual([{ posto_id: "posto-1", tipo: "cadastro" }]));
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Mudança no cadastro" }).props.accessibilityState.checked).toBe(true),
    );
    await fireEvent.press(screen.getByRole("switch", { name: "Mudança no cadastro" }));
    await waitFor(() => expect(assinaturas).toEqual([]));
  });

  it("serviço desligado na ficha: \"Alertas indisponíveis no momento\"", async () => {
    servidor(() => ({ status: 503, corpo: { codigo: "alertas_desligados" } }));
    await AsyncStorage.setItem(CHAVE_DO_COFRE, JSON.stringify({ aparelho_id: ID_APARELHO, segredo: SEGREDO }));
    await render(<AlertasDoPosto postoId="posto-1" />, { wrapper: Envoltorio });
    expect(await screen.findByText("Alertas indisponíveis no momento")).toBeTruthy();
  });
});
