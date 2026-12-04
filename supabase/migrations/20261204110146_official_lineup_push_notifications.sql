-- Add an opt-in push topic and queue one official-lineup alert per fixture.
alter table public.club_push_subscriptions
  drop constraint if exists club_push_subscriptions_topics_check;
alter table public.club_push_subscriptions
  add constraint club_push_subscriptions_topics_check
  check (cardinality(topics) > 0 and topics <@ array['calendar','result','photos','lineup']::text[]);

create table if not exists public.club_push_lineup_sent (
  match_id text primary key check (match_id ~ '^[AR][0-9]{2}$'),
  created_at timestamptz not null default now()
);
alter table public.club_push_lineup_sent enable row level security;
revoke all on public.club_push_lineup_sent from public, anon, authenticated;

create or replace function public.club_push_content_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  match record;
  teams text;
  match_url text;
  match_day text;
  played boolean;
  previously_played boolean;
  current_lineup jsonb;
  previous_lineup jsonb;
  sent_match text;
begin
  -- An ordinary publication updates the existing snapshot. The initial import is silent.
  if new.payload is not distinct from old.payload then return new; end if;

  for match in
    with current_matches as (
      select value as item from jsonb_array_elements(
        case when jsonb_typeof(new.payload->'calendario') = 'array' then new.payload->'calendario' else '[]'::jsonb end
      )
    ), previous_matches as (
      select value as item from jsonb_array_elements(
        case when jsonb_typeof(old.payload->'calendario') = 'array' then old.payload->'calendario' else '[]'::jsonb end
      )
    )
    select c.item->>'id' as id, c.item as current, p.item as previous
    from current_matches c left join previous_matches p on p.item->>'id' = c.item->>'id'
    where c.item->>'id' ~ '^[AR][0-9]{2}$'
  loop
    teams := concat_ws(' – ', match.current->>'casa', match.current->>'ospite');
    match_url := 'index.html#partita-' || match.id;
    match_day := coalesce(match.current->>'data', '');
    played := coalesce(
      jsonb_typeof(match.current->'golCasa') = 'number' and
      jsonb_typeof(match.current->'golOspite') = 'number' and
      match.current->>'golCasa' ~ '^[0-9]+$' and match.current->>'golOspite' ~ '^[0-9]+$', false
    );
    previously_played := coalesce(
      jsonb_typeof(match.previous->'golCasa') = 'number' and
      jsonb_typeof(match.previous->'golOspite') = 'number' and
      match.previous->>'golCasa' ~ '^[0-9]+$' and match.previous->>'golOspite' ~ '^[0-9]+$', false
    );

    current_lineup := coalesce(new.payload->'dettagliPartite'->match.id, '{}'::jsonb);
    previous_lineup := coalesce(old.payload->'dettagliPartite'->match.id, '{}'::jsonb);
    if current_lineup->>'formazioneUfficiale' = 'true'
      and previous_lineup->>'formazioneUfficiale' is distinct from 'true'
      and not played
      and match_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and match_day >= to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD')
      and jsonb_array_length(case when jsonb_typeof(current_lineup->'titolari') = 'array'
        then current_lineup->'titolari' else '[]'::jsonb end) = 11
    then
      sent_match := null;
      insert into public.club_push_lineup_sent(match_id) values (match.id)
      on conflict (match_id) do nothing returning match_id into sent_match;
      if sent_match is not null then
        perform public.club_push_enqueue('lineup', match.id, 'Formazione ufficiale disponibile',
          teams || ' · Scopri gli undici titolari del Montanino', match_url);
      end if;
    end if;

    if played then
      delete from public.club_push_jobs where topic = 'calendar' and match_id = match.id;
      if not previously_played or
        (match.current->>'golCasa', match.current->>'golOspite')
          is distinct from (match.previous->>'golCasa', match.previous->>'golOspite')
      then
        perform public.club_push_enqueue('result', match.id,
          case when previously_played then 'Risultato aggiornato' else 'Risultato pubblicato' end,
          format('%s %s–%s %s', match.current->>'casa', match.current->>'golCasa',
            match.current->>'golOspite', match.current->>'ospite'), match_url);
      end if;
    else
      if previously_played then
        delete from public.club_push_jobs where topic = 'result' and match_id = match.id;
      elsif match.previous is not null and
        (match_day = '' or match_day >= to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD') or
          coalesce(match.previous->>'data', '') >= to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD')) and
        (match_day, coalesce(match.current->>'ora', ''), coalesce(match.current->>'campo', ''))
          is distinct from
        (coalesce(match.previous->>'data', ''), coalesce(match.previous->>'ora', ''), coalesce(match.previous->>'campo', ''))
      then
        perform public.club_push_enqueue('calendar', match.id, 'Cambio di calendario',
          concat_ws(' · ', teams,
            case when match_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
              then substring(match_day, 9, 2) || '/' || substring(match_day, 6, 2)
              else 'Data da confermare' end,
            nullif(match.current->>'ora', ''), nullif(match.current->>'campo', '')),
          match_url);
      end if;
    end if;

    if exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(new.payload->'fotoPartite') = 'array' then new.payload->'fotoPartite' else '[]'::jsonb end
      ) as photo
      where photo->>'partita' = match.id and nullif(photo->>'file', '') is not null
      and not exists (
        select 1
        from jsonb_array_elements(
          case when jsonb_typeof(old.payload->'fotoPartite') = 'array' then old.payload->'fotoPartite' else '[]'::jsonb end
        ) as previous_photo
        where previous_photo->>'partita' = match.id and lower(previous_photo->>'file') = lower(photo->>'file')
      )
    ) then
      perform public.club_push_enqueue('photos', match.id, 'Nuove foto della partita',
        teams || ' · Apri la galleria', 'galleria.html?partita=' || match.id);
    end if;
  end loop;

  return new;
end;
$$;

