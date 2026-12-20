// Solo para el líder: elegir de quién ver Mis leads, Alertas y Agenda (todo el equipo, yo o una persona).
// La elección vale para las tres pantallas y queda guardada en el celular.
import { ScrollView } from 'react-native'
import { useSesion } from '../lib/sesion'
import { TODO_EL_EQUIPO } from '../lib/compartido'
import { Chip } from './Formulario'

export default function FiltroAsesor({ style }) {
  const { ver, userId } = useSesion()
  if (!ver.esLider) return null
  const otros = ver.miembros.filter((m) => m.id !== userId)
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[{ marginHorizontal: -20, flexGrow: 0 }, style]}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
    >
      <Chip texto="Todo el equipo" elegido={ver.asesor === TODO_EL_EQUIPO} onPress={() => ver.elegir(TODO_EL_EQUIPO)} />
      <Chip texto="Yo" elegido={ver.asesor === userId} onPress={() => ver.elegir(userId)} />
      {otros.map((m) => (
        <Chip key={m.id} texto={m.nombre.split(' ')[0]} elegido={ver.asesor === m.id} onPress={() => ver.elegir(m.id)} />
      ))}
    </ScrollView>
  )
}
