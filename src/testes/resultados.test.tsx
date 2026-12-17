/**
 * Tela de resultados com filtros declarados (APP-02) e ordem do modo raio
 * (APP-12), contra respostas simuladas da API nova e da API atual.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { usePostosProximos } from "@/api/consultas";
import Resultados from "@/app/postos/index";
import { MENSAGENS } from "@/lib/mensagens";
import { mapaDoFio, paginaDoFio, paginaNovaDoFio } from "@/testes/apoio";

const parametros: { atual: Record<string, string> } = { atual: {} };

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: jest.fn(() => true), back: jest.fn() },
  useLocalSearchParams: () => parametros.atual,
}));

const fetchOriginal = global.fetch;
afterEach(() => {
  global.fetch = fetchOriginal;
});

function responder(corpo: unknown, status = 200) {
  global.fetch = jest.fn().mockResolvedValue({ ok: status < 300, status, json: async () => corpo }) as unknown as typeof fetch;
}

let cliente: QueryClient;
beforeEach(() => {
  cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
});
afterEach(() => cliente.clear());

/** O cliente é criado uma vez por teste: recriá-lo a cada render refaria a consulta sem fim. */
function Envoltorio({ children }: { children: ReactNode }) {
  const metricas = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  return (
    <SafeAreaProvider initialMetrics={metricas}>
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    </SafeAreaProvider>
  );
}

describe("resultados com filtros declarados", () => {
  it("API nova: o recorte ecoado aparece como confirmado e a lista é mostrada", async () => {
    parametros.atual = { uf: "SP", produto: "etanol", qualidade: "true", ordem: "nome" };
    responder(paginaNovaDoFio());
    await render(<Resultados />, { wrapper: Envoltorio });
    expect(await screen.findByText(MENSAGENS.filtros.aplicados)).toBeTruthy();
    expect(screen.getByText("Produto: ETANOL")).toBeTruthy();
    expect(screen.getByText("Com coleta de qualidade vinculada")).toBeTruthy();
    expect(screen.getByText("Por nome")).toBeTruthy();
    expect(screen.getByText("Posto Exemplo Avenida Ltda.")).toBeTruthy();
  });

  it("API atual (sem eco): a lista NÃO é mostrada como resultado do filtro", async () => {
    parametros.atual = { uf: "SP", produto: "ETANOL" };
    responder(paginaDoFio());
    await render(<Resultados />, { wrapper: Envoltorio });
    expect(await screen.findByText(MENSAGENS.filtros.naoAplicados.titulo)).toBeTruthy();
    expect(screen.queryByText("Posto Exemplo Avenida Ltda.")).toBeNull();
  });

  it("parâmetro recusado (422 parametro_desconhecido): mesmo estado de filtro indisponível", async () => {
    parametros.atual = { uf: "SP", posicao: "true" };
    responder({ codigo: "parametro_desconhecido", status: 422 }, 422);
    await render(<Resultados />, { wrapper: Envoltorio });
    expect(await screen.findByText(MENSAGENS.filtros.naoAplicados.titulo)).toBeTruthy();
  });

  it("sem filtro escolhido: a consulta e a lista de antes, sem parâmetro novo", async () => {
    parametros.atual = { uf: "SP" };
    responder(paginaDoFio());
    await render(<Resultados />, { wrapper: Envoltorio });
    expect(await screen.findByText("Posto Exemplo Avenida Ltda.")).toBeTruthy();
    expect(screen.queryByText(MENSAGENS.filtros.aplicados)).toBeNull();
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toMatch(/\/v1\/postos\?uf=SP&limit=30$/);
  });
});

describe("APP-12 · modo raio", () => {
  it("o app mostra os pontos na ordem recebida, sem reordenar", async () => {
    const base = mapaDoFio().itens[0]!;
    responder(
      mapaDoFio({
        itens: [
          { ...base, posto_id: "longe", distancia_m: 900 },
          { ...base, posto_id: "perto", distancia_m: 100 },
        ],
      }),
    );
    const { result } = await renderHook(() => usePostosProximos({ latitude: -23.55, longitude: -46.63 }, 5000), {
      wrapper: Envoltorio,
    });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.itens.map((item) => item.posto_id)).toEqual(["longe", "perto"]);
  });
});
