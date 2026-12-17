/**
 * Mapa de UM posto na aba Cadastro (APP-05) — Android e iOS.
 *
 * Mapa pequeno e estático: um marcador, sem gesto, sem a posição do usuário.
 * O marcador segue a mesma linguagem da aba Perto: cheio = posição publicada
 * pela ANP (GEO-ANP); tracejado = estimada pelo endereço (GEO-01). É uma
 * evidência escolhida pela API, não coordenada oficial — a tela diz isso ao
 * lado. A disponibilidade segue a mesma regra da chave do Google no Android.
 */
import { StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { cores } from "@/tema/tokens";

import type { MapaDoPostoProps } from "./MapaDoPosto";
import { MAPA_DISPONIVEL } from "./MapaPostos";

export type { MapaDoPostoProps } from "./MapaDoPosto";

export const MAPA_DO_POSTO_DISPONIVEL: boolean = MAPA_DISPONIVEL;

/** ~600 m de altura visível: o bastante para reconhecer a quadra. */
const DELTA = 0.006;

export function MapaDoPosto({ localizacao, nome }: MapaDoPostoProps) {
  const estimada = localizacao.fonte === "GEO-01";
  const coordenada = { latitude: localizacao.latitude, longitude: localizacao.longitude };
  return (
    <View style={estilos.moldura}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...coordenada, latitudeDelta: DELTA, longitudeDelta: DELTA }}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
        showsUserLocation={false}
        showsMyLocationButton={false}
        accessibilityLabel={`Mapa com a posição de ${nome}. ${
          estimada ? "Posição estimada pelo endereço" : "Posição publicada pela ANP"
        }`}
      >
        <Marker coordinate={coordenada} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <View style={[estilos.marcador, estimada ? estilos.marcadorEstimado : null]} />
        </Marker>
      </MapView>
    </View>
  );
}

const estilos = StyleSheet.create({
  moldura: { height: 160, borderRadius: 10, overflow: "hidden", borderWidth: 1, borderColor: cores.linha },
  marcador: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: cores.petroleo,
    borderWidth: 3,
    borderColor: cores.branco,
  },
  marcadorEstimado: { backgroundColor: cores.branco, borderColor: cores.petroleo, borderStyle: "dashed" },
});
