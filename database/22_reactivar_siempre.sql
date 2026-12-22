-- ============================================================
-- REACTIVAR CUALQUIER CONTACTO QUE NO ESTÉ ACTIVO
-- Correr después de 21_notas_y_avisos.sql.
-- (se puede ejecutar más de una vez sin duplicar nada)
-- ============================================================
-- Hasta ahora solo se podían tomar los vencidos (reclamar) y los archivados (reactivar). Con esto,
-- reactivar_lead también reabre los ganados y los perdidos: por ejemplo, alguien que se había
-- perdido y vuelve a escribir, o un alumno que vuelve por otra carrera.
-- El contacto queda activo, a nombre de quien lo reactiva y con el conteo de días en cero.
-- En los cerrados se borra el cierre (deja de contar como ganado o perdido hasta que se vuelva a
-- cerrar) y en el historial queda escrito cómo había terminado.
-- Los activos no se reactivan: si son de otra persona, siguen siendo suyos.

create or replace function reactivar_lead(p_lead_id uuid)
returns leads
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes leads;
  v_lead leads;
  v_cierre cierres;
  v_nombre text;
  v_anterior text;
  v_texto text;
begin
  if auth.uid() is null then
    raise exception 'Tenés que iniciar sesión' using errcode = '42501';
  end if;

  select * into v_antes from leads where id = p_lead_id for update;
  if not found or v_antes.tenant_id is distinct from current_tenant_id() then
    raise exception 'Lead no encontrado' using errcode = 'P0002';
  end if;

  if v_antes.estado = 'activo' then
    select nombre into v_anterior from profiles where id = v_antes.asesor_id;
    if v_antes.asesor_id = auth.uid() then
      raise exception 'Este contacto ya está activo a tu nombre.' using errcode = '23514';
    end if;
    raise exception 'Este contacto está activo a nombre de %: no se puede reactivar.', coalesce(v_anterior, 'otra persona')
      using errcode = '23514';
  end if;

  -- vencidos y archivados: igual que siempre
  if v_antes.estado in ('vencido', 'archivo') then
    return tomar_lead(p_lead_id, v_antes.estado);
  end if;

  -- ganados y perdidos: se reabre y el cierre queda escrito en el historial
  select * into v_cierre from cierres where lead_id = p_lead_id;
  delete from cierres where lead_id = p_lead_id;

  update leads
     set estado = 'activo',
         asesor_id = auth.uid(),
         ultimo_contacto = now(),
         vencido_at = null,
         archivado_at = null,
         recordatorio = null,
         updated_at = now()
   where id = p_lead_id
   returning * into v_lead;

  select nombre into v_nombre from profiles where id = auth.uid();
  select nombre into v_anterior from profiles where id = v_antes.asesor_id;

  v_texto := 'Reactivado por ' || coalesce(v_nombre, 'un usuario') || '. Estaba '
    || case when v_antes.estado = 'ganado' then 'ganado' else 'perdido' end
    || coalesce(case when v_antes.estado = 'ganado' then ': ' || nullif(v_cierre.producto, '')
                     else ': ' || nullif(v_cierre.motivo, '') end, '')
    || coalesce(' (cerrado el ' || to_char(v_cierre.created_at at time zone 'America/Argentina/Buenos_Aires', 'DD/MM/YYYY') || ')', '')
    || '. El conteo de días sin contacto vuelve a empezar.';
  if v_antes.asesor_id is distinct from auth.uid() then
    v_texto := v_texto || case
      when v_anterior is null then ' Estaba sin asesor asignado.'
      else ' Estaba asignado a ' || v_anterior || '.'
    end;
  end if;

  insert into lead_historial (lead_id, texto, autor_id)
  values (p_lead_id, v_texto, auth.uid());

  return v_lead;
end;
$$;

revoke execute on function reactivar_lead(uuid) from public, anon;
grant execute on function reactivar_lead(uuid) to authenticated;
