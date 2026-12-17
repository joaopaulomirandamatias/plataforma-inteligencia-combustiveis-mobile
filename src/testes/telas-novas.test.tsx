/**
 * Telas que consomem os campos novos do contrato. Cada recurso é conferido com
 * o campo PRESENTE (o app usa o dado da API) e AUSENTE (o app volta ao
 * comportamento anterior ou mostra o recurso como indisponível).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { paraContextoRegional, paraPaginaHistorico, paraPaginaPostos, paraPaginaPrecos, paraPosto } from "@/api/borda";
import type { HistoricoCadastro, HistoricoPreco } from "@/api/tipos";
import { ItemDaLinhaDoTempo as LinhaDoTempoItemParaTeste } from "@/ficha/LinhaDoTempo";
import { SecaoPrecos } from "@/ficha/SecaoPrecos";
import { SecaoCadastro, SecaoFontes } from "@/ficha/Secoes";
import { MENSAGENS } from "@/lib/mensagens";
import { termosBloqueados } from "@/lib/politica";
import {
  contextoDoFio,
  historicoDoFio,
  municipiosDoFio,
  paginaDoFio,
  paginaNovaDoFio,
  paginaPrecosDoFio,
  postoDoFio,
  postoNovoDoFio,
  precoDoFio,
  VESTIGIOS_DE_AUDITORIA,
} from "@/testes/apoio";
import { CartaoPosto } from "@/ui/CartaoPosto";
import { SeletorMunicipio } from "@/ui/SeletorMunicipio";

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

function conferirPolitica() {
  const texto = JSON.stringify(screen.toJSON());
  expect(termosBloqueados(texto)).toEqual([]);
  for (const vestigio of VESTIGIOS_DE_AUDITORIA) expect(texto).not.toContain(vestigio);
}

describe("APP-01 · cartão de lista", () => {
  it("com os campos: endereço e as duas etiquetas de data", async () => {
    const posto = paraPaginaPostos(paginaNovaDoFio()).itens[0]!;
    await render(<CartaoPosto posto={posto} />);
    expect(screen.getByText("Avenida Exemplo, 1000")).toBeTruthy();
    expect(screen.getByText(MENSAGENS.cartao.qualidadeEm("18/05/2026"))).toBeTruthy();
    expect(screen.getByText(MENSAGENS.cartao.precoEm("01/11/2026"))).toBeTruthy();
    conferirPolitica();
  });

  it("com null: etiquetas de ausência, nunca zero nem aprovação", async () => {
    const posto = paraPaginaPostos(paginaNovaDoFio()).itens[1]!;
    await render(<CartaoPosto posto={posto} />);
    expect(screen.getByText(MENSAGENS.cartao.semQualidade)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.cartao.semPreco)).toBeTruthy();
    expect(screen.queryByText(/aprovad|conforme|R\$/i)).toBeNull();
  });

  it("sem os campos (API atual): o cartão de antes, sem etiqueta de data", async () => {
    const posto = paraPaginaPostos(paginaDoFio()).itens[0]!;
    await render(<CartaoPosto posto={posto} />);
    expect(screen.queryByText(/Qualidade ·|Preço ·|Sem coleta|Sem preço/)).toBeNull();
    expect(screen.getByText("Sao Paulo/SP")).toBeTruthy();
  });
});

describe("APP-07 · aba Fontes", () => {
  it("com os campos: data do dado (fim exclusivo), publicação e leitura separadas", async () => {
    await render(<SecaoFontes posto={paraPosto(postoNovoDoFio())} salvoEm={Date.UTC(2026, 10, 10)} />);
    expect(screen.getByText("01/05/2026 a 31/05/2026")).toBeTruthy();
    expect(screen.getByText("01/11/2026 a 07/11/2026")).toBeTruthy();
    // F01 é retrato do presente: a fonte não declara período.
    expect(screen.getByText(MENSAGENS.fontes.naoInformada)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.fontes.publicado)).toBeTruthy();
    expect(screen.getAllByText(MENSAGENS.fontes.lido)).toHaveLength(3);
    expect(screen.getByText("ANP · SLP (preços)")).toBeTruthy();
    conferirPolitica();
  });

  it("sem os campos: só a data de leitura, como antes", async () => {
    await render(<SecaoFontes posto={paraPosto(postoDoFio())} salvoEm={Date.UTC(2026, 10, 10)} />);
    expect(screen.queryByText(MENSAGENS.fontes.dataDoDado)).toBeNull();
    expect(screen.queryByText(MENSAGENS.fontes.publicado)).toBeNull();
    expect(screen.getAllByText(MENSAGENS.fontes.lido)).toHaveLength(3);
    expect(screen.getByText("ANP · preços")).toBeTruthy();
  });
});

describe("APP-05, APP-09, APP-04 · aba Cadastro", () => {
  const historico = paraPaginaHistorico(historicoDoFio()).itens;
  const versoes = historico.filter((item): item is HistoricoCadastro => item.tipo === "cadastro");

  it("com localização: mapa com um marcador, origem e aviso de evidência", async () => {
    await render(<SecaoCadastro posto={paraPosto(postoNovoDoFio())} />);
    expect(screen.getAllByTestId("marcador")).toHaveLength(1);
    expect(screen.getByTestId("mapa").props.showsUserLocation).toBe(false);
    expect(screen.getByText(MENSAGENS.proximos.posicaoAnp)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.localizacaoDoPosto.evidencia)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.localizacaoDoPosto.rotaPorPosicao)).toBeTruthy();
    conferirPolitica();
  });

  it("localização null: ausência explicada, rota pelo endereço, sem coordenada inventada", async () => {
    await render(<SecaoCadastro posto={paraPosto(postoNovoDoFio({ localizacao: null }))} />);
    expect(screen.getByText(MENSAGENS.localizacaoDoPosto.semPosicao)).toBeTruthy();
    expect(screen.queryByTestId("mapa")).toBeNull();
    expect(screen.getAllByText(/A rota usa o endereço do cadastro/).length).toBeGreaterThan(0);
    expect(screen.queryByText(MENSAGENS.localizacaoDoPosto.rotaPorPosicao)).toBeNull();
  });

  it("sem os campos: aba como antes, sem mapa e sem situação", async () => {
    await render(<SecaoCadastro posto={paraPosto(postoDoFio())} />);
    expect(screen.queryByTestId("mapa")).toBeNull();
    expect(screen.queryByText(MENSAGENS.localizacaoDoPosto.semPosicao)).toBeNull();
    expect(screen.queryByText(MENSAGENS.situacao.rotulo)).toBeNull();
    // Sem histórico tipado, a lista volta a ser o texto da ficha.
    expect(screen.getByText(/Cadastro de revendedor vigente conforme coleta/)).toBeTruthy();
  });

  it("situação cadastral: frase da API e o aviso de que não é atestado", async () => {
    await render(<SecaoCadastro posto={paraPosto(postoNovoDoFio())} />);
    expect(screen.getByText("Consta na relação de revendedores varejistas publicada pela ANP.")).toBeTruthy();
    expect(screen.getByText(/Autorização 1234567, publicada em 01\/03\/2019/)).toBeTruthy();
    expect(screen.getByText(MENSAGENS.situacao.aviso)).toBeTruthy();
  });

  it("histórico tipado: o que mudou sai da comparação de campos, não do texto", async () => {
    await render(<SecaoCadastro posto={paraPosto(postoDoFio())} historico={versoes} historicoCompleto />);
    expect(screen.getByText("Bandeira: Bandeira A → Bandeira Branca")).toBeTruthy();
    expect(screen.getByText(MENSAGENS.historico.primeiraVersao)).toBeTruthy();
    expect(screen.queryByText(/Cadastro de revendedor vigente conforme coleta/)).toBeNull();
  });
});

describe("APP-03, APP-06, APP-04 · aba Preços", () => {
  const contexto = paraContextoRegional(contextoDoFio());
  const serie = {
    itens: paraPaginaPrecos(
      paginaPrecosDoFio("posto-1", [
        precoDoFio({ semana_inicio: "2026-11-08", semana_fim: "2026-11-15", valor_venda: 5.89 }),
        precoDoFio({ semana_inicio: "2026-11-01", semana_fim: "2026-11-08", valor_venda: 5.92 }),
        precoDoFio({ semana_inicio: "2026-10-25", semana_fim: "2026-11-01", valor_venda: null }),
      ]),
    ).itens,
    periodo: { semana_de: "2026-09-20", semana_ate: "2026-11-08" },
  };

  it("gráfico: lacunas anunciadas por semana, nunca preenchidas", async () => {
    await render(<SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={[]} serie={serie} />);
    expect(screen.getByText(MENSAGENS.serie.titulo)).toBeTruthy();
    expect(screen.getByLabelText("semana de 08/11 a 14/11/2026: R$ 5,89 R$ / litro")).toBeTruthy();
    expect(screen.getByLabelText(`semana de 25/10 a 31/10/2026: ${MENSAGENS.serie.semPreco}`)).toBeTruthy();
    expect(screen.getAllByLabelText(new RegExp(MENSAGENS.serie.semPesquisa))).toHaveLength(5);
    await fireEvent.press(screen.getByLabelText(`semana de 25/10 a 31/10/2026: ${MENSAGENS.serie.semPreco}`));
    expect(screen.getByText(`semana de 25/10 a 31/10/2026: ${MENSAGENS.serie.semPreco}`)).toBeTruthy();
    conferirPolitica();
  });

  it("série vazia: ausência explicada; série indisponível (rota sem filtro por posto): aviso", async () => {
    const { rerender } = await render(
      <SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={[]} serie={{ ...serie, itens: [] }} />,
    );
    expect(screen.getByText(MENSAGENS.serie.vazia)).toBeTruthy();
    await rerender(<SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={[]} />);
    expect(screen.getByText(MENSAGENS.serie.indisponivel)).toBeTruthy();
  });

  it("cobertura: o juízo da API vence o piso local", async () => {
    const fio = contextoDoFio();
    fio.itens[0]!.medias = [{ escopo: "municipio", nome: "SAO PAULO", uf: "SP", media: 5.9, amostras: 12, cobertura_suficiente: false } as never];
    await render(<SecaoPrecos contexto={paraContextoRegional(fio)} carregando={false} erro={null} fatos={[]} />);
    expect(screen.getByText(MENSAGENS.precos.amostraPequena(12))).toBeTruthy();
  });

  it("cobertura suficiente pela API não mostra o aviso, mesmo com poucos postos", async () => {
    const fio = contextoDoFio();
    fio.itens[0]!.medias = [{ escopo: "municipio", nome: "SAO PAULO", uf: "SP", media: 5.9, amostras: 3, cobertura_suficiente: true } as never];
    await render(<SecaoPrecos contexto={paraContextoRegional(fio)} carregando={false} erro={null} fatos={[]} />);
    expect(screen.queryByText(MENSAGENS.precos.amostraPequena(3))).toBeNull();
  });

  it("rótulo do produto vindo da API", async () => {
    const fio = contextoDoFio();
    (fio.itens[0] as Record<string, unknown>).produto_rotulo = "Gasolina comum (rótulo da API)";
    await render(<SecaoPrecos contexto={paraContextoRegional(fio)} carregando={false} erro={null} fatos={[]} />);
    expect(screen.getByText("Gasolina comum (rótulo da API)")).toBeTruthy();
  });

  it("histórico tipado de preço substitui o texto; sem ele, o texto de antes", async () => {
    const precos = paraPaginaHistorico(historicoDoFio()).itens.filter((i): i is HistoricoPreco => i.tipo === "preco");
    const fatos = paraPosto(postoDoFio()).fatos_recentes;
    const { rerender } = await render(
      <SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={fatos} historico={precos} />,
    );
    expect(screen.getByText(MENSAGENS.historico.precoSemValor)).toBeTruthy();
    expect(screen.queryByText(/pesquisado em 2026-11-03/)).toBeNull();
    await rerender(<SecaoPrecos contexto={contexto} carregando={false} erro={null} fatos={fatos} />);
    expect(screen.getByText(/pesquisado em 2026-11-03/)).toBeTruthy();
  });
});

describe("APP-04 · linha do tempo", () => {
  it("ensaio não conforme é rotulado no ensaio, com o aviso de leitura", async () => {
    const ensaio = paraPaginaHistorico(historicoDoFio()).itens.find((i) => i.tipo === "pmqc")!;
    await render(<LinhaDoTempoItemParaTeste item={ensaio} />);
    expect(screen.getByText("não conforme")).toBeTruthy();
    expect(screen.getByText(MENSAGENS.historico.ensaioAviso)).toBeTruthy();
    expect(screen.queryByText(/posto não conforme/i)).toBeNull();
    conferirPolitica();
  });
});

describe("APP-08 · seletor de cidade", () => {
  const fetchOriginal = global.fetch;
  const clientes: QueryClient[] = [];
  afterEach(async () => {
    global.fetch = fetchOriginal;
    await cleanup();
    // Sem desmontar e limpar, os temporizadores de coleta do cache seguram o processo do Jest.
    for (const cliente of clientes.splice(0)) cliente.clear();
  });

  function comConsultas(elemento: ReactElement) {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    clientes.push(cliente);
    const metricas = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
    return (
      <SafeAreaProvider initialMetrics={metricas}>
        <QueryClientProvider client={cliente}>{elemento}</QueryClientProvider>
      </SafeAreaProvider>
    );
  }

  function responder(status: number, corpo: unknown) {
    global.fetch = jest.fn().mockResolvedValue({ ok: status < 300, status, json: async () => corpo }) as unknown as typeof fetch;
  }

  it("com a rota: lista da API, na grafia da fonte", async () => {
    responder(200, municipiosDoFio());
    const aoMudar = jest.fn();
    await render(comConsultas(<SeletorMunicipio uf="SP" valor="" aoMudar={aoMudar} />));
    await fireEvent.press(await screen.findByLabelText(`Cidade (opcional): ${MENSAGENS.municipios.todas}. Trocar`));
    await fireEvent.press(screen.getByText("Campinas"));
    expect(aoMudar).toHaveBeenCalledWith("CAMPINAS");
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toContain("/v1/municipios?uf=SP");
  });

  it("rota ainda não servida (404): volta ao campo de texto livre", async () => {
    responder(404, { codigo: "rota_nao_encontrada", status: 404 });
    await render(comConsultas(<SeletorMunicipio uf="SP" valor="" aoMudar={jest.fn()} />));
    expect(await screen.findByText(MENSAGENS.municipios.livre)).toBeTruthy();
    expect(screen.getByPlaceholderText("Como no cadastro da ANP")).toBeTruthy();
  });

  it("sem estado escolhido, pede o estado antes", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    await render(comConsultas(<SeletorMunicipio uf="" valor="" aoMudar={jest.fn()} />));
    expect(screen.getByText(MENSAGENS.municipios.escolhaUf)).toBeTruthy();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
