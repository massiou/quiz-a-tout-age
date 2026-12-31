-- Résultats des défis par lien, pour Quiz à tout âge : celui qui a envoyé un défi voit le score de ceux qui l'ont relevé.
-- À coller dans Supabase › SQL Editor › New query, puis Run (le script peut être relancé sans rien perdre).
--
-- Gardés 7 jours : l'avatar, les points et le nombre de questions, jamais l'âge ni les questions. Le prénom aussi, mais seulement
-- à partir de 16 ans, ou avec l'accord d'un parent (l'appareil le décide et ne l'envoie pas sinon, voir src/retours.ts).
-- Le lien contient le numéro du défi, qui permet seulement d'ajouter un résultat. Ce numéro est le début de l'empreinte
-- SHA-256 d'un jeton secret resté sur l'appareil de l'expéditeur : il faut ce jeton pour lire les résultats.

create table if not exists public.defi_resultats (
  id bigint generated always as identity primary key,
  defi text not null check (defi ~ '^[A-Za-z0-9_-]{12}$'),
  avatar text not null check (char_length(avatar) between 1 and 8),
  points smallint not null check (points >= 0),
  total smallint not null check (total between 1 and 30 and points <= 2 * total),  -- le bonus de rapidité peut doubler les points
  joue_le timestamptz not null default now()
);
alter table public.defi_resultats add column if not exists nom text check (char_length(nom) between 1 and 16 and nom !~ '[[:cntrl:]]');
create index if not exists defi_resultats_defi on public.defi_resultats (defi, joue_le);
create index if not exists defi_resultats_joue on public.defi_resultats (joue_le);

-- Aucune lecture ni écriture directe depuis le site : seulement par les fonctions.
alter table public.defi_resultats enable row level security;
revoke all on public.defi_resultats from anon, authenticated;

-- Ajoute un résultat ; p_nom est facultatif, et ignoré s'il n'est pas valable. Au plus 30 par défi et 300 par minute pour tout le site.
drop function if exists public.defi_envoyer(text, text, int, int);
create or replace function public.defi_envoyer(p_defi text, p_avatar text, p_points int, p_total int, p_nom text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_defi, '') !~ '^[A-Za-z0-9_-]{12}$' or char_length(coalesce(p_avatar, '')) not between 1 and 8 then return false; end if;
  if p_total is null or p_points is null or p_total not between 1 and 30 or p_points not between 0 and 2 * p_total then return false; end if;
  delete from public.defi_resultats where joue_le < now() - interval '7 days';
  if (select count(*) from public.defi_resultats where defi = p_defi) >= 30 then return false; end if;
  if (select count(*) from public.defi_resultats where joue_le > now() - interval '1 minute') >= 300 then return false; end if;
  insert into public.defi_resultats (defi, avatar, points, total, nom)
  values (p_defi, p_avatar, p_points, p_total, case when char_length(p_nom) between 1 and 16 and p_nom !~ '[[:cntrl:]]' then p_nom end);
  return true;
end $$;

-- Résultats des défis dont on a le jeton (50 défis au plus par appel).
drop function if exists public.defi_lire(text[]);
create or replace function public.defi_lire(p_jetons text[])
returns table (id bigint, defi text, avatar text, points smallint, total smallint, nom text)
language sql stable security definer set search_path = '' as $$
  select r.id, r.defi, r.avatar, r.points, r.total, r.nom
  from public.defi_resultats r
  where r.joue_le > now() - interval '7 days'
    and r.defi in (
      select translate(encode(substring(sha256(convert_to(j, 'UTF8')) from 1 for 9), 'base64'), '+/', '-_')
      from unnest(p_jetons[1:50]) j
      where char_length(j) >= 22
    )
  order by r.id
$$;

revoke all on function public.defi_envoyer(text, text, int, int, text), public.defi_lire(text[]) from public;
grant execute on function public.defi_envoyer(text, text, int, int, text), public.defi_lire(text[]) to anon;
