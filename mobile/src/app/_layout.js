// Raíz de la app: letra Inter, tema claro u oscuro (sigue al celular), sesión y navegación.
// Sin sesión solo se puede ver el login; con sesión, las pestañas y la tarjeta de cada lead.
import { useEffect } from 'react'
import { useColorScheme, View, ActivityIndicator } from 'react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { CLARO, OSCURO, TemaContext, useTema } from '../lib/tema'
import { SesionProvider, useSesion } from '../lib/sesion'

SplashScreen.preventAutoHideAsync()

function Navegacion() {
  const { sesion } = useSesion()
  const { c: tema } = useTema()
  // espacio para la barra de navegación del celular (Android dibuja la app por debajo de ella)
  const abajo = useSafeAreaInsets().bottom
  const listo = sesion !== undefined

  useEffect(() => {
    if (listo) SplashScreen.hideAsync()
  }, [listo])

  if (!listo) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: tema.fondo2 }}>
        <ActivityIndicator color={tema.acento} />
      </View>
    )
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tema.fondo2, paddingBottom: abajo } }}>
      <Stack.Protected guard={!sesion}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!!sesion}>
        {/* las pestañas y la tarjeta del lead ya dejan ese espacio por su cuenta */}
        <Stack.Screen name="(tabs)" options={{ contentStyle: { backgroundColor: tema.fondo2 } }} />
        <Stack.Screen name="lead/[id]" options={{ contentStyle: { backgroundColor: tema.fondo2 } }} />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="archivo" />
        <Stack.Screen name="cerrados/[tipo]" />
        <Stack.Screen name="plantillas" />
        <Stack.Screen name="charlas" />
        <Stack.Screen name="charla/[id]" />
        <Stack.Screen name="panel" />
        <Stack.Screen name="panel/[id]" />
        <Stack.Screen name="configuracion" />
      </Stack.Protected>
    </Stack>
  )
}

// tema: el que eligió en Perfil, o el del celular
function ConTema({ children }) {
  const sistema = useColorScheme() === 'dark'
  const { preferencias } = useSesion()
  const oscuro = preferencias.tema === 'sistema' ? sistema : preferencias.tema === 'oscuro'
  return (
    <TemaContext.Provider value={{ c: oscuro ? OSCURO : CLARO, oscuro }}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      {children}
    </TemaContext.Provider>
  )
}

export default function Raiz() {
  const [letras] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })
  if (!letras) return null
  return (
    <SafeAreaProvider>
      <SesionProvider>
        <ConTema>
          <Navegacion />
        </ConTema>
      </SesionProvider>
    </SafeAreaProvider>
  )
}
