-- ============================================================
-- DEMO COMPLETA: un año de datos para el equipo de prueba (Instituto Horizonte)
-- Correr en el SQL Editor de Supabase DESPUÉS de seed_equipo_demo.sql (usa sus 4 usuarios).
--
-- Borra los contactos, cierres, charlas, recordatorios, reportes y plantillas del equipo de prueba
-- y los vuelve a generar con fechas relativas a hoy. No toca ningún otro equipo ni los usuarios.
-- Se puede volver a correr cuando se quiera: conviene correrlo el día antes de la presentación,
-- porque cada noche el vencimiento automático va pasando contactos a Vencidos y a Archivo.
--
-- Qué carga (500 contactos de los últimos 12 meses, siempre los mismos):
--   - Picos de inscripción en febrero-marzo y julio-agosto, y la feria educativa en marzo, agosto y septiembre.
--   - Cada asesor con su perfil:
--       Martín: el que más convierte y el que cierra más rápido; vende más la modalidad presencial.
--       Lucía:  la que más contacta (casi todos); vende sobre todo la modalidad virtual.
--       Diego:  entró en abril; al principio dejaba vencer muchos contactos y desde septiembre mejoró.
--       Carolina (líder): pocos contactos, casi todos referidos e inscripciones corporativas (importe alto).
--   - Cada origen con su calidad: Referido convierte mucho; TikTok (empezó a mediados de año) y la feria
--     traen volumen pero convierten poco; en Google Ads y Facebook se pierde más por precio, y en
--     TikTok y la feria porque no responden.
--   - Cada origen tiende a traer ciertas carreras (Google Ads: Sistemas; Instagram: Diseño; TikTok: Fotografía).
--   - Los importes suben a lo largo del año y bajan con el descuento.
--   - Los que fueron a una charla informativa se inscriben más.
--   - Hoy: nuevos sin contactar, por vencer, al día, con recordatorio, destacados y sin asignar;
--     vencidos de varios asesores y archivados.
--   - Charlas de cada mes con invitados y asistencia, dos próximas, recordatorios de la agenda,
--     reportes guardados (compartidos y privados) y plantillas de mensajes.
--   - Notas de compañeros en contactos ajenos; si ya se corrió 21_notas_y_avisos.sql, cada dueño
--     tiene sus avisos en la campanita.
-- ============================================================
do $$
declare
  v_tenant uuid;
  v_lider uuid;
  v_martin uuid;
  v_lucia uuid;
  v_diego uuid;

  v_nombres text[] := array[
    'Valentina', 'Tomás', 'Camila', 'Facundo', 'Agustina', 'Joaquín', 'Milagros', 'Nicolás', 'Rocío', 'Bruno',
    'Julieta', 'Lautaro', 'Paula', 'Santiago', 'Martina', 'Ignacio', 'Florencia', 'Mateo', 'Sofía', 'Emilia',
    'Gonzalo', 'Victoria', 'Franco', 'Antonella', 'Thiago', 'Lucas', 'Abril', 'Benjamín', 'Catalina', 'Dante',
    'Guadalupe', 'Bautista', 'Josefina', 'Lorenzo', 'Renata', 'Tobías', 'Olivia', 'Federico', 'Micaela', 'Ezequiel',
    'Daniela', 'Hernán', 'Carla', 'Matías', 'Luciana', 'Juan Cruz', 'Brenda', 'Maximiliano', 'Aldana', 'Ramiro',
    'Candela', 'Iván', 'Pilar', 'Leandro', 'Morena', 'Gastón', 'Jazmín', 'Emiliano', 'Belén', 'Alejo'];
  v_apellidos text[] := array[
    'Ruiz', 'Herrera', 'Ortiz', 'Sosa', 'Molina', 'Acosta', 'Vega', 'Paz', 'Castro', 'Medina',
    'Romero', 'Giménez', 'Navarro', 'Luna', 'Ríos', 'Benítez', 'Cabrera', 'Domínguez', 'Peralta', 'Godoy',
    'Aguirre', 'Silva', 'Rojas', 'Morales', 'Correa', 'Quiroga', 'Ojeda', 'Ponce', 'Villalba', 'Ferreyra',
    'Sánchez', 'Álvarez', 'Gutiérrez', 'Blanco', 'Ramírez', 'Arias', 'Torres', 'Moreno', 'Campos', 'Vargas',
    'Ledesma'];

  v_carreras text[] := array['Diseño Gráfico', 'Analista de Sistemas', 'Diseño de Interiores',
                             'Administración de Empresas', 'Marketing Digital', 'Fotografía'];
  -- importe de la inscripción de cada carrera hoy (hace un año era un 25% menos)
  v_precios numeric[] := array[420000, 480000, 400000, 380000, 360000, 340000];
  v_origenes text[] := array['Instagram', 'Google Ads', 'Web', 'Facebook', 'TikTok', 'Referido', 'Feria educativa'];

  v_consultas text[] := array[
    'Quiere saber los horarios del turno noche.', 'Pide el plan de estudios.', 'Pregunta por becas.',
    'Duda entre virtual y presencial.', 'Quiere saber cuándo empieza.', 'Pregunta si hay cuotas sin interés.',
    'Quiere conocer la sede.', 'Pregunta si el título es oficial.', 'Trabaja y necesita cursar a la noche.',
    'Viene de otra carrera y quiere saber qué materias le reconocen.', 'Pide el costo de la matrícula.',
    'Quiere hablar con alguien de la carrera.'];
  v_notas text[] := array[
    'Le mandé el plan de estudios por WhatsApp.', 'Hablamos por teléfono: pregunta por las cuotas.',
    'Le pasé las fechas de inicio.', 'Pidió que lo llame la semana que viene.', 'Vino a conocer la sede.',
    'Le mandé un correo con los aranceles.', 'Le expliqué la modalidad virtual.',
    'Lo está hablando con la familia.', 'Le conté de las becas y los descuentos.',
    'Le respondí las dudas sobre el título.', 'Quedamos en hablar después de la charla.',
    'Le reenvié la info, no había visto el mensaje.'];

  v_dias_vencimiento int := 14;
  v_dias_archivo int := 30;

  i int;
  k int;
  v_reciente boolean;
  v_d numeric;
  v_mes int;
  v_peso numeric;
  v_ingreso timestamptz;
  v_origen text;
  v_carrera int;
  v_asesor uuid;
  v_quien text;
  v_pc numeric;
  v_pw numeric;
  v_contactado boolean;
  v_resultado text;
  v_ultimo timestamptz;
  v_cierre timestamptz;
  v_vencido timestamptz;
  v_interes text;
  v_recordatorio timestamptz;
  v_destacado boolean;
  v_nombre text;
  v_email text;
  v_lead uuid;
  v_notas_n int;
  v_t timestamptz;
  v_modalidad text;
  v_descuento text;
  v_desc numeric;
  v_importe numeric;
  v_motivo text;
  v_r numeric;
  v_total int := 0;
  v_charla uuid;
  v_fecha timestamptz;
  v_dia date;
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_u uuid;
  v_l record;
