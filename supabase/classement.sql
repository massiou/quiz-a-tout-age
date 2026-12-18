-- Classement de la semaine, par niveau, pour Quiz à tout âge.
-- À coller dans Supabase › SQL Editor › New query, puis Run (le script peut être relancé sans rien perdre).
--
-- Sans compte : chaque joueur inscrit par un parent a un identifiant et un jeton secret tirés au hasard sur l'appareil.
-- Seule une empreinte SHA-256 du jeton est gardée ici. Personne ne peut écrire ni lire les tables directement :
-- tout passe par les quatre fonctions ci-dessous, qui vérifient chaque valeur.

create table if not exists public.classement_joueurs (
  id uuid primary key,
  jeton bytea not null,                      -- empreinte SHA-256 du jeton gardé sur l'appareil
  pseudo text not null check (char_length(pseudo) between 2 and 16 and pseudo !~ '[[:cntrl:]]'),
  avatar text not null check (char_length(avatar) between 1 and 8),
  couleur text check (couleur ~ '^[a-z-]{1,20}$'),
  cree_le timestamptz not null default now(),
  vu_le timestamptz not null default now()
);

create table if not exists public.classement_parties (
  id bigint generated always as identity primary key,
  joueur uuid not null references public.classement_joueurs (id) on delete cascade,
  semaine date not null,                     -- lundi de la semaine, heure de Paris
  niveau smallint not null check (niveau between 1 and 5),
  bonnes smallint not null check (bonnes >= 0),
  total smallint not null check (total between 1 and 15 and bonnes <= total),
  jouee_le timestamptz not null default now()
);
create index if not exists classement_parties_semaine on public.classement_parties (semaine, niveau, joueur);
create index if not exists classement_parties_joueur on public.classement_parties (joueur, jouee_le);

-- Aucune lecture ni écriture directe depuis le site : seulement par les fonctions.
alter table public.classement_joueurs enable row level security;
alter table public.classement_parties enable row level security;
revoke all on public.classement_joueurs, public.classement_parties from anon, authenticated;

create or replace function public.classement_lundi() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Europe/Paris')::date
$$;

-- Inscrit le joueur (ou met à jour son pseudo et son avatar si le jeton est le bon).
create or replace function public.classement_inscrire(p_id uuid, p_jeton text, p_pseudo text, p_avatar text, p_couleur text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  empreinte bytea := sha256(convert_to(p_jeton, 'UTF8'));
begin
  if char_length(p_jeton) < 32 then return false; end if;
  insert into public.classement_joueurs (id, jeton, pseudo, avatar, couleur)
  values (p_id, empreinte, p_pseudo, p_avatar, p_couleur)
  on conflict (id) do update
    set pseudo = excluded.pseudo, avatar = excluded.avatar, couleur = excluded.couleur, vu_le = now()
    where public.classement_joueurs.jeton = empreinte;
  return found;
end $$;

-- Ajoute une partie au classement de la semaine.
create or replace function public.classement_envoyer(p_id uuid, p_jeton text, p_niveau int, p_bonnes int, p_total int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.classement_joueurs where id = p_id and jeton = sha256(convert_to(p_jeton, 'UTF8'))) then
    return false;
  end if;
  -- Au plus 20 parties par heure et par joueur.
  if (select count(*) from public.classement_parties where joueur = p_id and jouee_le > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  insert into public.classement_parties (joueur, semaine, niveau, bonnes, total)
  values (p_id, public.classement_lundi(), p_niveau, p_bonnes, p_total);
  update public.classement_joueurs set vu_le = now() where id = p_id;
  -- Ménage, de temps en temps : parties de plus de 8 semaines, joueurs absents depuis un an.
  if random() < 0.02 then
    delete from public.classement_parties where semaine < public.classement_lundi() - 56;
    delete from public.classement_joueurs where vu_le < now() - interval '1 year';
  end if;
  return true;
end $$;

-- Retire le joueur et toutes ses parties du classement.
create or replace function public.classement_retirer(p_id uuid, p_jeton text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.classement_joueurs where id = p_id and jeton = sha256(convert_to(p_jeton, 'UTF8'));
  return found;
end $$;

-- Classement de la semaine pour un niveau : les 100 premiers, plus les joueurs demandés (ceux de l'appareil) où qu'ils soient.
create or replace function public.classement_semaine(p_niveau int, p_moi uuid[] default '{}')
returns table (rang bigint, joueur uuid, pseudo text, avatar text, couleur text, points bigint, parties bigint)
language sql stable security definer set search_path = '' as $$
  with totaux as (
    select p.joueur, sum(p.bonnes) as points, count(*) as parties, max(p.jouee_le) as derniere
    from public.classement_parties p
    where p.semaine = public.classement_lundi() and p.niveau = p_niveau
    group by p.joueur
  ), classes as (
    select rank() over (order by t.points desc) as rang, t.joueur, j.pseudo, j.avatar, j.couleur, t.points, t.parties, t.derniere
    from totaux t join public.classement_joueurs j on j.id = t.joueur
  )
  select rang, joueur, pseudo, avatar, couleur, points, parties from classes
  where rang <= 100 or joueur = any (coalesce(p_moi, '{}'))
  order by rang, derniere
  limit 120
$$;

revoke all on function public.classement_inscrire, public.classement_envoyer, public.classement_retirer, public.classement_semaine from public;
grant execute on function public.classement_inscrire, public.classement_envoyer, public.classement_retirer, public.classement_semaine to anon;
