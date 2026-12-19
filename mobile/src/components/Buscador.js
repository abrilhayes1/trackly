// Campo para buscar dentro de una lista, con una cruz para borrar lo escrito.
import { TextInput, View } from 'react-native'
import { LETRA, useTema } from '../lib/tema'
import Presionable from './Presionable'
import Icono from './Icono'

export default function Buscador({ valor, onCambio, placeholder = 'Buscar por nombre, teléfono o email', style }) {
  const { c } = useTema()
  return (
    <View style={[{ justifyContent: 'center' }, style]}>
      <TextInput
        value={valor}
        onChangeText={onCambio}
        placeholder={placeholder}
        placeholderTextColor={c.texto3}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Buscar"
        style={{
          fontFamily: LETRA.normal,
          fontSize: 15,
          color: c.texto,
          backgroundColor: c.fondo,
          borderColor: c.borde2,
          borderWidth: 1,
          borderRadius: 12,
          paddingLeft: 40,
          paddingRight: valor ? 44 : 14,
          height: 46,
        }}
      />
      <View pointerEvents="none" style={{ position: 'absolute', left: 13 }}>
        <Icono nombre="buscar" tamano={17} color={c.texto3} />
      </View>
      {!!valor && (
        <Presionable
          onPress={() => onCambio('')}
          accessibilityLabel="Borrar búsqueda"
          style={{ position: 'absolute', right: 0, height: 46, width: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icono nombre="cerrar" tamano={16} color={c.texto3} />
        </Presionable>
      )}
    </View>
  )
}
