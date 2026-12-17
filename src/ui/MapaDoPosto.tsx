/**
 * Mapa de UM posto na aba Cadastro (APP-05) — versão sem mapa (navegador).
 *
 * Como em `MapaPostos.tsx`, o navegador não carrega SDK de mapas: a aba mostra
 * a coordenada em texto e a origem dela. A versão com mapa é
 * `MapaDoPosto.native.tsx`; as duas exportam a mesma forma.
 */
import type { LocalizacaoPosto } from "@/api/tipos";

export interface MapaDoPostoProps {
  localizacao: LocalizacaoPosto;
  nome: string;
}

export const MAPA_DO_POSTO_DISPONIVEL: boolean = false;

export function MapaDoPosto(_props: MapaDoPostoProps) {
  return null;
}
