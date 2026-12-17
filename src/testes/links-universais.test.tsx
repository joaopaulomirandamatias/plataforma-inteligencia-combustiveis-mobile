import { existsSync } from "node:fs";
import { join } from "node:path";

import { screen } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { Text } from "react-native";

import { dominioDosLinks, montarConfig, PREFIXO_DA_FICHA } from "../../app.config";
import { redirectSystemPath } from "@/app/+native-intent";
import { AS_OF_TAMANHO_MAXIMO, asOfValido, caminhoDaFichaNoLink, linkDaFicha, postoIdValido } from "@/lib/links";

const SITE = "https://pic.exemplo.org";
const AS_OF = "2026-05-18T12:00:00+00:00";
const SITE_ORIGINAL = process.env.EXPO_PUBLIC_PIC_SITE_URL;

afterEach(() => {
  if (SITE_ORIGINAL === undefined) delete process.env.EXPO_PUBLIC_PIC_SITE_URL;
  else process.env.EXPO_PUBLIC_PIC_SITE_URL = SITE_ORIGINAL;
});

describe("app.config: associação de domínio", () => {
  it("sem EXPO_PUBLIC_PIC_SITE_URL não associa domínio nenhum", () => {
    const config = montarConfig({});
    expect(config.ios?.associatedDomains).toBeUndefined();
    expect(config.android?.intentFilters).toBeUndefined();
    expect(config.ios?.bundleIdentifier).toBeUndefined();
    expect(config.android?.package).toBeUndefined();
  });

  it("com o domínio, liga applinks no iOS e autoVerify em /postos/ no Android", () => {
    const config = montarConfig({ EXPO_PUBLIC_PIC_SITE_URL: `${SITE}/` });
    expect(config.ios?.associatedDomains).toEqual(["applinks:pic.exemplo.org"]);
    expect(config.android?.intentFilters).toEqual([
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host: "pic.exemplo.org", pathPrefix: "/postos/" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ]);
  });

  it.each(["http://pic.exemplo.org", "https://localhost", "https://pic.exemplo.org:8443", "https://10.0.0.1", "lixo"])(
    "%s não vira domínio associado",
    (valor) => {
      expect(dominioDosLinks({ EXPO_PUBLIC_PIC_SITE_URL: valor })).toBeNull();
    },
  );

  it("identificadores de loja vêm de variável e malformado derruba o build", () => {
    const config = montarConfig({ PIC_APP_IOS_BUNDLE_ID: "org.exemplo.pic", PIC_APP_ANDROID_PACKAGE: "org.exemplo.pic" });
    expect(config.ios?.bundleIdentifier).toBe("org.exemplo.pic");
    expect(config.android?.package).toBe("org.exemplo.pic");
    expect(() => montarConfig({ PIC_APP_ANDROID_PACKAGE: "sem-ponto" })).toThrow(/PIC_APP_ANDROID_PACKAGE/);
  });

  it("mantém os valores do antigo app.json", () => {
    const config = montarConfig({});
    expect(config).toMatchObject({ name: "PIC Verifica", slug: "pic-verifica", scheme: "picverifica", version: "0.1.0" });
    expect(config.plugins?.[0]).toBe("expo-router");
  });

  it("o prefixo associado é uma rota que existe no app", () => {
    expect(PREFIXO_DA_FICHA).toBe("/postos/");
    expect(existsSync(join(__dirname, "..", "app", "postos", "[postoId].tsx"))).toBe(true);
  });
});

