-- 109: what kind of place a place is, and what it lies within.
--
-- The extraction names cities, spots inside them (the Darshani Deori in the Harmandar complex),
-- regions (Majha, Malwa), rivers, and realms that are not on earth (Gurpuri, Surpuri). The map
-- needs to treat these differently: a point for a town or a site, an area label for a region,
-- nothing for a river (until rivers are drawn as lines) or a realm.
--
-- * kg_places.kind: settlement | site | region | river | realm | generic (a word, not a place name).
-- * kg_places.within: the place a site lies inside or beside (Darshani Deori within Harmandar,
--   Harmandar within Amritsar).
-- * kg_set_place_coords: also takes kind and within, and rows with no coordinates (rivers, realms);
--   fills only what is empty, so a curator's values always win.
-- * kg_people_graph: places carry kind and within.

alter table kg_places add column if not exists kind text
  check (kind in ('settlement', 'site', 'region', 'river', 'realm', 'generic'));
alter table kg_places add column if not exists within bigint references kg_concepts (id) on delete set null;
alter table kg_places drop constraint if exists kg_places_within_check;
alter table kg_places add constraint kg_places_within_check check (within is distinct from concept_id);

create or replace function kg_set_place_coords(p_places jsonb) returns int
language plpgsql
set search_path = public
as $$
declare
  p jsonb;
  cid bigint;
  wid bigint;
  n int := 0;
  k int;
begin
  for p in select * from jsonb_array_elements(p_places) loop
    select id into cid from kg_concepts where slug = p ->> 'slug' and type = 'place';
    if cid is null then
      select r.into_id into cid from kg_concept_redirects r where r.from_slug = p ->> 'slug';
    end if;
    continue when cid is null;
    wid := null;
    if p ? 'within' then
      select id into wid from kg_concepts where slug = p ->> 'within' and type = 'place';
    end if;
    insert into kg_places (concept_id, lat, lng, modern_name, precision, notes, kind, within, provenance)
    values (cid, (p ->> 'lat')::float8, (p ->> 'lng')::float8, p ->> 'modern',
            case when p ? 'lat' then coalesce(p ->> 'precision', 'settlement') end,
            p ->> 'notes', p ->> 'kind', wid, 'ai_draft')
    on conflict (concept_id) do update
      set lat        = coalesce(kg_places.lat, excluded.lat),
          lng        = case when kg_places.lat is null then excluded.lng else kg_places.lng end,
          precision  = case when kg_places.lat is null then excluded.precision else kg_places.precision end,
          modern_name = coalesce(kg_places.modern_name, excluded.modern_name),
          notes      = coalesce(kg_places.notes, excluded.notes),
          kind       = coalesce(kg_places.kind, excluded.kind),
          within     = coalesce(kg_places.within, excluded.within)
      where (kg_places.lat is null and excluded.lat is not null)
         or (kg_places.kind is null and excluded.kind is not null)
         or (kg_places.within is null and excluded.within is not null);
    get diagnostics k = row_count;
    n := n + k;
  end loop;
  return n;
end;
$$;

