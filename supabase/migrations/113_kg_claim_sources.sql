-- 113: every claim about a person, with its sources, for the curator's view; and curating one claim.
--
-- The people views show what the graph says; this shows why. kg_claims_for(slug) lists each claim
-- row that touches a concept (relations either way, the unions it is a partner or child in, the events
-- it takes part in, its names) with the source and passage behind it, so the views can group rows that
-- say the same thing, show which kinds of source back it (the podcast, the Suraj Prakash verse, Bhai Vir
-- Singh, a curator), play the passage, and flag where sources disagree.
--
-- kg_curate_claim(table, id, action, note) approves, rejects or restores one claim row; rejected rows
-- already drop out of every view (101). kg_merge_concept (107) does merges.
--
-- Numbered 113: 112 is taken by the open Chandi Charitar II PR (#504).

create or replace function kg_source_family(p_source_id text) returns text
language sql immutable
as $$
  select case
    when p_source_id is null then 'seed'
    when p_source_id like 'katha:%' then 'podcast'
    when p_source_id like 'text:sp-vs-%' then 'commentary'
    when p_source_id like 'text:%' then 'verse'
    else split_part(p_source_id, ':', 1)
  end
$$;

create or replace function kg_claims_for(p_slug text) returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  me bigint;
begin
  select id into me from kg_concepts where slug = p_slug;
  if me is null then
    return null;
  end if;
  return (
    with rows as (
      -- relations, from me or to me
      select 'kg_relations' as tbl, r.id, 'relation' as kind,
             case when r.from_concept = me then rt.label else coalesce(rt.inverse_label, rt.label) end as relation,
             r.type as code, o.slug as other, o.label as other_label, o.type as other_type,
             r.source_id, r.passage_id, r.review_status, r.run_id, r.notes
        from kg_relations r
        join kg_relation_types rt on rt.code = r.type
        join kg_concepts o on o.id = case when r.from_concept = me then r.to_concept else r.from_concept end
       where me in (r.from_concept, r.to_concept)
      union all
      -- my parents: each claim that I am a child of a union
      select 'kg_union_children', k.id, 'parents', 'child of', u.key, u.key,
             (select string_agg(c.label, ' + ' order by c.label) from kg_union_members m join kg_concepts c on c.id = m.person_id
               where m.union_id = u.id and m.review_status <> 'rejected'), 'union',
             k.source_id, k.passage_id, k.review_status, k.run_id, k.notes
        from kg_union_children k join kg_unions u on u.id = k.union_id
       where k.child_id = me and u.merged_into is null
      union all
      -- my partners: each claim that a partner is in a union with me
      select 'kg_union_members', m.id, 'spouse', 'partner of', u.key, c.slug, c.label, c.type,
             m.source_id, m.passage_id, m.review_status, m.run_id, m.notes
        from kg_union_members m join kg_unions u on u.id = m.union_id join kg_concepts c on c.id = m.person_id
       where u.merged_into is null and m.person_id <> me
         and exists (select 1 from kg_union_members x where x.union_id = u.id and x.person_id = me)
      union all
      -- events I take part in
      select 'kg_event_participants', p.id, 'event', p.role, null, e.slug, e.label, 'event',
             p.source_id, p.passage_id, p.review_status, p.run_id, null
        from kg_event_participants p join kg_concepts e on e.id = p.event_id
       where p.person_id = me
      union all
      -- my names
      select 'kg_label_claims', l.id, 'name', l.kind, null, null, l.label, null,
             l.source_id, l.passage_id, l.review_status, l.run_id, null
        from kg_label_claims l
       where l.concept_id = me
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'table', r.tbl, 'id', r.id, 'kind', r.kind, 'relation', r.relation, 'code', r.code,
             'other', r.other, 'other_label', r.other_label, 'other_type', r.other_type,
             'source_id', r.source_id, 'family', kg_source_family(r.source_id),
             'source_title', s.title, 'audio_url', s.raw ->> 'url', 'passage_id', r.passage_id,
             'excerpt', left(p.text, 240), 'start_ms', (p.locator ->> 'start_ms')::int,
             'verse', p.locator -> 'verse', 'review_status', r.review_status, 'run_id', r.run_id, 'notes', r.notes)
             order by r.kind, r.other, kg_source_family(r.source_id), r.source_id), '[]')
      from rows r
      left join kg_sources s on s.source_id = r.source_id
      left join kg_passages p on p.passage_id = r.passage_id);
end;
$$;

create or replace function kg_curate_claim(p_table text, p_id bigint, p_action text, p_note text default null)
returns text
language plpgsql
set search_path = public
as $$
declare
  status text := case p_action when 'approve' then 'approved' when 'reject' then 'rejected'
                               when 'restore' then 'unreviewed' when 'needs_work' then 'needs_work' end;
  n int;
begin
  if status is null then
    raise exception 'unknown action %', p_action using errcode = '22023';
  end if;
  if p_table not in ('kg_relations', 'kg_union_children', 'kg_union_members', 'kg_event_participants',
                     'kg_event_places', 'kg_label_claims', 'kg_mentions', 'kg_dates') then
    raise exception 'not a claim table: %', p_table using errcode = '22023';
  end if;
  execute format('update %I set review_status = $1 where id = $2', p_table) using status, p_id;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'no % row %', p_table, p_id using errcode = '22023';
  end if;
  if p_note is not null and p_table in ('kg_relations', 'kg_union_children', 'kg_union_members') then
    execute format('update %I set notes = concat_ws(E''\n'', notes, $1) where id = $2', p_table)
      using 'curator: ' || p_note, p_id;
  end if;
  return status;
end;
$$;

revoke execute on function kg_claims_for(text), kg_curate_claim(text, bigint, text, text), kg_source_family(text)
  from public, anon, authenticated;
grant execute on function kg_claims_for(text), kg_curate_claim(text, bigint, text, text) to service_role;

notify pgrst, 'reload schema';
