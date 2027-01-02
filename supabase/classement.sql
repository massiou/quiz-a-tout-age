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
-- Une partie est découpée en une ligne par thème joué (même identifiant de partie). Les anciennes lignes n'ont pas de thème.
alter table public.classement_parties add column if not exists partie uuid not null default gen_random_uuid();
alter table public.classement_parties add column if not exists theme text check (theme ~ '^[a-z-]{1,20}$');
create index if not exists classement_parties_semaine on public.classement_parties (semaine, niveau, joueur);
create index if not exists classement_parties_theme on public.classement_parties (semaine, niveau, theme, joueur);
create index if not exists classement_parties_joueur on public.classement_parties (joueur, jouee_le);

-- Modération (page admin, voir supabase/admin.sql) : pseudo imposé par l'admin, que l'appareil ne peut plus changer,
-- et joueurs bannis, qui ne peuvent plus s'inscrire ni envoyer de partie avec cet identifiant.
alter table public.classement_joueurs add column if not exists pseudo_impose boolean not null default false;
create table if not exists public.classement_bannis (
  id uuid primary key,
  pseudo text not null,
  banni_le timestamptz not null default now()
);

-- Aucune lecture ni écriture directe depuis le site : seulement par les fonctions.
alter table public.classement_joueurs enable row level security;
alter table public.classement_parties enable row level security;
alter table public.classement_bannis enable row level security;
revoke all on public.classement_joueurs, public.classement_parties, public.classement_bannis from anon, authenticated;

create or replace function public.classement_lundi() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Europe/Paris')::date
$$;

