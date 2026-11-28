-- 094: a permanent public ref on every line (#244, phase 1 of #239).
--
-- lines.id is a database row id: a source reload can change it, and verse_id is unique only per
-- source (#162). lines.ref is the line's public name: six characters of Crockford base32
-- (0-9 and a-z without i, l, o, u, so it can be read aloud), the first always a letter so a ref is
-- never mistaken for a numeric id. About 738 million are possible. It never changes, and it is
-- never given to a different line.
--
-- line_refs records every ref ever issued. A deleted line leaves its source, verse_id and text
-- there; if exactly that line is loaded again it gets its ref back. Matching a line whose text or
-- numbering changed across a reload is the ingest contract's job (#247).
--
-- Also: lines.seq (reading order within a source; verse_id until editions insert lines, #246) and
-- lines.external_refs (ids elsewhere, for cross-checking only, never identity).

create table if not exists line_refs (
  ref               text primary key check (ref ~ '^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{5}$'),
  -- set while no line holds the ref
  retired_at        timestamptz,
  retired_source_fk bigint,
  retired_verse_id  int,
  retired_gurmukhi  text
);

create index if not exists line_refs_retired on line_refs (retired_source_fk, retired_verse_id)
  where retired_at is not null;

alter table line_refs enable row level security;
revoke all on line_refs from anon, authenticated;

alter table lines add column if not exists ref text;
alter table lines add column if not exists seq int;
alter table lines add column if not exists external_refs jsonb not null default '{}';

-- A ref nobody has had, recorded as issued. Recording it here, before the line exists, is what keeps
-- two lines of one multi-row insert from drawing the same one.
create or replace function claim_line_ref() returns text
language plpgsql
set search_path = public
as $$
declare
  letters constant text := 'abcdefghjkmnpqrstvwxyz';
  chars   constant text := '0123456789abcdefghjkmnpqrstvwxyz';
  candidate text;
begin
  loop
    candidate := substr(letters, 1 + floor(random() * 22)::int, 1);
    for i in 1..5 loop
      candidate := candidate || substr(chars, 1 + floor(random() * 32)::int, 1);
    end loop;
    insert into line_refs (ref) values (candidate) on conflict (ref) do nothing;
    if found then
      return candidate;
    end if;
  end loop;
end;
$$;

revoke execute on function claim_line_ref() from public, anon, authenticated;

-- ─── backfill ────────────────────────────────────────────────────────────────

-- BaniDB's VerseID is our verse_id for the three corpora loaded from BaniDB.
update lines l
   set ref = claim_line_ref(),
       seq = l.verse_id,
       external_refs = case
         when l.source_fk in (select id from sources
                               where code in ('sggs_banidb_v2', 'bhai_gurdas_banidb_v2', 'dasam_banidb_v2'))
         then jsonb_build_object('banidb', l.verse_id)
         else l.external_refs
       end
 where l.ref is null;

alter table lines alter column ref set not null;
create unique index if not exists lines_ref_unique on lines (ref);

-- ─── new, deleted and updated lines ──────────────────────────────────────────

create or replace function lines_set_ref() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  held text;
begin
  new.seq := coalesce(new.seq, new.verse_id);

  -- A re-run load: this row will hit (source_fk, verse_id) and be skipped or become an update.
  -- Hand it the ref the line already has, so nothing new is issued.
  select ref into held from lines where source_fk = new.source_fk and verse_id = new.verse_id;
  if held is not null then
    new.ref := held;
    return new;
  end if;

  if new.ref is not null then
    insert into line_refs (ref) values (new.ref) on conflict (ref) do nothing;
    if not found then
      raise exception 'line ref % was already issued', new.ref;
    end if;
    return new;
  end if;

  -- The same line coming back after a delete.
  update line_refs set retired_at = null, retired_source_fk = null, retired_verse_id = null, retired_gurmukhi = null
   where ref = (select r.ref from line_refs r
                 where r.retired_at is not null and r.retired_source_fk = new.source_fk
                   and r.retired_verse_id = new.verse_id and r.retired_gurmukhi = new.gurmukhi
                 order by r.retired_at desc limit 1)
  returning ref into held;

  new.ref := coalesce(held, claim_line_ref());
  return new;
end;
$$;

drop trigger if exists lines_set_ref on lines;
create trigger lines_set_ref before insert on lines
  for each row execute function lines_set_ref();

create or replace function lines_retire_ref() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update line_refs
     set retired_at = now(), retired_source_fk = old.source_fk,
         retired_verse_id = old.verse_id, retired_gurmukhi = old.gurmukhi
   where ref = old.ref;
  return old;
end;
$$;

drop trigger if exists lines_retire_ref on lines;
create trigger lines_retire_ref after delete on lines
  for each row execute function lines_retire_ref();

create or replace function lines_ref_is_immutable() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.ref is distinct from old.ref then
    raise exception 'lines.ref is immutable (% on line %)', old.ref, old.id;
  end if;
  return new;
end;
$$;

drop trigger if exists lines_ref_immutable on lines;
create trigger lines_ref_immutable before update of ref on lines
  for each row execute function lines_ref_is_immutable();
