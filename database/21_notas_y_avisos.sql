-- ============================================================
-- NOTAS EN CONTACTOS DE OTROS Y AVISOS
-- Correr después de 20_tutoriales.sql.
-- (se puede ejecutar más de una vez sin duplicar nada)
-- ============================================================
-- Cualquiera del equipo puede dejar una nota en el historial de cualquier contacto del equipo
-- (antes solo podía el dueño o el líder). Modificar el contacto sigue igual: solo el dueño, el líder
-- o, si está vencido, quien lo reclame.
-- Cuando alguien escribe en el historial de un contacto que no es suyo (una nota, un cambio del
-- líder, un cierre), al dueño le llega un aviso. También cuando el líder le asigna un contacto o se
-- lo pasa de otra persona, y cuando importa una planilla a su nombre (un solo aviso por importación).

-- 1) Notas: alcanza con que el contacto sea del equipo y que la nota vaya a nombre de quien la escribe
drop policy if exists agrega_historial_si_puede_editar_el_lead on lead_historial;
drop policy if exists equipo_agrega_notas_a_leads_del_tenant on lead_historial;
create policy equipo_agrega_notas_a_leads_del_tenant
on lead_historial for insert
with check (
  autor_id = (select auth.uid())
  and exists (
    select 1 from leads
     where leads.id = lead_historial.lead_id
       and leads.tenant_id = (select current_tenant_id())
  )
);

-- 2) Avisos
create table if not exists notificaciones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  destinatario_id uuid not null references profiles(id) on delete cascade,
  autor_id uuid references profiles(id) on delete set null,
  lead_id uuid references leads(id) on delete cascade,
  texto text not null,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);

-- tipo: nota (alguien escribió en un contacto tuyo), asignado (te dieron un contacto) o importados
-- (te asignaron varios desde una planilla; cantidad dice cuántos)
alter table notificaciones add column if not exists tipo text not null default 'nota';
alter table notificaciones add column if not exists cantidad integer not null default 1;
alter table notificaciones drop constraint if exists notificaciones_tipo_check;
alter table notificaciones add constraint notificaciones_tipo_check check (tipo in ('nota', 'asignado', 'importados'));

create index if not exists notificaciones_destinatario_idx on notificaciones (destinatario_id, created_at desc);

-- cada uno ve y marca como leídos solo sus avisos; los crea la base (paso 3), no los usuarios
alter table notificaciones enable row level security;
revoke all on notificaciones from anon, authenticated;
grant select on notificaciones to authenticated;
grant update (leida) on notificaciones to authenticated;

drop policy if exists ver_avisos_propios on notificaciones;
create policy ver_avisos_propios
on notificaciones for select
using (destinatario_id = (select auth.uid()));

drop policy if exists marcar_avisos_propios on notificaciones;
create policy marcar_avisos_propios
on notificaciones for update
using (destinatario_id = (select auth.uid()))
with check (destinatario_id = (select auth.uid()));

-- 3) El aviso se crea solo cuando alguien escribe en el historial de un contacto ajeno. Las líneas
--    que dejan reasignar_lead e importar_leads se reconocen por cómo empiezan.
create or replace function avisar_al_dueno()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lead leads;
  v_tipo text;
begin
  if new.autor_id is null then
    return new;
  end if;
  select * into v_lead from leads where id = new.lead_id;
  if v_lead.asesor_id is null or v_lead.asesor_id = new.autor_id then
    return new;
  end if;

  v_tipo := case
    when new.texto like 'Asignado a %' or new.texto like 'Reasignado de %' then 'asignado'
    when new.texto like 'Importado desde una planilla%' then 'importados'
    else 'nota'
  end;

  if v_tipo = 'importados' then
    -- una importación (que llega en tandas) suma en el mismo aviso mientras no se lea
    update notificaciones
       set cantidad = cantidad + 1, created_at = now()
     where destinatario_id = v_lead.asesor_id and autor_id = new.autor_id and tipo = 'importados'
       and not leida and created_at > now() - interval '30 minutes';
    if found then
      return new;
    end if;
  end if;

  insert into notificaciones (tenant_id, destinatario_id, autor_id, lead_id, tipo, texto)
  values (
    v_lead.tenant_id, v_lead.asesor_id, new.autor_id,
    case when v_tipo = 'importados' then null else new.lead_id end,
    v_tipo,
    left(case
      when v_tipo = 'asignado' then coalesce(nullif(btrim(v_lead.consulta), ''), new.texto)
      when v_tipo = 'importados' then 'Desde una planilla. Los vas a ver en Mis leads.'
      else new.texto
    end, 300)
  );
  return new;
end;
$$;

revoke execute on function avisar_al_dueno() from public, anon, authenticated;

drop trigger if exists lead_historial_avisar on lead_historial;
create trigger lead_historial_avisar
after insert on lead_historial
for each row execute function avisar_al_dueno();
