-- 117: a rejected claim leaves nothing behind in the family tree and timeline.
--
-- kg_people_graph already skips rejected rows (101), but kept what they had held together: a union
-- with one person left in it (drawn as a marriage to "?"), an event with nobody left in it (still on
-- the timeline), and a name shown from kg_concept_labels although its claims were rejected. This
-- leaves those out. Nothing is deleted, so undoing the rejection (kg_curate_claim 'restore') brings
-- them back.
--
-- Kept on purpose: a union or event with no rejected claims, however little it says; a union that
-- still links two people; and every person, so their claims can still be opened and undone.
--
-- kg_people_graph is otherwise as in 109. Safe to re-run. 115 is reserved for #504.

-- Whether a name was claimed for a concept and every claim to it has been rejected.
create or replace function kg_name_rejected(p_concept bigint, p_label text) returns boolean
language sql stable
set search_path = public
as $$
  select coalesce(bool_and(review_status = 'rejected'), false)
    from kg_label_claims where concept_id = p_concept and label = p_label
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
                                 and not kg_name_rejected(c.id, l.label)
                               order by l.label limit 1),
                             (select l.label from kg_concept_labels l where l.concept_id = c.id and l.variety = 'english'
                                 and not kg_name_rejected(c.id, l.label)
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
        from kg_unions u
       where u.merged_into is null
         -- a rejected claim left fewer than two people in it: it links nobody
         and not ((exists (select 1 from kg_union_members where union_id = u.id and review_status = 'rejected')
                   or exists (select 1 from kg_union_children where union_id = u.id and review_status = 'rejected'))
                  and (select count(*) from (select person_id from kg_union_members
                                              where union_id = u.id and review_status <> 'rejected'
                                             union
                                             select child_id from kg_union_children
                                              where union_id = u.id and review_status <> 'rejected') x) < 2)),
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
       where e.review_status <> 'rejected'
         -- everyone a source put in it was rejected
         and not (exists (select 1 from kg_event_participants where event_id = c.id and review_status = 'rejected')
                  and not exists (select 1 from kg_event_participants where event_id = c.id and review_status <> 'rejected'))),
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

revoke execute on function kg_name_rejected(bigint, text), kg_people_graph() from public, anon, authenticated;
grant execute on function kg_name_rejected(bigint, text), kg_people_graph() to service_role;

notify pgrst, 'reload schema';
