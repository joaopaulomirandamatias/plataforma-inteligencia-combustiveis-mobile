import { existsSync } from "node:fs";
import { join } from "node:path";

import { screen } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { Text } from "react-native";

import { dominioDosLinks, montarConfig, PREFIXO_DA_FICHA } from "../../app.config";
import { redirectSystemPath } from "@/app/+native-intent";
import { caminhoDaFichaNoLink, linkDaFicha } from "@/lib/links";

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
    const compartilhado = linkDaFicha("posto/ç 1", AS_OF);
    const caminho = caminhoDaFichaNoLink(compartilhado)!;
    const url = new URL(caminho, "https://x.invalido");
    expect(decodeURIComponent(url.pathname.split("/")[2]!)).toBe("posto/ç 1");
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

  it("redirectSystemPath normaliza ficha e deixa o resto como veio", () => {
    expect(redirectSystemPath({ path: `${SITE}/postos/abc?as_of=2026-01-01&x=1`, initial: true })).toBe(
      "/postos/abc?as_of=2026-01-01",
    );
    expect(redirectSystemPath({ path: "/sobre", initial: false })).toBe("/sobre");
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
