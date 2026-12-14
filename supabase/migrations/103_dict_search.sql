-- 103: dictionary search RPCs for the Kosh MCP server (app/mcp/[token], lib/mcp).
--
-- Claude looks up dictionaries through these, one round trip per tool call. Both layers are searched:
--   * `definitions`: word-linked senses (the Mahan Kosh lives here). An entry is a (source,
--     headword) pair; its ref is `def:<code>:<headword>`, since several corpus spellings link the
--     same printed entry and its senses are repeated per word.
--   * `dict_entries` (089): every entry a dictionary prints. Its ref is the entry_ref itself.
--
-- Security invoker, and execute is the service role's alone: the MCP server is the curator's own
-- tool, behind a secret token, so it reads curator-only sources (069) as the admin pages do. Text
-- search is an unindexed scan, fine for one curator, not for the public API.

-- LIKE pattern for a literal prefix: the query's own %, _ and \ match only themselves.
create or replace function dict_like_prefix(p text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select replace(replace(replace(p, '\', '\\'), '%', '\%'), '_', '\_') || '%'
$$;

-- p_fold is foldGurmukhi(p_query) (lib/gurmukhi-fold.ts), computed by the caller as the search
-- route does. p_mode: 'headword' (exact → prefix → fold) or 'text' (substring of the entry text).
create or replace function dict_search(
  p_query text,
  p_fold text default null,
  p_sources text[] default null,
  p_mode text default 'headword',
  p_limit int default 20
) returns table (ref text, source_code text, source_name text, headword text, match text, snippet text)
language sql stable security invoker set search_path = public, pg_temp as $$
  with params as (
    select p_query as q,
           dict_like_prefix(p_query) as pre,
           '%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%' as sub,
           case when coalesce(p_fold, '') = '' then null else dict_like_prefix(p_fold) end as fold_pre,
           least(greatest(coalesce(p_limit, 20), 1), 100) as lim
  ),
  def_rows as (
    select s.code, s.name, coalesce(d.entry_gurmukhi, w.gurmukhi) as head, d.sense_number,
           d.definition_text, d.definition_en, w.search_fold as wfold
      from definitions d
      join dict_sources s on s.id = d.dict_source_id
      join words w on w.id = d.word_id
     where p_sources is null or s.code = any(p_sources)
  ),
  def_head as (
    select r.code, r.name, r.head,
           min(case when r.head = p.q then 0
                    when r.head like p.pre then 1
                    else 2 end) as tier,
           (array_agg(r.definition_text order by r.sense_number))[1] as body
      from def_rows r, params p
     where p_mode = 'headword'
       and (r.head like p.pre or (p.fold_pre is not null and r.wfold like p.fold_pre))
     group by r.code, r.name, r.head
  ),
  def_text as (
    select r.code, r.name, r.head, 3 as tier,
           (array_agg(case when r.definition_text ilike p.sub then r.definition_text else r.definition_en end
                      order by r.sense_number))[1] as body
      from def_rows r, params p
     where p_mode = 'text'
       and (r.definition_text ilike p.sub or r.definition_en ilike p.sub)
     group by r.code, r.name, r.head
  ),
  ent as (
    select e.entry_ref, s.code, s.name, coalesce(e.headword_gurmukhi, e.headword_native) as head,
           case
             when p_mode = 'text' then 3
             when e.headword_gurmukhi = p.q or e.headword_native = p.q then 0
             when e.headword_gurmukhi like p.pre or e.headword_native like p.pre then 1
             else 2
           end as tier,
           e.body_raw as body
      from dict_entries e
      join dict_sources s on s.id = e.dict_source_id, params p
     where (p_sources is null or s.code = any(p_sources))
       and case when p_mode = 'text' then e.body_raw ilike p.sub
                else e.headword_gurmukhi like p.pre or e.headword_native like p.pre
                     or (p.fold_pre is not null and e.search_fold like p.fold_pre) end
  ),
  hits as (
    select 'def:' || code || ':' || head as ref, code, name, head, tier, body from def_head
    union all
    select 'def:' || code || ':' || head, code, name, head, tier, body from def_text
    union all
    select entry_ref, code, name, head, tier, body from ent
  )
  select h.ref, h.code, h.name, h.head,
         (array['exact', 'prefix', 'fold', 'text'])[h.tier + 1],
         case when h.tier = 3
              then substr(h.body, greatest(1, strpos(lower(h.body), lower(p.q)) - 80), 240)
              else left(h.body, 240) end
    from hits h, params p
   order by h.tier, length(h.head), h.head, h.ref
   limit (select lim from params)
$$;

-- One entry whole, by the ref dict_search gave. Null when there is none.
create or replace function dict_entry(p_ref text) returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_rest text; v_code text; v_head text; v jsonb;
begin
  if p_ref like 'def:%' then
    v_rest := substr(p_ref, 5);
    v_code := split_part(v_rest, ':', 1);
    v_head := substr(v_rest, length(v_code) + 2);
    select jsonb_build_object(
             'ref', p_ref, 'layer', 'definitions', 'headword', v_head,
             'source', jsonb_build_object('code', s.code, 'name', s.name, 'language', s.language),
             'senses', (
               select jsonb_agg(jsonb_build_object('sense', x.sense_number, 'text', x.definition_text,
                        'en', x.definition_en, 'cross_refs', x.cross_refs, 'source_url', x.source_url)
                        order by x.sense_number, x.definition_text)
                 from (select distinct on (d.sense_number, d.definition_text)
                              d.sense_number, d.definition_text, d.definition_en, d.cross_refs, d.source_url
                         from definitions d join words w on w.id = d.word_id
                        where d.dict_source_id = s.id and coalesce(d.entry_gurmukhi, w.gurmukhi) = v_head
                        order by d.sense_number, d.definition_text, d.id) x),
             'words', (
               select jsonb_agg(distinct w.gurmukhi)
                 from definitions d join words w on w.id = d.word_id
                where d.dict_source_id = s.id and coalesce(d.entry_gurmukhi, w.gurmukhi) = v_head))
      into v
      from dict_sources s
     where s.code = v_code
       and exists (select 1 from definitions d join words w on w.id = d.word_id
                    where d.dict_source_id = s.id and coalesce(d.entry_gurmukhi, w.gurmukhi) = v_head);
    return v;
  end if;

  select jsonb_build_object(
           'ref', e.entry_ref, 'layer', 'entries',
           'headword', coalesce(e.headword_gurmukhi, e.headword_native),
           'headword_native', e.headword_native, 'script', e.script, 'page', e.page,
           'source', jsonb_build_object('code', s.code, 'name', s.name, 'language', s.language),
           'body', e.body_raw, 'parsed', e.parsed, 'source_url', e.source_url,
           'review_status', e.review_status,
           'words', coalesce((select jsonb_agg(jsonb_build_object('word', w.gurmukhi, 'match', l.match_method,
                                         'review_status', l.review_status)
                                       order by l.confidence desc nulls last, w.gurmukhi)
                                from dict_entry_links l join words w on w.id = l.word_id
                               where l.entry_id = e.id and l.review_status <> 'rejected'), '[]'::jsonb))
    into v
    from dict_entries e join dict_sources s on s.id = e.dict_source_id
   where e.entry_ref = p_ref;
  return v;
end $$;

-- Every dictionary's entries for one corpus spelling: its word-linked senses, then the entries
-- linked to it (any review status but rejected: the curator sees proposed links too). Null when
-- the spelling is not a corpus word.
create or replace function dict_lookup_word(p_word text, p_sources text[] default null) returns jsonb
language sql stable security invoker set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'word', w.gurmukhi,
    'entries', coalesce((
      select jsonb_agg(x.e order by x.ord, x.e->>'ref')
        from (
          select 0 as ord, jsonb_build_object(
                   'ref', 'def:' || s.code || ':' || coalesce(d.entry_gurmukhi, w.gurmukhi),
                   'source_code', s.code, 'source_name', s.name,
                   'headword', coalesce(d.entry_gurmukhi, w.gurmukhi), 'match', 'linked',
                   'senses', jsonb_agg(jsonb_build_object('sense', d.sense_number, 'text', d.definition_text,
                                       'en', d.definition_en) order by d.sense_number)) as e
            from definitions d join dict_sources s on s.id = d.dict_source_id
           where d.word_id = w.id and (p_sources is null or s.code = any(p_sources))
           group by s.code, s.name, coalesce(d.entry_gurmukhi, w.gurmukhi)
          union all
          select 1, jsonb_build_object(
                   'ref', e.entry_ref, 'source_code', s.code, 'source_name', s.name,
                   'headword', coalesce(e.headword_gurmukhi, e.headword_native),
                   'match', l.match_method, 'review_status', l.review_status,
                   'snippet', left(e.body_raw, 240))
            from dict_entry_links l
            join dict_entries e on e.id = l.entry_id
            join dict_sources s on s.id = e.dict_source_id
           where l.word_id = w.id and l.review_status <> 'rejected'
             and (p_sources is null or s.code = any(p_sources))
        ) x), '[]'::jsonb))
    from words w
   where w.gurmukhi = p_word
   limit 1
$$;

-- What is loaded: each dictionary, its visibility (069) and how many entries it holds.
create or replace function dict_source_list()
returns table (code text, name text, language text, visibility text, entries bigint)
language sql stable security invoker set search_path = public, pg_temp as $$
  select s.code, s.name, s.language, coalesce(r.visibility, 'curator'),
         (select count(distinct coalesce(d.entry_gurmukhi, d.word_id::text)) from definitions d
           where d.dict_source_id = s.id)
       + (select count(*) from dict_entries e where e.dict_source_id = s.id)
    from dict_sources s left join source_rights r on r.code = s.code
   order by s.code
$$;

revoke execute on function dict_like_prefix(text), dict_search(text, text, text[], text, int), dict_entry(text),
  dict_lookup_word(text, text[]), dict_source_list() from public, anon, authenticated;
grant execute on function dict_like_prefix(text), dict_search(text, text, text[], text, int), dict_entry(text),
  dict_lookup_word(text, text[]), dict_source_list() to service_role;