describe("link recebido → rota da ficha", () => {
  it("link do portal abre a ficha", () => {
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc-123`)).toBe("/postos/abc-123");
  });

  it("as_of do link permanente chega à rota, e só ele", () => {
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc?utm_source=x&as_of=${encodeURIComponent(AS_OF)}`)).toBe(
      `/postos/abc?as_of=${encodeURIComponent(AS_OF)}`,
    );
  });

  it("ida e volta com o link que o app compartilha", () => {
    process.env.EXPO_PUBLIC_PIC_SITE_URL = SITE;
    const compartilhado = linkDaFicha("F01_abc-123", AS_OF);
    const caminho = caminhoDaFichaNoLink(compartilhado)!;
    const url = new URL(caminho, "https://x.invalido");
    expect(url.pathname).toBe("/postos/F01_abc-123");
    expect(url.searchParams.get("as_of")).toBe(AS_OF);
  });

  it("aceita barra final, esquema do app e caminho relativo", () => {
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc/`)).toBe("/postos/abc");
    expect(caminhoDaFichaNoLink("picverifica://postos/abc?as_of=2026-01-01")).toBe("/postos/abc?as_of=2026-01-01");
    expect(caminhoDaFichaNoLink("/postos/abc")).toBe("/postos/abc");
  });

  it.each([`${SITE}/`, `${SITE}/postos`, `${SITE}/postos/`, `${SITE}/mapa`, `${SITE}/postos/a/b`, `${SITE}/postos/%E0%A4%A`])(
    "%s não é ficha",
    (link) => {
      expect(caminhoDaFichaNoLink(link)).toBeNull();
    },
  );

  it("redirectSystemPath normaliza ficha e deixa passar rota permitida", () => {
    expect(redirectSystemPath({ path: `${SITE}/postos/abc?as_of=2026-01-01&x=1`, initial: true })).toBe(
      "/postos/abc?as_of=2026-01-01",
    );
    expect(redirectSystemPath({ path: "/sobre", initial: false })).toBe("/sobre");
  });
});

describe("validação do link recebido (B6)", () => {
  it.each(["abc", "F01_abc-123", "9", "a".repeat(64)])("postoId %s é válido", (id) => {
    expect(postoIdValido(id)).toBe(true);
    expect(caminhoDaFichaNoLink(`${SITE}/postos/${id}`)).toBe(`/postos/${id}`);
  });

  it.each([
    "-abc",
    "_abc",
    "a".repeat(65),
    "posto%2Fx",
    "ab%20c",
    "%C3%A7",
    "abc%00",
    "abc.def",
    "%3Cscript%3E",
  ])("postoId %s não abre a ficha e vai para o início", (id) => {
    expect(caminhoDaFichaNoLink(`${SITE}/postos/${id}`)).toBeNull();
    expect(redirectSystemPath({ path: `${SITE}/postos/${id}`, initial: true })).toBe("/");
    expect(redirectSystemPath({ path: `picverifica://postos/${id}`, initial: true })).toBe("/");
  });

  it.each([
    "2026-05-18",
    "2026-05-18T12:00",
    "2026-05-18T12:00:00Z",
    "2026-05-18T12:00:00+00:00",
    "2026-05-18T12:00:00.123456-03:00",
  ])("as_of %s passa", (asOf) => {
    expect(asOfValido(asOf)).toBe(true);
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc?as_of=${encodeURIComponent(asOf)}`)).toBe(
      `/postos/abc?as_of=${encodeURIComponent(asOf)}`,
    );
  });

  it.each([
    "ontem",
    "2026-13-01",
    "2026-02-32",
    "2026-05-18T25:00:00Z",
    "2026-05-18 12:00:00",
    "2026-05-18T12:00:00Z<script>",
    "2026-05-18T12:00:00.123456789+00:00",
    `2026-05-18T12:00:00${"0".repeat(AS_OF_TAMANHO_MAXIMO)}`,
    "",
  ])("as_of %s é descartado e a ficha abre na visão atual", (asOf) => {
    expect(asOfValido(asOf)).toBe(false);
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc?as_of=${encodeURIComponent(asOf)}`)).toBe("/postos/abc");
  });

  it("as_of com + do fuso sem codificar ainda vale", () => {
    expect(caminhoDaFichaNoLink(`${SITE}/postos/abc?as_of=2026-05-18T12:00:00+00:00`)).toBe(
      `/postos/abc?as_of=${encodeURIComponent("2026-05-18T12:00:00+00:00")}`,
    );
  });

  it.each([
    ["picverifica://", "/"],
    ["picverifica:///", "/"],
    ["picverifica://postos", "/postos"],
    ["picverifica://postos?q=x&uf=SP", "/postos"],
    ["picverifica://sobre", "/sobre"],
    ["picverifica://sobre/", "/sobre"],
    ["picverifica://guia/canais", "/guia/canais"],
    ["picverifica://guia/qualidade", "/guia/qualidade"],
    ["picverifica://postos/abc", "/postos/abc"],
  ])("esquema do app: %s → %s", (link, rota) => {
    expect(redirectSystemPath({ path: link, initial: true })).toBe(rota);
  });

  it.each([
    "picverifica://conta",
    "picverifica://alertas",
    "picverifica://favoritos",
    "picverifica://mapa",
    "picverifica://boas-vindas",
    "picverifica://historico/abc",
    "picverifica://guia",
    "picverifica://guia/outra",
    "picverifica://postos/abc/editar",
    "picverifica://rota-que-nao-existe",
    `${SITE}/conta`,
    "/historico/abc",
    "javascript:alert(1)",
    "%%%",
  ])("%s fora da lista vai para o início", (link) => {
    expect(redirectSystemPath({ path: link, initial: true })).toBe("/");
  });

  it("link enorme vai para o início sem lançar", () => {
    expect(redirectSystemPath({ path: `picverifica://postos/${"a".repeat(10_000)}`, initial: true })).toBe("/");
  });
});

describe("o roteador entrega id e as_of à tela da ficha", () => {
  function FichaFalsa() {
    const { postoId, as_of } = useLocalSearchParams<{ postoId: string; as_of?: string }>();
    return <Text>{`posto=${postoId} as_of=${as_of ?? "-"}`}</Text>;
  }

  it("com as_of", async () => {
    const caminho = redirectSystemPath({ path: `${SITE}/postos/abc-123?as_of=${encodeURIComponent(AS_OF)}`, initial: true });
    await renderRouter({ index: () => <Text>início</Text>, "postos/[postoId]": FichaFalsa }, { initialUrl: caminho });
    expect(screen.getByText(`posto=abc-123 as_of=${AS_OF}`)).toBeTruthy();
  });

  it("sem as_of", async () => {
    const caminho = redirectSystemPath({ path: `${SITE}/postos/abc-123`, initial: true });
    await renderRouter({ index: () => <Text>início</Text>, "postos/[postoId]": FichaFalsa }, { initialUrl: caminho });
    expect(screen.getByText("posto=abc-123 as_of=-")).toBeTruthy();
  });
});
