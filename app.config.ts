/**
 * Configuração do Expo. Era `app.json`; virou código para que os links
 * universais (APP-33) e os identificadores de loja venham de VARIÁVEIS DE
 * AMBIENTE, e não de valores escritos aqui. Os demais valores são os mesmos do
 * antigo `app.json`.
 *
 * Variáveis lidas na hora do build (o Expo carrega o `.env` antes deste arquivo):
 * - `EXPO_PUBLIC_PIC_SITE_URL` — endereço do portal. Com `https://` e domínio
 *   público, liga `associatedDomains` (iOS) e o filtro de intenção com
 *   `autoVerify` (Android) para `/postos/*`. Sem ela, nenhum domínio é
 *   associado.
 * - `PIC_APP_IOS_BUNDLE_ID` — `ios.bundleIdentifier`. Opcional até o 1º build.
 * - `PIC_APP_ANDROID_PACKAGE` — `android.package`. Opcional até o 1º build.
 *
 * Nenhum desses valores existe ainda: ver "Links universais" no README.
 */
import type { ConfigContext, ExpoConfig } from "expo/config";

type Ambiente = Record<string, string | undefined>;

/** O caminho associado ao app. É o mesmo da rota `src/app/postos/[postoId].tsx`. */
export const PREFIXO_DA_FICHA = "/postos/";

const AVISO_DE_LOCALIZACAO =
  "Sua localização é usada só para centralizar o mapa e ordenar os postos por distância. Ela não é guardada nem ligada a uma conta.";

const IDENTIFICADOR = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const BUNDLE_IOS = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

/**
 * O host que pode ser associado ao app, ou `null`. Só `https`, sem porta, e
 * nunca `localhost` ou IP: a Apple e o Google só validam a associação num
 * domínio público servido em HTTPS.
 */
export function dominioDosLinks(env: Ambiente): string | null {
  const bruto = env.EXPO_PUBLIC_PIC_SITE_URL?.trim();
  if (!bruto) return null;
  let url: URL;
  try {
    url = new URL(bruto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || /^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".")) return null;
  return host;
}

function identificadorOpcional(valor: string | undefined, nome: string, formato: RegExp): string | undefined {
  const limpo = valor?.trim();
  if (!limpo) return undefined;
  if (!formato.test(limpo)) throw new Error(`${nome} malformado: "${limpo}"`);
  return limpo;
}

export function montarConfig(env: Ambiente): ExpoConfig {
  const dominio = dominioDosLinks(env);
  const bundleIdentifier = identificadorOpcional(env.PIC_APP_IOS_BUNDLE_ID, "PIC_APP_IOS_BUNDLE_ID", BUNDLE_IOS);
  const pacote = identificadorOpcional(env.PIC_APP_ANDROID_PACKAGE, "PIC_APP_ANDROID_PACKAGE", IDENTIFICADOR);

  return {
    name: "PIC Verifica",
    slug: "pic-verifica",
    version: "0.1.0",
    scheme: "picverifica",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    backgroundColor: "#0c2733",
    ios: {
      supportsTablet: true,
      ...(bundleIdentifier ? { bundleIdentifier } : {}),
      ...(dominio ? { associatedDomains: [`applinks:${dominio}`] } : {}),
      infoPlist: {
        NSLocationWhenInUseUsageDescription: AVISO_DE_LOCALIZACAO,
      },
    },
    android: {
      ...(pacote ? { package: pacote } : {}),
      adaptiveIcon: {
        backgroundColor: "#0c2733",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
      predictiveBackGestureEnabled: false,
      ...(dominio
        ? {
            intentFilters: [
              {
                action: "VIEW",
                autoVerify: true,
                data: [{ scheme: "https", host: dominio, pathPrefix: PREFIXO_DA_FICHA }],
                category: ["BROWSABLE", "DEFAULT"],
              },
            ],
          }
        : {}),
    },
    web: {
      favicon: "./assets/favicon.png",
      bundler: "metro",
      output: "single",
    },
    plugins: [
      "expo-router",
      "expo-font",
      [
        "expo-splash-screen",
        {
          backgroundColor: "#0c2733",
          image: "./assets/splash-icon.png",
          imageWidth: 160,
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission: AVISO_DE_LOCALIZACAO,
        },
      ],
    ],
    experiments: {
      typedRoutes: false,
    },
  };
}

export default function configuracao(_contexto: ConfigContext): ExpoConfig {
  return montarConfig(process.env);
}
