-- Each row belongs to its author and to one accepted friendship.
create schema if not exists aw_pair_private;
revoke all on schema aw_pair_private from public, anon, authenticated;
grant usage on schema aw_pair_private to authenticated;

create table public.aw_pair_items (
  friendship uuid not null references public.friend_requests(id) on delete cascade,
  author uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pick','pass','plan','note','progress','taste')),
  anime_id bigint not null check (anime_id between 1 and 9007199254740991),
  title text not null default '' check (length(title)<=240),
  note text not null default '' check (length(note)<=280),
  episode int not null default 1 check (episode between 1 and 100000),
  position_sec int not null default 0 check (position_sec between 0 and 86400),
  ratings jsonb not null default '{}' check (jsonb_typeof(ratings)='object' and octet_length(ratings::text)<=64000 and (kind='taste' or ratings='{}')),
  changed_at timestamptz not null default now(),
  primary key (friendship,author,kind,anime_id)
);
alter table public.aw_pair_items enable row level security;
revoke all on public.aw_pair_items from public,anon,authenticated;
grant select,insert,delete on public.aw_pair_items to authenticated;
grant update(friendship,author,kind,anime_id,title,note,episode,position_sec,ratings) on public.aw_pair_items to authenticated;
create index aw_pair_items_author on public.aw_pair_items(author);
create function aw_pair_private.touch() returns trigger language plpgsql set search_path='' as $$
begin
 new.changed_at:=clock_timestamp();
 if tg_op='UPDATE' and (old.friendship,old.author,old.kind,old.anime_id) is distinct from
 (new.friendship,new.author,new.kind,new.anime_id) then raise exception 'Immutable pair key'; end if;
 return new;
end $$;
create trigger aw_pair_touch before insert or update on public.aw_pair_items
for each row execute function aw_pair_private.touch();

create function aw_pair_private.visible(pair uuid, writer uuid, category text, anime bigint)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from public.friend_requests f
  where f.id=pair and f.status='accepted' and auth.uid() in (f.sender_id,f.recipient_id)
    and writer in (f.sender_id,f.recipient_id)
    and (writer=auth.uid() or category in ('plan','note','progress')
      or (category='pick' and exists (
        select 1 from public.aw_pair_items p where p.friendship=pair and p.author=auth.uid()
        and p.kind='pick' and p.anime_id=anime))
      or (category='taste' and exists (
        select 1 from public.profiles u where u.id=writer and u.show_stats
        and u.profile_visibility in ('public','friends'))
        and exists (select 1 from public.aw_pair_items p where p.friendship=pair
          and p.author=auth.uid() and p.kind='taste' and p.anime_id=1)))
 )
$$;
revoke all on function aw_pair_private.visible(uuid,uuid,text,bigint) from public,anon;
grant execute on function aw_pair_private.visible(uuid,uuid,text,bigint) to authenticated;
create policy pair_read on public.aw_pair_items for select to authenticated
using (aw_pair_private.visible(friendship,author,kind,anime_id));
create policy pair_write on public.aw_pair_items for insert to authenticated
with check (author=(select auth.uid()) and aw_pair_private.visible(friendship,author,kind,anime_id));
create policy pair_edit on public.aw_pair_items for update to authenticated
using (author=(select auth.uid()) and aw_pair_private.visible(friendship,author,kind,anime_id))
with check (author=(select auth.uid()) and aw_pair_private.visible(friendship,author,kind,anime_id));
create policy pair_remove on public.aw_pair_items for delete to authenticated
using (author=(select auth.uid()));
