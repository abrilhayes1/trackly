const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Faltan las variables SUPABASE_URL o SUPABASE_ANON_KEY en el .env');
}

// cliente de Supabase con el token del usuario (la base aplica la RLS con su identidad)
function crearClienteConToken(token) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
}

module.exports = { crearClienteConToken };