begin
  select p.tenant_id, p.id into v_tenant, v_lider
    from profiles p join auth.users u on u.id = p.id
   where u.email = 'lider@demo.trackly';
  if v_tenant is null then
    raise exception 'Primero corré seed_equipo_demo.sql (no está el equipo de prueba)';
  end if;
  select id into v_martin from profiles p join auth.users u using (id) where u.email = 'martin@demo.trackly';
  select id into v_lucia from profiles p join auth.users u using (id) where u.email = 'lucia@demo.trackly';
  select id into v_diego from profiles p join auth.users u using (id) where u.email = 'diego@demo.trackly';
  if v_martin is null or v_lucia is null or v_diego is null then
    raise exception 'Faltan usuarios del equipo de prueba: volvé a correr seed_equipo_demo_borrar.sql y seed_equipo_demo.sql';
  end if;
  -- por si alguno quedó desactivado o cambiado de rol probando la app
  update profiles set activo = true where tenant_id = v_tenant and not activo;

  -- 1) Borrar lo que había (solo de este equipo)
  delete from charla_notificados where charla_id in (select id from charlas where tenant_id = v_tenant);
  delete from charlas where tenant_id = v_tenant;
  delete from recordatorios where tenant_id = v_tenant;
  delete from reportes where tenant_id = v_tenant;
  delete from plantillas where tenant_id = v_tenant;
  delete from cierres where tenant_id = v_tenant;
  delete from lead_historial where lead_id in (select id from leads where tenant_id = v_tenant);
  delete from leads where tenant_id = v_tenant;

  update tenant_config
     set categorias_origen = v_origenes,
         vencimiento_habilitado = true,
         dias_vencimiento_lead = v_dias_vencimiento,
         dias_archivo = v_dias_archivo,
         dias_alerta_previa = 3,
         eventos_habilitado = true
   where tenant_id = v_tenant;

  -- siempre los mismos datos
  perform setseed(0.2026);

  -- 2) Contactos: 440 de los últimos 12 meses y 60 de las últimas tres semanas y media
  for i in 1..500 loop
    v_reciente := i > 440;

    -- cuándo ingresó (con más volumen en las épocas de inscripción y un poco más este año)
    if v_reciente then
      v_d := 25 * power(random(), 1.2);
    else
      loop
        v_d := 26 + random() * 339;
        v_mes := extract(month from now() - make_interval(secs => v_d * 86400));
        v_peso := case v_mes when 2 then 1.7 when 3 then 1.9 when 7 then 1.5 when 8 then 1.4
                             when 1 then 0.5 when 12 then 0.7 else 1 end
                  * (0.75 + 0.5 * (1 - v_d / 365));
        exit when random() * 2.4 < v_peso;
      end loop;
    end if;
    v_ingreso := now() - make_interval(secs => v_d * 86400);
    -- de día (entre las 8 y las 23 de Argentina)
    v_ingreso := date_trunc('day', v_ingreso at time zone 'America/Argentina/Buenos_Aires')
                 + make_interval(hours => 8 + floor(random() * 15)::int, mins => floor(random() * 60)::int);
    v_ingreso := v_ingreso::timestamp at time zone 'America/Argentina/Buenos_Aires';
    if v_ingreso > now() then
      v_ingreso := now() - make_interval(mins => 20 + floor(random() * 300)::int);
    end if;
    v_mes := extract(month from v_ingreso at time zone 'America/Argentina/Buenos_Aires');

    -- origen
    v_r := random();
    if v_mes in (3, 8, 9) and random() < 0.35 then
      v_origen := 'Feria educativa';
    else
      v_origen := case when v_r < 0.24 then 'Instagram' when v_r < 0.43 then 'Google Ads' when v_r < 0.60 then 'Web'
                       when v_r < 0.70 then 'Facebook' when v_r < 0.84 then 'TikTok' when v_r < 0.94 then 'Referido'
                       else 'Feria educativa' end;
      -- TikTok empezó a usarse a mediados de año
      if v_origen = 'TikTok' and v_d > 190 then
        v_origen := 'Instagram';
      end if;
    end if;

    -- carrera que consulta (cada origen tiende a traer ciertas carreras)
    v_r := random();
    v_carrera := case v_origen
      when 'Google Ads' then case when v_r < 0.45 then 2 when v_r < 0.75 then 4 else 5 end
      when 'Instagram' then case when v_r < 0.40 then 1 when v_r < 0.65 then 3 when v_r < 0.85 then 6 else 5 end
      when 'TikTok' then case when v_r < 0.40 then 6 when v_r < 0.75 then 5 else 1 end
      else 1 + floor(v_r * 6)::int end;

    -- a quién se asignó
    v_r := random();
    if v_reciente and v_d < 5 and random() < 0.12 then
      v_quien := 'nadie';
    elsif v_origen = 'Referido' and random() < 0.28 then
      v_quien := 'lider';
    elsif v_d > 255 then
      v_quien := case when v_r < 0.5 then 'martin' else 'lucia' end;
    else
      v_quien := case when v_r < 0.34 then 'martin' when v_r < 0.68 then 'lucia' else 'diego' end;
    end if;
    v_asesor := case v_quien when 'lider' then v_lider when 'martin' then v_martin when 'lucia' then v_lucia
                             when 'diego' then v_diego end;

    -- ¿lo contactaron? ¿cómo terminó?
    v_pc := case v_quien when 'martin' then 0.90 when 'lucia' then 0.97 when 'lider' then 0.97
                         when 'diego' then case when v_d > 105 then 0.66 else 0.90 end else 0 end
            - case v_origen when 'TikTok' then 0.20 when 'Feria educativa' then 0.08 else 0 end;
    v_pw := case v_origen when 'Referido' then 0.60 when 'Web' then 0.36 when 'Instagram' then 0.30
                          when 'Google Ads' then 0.26 when 'Facebook' then 0.18 when 'Feria educativa' then 0.14
                          else 0.09 end
            * case v_quien when 'martin' then 1.35 when 'lider' then 1.4
                           when 'diego' then case when v_d > 105 then 0.6 else 0.95 end else 1 end;
    v_pw := least(v_pw, 0.85);
    v_contactado := v_asesor is not null and random() < v_pc;

    v_ultimo := null;
    v_cierre := null;
    v_recordatorio := null;
    v_destacado := false;

    if not v_reciente then
      if v_contactado then
        v_r := random();
        v_resultado := case when v_r < v_pw then 'ganado' when v_r < v_pw + (1 - v_pw) * 0.65 then 'perdido'
                            else 'sin_cierre' end;
      else
        v_resultado := 'sin_cierre';
      end if;
    else
      -- los recientes: la mayoría siguen en curso; algunos ya se cerraron
      if v_contactado and v_d > 4 and random() < 0.22 then
        v_resultado := case when random() < v_pw * 1.5 then 'ganado' else 'perdido' end;
      else
        v_resultado := 'en_curso';
        -- sin contactar solo los que todavía no vencieron
        if not v_contactado and v_asesor is not null and v_d > 12.5 then
          v_contactado := true;
        end if;
      end if;
    end if;

    -- fechas
    if v_resultado in ('ganado', 'perdido') then
      v_cierre := v_ingreso + make_interval(secs => 86400 * case v_quien
        when 'martin' then 1.5 + random() * 12 when 'lider' then 2 + random() * 10
        when 'lucia' then 3 + random() * 19 else 5 + random() * 26 end);
      if v_cierre > now() - interval '2 hours' then
        v_cierre := v_ingreso + (now() - v_ingreso) * (0.5 + random() * 0.4);
      end if;
      v_ultimo := v_cierre;
    elsif v_resultado = 'sin_cierre' then
      if v_contactado then
        v_ultimo := v_ingreso + make_interval(secs => 86400 * (0.2 + random() * 9));
      end if;
      v_vencido := coalesce(v_ultimo, v_ingreso) + make_interval(days => v_dias_vencimiento);
    else
      if v_contactado then
        v_ultimo := now() - make_interval(secs => 86400 * random() * least(v_d, 13.6));
        if v_ultimo < v_ingreso then
          v_ultimo := v_ingreso + (now() - v_ingreso) * random();
        end if;
      end if;
    end if;

    -- interés
    v_r := random();
    v_interes := case
      when v_resultado = 'ganado' then case when v_r < 0.62 then 'muy_interesado' else 'interesado' end
      when v_resultado = 'perdido' then case when v_r < 0.35 then 'no_interesado' when v_r < 0.6 then 'poco_interesado'
                                             when v_r < 0.8 then 'frio' else 'duda' end
      when v_ultimo is null then null
      when v_resultado = 'sin_cierre' then case when v_r < 0.35 then 'frio' when v_r < 0.6 then 'poco_interesado'
                                                when v_r < 0.85 then 'duda' else 'interesado' end
      else case when v_r < 0.22 then 'muy_interesado' when v_r < 0.52 then 'interesado' when v_r < 0.72 then 'duda'
                when v_r < 0.87 then 'poco_interesado' else 'frio' end
    end;

    if v_resultado = 'en_curso' and v_ultimo is not null then
      if random() < 0.48 then
        -- recordatorio entre 2 días atrás y 8 días adelante, en horario de trabajo
        v_recordatorio := date_trunc('hour', now() + make_interval(secs => 86400 * (random() * 10 - 2)));
        v_recordatorio := date_trunc('day', v_recordatorio at time zone 'America/Argentina/Buenos_Aires')
                          + make_interval(hours => 9 + floor(random() * 10)::int, mins => (floor(random() * 2) * 30)::int);
        v_recordatorio := v_recordatorio::timestamp at time zone 'America/Argentina/Buenos_Aires';
      end if;
      v_destacado := v_interes = 'muy_interesado' and random() < 0.55;
    end if;

    -- nombre, teléfono y email (nombres sin repetir)
    k := (i * 37) % (60 * 41);
    v_nombre := v_nombres[1 + k % 60] || ' ' || v_apellidos[1 + ((k / 60) + k) % 41];
    v_email := case when i % 6 <> 0 then
      lower(translate(replace(v_nombre, ' ', '.'), 'áéíóúÁÉÍÓÚñÑ', 'aeiouAEIOUnN')) || '@demo.trackly' end;

    insert into leads (tenant_id, asesor_id, nombre, telefono, email, origen, consulta, interes, estado,
                       fecha_ingreso, ultimo_contacto, recordatorio, destacado, created_at, updated_at)
    values (v_tenant, v_asesor, v_nombre,
            '11 ' || (5000 + i) || ' ' || lpad(((i * 7919) % 10000)::text, 4, '0'),
            v_email, v_origen,
            'Consulta por ' || v_carreras[v_carrera] || '. ' || v_consultas[1 + floor(random() * 12)::int],
            v_interes, 'activo', v_ingreso, v_ultimo, v_recordatorio, v_destacado, v_ingreso,
            coalesce(v_ultimo, v_ingreso))
    returning id into v_lead;
    v_total := v_total + 1;

    -- historial
    insert into lead_historial (lead_id, texto, autor_id, created_at)
    values (v_lead, case when v_origen = 'Feria educativa' then 'Dejó sus datos en la feria educativa.'
                         else 'Ingresó desde ' || v_origen || '.' end,
            v_asesor, v_ingreso);
    if v_ultimo is not null then
      v_notas_n := 1 + floor(random() * 3)::int;
      for k in 1..v_notas_n loop
        v_t := v_ingreso + (v_ultimo - v_ingreso) * (k::numeric / v_notas_n);
        insert into lead_historial (lead_id, texto, autor_id, created_at)
        values (v_lead, v_notas[1 + floor(random() * 12)::int], v_asesor, v_t - interval '1 minute');
      end loop;
    end if;

    -- cómo terminó
    if v_resultado = 'ganado' then
      v_r := random();
      v_modalidad := case v_quien
        when 'lucia' then case when v_r < 0.58 then 'Virtual' when v_r < 0.82 then 'Híbrida' else 'Presencial' end
        when 'martin' then case when v_r < 0.58 then 'Presencial' when v_r < 0.82 then 'Híbrida' else 'Virtual' end
        when 'lider' then case when v_r < 0.5 then 'Híbrida' else 'Presencial' end
        else case when v_r < 0.34 then 'Presencial' when v_r < 0.67 then 'Virtual' else 'Híbrida' end end;
      v_r := random();
      v_descuento := case
        when v_origen = 'Referido' and v_r < 0.55 then '30%'
        when v_origen = 'Feria educativa' and v_r < 0.6 then '20%'
        when v_r < 0.55 then 'Sin descuento' when v_r < 0.80 then '20%' when v_r < 0.93 then '30%' else '50%' end;
      v_desc := case v_descuento when '20%' then 0.2 when '30%' then 0.3 when '50%' then 0.5 else 0 end;
      v_importe := v_precios[v_carrera] * (1 - 0.25 * extract(epoch from now() - v_cierre) / (365 * 86400)) * (1 - v_desc);
      if v_quien = 'lider' then
        -- inscripciones corporativas: varias personas
        v_importe := v_importe * (2 + floor(random() * 4));
      end if;
      v_importe := round(v_importe / 1000) * 1000;
      insert into cierres (lead_id, tenant_id, tipo, datos, cerrado_por, created_at, updated_at)
      values (v_lead, v_tenant, 'ganado',
              jsonb_build_object('producto', v_carreras[v_carrera], 'modalidad', v_modalidad,
                                 'descuento', v_descuento, 'importe', v_importe),
              v_asesor, v_cierre, v_cierre);
      update leads set estado = 'ganado' where id = v_lead;
      insert into lead_historial (lead_id, texto, autor_id, created_at)
      values (v_lead, 'Cerrado como ganado: ' || v_carreras[v_carrera] || ' (' || lower(v_modalidad) || ').', v_asesor, v_cierre);
    elsif v_resultado = 'perdido' then
      v_r := random();
      v_motivo := case
        when v_origen in ('Google Ads', 'Facebook') then
          case when v_r < 0.45 then 'Precio' when v_r < 0.7 then 'Eligió otra opción' when v_r < 0.8 then 'Horarios'
               when v_r < 0.9 then 'No respondió' else 'Ya no le interesa' end
        when v_origen in ('TikTok', 'Feria educativa') then
          case when v_r < 0.4 then 'No respondió' when v_r < 0.65 then 'Ya no le interesa' when v_r < 0.85 then 'Precio'
               else 'Horarios' end
        else
          case when v_r < 0.3 then 'Eligió otra opción' when v_r < 0.6 then 'Precio' when v_r < 0.85 then 'Horarios'
               when v_r < 0.95 then 'No respondió' else 'Ya no le interesa' end end;
      insert into cierres (lead_id, tenant_id, tipo, motivo, cerrado_por, created_at, updated_at)
      values (v_lead, v_tenant, 'perdido', v_motivo, v_asesor, v_cierre, v_cierre);
      update leads set estado = 'perdido' where id = v_lead;
      insert into lead_historial (lead_id, texto, autor_id, created_at)
      values (v_lead, 'Cerrado como perdido. Motivo: ' || v_motivo || '.', v_asesor, v_cierre);
    elsif v_resultado = 'sin_cierre' then
      update leads set estado = 'vencido', vencido_at = v_vencido, updated_at = v_vencido where id = v_lead;
      insert into lead_historial (lead_id, texto, autor_id, created_at)
      values (v_lead, 'Venció por falta de contacto (plazo de ' || v_dias_vencimiento
                      || ' días). Quedó disponible para que cualquier asesor lo reclame.', null, v_vencido);
      if v_vencido + make_interval(days => v_dias_archivo) <= now() then
        update leads set estado = 'archivo', archivado_at = v_vencido + make_interval(days => v_dias_archivo),
                         updated_at = v_vencido + make_interval(days => v_dias_archivo)
         where id = v_lead;
        insert into lead_historial (lead_id, texto, autor_id, created_at)
        values (v_lead, 'Pasó a Archivo: estuvo ' || v_dias_archivo || ' días vencido sin que nadie lo reclamara.',
                null, v_vencido + make_interval(days => v_dias_archivo));
      end if;
    end if;
  end loop;

  -- 3) Charlas: dos por mes (menos enero), el segundo y el cuarto jueves a las 19, y los open house.
  --    Se invita a los que consultaron por esa carrera en las semanas anteriores; los que van se
  --    inscriben más.
  for i in 0..23 loop
    v_dia := (date_trunc('month', v_hoy) - make_interval(months => i / 2))::date;
    continue when extract(month from v_dia) = 1;
    -- segundo o cuarto jueves del mes
    v_dia := v_dia + ((4 - extract(isodow from v_dia)::int + 7) % 7) + 7 + 14 * (i % 2);
    v_fecha := (v_dia + time '19:00')::timestamp at time zone 'America/Argentina/Buenos_Aires';
    continue when v_fecha > now() or v_dia < v_hoy - 365;
    k := 1 + ((extract(month from v_dia)::int + 3 * (i % 2)) % 6);
    insert into charlas (tenant_id, nombre, carrera, fecha, meet_link, created_by, created_at)
    values (v_tenant, 'Charla de ' || v_carreras[k], v_carreras[k], v_fecha,
            case when i % 2 = 0 then 'https://meet.google.com/abc-defg-hij' end, v_lider, v_fecha - interval '20 days')
    returning id into v_charla;
    insert into charla_notificados (charla_id, lead_id, notificado_por, notificado_at, asistio)
    select v_charla, l.id, l.asesor_id, greatest(l.fecha_ingreso, v_fecha - interval '5 days') + interval '1 hour',
           random() < case l.estado when 'ganado' then 0.72 when 'perdido' then 0.3 else 0.18 end
      from leads l
     where l.tenant_id = v_tenant and l.asesor_id is not null and l.ultimo_contacto is not null
       and l.consulta like 'Consulta por ' || v_carreras[k] || '%'
       and l.fecha_ingreso between v_fecha - interval '40 days' and v_fecha - interval '1 day'
       and random() < 0.85;
  end loop;

  -- open house en marzo y agosto (para todas las carreras)
  for v_dia in
    select d from (values (make_date(extract(year from v_hoy)::int, 3, 21)), (make_date(extract(year from v_hoy)::int, 8, 22)),
                          (make_date(extract(year from v_hoy)::int - 1, 8, 22))) t(d)
     where d < v_hoy and d > v_hoy - 365
  loop
    v_fecha := (v_dia + time '11:00')::timestamp at time zone 'America/Argentina/Buenos_Aires';
    insert into charlas (tenant_id, nombre, carrera, fecha, meet_link, created_by, created_at)
    values (v_tenant, 'Open house', null, v_fecha, null, v_lider, v_fecha - interval '25 days')
    returning id into v_charla;
    insert into charla_notificados (charla_id, lead_id, notificado_por, notificado_at, asistio)
    select v_charla, l.id, l.asesor_id, greatest(l.fecha_ingreso, v_fecha - interval '7 days') + interval '1 hour',
           random() < case l.estado when 'ganado' then 0.65 when 'perdido' then 0.25 else 0.15 end
      from leads l
     where l.tenant_id = v_tenant and l.asesor_id is not null and l.ultimo_contacto is not null
       and l.fecha_ingreso between v_fecha - interval '20 days' and v_fecha - interval '1 day'
       and random() < 0.5
       and not exists (select 1 from charla_notificados n where n.lead_id = l.id
                         and n.charla_id in (select id from charlas where tenant_id = v_tenant and fecha > v_fecha - interval '20 days'));
  end loop;

  -- próximas: en unos días y en dos semanas y media (sin caer en fin de semana ni en las fiestas),
  -- con los contactos en curso invitados
  for v_l in select * from (values (2, 2, 'https://meet.google.com/xyz-abcd-efg'), (17, 5, null)) t(dias, carrera, link) loop
    v_dia := v_hoy + v_l.dias;
    while extract(isodow from v_dia) > 5 or to_char(v_dia, 'MM-DD') in ('12-24', '12-25', '12-31', '01-01') loop
      v_dia := v_dia + 1;
    end loop;
    v_fecha := (v_dia + time '19:00')::timestamp at time zone 'America/Argentina/Buenos_Aires';
    insert into charlas (tenant_id, nombre, carrera, fecha, meet_link, created_by, created_at)
    values (v_tenant, 'Charla de ' || v_carreras[v_l.carrera], v_carreras[v_l.carrera], v_fecha, v_l.link, v_lider,
            now() - interval '6 days')
    returning id into v_charla;
    insert into charla_notificados (charla_id, lead_id, notificado_por, notificado_at, asistio)
    select v_charla, l.id, l.asesor_id, greatest(l.ultimo_contacto, now() - interval '5 days'), null
      from leads l
     where l.tenant_id = v_tenant and l.estado = 'activo' and l.asesor_id is not null and l.ultimo_contacto is not null
       and l.consulta like 'Consulta por ' || v_carreras[v_l.carrera] || '%'
       and random() < 0.7;
  end loop;

  -- 4) Agenda: recordatorios sueltos de cada uno (algunos atados a un contacto)
  for v_u in select unnest(array[v_lider, v_martin, v_lucia, v_diego]) loop
    for i in 1..6 loop
      v_dia := v_hoy + (floor(random() * 10)::int - 3);
      select id, nombre into v_l from leads
       where tenant_id = v_tenant and asesor_id = v_u and estado = 'activo' and ultimo_contacto is not null
       order by random() limit 1;
      if random() < 0.6 and v_l.id is not null then
        insert into recordatorios (tenant_id, asesor_id, lead_id, fecha, hora, contacto, nota, hecho)
        values (v_tenant, v_u, v_l.id, v_dia, make_time(9 + floor(random() * 9)::int, (floor(random() * 2) * 30)::int, 0),
                v_l.nombre,
                (array['Mandarle la info de becas', 'Confirmar si viene a la charla', 'Llamar para cerrar la inscripción',
                       'Pasarle las fechas de inicio', 'Preguntar si lo habló con la familia'])[1 + floor(random() * 5)::int],
                v_dia < v_hoy and random() < 0.7);
      else
        insert into recordatorios (tenant_id, asesor_id, fecha, hora, contacto, nota, hecho)
        values (v_tenant, v_u, v_dia, make_time(9 + floor(random() * 9)::int, (floor(random() * 2) * 30)::int, 0),
                (array['Reunión de equipo', 'Llamar a la feria educativa', 'Mandar fotos de la sede',
                       'Revisar los vencidos', 'Preparar la charla del jueves'])[1 + floor(random() * 5)::int],
                null, v_dia < v_hoy and random() < 0.7);
      end if;
    end loop;
  end loop;

  -- 5) Notas de otros en contactos ajenos de los últimos días (con 21_notas_y_avisos.sql, al dueño le
  --    llega el aviso)
  for v_l in
    select * from (values
      (v_lider, v_martin, 'Lo vi muy decidido en la charla, cerralo esta semana.', 3),
      (v_lucia, v_martin, 'Me llamó a mí por la beca: le dije que lo contactás vos.', 20),
      (v_lider, v_diego, 'Acordate de pasarle el descuento de la feria.', 30),
      (v_martin, v_diego, 'Su hermano se inscribió conmigo el año pasado, puede servir de referencia.', 52),
      (v_diego, v_lucia, 'Escribió de nuevo por Instagram preguntando por la modalidad virtual.', 6)
    ) t(autor, dueno, texto, horas)
  loop
    insert into lead_historial (lead_id, texto, autor_id, created_at)
    select id, v_l.texto, v_l.autor, now() - make_interval(hours => v_l.horas)
      from leads
     where tenant_id = v_tenant and asesor_id = v_l.dueno and estado = 'activo' and ultimo_contacto is not null
     order by ultimo_contacto desc
     offset (v_l.horas % 3) limit 1;
  end loop;
  if to_regclass('public.notificaciones') is not null then
    execute 'update notificaciones set leida = true, created_at = h.created_at
               from lead_historial h
              where h.lead_id = notificaciones.lead_id and h.texto = notificaciones.texto
                and notificaciones.tenant_id = $1 and h.created_at < now() - interval ''1 day''' using v_tenant;
    execute 'update notificaciones set created_at = h.created_at
               from lead_historial h
              where h.lead_id = notificaciones.lead_id and h.texto = notificaciones.texto
                and notificaciones.tenant_id = $1' using v_tenant;
  end if;

  -- 6) Reportes guardados: los compartidos de la líder y algunos privados
  insert into reportes (tenant_id, nombre, definicion, creado_por, compartido) values
    (v_tenant, 'Conversión por origen',
     '{"medida": "tasa_conversion", "campoMedida": null, "agrupar": "origen", "campoAgrupar": null, "vista": "barras",
       "filtros": {"dias": 365, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, true),
    (v_tenant, 'Facturación por carrera',
     '{"medida": "suma_campo", "campoMedida": "importe", "agrupar": "campo_cierre", "campoAgrupar": "producto", "vista": "barras",
       "filtros": {"dias": 365, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, true),
    (v_tenant, 'Contactos por mes',
     '{"medida": "cantidad", "campoMedida": null, "agrupar": "mes", "campoAgrupar": null, "vista": "columnas",
       "filtros": {"dias": 365, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, true),
    (v_tenant, '¿Por qué los perdemos?',
     '{"medida": "perdidos", "campoMedida": null, "agrupar": "motivo_perdida", "campoAgrupar": null, "vista": "barras",
       "filtros": {"dias": 365, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, true),
    (v_tenant, 'Tasa de contacto por asesor',
     '{"medida": "tasa_contacto", "campoMedida": null, "agrupar": "asesor", "campoAgrupar": null, "vista": "columnas",
       "filtros": {"dias": 90, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, true),
    (v_tenant, 'Importe promedio por modalidad',
     '{"medida": "promedio_campo", "campoMedida": "importe", "agrupar": "campo_cierre", "campoAgrupar": "modalidad", "vista": "tabla",
       "filtros": {"dias": 0, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lider, false),
    (v_tenant, 'Evolución de Diego (ganados por mes)',
     ('{"medida": "ganados", "campoMedida": null, "agrupar": "mes", "campoAgrupar": null, "vista": "columnas",
       "filtros": {"dias": 365, "estados": [], "asesorId": "' || v_diego || '", "origen": "", "interes": "", "destacados": false}}')::jsonb,
     v_lider, false),
    (v_tenant, 'Mis contactos por interés',
     '{"medida": "cantidad", "campoMedida": null, "agrupar": "interes", "campoAgrupar": null, "vista": "barras",
       "filtros": {"dias": 30, "estados": ["activo"], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_martin, false),
    (v_tenant, 'Mi conversión por origen',
     '{"medida": "tasa_conversion", "campoMedida": null, "agrupar": "origen", "campoAgrupar": null, "vista": "tabla",
       "filtros": {"dias": 365, "estados": [], "asesorId": "", "origen": "", "interes": "", "destacados": false}}', v_lucia, false);

  -- 7) Plantillas de mensajes
  insert into plantillas (tenant_id, creado_por, compartida, nombre, canal, asunto, texto) values
    (v_tenant, v_lider, true, 'Primer contacto', 'ambos', 'Tu consulta en {equipo}',
     'Hola {nombre}, soy {mi_nombre} de {equipo}. Te escribo por tu consulta. ¿Te puedo llamar hoy?'),
    (v_tenant, v_lider, true, 'Invitación a charla', 'whatsapp', null,
     'Hola {nombre}! Este jueves tenemos una charla informativa a las 19. ¿Te reservo un lugar?'),
    (v_tenant, v_lider, true, 'Becas y descuentos', 'email', 'Becas y descuentos en {equipo}',
     'Hola {nombre}, te cuento que este mes tenemos descuentos de hasta el 30% en la matrícula. Si querés, te llamo y lo vemos.'),
    (v_tenant, v_martin, false, 'Seguimiento', 'whatsapp', null,
     'Hola {nombre}, ¿pudiste ver la info que te mandé? Cualquier duda, avisame.'),
    (v_tenant, v_lucia, false, 'Modalidad virtual', 'whatsapp', null,
     'Hola {nombre}! La modalidad virtual tiene clases en vivo y quedan grabadas. ¿Querés que te pase el plan?');

  raise notice 'Listo: % contactos en el equipo de prueba', v_total;
end $$;

-- Resumen de lo que quedó (para ver que todo esté bien)
select p.nombre as asesor,
       count(*) as contactos,
       count(*) filter (where l.estado = 'activo') as activos,
       count(*) filter (where l.estado = 'vencido') as vencidos,
       count(*) filter (where l.estado = 'archivo') as archivados,
       count(*) filter (where l.estado = 'ganado') as ganados,
       count(*) filter (where l.estado = 'perdido') as perdidos
  from leads l
  join tenants t on t.id = l.tenant_id and t.nombre = 'Instituto Horizonte (demo)'
  left join profiles p on p.id = l.asesor_id
 group by p.nombre
 order by contactos desc;