create or replace function kg_people_graph() returns jsonb
language sql stable
set search_path = public
as $$
  with win as (select * from kg_in_window(-1e9, 1e9, true) where kind = 'event')
  select jsonb_build_object(
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', c.id, 'slug', c.slug, 'label', c.label, 'review_status', c.review_status,
               'translit', coalesce(
                             (select l.label from kg_concept_labels l where l.concept_id = c.id and l.kind = 'transliteration'
                               order by l.label limit 1),
                             (select l.label from kg_concept_labels l where l.concept_id = c.id and l.variety = 'english'
                               order by l.label limit 1)),
               'birth_earliest', ls.birth_earliest, 'birth_latest', ls.birth_latest,
               'death_earliest', ls.death_earliest, 'death_latest', ls.death_latest,
               'birth_label', kg_person_life_label(c.id, 'birth'), 'death_label', kg_person_life_label(c.id, 'death'))
             order by c.slug), '[]')
        from kg_concepts c left join kg_person_lifespans ls on ls.person_id = c.id
       where c.type = 'person' and c.review_status <> 'rejected'),
    'unions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', u.id, 'key', u.key, 'is_placeholder', u.is_placeholder,
               'members', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'order', x.o, 'sources', x.n)
                                                     order by x.o nulls last, p.slug), '[]')
                             from (select person_id, min(union_order) as o, count(*)::int as n from kg_union_members
                                    where union_id = u.id and review_status <> 'rejected' group by person_id) x
                             join kg_concepts p on p.id = x.person_id),
               'children', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'birth_order', x.o, 'sources', x.n)
                                                      order by x.o nulls last, p.slug), '[]')
                              from (select child_id, min(birth_order) as o, count(*)::int as n from kg_union_children
                                     where union_id = u.id and review_status <> 'rejected' group by child_id) x
                              join kg_concepts p on p.id = x.child_id),
               'earliest', (select min(d.earliest) from kg_dates d where d.union_id = u.id and d.review_status <> 'rejected'),
               'latest', (select max(d.latest) from kg_dates d where d.union_id = u.id and d.review_status <> 'rejected'))
             order by u.id), '[]')
        from kg_unions u where u.merged_into is null),
    'places', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'slug', c.slug, 'label', c.label, 'lat', p.lat, 'lng', p.lng, 'precision', p.precision,
               'modern_name', p.modern_name, 'review_status', p.review_status,
               'kind', p.kind, 'within', (select w.slug from kg_concepts w where w.id = p.within),
               'translit', (select l.label from kg_concept_labels l where l.concept_id = c.id and l.kind = 'transliteration'
                             order by l.label limit 1),
               'former', (select coalesce(jsonb_agg(l.label order by l.label), '[]') from kg_concept_labels l
                           where l.concept_id = c.id and l.kind = 'former'))
             order by c.slug), '[]')
        from kg_concepts c left join kg_places p on p.concept_id = c.id
       where c.type = 'place' and c.review_status <> 'rejected'),
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'slug', c.slug, 'label', c.label, 'event_type', e.event_type, 'review_status', e.review_status,
               'earliest', w.lo, 'latest', w.hi, 'solid_from', w.sf, 'solid_to', w.st,
               'sources', coalesce(w.n, 0), 'disputed', coalesce(w.disputed, false), 'date_label', w.label,
               'place', (select pl.slug from kg_event_places ep join kg_concepts pl on pl.id = ep.place_id
                          where ep.event_id = c.id and ep.review_status <> 'rejected' order by ep.id limit 1),
               'participants', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'role', x.role)
                                                          order by x.role, p.slug), '[]')
                                  from (select distinct person_id, role from kg_event_participants
                                         where event_id = c.id and review_status <> 'rejected') x
                                  join kg_concepts p on p.id = x.person_id))
             order by w.lo nulls last, c.slug), '[]')
        from kg_events e join kg_concepts c on c.id = e.concept_id
        left join (select id, earliest as lo, latest as hi, solid_from as sf, solid_to as st,
                          sources as n, disputed, date_label as label from win) w on w.id = c.id
       where e.review_status <> 'rejected'),
    'associations', (
      select coalesce(jsonb_agg(jsonb_build_object('from', a.slug, 'to', b.slug, 'type', x.type, 'sources', x.n,
                                                   'relation', rt.label, 'category', rt.category, 'symmetric', rt.is_symmetric)
                                order by a.slug, b.slug, x.type), '[]')
        from (select from_concept, to_concept, type, count(*)::int as n from kg_relations
               where review_status <> 'rejected' group by from_concept, to_concept, type) x
        join kg_concepts a on a.id = x.from_concept and a.type = 'person'
        join kg_concepts b on b.id = x.to_concept and b.type = 'person'
        join kg_relation_types rt on rt.code = x.type));
$$;

-- ── Data ──────────────────────────────────────────────────────────────────────────────────────
-- Two slugs for Baba Buddha's camp outside Delhi (the narrator's unverified gurdwara and the spot).
do $$
begin
  if exists (select 1 from kg_concepts where slug = 'buddha-jis-spot') then
    perform kg_merge_concept('gurdwara-buddha', 'buddha-jis-spot', 'Same place; extraction');
  end if;
end;
$$;

revoke execute on function kg_set_place_coords(jsonb), kg_people_graph() from public, anon, authenticated;
grant execute on function kg_set_place_coords(jsonb), kg_people_graph() to service_role;

notify pgrst, 'reload schema';
