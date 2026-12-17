/**
 * Campos e rotas novos do contrato (APP-01 a APP-12). A API de produção ainda
 * não os serve: cada teste confere o campo PRESENTE e o campo AUSENTE.
 */
import {
  paraListaMunicipios,
  paraMapaPostos,
  paraPaginaHistorico,
  paraPaginaPostos,
  paraPaginaPrecos,
  paraPosto,
  paraSaude,
  RespostaForaDoContrato,
} from "@/api/borda";
import { api, FalhaDeConsulta } from "@/api/cliente";
import {
  historicoDoFio,
  mapaDoFio,
  municipiosDoFio,
  paginaDoFio,
  paginaNovaDoFio,
  paginaPrecosDoFio,
  postoDoFio,
  postoNovoDoFio,
  precoDoFio,
  saudeDoFio,
  VESTIGIOS_DE_AUDITORIA,
} from "@/testes/apoio";

function semVestigios(valor: unknown) {
  const serializado = JSON.stringify(valor);
  for (const vestigio of VESTIGIOS_DE_AUDITORIA) expect(serializado).not.toContain(vestigio);
}

describe("borda · ficha com os campos novos", () => {
  const novo = paraPosto(postoNovoDoFio());
  const antigo = paraPosto(postoDoFio());

  it("APP-07: frescor por fonte, com data do dado e publicação", () => {
    expect(novo.cargas[1]).toEqual({
      fonte: "F02",
      fonte_rotulo: "ANP · PMQC",
      coletado_em: "2026-10-20T17:40:00Z",
      referencia_inicio: "2026-05-01",
      referencia_fim: "2026-06-01",
      publicado_em: null,
    });
    expect(novo.cargas[0]?.referencia_inicio).toBeNull();
    expect(novo.cargas[0]?.publicado_em).toBe("2026-11-09T18:00:00Z");
  });

  it("APP-07 ausente: o campo não aparece (nem como null)", () => {
    expect(antigo.cargas[1]).toEqual({ fonte: "F02", coletado_em: "2026-10-20T17:40:00Z" });
    expect("referencia_inicio" in (antigo.cargas[1] as object)).toBe(false);
  });

  it("APP-09: situação cadastral atravessa sem o localizador", () => {
    expect(novo.situacao_cadastral?.codigo).toBe("consta_na_relacao_anp");
    expect(novo.situacao_cadastral?.autorizacao).toBe("1234567");
    expect(antigo.situacao_cadastral).toBeUndefined();
  });

  it("APP-09 malformada é descartada sem derrubar a ficha", () => {
    const posto = paraPosto(postoNovoDoFio({ situacao_cadastral: { codigo: 3 } }));
    expect(posto.situacao_cadastral).toBeUndefined();
    expect(posto.posto_id).toBeTruthy();
  });

  it("APP-05: localização em três estados — valor, null e ausente", () => {
    expect(novo.localizacao).toEqual({
      latitude: -23.55,
      longitude: -46.63,
      fonte: "GEO-ANP",
      fonte_rotulo: "ANP · GEO",
      coletado_em: "2026-11-10T09:12:00Z",
    });
    expect(paraPosto(postoNovoDoFio({ localizacao: null })).localizacao).toBeNull();
    expect(antigo.localizacao).toBeUndefined();
    expect("localizacao" in antigo).toBe(false);
  });

  it("APP-05: coordenada fora do contrato nunca vira posição", () => {
    for (const ruim of [
      { latitude: 91, longitude: 0, fonte: "GEO-ANP", coletado_em: "2026-01-01" },
      { latitude: -23, longitude: -46, fonte: "OUTRA", coletado_em: "2026-01-01" },
      { latitude: "x", longitude: -46, fonte: "GEO-01", coletado_em: "2026-01-01" },
    ]) {
      expect(paraPosto(postoNovoDoFio({ localizacao: ruim })).localizacao).toBeUndefined();
    }
  });

  it("APP-06: rótulos do produto e da fonte atravessam; ausentes, não", () => {
    const fio = postoNovoDoFio();
    const agrupamento = (fio.qualidade_combustivel as { agrupamentos: Record<string, unknown>[] }).agrupamentos[0]!;
    agrupamento.produto_rotulo = "Gasolina comum";
    agrupamento.fonte_rotulo = "ANP · PMQC";
    const posto = paraPosto(fio);
    expect(posto.qualidade_combustivel.agrupamentos[0]?.produto_rotulo).toBe("Gasolina comum");
    expect(antigo.qualidade_combustivel.agrupamentos[0]?.produto_rotulo).toBeUndefined();
  });

  it("nada de auditoria atravessa nos campos novos", () => {
    semVestigios(novo);
  });
});

