-- 111: posts and the types of things people are in charge of.
--
-- "Sondhe Khan, officer of Shah Jahan" was loaded as in_charge_of(Sondhe Khan, Shah Jahan), which the
-- views read as him being in charge of the emperor. An officer or general of someone serves them:
-- those words now map to `served`, and in_charge_of keeps "in charge of", "darogha of", "commander of"
-- for what a person runs (the stables, an army, the langar).
--
-- Names the extraction didn't know were typed as people by default, so "Royal stables" and "Shah
-- Jahan's army" became people. kg-extract now types them from the claim (a stable or fort someone is in
-- charge of is a place; what someone is a member of or leads is a group). Data: retypes the ones
-- already loaded, and turns in_charge_of rows whose object is a person into served.

create or replace function kg_bundle_relation_type(p_words text) returns text
language plpgsql stable
set search_path = public
as $$
declare
  w text := lower(btrim(regexp_replace(coalesce(p_words, ''), '\s+', ' ', 'g')));
  code text;
begin
  code := case
    when w in ('served', 'serves', 'servant of', 'officer of', 'general of', 'employed by', 'worked for') then 'served'
    when w in ('sikh of', 'disciple of', 'follower of') then 'sikh_of'
    when w in ('companion of', 'stayed with', 'friend of') then 'companion_of'
    when w in ('met', 'meets', 'visited') then 'met'
    when w in ('fought alongside', 'fought with', 'fought beside') then 'fought_with'
    when w in ('teacher of', 'taught', 'guru of') then 'teacher_of'
    when w in ('leads', 'led', 'leader of', 'congregation leader of', 'head of') then 'leads'
    when w in ('member of', 'belongs to', 'part of the') then 'member_of'
    when w in ('based at', 'lives at', 'lived at', 'lives in', 'lived in', 'resident of') then 'based_at'
    when w in ('owned by', 'belongs to the') then 'owned_by'
    when w in ('in charge of', 'darogha of', 'darogā of', 'commander of', 'superintendent of') then 'in_charge_of'
  end;
  if code is null then
    select t.code into code from kg_relation_types t
     where t.category = 'association' and t.code = regexp_replace(w, '[^a-z]+', '_', 'g');
  end if;
  return code;
end;
$$;

-- ── Data ──────────────────────────────────────────────────────────────────────────────────────
update kg_relations r set type = 'served'
  from kg_concepts o
 where o.id = r.to_concept and o.type = 'person' and r.type = 'in_charge_of'
   and not exists (select 1 from kg_relations x where x.from_concept = r.from_concept and x.to_concept = r.to_concept
                     and x.type = 'served' and x.source_id is not distinct from r.source_id);
delete from kg_relations r using kg_concepts o
 where o.id = r.to_concept and o.type = 'person' and r.type = 'in_charge_of';

-- names typed as people that are a place or a group; skipped where something only a person can hold
-- (a family link) points at them
do $$
declare
  r record;
begin
  for r in select * from (values ('royal-stables', 'place'), ('shahs-stables', 'place'),
                                 ('shah-jahans-army', 'group'), ('the-emperors-army', 'group'),
                                 ('marwaha', 'group'), ('yadavas', 'group'), ('langar', 'group'),
                                 ('guru-hargobinds-household', 'group')) v(slug, t) loop
    update kg_concepts c set type = r.t
     where c.slug = r.slug and c.type = 'person'
       and not exists (select 1 from kg_union_members m where m.person_id = c.id)
       and not exists (select 1 from kg_union_children u where u.child_id = c.id);
  end loop;
end;
$$;

revoke execute on function kg_bundle_relation_type(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