-- Inscrit le joueur (ou met à jour son pseudo et son avatar si le jeton est le bon). Refusé s'il est banni ;
-- son pseudo ne change pas si l'admin l'a imposé.
create or replace function public.classement_inscrire(p_id uuid, p_jeton text, p_pseudo text, p_avatar text, p_couleur text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  empreinte bytea := sha256(convert_to(p_jeton, 'UTF8'));
begin
  if char_length(p_jeton) < 32 then return false; end if;
  if exists (select 1 from public.classement_bannis where id = p_id) then return false; end if;
  insert into public.classement_joueurs (id, jeton, pseudo, avatar, couleur)
  values (p_id, empreinte, p_pseudo, p_avatar, p_couleur)
  on conflict (id) do update
    set pseudo = case when public.classement_joueurs.pseudo_impose then public.classement_joueurs.pseudo else excluded.pseudo end,
        avatar = excluded.avatar, couleur = excluded.couleur, vu_le = now()
    where public.classement_joueurs.jeton = empreinte;
  return found;
end $$;

-- Ajoute une partie au classement de la semaine, avec le détail par thème (p_themes : [{"theme", "bonnes", "total"}, …]).
-- Si le détail est absent ou ne correspond pas aux totaux, la partie est gardée sans thème.
create or replace function public.classement_envoyer(p_id uuid, p_jeton text, p_niveau int, p_bonnes int, p_total int, p_themes jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_partie uuid := gen_random_uuid();
  v_semaine date := public.classement_lundi();
  v_valide boolean := false;
begin
  if not exists (select 1 from public.classement_joueurs where id = p_id and jeton = sha256(convert_to(p_jeton, 'UTF8'))) then
    return false;
  end if;
  if p_total not between 1 and 15 or p_bonnes not between 0 and p_total then return false; end if;
  -- Au plus 20 parties par heure et par joueur.
  if (select count(distinct partie) from public.classement_parties where joueur = p_id and jouee_le > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  if jsonb_typeof(p_themes) = 'array' and jsonb_array_length(p_themes) between 1 and 15 then
    -- Chaque valeur est vérifiée avant d'être lue comme un nombre (CASE : jamais de conversion d'une valeur abîmée).
    select bool_and(case when jsonb_typeof(t) = 'object'
                          and coalesce(t->>'theme', '') ~ '^[a-z-]{1,20}$'
                          and coalesce(t->>'bonnes', '') ~ '^[0-9]{1,2}$'
                          and coalesce(t->>'total', '') ~ '^[0-9]{1,2}$'
                     then (t->>'total')::int >= 1 and (t->>'bonnes')::int <= (t->>'total')::int
                     else false end)
           and coalesce(sum(case when coalesce(t->>'bonnes', '') ~ '^[0-9]{1,2}$' then (t->>'bonnes')::int end), -1) = p_bonnes
           and coalesce(sum(case when coalesce(t->>'total', '') ~ '^[0-9]{1,2}$' then (t->>'total')::int end), -1) = p_total
           and count(distinct t->>'theme') = count(*)
      into v_valide
      from jsonb_array_elements(p_themes) t;
  end if;
  if coalesce(v_valide, false) then
    insert into public.classement_parties (joueur, semaine, niveau, bonnes, total, partie, theme)
    select p_id, v_semaine, p_niveau, (t->>'bonnes')::int, (t->>'total')::int, v_partie, t->>'theme'
    from jsonb_array_elements(p_themes) t;
  else
    insert into public.classement_parties (joueur, semaine, niveau, bonnes, total, partie)
    values (p_id, v_semaine, p_niveau, p_bonnes, p_total, v_partie);
  end if;
  update public.classement_joueurs set vu_le = now() where id = p_id;
  -- Ménage, de temps en temps : parties de plus de 8 semaines, joueurs absents depuis un an.
  if random() < 0.02 then
    delete from public.classement_parties where semaine < public.classement_lundi() - 56;
    delete from public.classement_joueurs where vu_le < now() - interval '1 year';
  end if;
  return true;
end $$;

-- Ancienne version du site (encore en cache sur certains téléphones) : la partie est gardée sans thème.
create or replace function public.classement_envoyer(p_id uuid, p_jeton text, p_niveau int, p_bonnes int, p_total int)
returns boolean language sql security definer set search_path = '' as $$
  select public.classement_envoyer(p_id, p_jeton, p_niveau, p_bonnes, p_total, null::jsonb)
$$;

-- Retire le joueur et toutes ses parties du classement.
create or replace function public.classement_retirer(p_id uuid, p_jeton text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.classement_joueurs where id = p_id and jeton = sha256(convert_to(p_jeton, 'UTF8'));
  return found;
end $$;

-- Classement de la semaine pour un niveau, et pour un thème si p_theme est donné.
-- Il compte le taux de réussite, pas le nombre de parties : score = (bonnes + 5) / (questions + 10), comme si chacun
-- partait de 10 questions réussies à moitié. Un 3 sur 3 ne passe donc pas devant un 92 sur 100.
-- Il faut au moins 20 questions dans la semaine pour être classé (10 dans un thème). Renvoie les 100 premiers,
-- plus les joueurs demandés (ceux de l'appareil) où qu'ils soient, avec un rang vide s'ils ne sont pas encore classés.
drop function if exists public.classement_semaine(int, uuid[]);
create or replace function public.classement_semaine(p_niveau int, p_moi uuid[] default '{}', p_theme text default null)
returns table (rang bigint, joueur uuid, pseudo text, avatar text, couleur text, points bigint, total bigint, parties bigint, score numeric)
language sql stable security definer set search_path = '' as $$
  with totaux as (
    select p.joueur, sum(p.bonnes) as points, sum(p.total) as total, count(distinct p.partie) as parties, max(p.jouee_le) as derniere
    from public.classement_parties p
    where p.semaine = public.classement_lundi() and p.niveau = p_niveau and (p_theme is null or p.theme = p_theme)
    group by p.joueur
  ), notes as (
    select t.*, round((t.points + 5)::numeric / (t.total + 10), 4) as score,
           t.total >= case when p_theme is null then 20 else 10 end as classe
    from totaux t
  ), classes as (
    select case when n.classe then rank() over (partition by n.classe order by n.score desc) end as rang,
           n.joueur, j.pseudo, j.avatar, j.couleur, n.points, n.total, n.parties, n.score, n.derniere
    from notes n join public.classement_joueurs j on j.id = n.joueur
  )
  select rang, joueur, pseudo, avatar, couleur, points, total, parties, score from classes
  where rang <= 100 or joueur = any (coalesce(p_moi, '{}'))
  order by rang nulls last, score desc, derniere
  limit 120
$$;

-- Statistiques de toutes les parties, tous âges (page admin) : ni nom ni âge ; le profil (numéro au hasard) est facultatif.
-- Une ligne par joueur et par thème joué ; gardées un an.
create table if not exists public.stats_parties (
  id bigint generated always as identity primary key,
  partie uuid not null,
  jouee_le timestamptz not null default now(),
  niveau smallint not null check (niveau between 1 and 5),
  sorte text not null,
  theme text not null check (theme ~ '^[a-z-]{1,20}$'),
  bonnes smallint not null check (bonnes >= 0),
  total smallint not null
);
-- Sortes de parties et nombre de questions par ligne (posés à part pour mettre à jour une base déjà créée).
-- Une partie de survie n'a pas de longueur fixée : 500 questions au plus, avec une ligne par thème et par niveau atteint.
alter table public.stats_parties drop constraint if exists stats_parties_sorte_check;
alter table public.stats_parties add constraint stats_parties_sorte_check
  check (sorte in ('famille', 'solo', 'defi', 'distance', 'survie', 'revision'));
alter table public.stats_parties drop constraint if exists stats_parties_check;
alter table public.stats_parties add constraint stats_parties_check
  check (total between 1 and case when sorte = 'survie' then 500 else 15 end and bonnes <= total);
create index if not exists stats_parties_jouee on public.stats_parties (jouee_le);
alter table public.stats_parties enable row level security;
revoke all on public.stats_parties from anon, authenticated;

-- Profils de jeu, tous âges (page admin) : un numéro tiré au hasard sur l'appareil pour chaque profil, son avatar et son niveau.
-- Ni prénom, ni âge, et aucun lien avec l'inscription au classement. Effacés après un an sans partie.
create table if not exists public.stats_profils (
  id uuid primary key,
  avatar text not null check (char_length(avatar) between 1 and 8),
  couleur text check (couleur ~ '^[a-z-]{1,20}$'),
  niveau smallint not null check (niveau between 1 and 5),
  cree_le timestamptz not null default now(),
  vu_le timestamptz not null default now()
);
-- Temps passé (secondes) : la durée de la partie, partagée entre les joueurs et entre les thèmes au prorata des questions.
alter table public.stats_parties add column if not exists duree smallint check (duree between 0 and 7200);
alter table public.stats_parties add column if not exists profil uuid references public.stats_profils (id) on delete set null;
create index if not exists stats_parties_profil on public.stats_parties (profil, jouee_le);
alter table public.stats_profils enable row level security;
revoke all on public.stats_profils from anon, authenticated;

-- Ajoute le résultat d'un joueur (p_themes : [{"theme", "bonnes", "total"}, …], 15 questions au plus en tout, 500 en survie),
-- avec son profil s'il est donné (p_profil, p_avatar, p_couleur). Au plus 600 résultats par minute pour tout le site,
-- et 20 parties par heure pour un même profil.
-- En survie, chaque élément de p_themes peut porter son "niveau" (il monte pendant la partie) ; sinon c'est p_niveau, celui du joueur.
-- p_duree : secondes passées par ce joueur sur la partie (1 à 7200), facultatif.
drop function if exists public.stats_envoyer(int, text, jsonb);
drop function if exists public.stats_envoyer(int, text, jsonb, uuid, text, text);
create or replace function public.stats_envoyer(p_niveau int, p_sorte text, p_themes jsonb,
  p_profil uuid default null, p_avatar text default null, p_couleur text default null, p_duree int default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_valide boolean;
  v_profil uuid := null;
  v_total int;
  v_max int := case when p_sorte = 'survie' then 500 else 15 end;
  v_lignes int := case when p_sorte = 'survie' then 100 else 15 end;
  v_duree int := case when p_duree between 1 and 7200 then p_duree end;
begin
  if p_niveau not between 1 and 5 or p_sorte not in ('famille', 'solo', 'defi', 'distance', 'survie', 'revision') then return false; end if;
  if jsonb_typeof(p_themes) <> 'array' or jsonb_array_length(p_themes) not between 1 and v_lignes then return false; end if;
  select bool_and(case when jsonb_typeof(t) = 'object'
                        and coalesce(t->>'theme', '') ~ '^[a-z-]{1,20}$'
                        and coalesce(t->>'bonnes', '') ~ '^[0-9]{1,3}$'
                        and coalesce(t->>'total', '') ~ '^[0-9]{1,3}$'
                        and (t->>'niveau' is null or (p_sorte = 'survie' and t->>'niveau' ~ '^[1-5]$'))
                   then (t->>'total')::int between 1 and v_max and (t->>'bonnes')::int <= (t->>'total')::int
                   else false end)
         and count(distinct (t->>'theme', coalesce(t->>'niveau', p_niveau::text))) = count(*)
    into v_valide
    from jsonb_array_elements(p_themes) t;
  if not coalesce(v_valide, false) then return false; end if;
  select sum((t->>'total')::int) into v_total from jsonb_array_elements(p_themes) t;
  if v_total > v_max then return false; end if;
  if (select count(distinct partie) from public.stats_parties where jouee_le > now() - interval '1 minute') >= 600 then return false; end if;
  -- Profil : gardé seulement si l'avatar et la couleur sont valables ; sinon la partie reste anonyme.
  if p_profil is not null and char_length(coalesce(p_avatar, '')) between 1 and 8
     and (p_couleur is null or p_couleur ~ '^[a-z-]{1,20}$') then
    if (select count(distinct partie) from public.stats_parties where profil = p_profil and jouee_le > now() - interval '1 hour') >= 20 then
      return false;
    end if;
    insert into public.stats_profils (id, avatar, couleur, niveau) values (p_profil, p_avatar, p_couleur, p_niveau)
    on conflict (id) do update set avatar = excluded.avatar, couleur = excluded.couleur, niveau = excluded.niveau, vu_le = now();
    v_profil := p_profil;
  end if;
  insert into public.stats_parties (partie, niveau, sorte, theme, bonnes, total, profil, duree)
  select v.id, coalesce((t->>'niveau')::int, p_niveau), p_sorte, t->>'theme', (t->>'bonnes')::int, (t->>'total')::int, v_profil,
         round(v_duree::numeric * (t->>'total')::int / v_total)::int
  from jsonb_array_elements(p_themes) t, (select gen_random_uuid() as id) v;
  if random() < 0.01 then
    delete from public.stats_parties where jouee_le < now() - interval '1 year';
    delete from public.stats_profils where vu_le < now() - interval '1 year';
  end if;
  return true;
end $$;

-- Retire un profil et efface ses parties (profil supprimé sur l'appareil, ou « Tout effacer »).
create or replace function public.stats_oublier(p_profil uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.stats_parties where profil = p_profil;
  delete from public.stats_profils where id = p_profil;
  return found;
end $$;

revoke all on function public.classement_inscrire(uuid, text, text, text, text), public.classement_envoyer(uuid, text, int, int, int),
  public.classement_envoyer(uuid, text, int, int, int, jsonb), public.classement_retirer(uuid, text),
  public.classement_semaine(int, uuid[], text), public.stats_envoyer(int, text, jsonb, uuid, text, text, int), public.stats_oublier(uuid) from public;
grant execute on function public.classement_inscrire(uuid, text, text, text, text), public.classement_envoyer(uuid, text, int, int, int),
  public.classement_envoyer(uuid, text, int, int, int, jsonb), public.classement_retirer(uuid, text),
  public.classement_semaine(int, uuid[], text), public.stats_envoyer(int, text, jsonb, uuid, text, text, int), public.stats_oublier(uuid) to anon;
