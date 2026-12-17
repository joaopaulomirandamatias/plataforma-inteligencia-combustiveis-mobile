/**
 * Cofre da credencial do aparelho (APP-31): `aparelho_id` e `segredo`.
 *
 * O contrato pede o armazenamento SEGURO do aparelho. O projeto ainda não tem
 * `expo-secure-store` (pacote nativo: entra com a próxima build nativa), então
 * a implementação padrão usa o AsyncStorage, numa chave própria e FORA do
 * cache de consultas. A troca é só aqui: as telas falam com a interface
 * `Cofre`, nunca com o armazenamento.
 *
 * PENDÊNCIA: trocar `cofreAsyncStorage` por um cofre sobre `expo-secure-store`
 * (Keychain/Keystore) quando o pacote entrar no projeto.
 *
 * O que fica guardado não identifica pessoa: o id e o segredo são gerados
 * pelo servidor e não se ligam a nome, e-mail, telefone nem localização.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CredencialAparelho } from "@/api/tipos";
import { PREFIXO_DE_ARMAZENAMENTO } from "@/lib/marca";

export interface Cofre {
  ler(): Promise<CredencialAparelho | null>;
  gravar(credencial: CredencialAparelho): Promise<void>;
  apagar(): Promise<void>;
}

export const CHAVE_DO_COFRE = `${PREFIXO_DE_ARMAZENAMENTO}:aparelho`;

function credencialValida(valor: unknown): valor is CredencialAparelho {
  if (!valor || typeof valor !== "object") return false;
  const c = valor as Record<string, unknown>;
  return typeof c.aparelho_id === "string" && c.aparelho_id !== "" && typeof c.segredo === "string" && c.segredo !== "";
}

export const cofreAsyncStorage: Cofre = {
  async ler() {
    try {
      const bruto = await AsyncStorage.getItem(CHAVE_DO_COFRE);
      if (!bruto) return null;
      const valor: unknown = JSON.parse(bruto);
      return credencialValida(valor) ? { aparelho_id: valor.aparelho_id, segredo: valor.segredo } : null;
    } catch {
      return null;
    }
  },
  async gravar(credencial) {
    await AsyncStorage.setItem(
      CHAVE_DO_COFRE,
      JSON.stringify({ aparelho_id: credencial.aparelho_id, segredo: credencial.segredo }),
    );
  },
  async apagar() {
    await AsyncStorage.removeItem(CHAVE_DO_COFRE);
  },
};
