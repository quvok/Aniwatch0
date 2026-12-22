// Run against a temporary local PostgreSQL cluster only. No Supabase credentials.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { ranges, compareTaste, voiceEpisodes } from "../js/plus/model.js";

assert.equal(ranges([12,90,60,95]),null);
assert.deepEqual(ranges(["0","80","",""]),[[0,80]]);
assert.equal(compareTaste({a:5,b:3},{a:1,b:3}).percent,50);
assert.equal(voiceEpisodes([{translation:{id:3,title:"A"},seasons:{1:{episodes:{1:{},4:{}}}}}])[0].last,4);
if(process.env.GITHUB_ACTIONS==="true"||process.env.CHECK_PAIR_SQL==="1"){
 const migration=readFileSync(new URL("../supabase/migrations/20261222002421_aniwatch_pair_library.sql",import.meta.url),"utf8");
 const input=`
 create role anon;
 create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 create table public.friend_requests(id uuid primary key,sender_id uuid, recipient_id uuid,status text);
 create table public.profiles(id uuid primary key,show_stats boolean,profile_visibility text);
 create function auth.uid() returns uuid language sql stable as $func$ select current_setting('request.jwt.claim.sub',true)::uuid $func$;
 grant usage on schema auth to authenticated;
 ${migration}
 do $$
 declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); f uuid:=gen_random_uuid();
 begin
  insert into auth.users values (a),(b),(x);
  insert into public.profiles values (a,true,'friends'),(b,true,'friends');
  insert into public.friend_requests values(f,a,b,'accepted');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  insert into public.aw_pair_items(friendship,kind,anime_id) values(f,'pick',42),(f,'taste',1),(f,'plan',3);
  insert into public.aw_pair_items(friendship,author,kind,anime_id,title) values(f,a,'plan',3,'title') on conflict(friendship,author,kind,anime_id) do update set title=excluded.title;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if (select count(*) from public.aw_pair_items)<>1 then raise exception 'private selection visible';end if;
  insert into public.aw_pair_items(friendship,kind,anime_id) values(f,'pick',42),(f,'taste',1);
  if (select count(*) from public.aw_pair_items)<>5 then raise exception 'missing match';end if;
  update public.aw_pair_items set title='denied' where author=a;
  if found then raise exception 'cross update';end if;
  perform set_config('request.jwt.claim.sub',x::text,true);
  if exists(select from public.aw_pair_items) then raise exception 'cross read'; end if;
  begin
   insert into public.aw_pair_items(friendship,kind,anime_id) values(f,'plan',4);
   raise exception 'cross write';
  exception when insufficient_privilege then null;end;
  reset role;
  update public.profiles set profile_visibility='private' where id=a;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if exists(select from public.aw_pair_items where author=a and kind='taste') then raise exception 'private profile';end if;
  reset role;
  delete from public.friend_requests where id=f;
  if exists(select from public.aw_pair_items) then raise exception 'orphan';end if;
 end $$;`;
 execFileSync("pg_virtualenv",["psql","-X","-v","ON_ERROR_STOP=1","-d","postgres"],{input,stdio:["pipe","inherit","inherit"],timeout:60000});
 console.log("Pair access tests passed.");
}