describe("borda · coleção, mapa e saúde", () => {
  it("APP-01: endereço e datas de dado vinculado, com null preservado", () => {
    const pagina = paraPaginaPostos(paginaNovaDoFio());
    expect(pagina.itens[0]).toMatchObject({
      endereco: "AVENIDA EXEMPLO, 1000",
      ultima_coleta_pmqc: "2026-05-18",
      ultima_pesquisa_preco: "2026-11-01",
    });
    expect(pagina.itens[1]?.ultima_coleta_pmqc).toBeNull();
    expect(pagina.itens[1]?.ultima_pesquisa_preco).toBeNull();
  });

  it("APP-01 ausente: o cartão não recebe os campos", () => {
    const item = paraPaginaPostos(paginaDoFio()).itens[0]!;
    expect("ultima_coleta_pmqc" in item).toBe(false);
    expect("endereco" in item).toBe(false);
  });

  it("APP-02: eco dos filtros e da ordem; ausente quando a API não ecoa", () => {
    const pagina = paraPaginaPostos(paginaNovaDoFio());
    expect(pagina.filtros?.produto).toBe("ETANOL");
    expect(pagina.filtros?.com_resultado_qualidade).toBe(true);
    expect(pagina.ordem).toBe("nome");
    const antiga = paraPaginaPostos(paginaDoFio());
    expect(antiga.filtros).toBeUndefined();
    expect(antiga.ordem).toBeUndefined();
  });

  it("APP-01 no mapa: disponibilidade e rótulo da origem, sem auditoria", () => {
    const base = mapaDoFio().itens[0]!;
    const ponto = paraMapaPostos(
      mapaDoFio({ itens: [{ ...base, fonte_rotulo: "ANP · GEO", endereco: null, ultima_coleta_pmqc: null, ultima_pesquisa_preco: "2026-11-01" }] }),
    ).itens[0]!;
    expect(ponto.endereco).toBeNull();
    expect(ponto.ultima_pesquisa_preco).toBe("2026-11-01");
    expect(ponto.fonte_rotulo).toBe("ANP · GEO");
    semVestigios(ponto);
    expect("ultima_coleta_pmqc" in paraMapaPostos(mapaDoFio()).itens[0]!).toBe(false);
  });

  it("APP-07 na saúde: data do dado opcional", () => {
    const fio = saudeDoFio();
    (fio.cargas[1] as Record<string, unknown>).referencia_inicio = "2026-11-01";
    (fio.cargas[1] as Record<string, unknown>).referencia_fim = "2026-11-08";
    const saude = paraSaude(fio);
    expect(saude.cargas[1]?.referencia_inicio).toBe("2026-11-01");
    expect("referencia_inicio" in saude.cargas[0]!).toBe(false);
  });
});

describe("borda · rotas novas", () => {
  it("APP-03: preços do posto, com o eco do filtro e valor null preservado", () => {
    const pagina = paraPaginaPrecos(paginaPrecosDoFio("posto-1", [precoDoFio(), precoDoFio({ valor_venda: null })]));
    expect(pagina.posto_id_aplicado).toBe("posto-1");
    expect(pagina.itens[1]?.valor_venda).toBeNull();
    expect(pagina.itens[0]?.produto_rotulo).toBe("Gasolina comum");
    semVestigios(pagina);
  });

  it("APP-03: preço zero ou texto não é aceito como valor", () => {
    expect(() => paraPaginaPrecos(paginaPrecosDoFio("posto-1", [precoDoFio({ valor_venda: "5,89" })]))).toThrow(
      RespostaForaDoContrato,
    );
  });

  it("APP-04: histórico tipado, sem tipo fora do contrato e sem localizador", () => {
    const pagina = paraPaginaHistorico(historicoDoFio());
    expect(pagina.itens.map((item) => item.tipo)).toEqual(["preco", "preco", "cadastro", "pmqc", "cadastro"]);
    const ensaio = pagina.itens.find((item) => item.tipo === "pmqc");
    expect(ensaio).toMatchObject({ conforme: false, classificacao: "não conforme" });
    semVestigios(pagina);
  });

  it("APP-08: municípios na grafia da fonte", () => {
    expect(paraListaMunicipios(municipiosDoFio()).itens.map((m) => m.nome)).toEqual(["CAMPINAS", "SAO PAULO"]);
  });
});

