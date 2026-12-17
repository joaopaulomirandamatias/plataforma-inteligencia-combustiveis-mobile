import { paraPaginaPrecos } from "@/api/borda";
import { filtrosNaoConfirmados, temFiltroDeclarado } from "@/lib/filtros";
import { periodoDoDado, rotuloFonte, rotuloProduto } from "@/lib/formato";
import { domingoDaSemana, montarSeries, periodoDaSerie, semanasAte } from "@/lib/serie";
import { paginaPrecosDoFio, precoDoFio } from "@/testes/apoio";

describe("série de oito semanas (APP-03)", () => {
  it("ancora no domingo da semana de referência", () => {
    expect(domingoDaSemana("2026-11-11")).toBe("2026-11-08");
    expect(domingoDaSemana("2026-11-08")).toBe("2026-11-08");
    const semanas = semanasAte("2026-11-11");
    expect(semanas).toHaveLength(8);
    expect(semanas[0]).toBe("2026-09-20");
    expect(semanas[7]).toBe("2026-11-08");
    expect(periodoDaSerie("2026-11-11")).toEqual({ semana_de: "2026-09-20", semana_ate: "2026-11-08" });
  });

  it("semana sem linha é lacuna de pesquisa; valor null é publicado sem preço; nada é interpolado", () => {
    const itens = paraPaginaPrecos(
      paginaPrecosDoFio("posto-1", [
        precoDoFio({ semana_inicio: "2026-11-08", semana_fim: "2026-11-15", valor_venda: 5.89 }),
        precoDoFio({ semana_inicio: "2026-10-25", semana_fim: "2026-11-01", valor_venda: null }),
        precoDoFio({ semana_inicio: "2026-09-20", semana_fim: "2026-09-27", valor_venda: 5.79 }),
      ]),
    ).itens;
    const [serie] = montarSeries(itens, semanasAte("2026-11-11"));
    expect(serie?.rotulo).toBe("Gasolina comum");
    expect(serie?.fonte).toBe("ANP · SLP (preços)");
    expect(serie?.semanas.map((s) => s.estado)).toEqual([
      "preco",
      "sem_pesquisa",
      "sem_pesquisa",
      "sem_pesquisa",
      "sem_pesquisa",
      "sem_preco",
      "sem_pesquisa",
      "preco",
    ]);
    expect(serie?.semanas.filter((s) => s.valor === 0)).toEqual([]);
  });

  it("sem rótulo da API, cai na tabela local", () => {
    const itens = paraPaginaPrecos(
      paginaPrecosDoFio("posto-1", [precoDoFio({ produto: "OLEO DIESEL S10", produto_rotulo: undefined, fonte_rotulo: undefined })]),
    ).itens;
    const [serie] = montarSeries(itens, semanasAte("2026-11-01"));
    expect(serie?.rotulo).toBe("Diesel S10");
    expect(serie?.fonte).toBe("ANP · preços");
  });

  it("observação fora das oito semanas não vira série vazia", () => {
    const itens = paraPaginaPrecos(paginaPrecosDoFio("posto-1", [precoDoFio({ semana_inicio: "2025-01-05" })])).itens;
    expect(montarSeries(itens, semanasAte("2026-11-11"))).toEqual([]);
  });
});

describe("rótulos e data do dado (APP-06, APP-07)", () => {
  it("rótulo da API vence; ausente, a tabela local de antes", () => {
    expect(rotuloProduto({ produto: "GASOLINA C COMUM", produto_rotulo: "Gasolina C comum (API)" })).toBe("Gasolina C comum (API)");
    expect(rotuloProduto({ produto: "GASOLINA C COMUM" })).toBe("Gasolina comum");
    expect(rotuloFonte({ fonte: "F03", fonte_rotulo: "ANP · SLP (preços)" })).toBe("ANP · SLP (preços)");
    expect(rotuloFonte({ fonte: "F03" })).toBe("ANP · preços");
  });

  it("o fim do período é exclusivo: mostra o dia anterior", () => {
    expect(periodoDoDado("2026-11-01", "2026-11-08")).toBe("01/11/2026 a 07/11/2026");
    expect(periodoDoDado("2026-05-01", "2026-06-01")).toBe("01/05/2026 a 31/05/2026");
    expect(periodoDoDado("2026-05-18", "2026-05-19")).toBe("18/05/2026");
    expect(periodoDoDado("2026-05-18", null)).toBe("18/05/2026");
  });
});

describe("filtros declarados só valem com eco (APP-02)", () => {
  const ecoVazio = {
    uf: "SP",
    municipio: null,
    bandeira: null,
    produto: null,
    com_resultado_qualidade: null,
    com_preco_ultima_pesquisa: null,
    com_posicao_anp: null,
  };

  it("sem filtro, nada a confirmar", () => {
    expect(temFiltroDeclarado({})).toBe(false);
    expect(temFiltroDeclarado({ produto: "  " })).toBe(false);
    expect(filtrosNaoConfirmados({}, undefined, undefined)).toEqual([]);
  });

  it("API sem eco (produção atual): todo filtro pedido fica não confirmado", () => {
    const pedido = { produto: "etanol", com_posicao_anp: true, ordem: "nome" as const };
    expect(temFiltroDeclarado(pedido)).toBe(true);
    expect(filtrosNaoConfirmados(pedido, undefined, undefined)).toEqual(["produto", "com_posicao_anp", "ordem"]);
  });

  it("eco normalizado confirma o pedido (caixa e acento)", () => {
    const eco = { ...ecoVazio, produto: "OLEO DIESEL", com_resultado_qualidade: false };
    expect(filtrosNaoConfirmados({ produto: "óleo diesel", com_resultado_qualidade: false }, eco, "posto_id")).toEqual([]);
  });

  it("eco divergente não confirma", () => {
    const eco = { ...ecoVazio, com_resultado_qualidade: true };
    expect(filtrosNaoConfirmados({ com_resultado_qualidade: false }, eco, "posto_id")).toEqual(["com_resultado_qualidade"]);
    expect(filtrosNaoConfirmados({ ordem: "nome" }, eco, "posto_id")).toEqual(["ordem"]);
  });
});
