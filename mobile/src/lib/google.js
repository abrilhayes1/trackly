// Ingreso con Google (RF41). Supabase arma el enlace de Google; en el celular se abre en el navegador
// del sistema y Google vuelve a la app (trackly://auth, o exp://…/--/auth en Expo Go) con la sesión
// en la dirección. En la versión web de la app (y en el prototipo) el ingreso sigue en la misma página.
// En Supabase, Authentication → URL Configuration → Redirect URLs tiene que incluir trackly://** y
// exp://** (ver mobile/README.md).
import { Platform } from 'react-native'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from './supabase'

// cierra la ventana del navegador cuando Google vuelve (en la versión web)
WebBrowser.maybeCompleteAuthSession()

export const DIRECCION_VUELTA = Linking.createURL('auth')

function traducir(error) {
  const mensaje = String(error?.message || error || '')
  if (/provider is not enabled|unsupported provider/i.test(mensaje)) return 'El ingreso con Google no está activado en Supabase.'
  if (/redirect/i.test(mensaje)) return 'Falta autorizar la vuelta a la app en Supabase (Redirect URLs).'
  return mensaje || 'No se pudo ingresar con Google. Probá de nuevo.'
}

// toma la sesión que vuelve de Google en la dirección: con el flujo de Supabase de la app llega en el
// fragmento (#access_token=…&refresh_token=…); si llegara un código (?code=…), se cambia por la sesión
export async function completarDesde(url) {
  const [antes, fragmento = ''] = String(url).split('#')
  const consulta = antes.includes('?') ? antes.slice(antes.indexOf('?') + 1) : ''
  const datos = new URLSearchParams(`${consulta}&${fragmento}`)

  if (datos.get('error_description') || datos.get('error')) {
    return { error: traducir(datos.get('error_description') || datos.get('error')) }
  }
  if (datos.get('access_token') && datos.get('refresh_token')) {
    const { error } = await supabase.auth.setSession({
      access_token: datos.get('access_token'),
      refresh_token: datos.get('refresh_token'),
    })
    return { error: error ? traducir(error) : null }
  }
  if (datos.get('code')) {
    const { error } = await supabase.auth.exchangeCodeForSession(datos.get('code'))
    return { error: error ? traducir(error) : null }
  }
  return { error: null, sinDatos: true }
}

// devuelve { error } si algo salió mal; { cancelado } si la persona cerró el navegador
export async function ingresarConGoogle() {
  const web = Platform.OS === 'web'
  const vuelta = web ? window.location.href.split('#')[0].split('?')[0] : DIRECCION_VUELTA

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: vuelta, skipBrowserRedirect: !web },
  })
  if (error) return { error: traducir(error) }
  // en la web la página ya se va a Google; en el prototipo ya entró sin pasar por Google
  if (web || !data?.url) return {}

  const resultado = await WebBrowser.openAuthSessionAsync(data.url, DIRECCION_VUELTA)
  if (resultado.type !== 'success') return { cancelado: true }
  return completarDesde(resultado.url)
}