describe("cliente · rotas novas e compatibilidade", () => {
  const fetchOriginal = global.fetch;
  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  function responder(...respostas: { status: number; corpo: unknown }[]) {
    const simulado = jest.fn();
    for (const { status, corpo } of respostas) {
      simulado.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => corpo });
    }
    global.fetch = simulado as unknown as typeof fetch;
    return simulado;
  }

  const url = (simulado: jest.Mock, n = 0) => simulado.mock.calls[n][0] as string;

  it("sem filtro declarado, a URL da coleção é a mesma de antes", async () => {
    const simulado = responder({ status: 200, corpo: paginaDoFio() });
    await api.postos({ uf: "SP" });
    expect(url(simulado)).toMatch(/\/v1\/postos\?uf=SP&limit=30$/);
  });

  it("APP-02: filtros escolhidos vão como parâmetros declarados", async () => {
    const simulado = responder({ status: 200, corpo: paginaNovaDoFio() });
    await api.postos({ uf: "SP", produto: "ETANOL", com_resultado_qualidade: true, com_posicao_anp: false, ordem: "nome" });
    const chamada = url(simulado);
    expect(chamada).toContain("produto=ETANOL");
    expect(chamada).toContain("com_resultado_qualidade=true");
    expect(chamada).toContain("com_posicao_anp=false");
    expect(chamada).toContain("ordem=nome");
    expect(chamada).not.toContain("com_preco_ultima_pesquisa");
  });

  it("APP-03: a série só é aceita com o eco do posto", async () => {
    responder({ status: 200, corpo: paginaPrecosDoFio("posto-1", [precoDoFio()]) });
    const itens = await api.precosDoPosto("posto-1", { semana_de: "2026-09-20", semana_ate: "2026-11-08" });
    expect(itens).toHaveLength(1);
  });

  it("APP-03: API que ignora `posto_id` (sem eco) vira indisponível, não gráfico de outro posto", async () => {
    responder({ status: 200, corpo: paginaPrecosDoFio(null, [precoDoFio({ posto_id: "outro" })]) });
    await expect(api.precosDoPosto("posto-1", { semana_de: "2026-09-20", semana_ate: "2026-11-08" })).rejects.toMatchObject({
      motivo: "indisponivel",
      codigo: "filtro_nao_aplicado",
    });
  });

  it("APP-03: segue o cursor até o fim da série", async () => {
    const simulado = responder(
      { status: 200, corpo: paginaPrecosDoFio("posto-1", [precoDoFio()], { proximo_cursor: "c1" }) },
      { status: 200, corpo: paginaPrecosDoFio("posto-1", [precoDoFio({ semana_inicio: "2026-10-25" })]) },
    );
    const itens = await api.precosDoPosto("posto-1", { semana_de: "2026-09-20", semana_ate: "2026-11-08" });
    expect(itens).toHaveLength(2);
    expect(url(simulado, 1)).toContain("cursor=c1");
    expect(url(simulado, 0)).toContain("posto_id=posto-1&semana_de=2026-09-20&semana_ate=2026-11-08");
  });

  it.each([
    ["municípios", () => api.municipios("SP")],
    ["histórico", () => api.historico("posto-1")],
    ["preços do posto", () => api.precosDoPosto("posto-1", { semana_de: "2026-09-20", semana_ate: "2026-11-08" })],
  ])("rota nova ainda não servida (404) chega como nao_encontrado: %s", async (_nome, chamar) => {
    responder({ status: 404, corpo: { codigo: "rota_nao_encontrada", status: 404 } });
    const erro = await chamar().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(FalhaDeConsulta);
    expect((erro as FalhaDeConsulta).motivo).toBe("nao_encontrado");
  });
});
