-- ============================================================
-- TUTORIALES DE LA WEB: qué recorridos guiados ya vio cada usuario
-- Correr después de 19_licencias.sql.
-- (se puede ejecutar más de una vez sin duplicar nada)
-- ============================================================

-- 1) Lista de tutoriales vistos (por ejemplo {inicio, agenda, estadisticas}). Vacía = no vio ninguno.
alter table profiles add column if not exists tutoriales_vistos text[] not null default '{}';

-- 2) Marcar un tutorial como visto. Solo toca el perfil de quien llama.
create or replace function marcar_tutorial_visto(p_clave text)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vistos text[];
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;
  if p_clave is null or p_clave !~ '^[a-z_]{1,40}$' then
    raise exception 'El tutorial no es válido' using errcode = '22023';
  end if;

  update profiles
  set tutoriales_vistos = case
    when p_clave = any(tutoriales_vistos) then tutoriales_vistos
    else array_append(tutoriales_vistos, p_clave)
  end
  where id = auth.uid()
  returning tutoriales_vistos into v_vistos;

  if not found then
    raise exception 'Perfil no encontrado' using errcode = 'P0002';
  end if;
  return v_vistos;
end;
$$;

-- 3) Volver a ver todos los tutoriales (desde Mi perfil).
create or replace function reiniciar_tutoriales()
returns text[]
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;
  update profiles set tutoriales_vistos = '{}' where id = auth.uid();
  return '{}'::text[];
end;
$$;

revoke execute on function marcar_tutorial_visto(text) from public, anon;
grant execute on function marcar_tutorial_visto(text) to authenticated;
revoke execute on function reiniciar_tutoriales() from public, anon;
grant execute on function reiniciar_tutoriales() to authenticated;
