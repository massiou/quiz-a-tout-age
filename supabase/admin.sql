-- Page admin de Quiz à tout âge (admin.html) : statistiques du classement et modération.
-- À coller dans Supabase › SQL Editor › New query, puis Run, APRÈS supabase/classement.sql (peut être relancé sans rien perdre).
--
-- Connexion : un code reçu par e-mail (Supabase Auth). Toutes les fonctions ci-dessous vérifient d'abord que l'adresse
-- de la personne connectée est dans public.admin_comptes : un compte qui n'y est pas n'obtient rien.
-- Pour vous ajouter (une seule fois, dans le SQL Editor, avec votre adresse) :
--   insert into public.admin_comptes (email) values ('vous@exemple.fr') on conflict do nothing;

create table if not exists public.admin_comptes (
  email text primary key check (email = lower(email))
);
alter table public.admin_comptes enable row level security;
revoke all on public.admin_comptes from anon, authenticated;

-- La personne connectée est admin (adresse e-mail confirmée par Supabase Auth, présente dans admin_comptes).
create or replace function public.admin_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select true from public.admin_comptes a where a.email = lower(auth.jwt() ->> 'email') and auth.uid() is not null),
    false)
$$;

create or replace function public.admin_verifier() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.admin_ok() then raise exception 'réservé à l''admin' using errcode = '42501'; end if;
end $$;

-- Chiffres clés : joueurs inscrits, nouveaux, actifs et parties de la semaine, bannis.
create or replace function public.admin_resume() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  lundi date := public.classement_lundi();
  r jsonb;
begin
  perform public.admin_verifier();
  select jsonb_build_object(
    'joueurs', (select count(*) from public.classement_joueurs),
    'nouveaux_7j', (select count(*) from public.classement_joueurs where cree_le > now() - interval '7 days'),
    'actifs_semaine', (select count(distinct joueur) from public.classement_parties where semaine = lundi),
    'parties_semaine', (select count(distinct partie) from public.classement_parties where semaine = lundi),
    'questions_semaine', (select coalesce(sum(total), 0) from public.classement_parties where semaine = lundi),
    'bonnes_semaine', (select coalesce(sum(bonnes), 0) from public.classement_parties where semaine = lundi),
    'parties_8_semaines', (select count(distinct partie) from public.classement_parties),
    'bannis', (select count(*) from public.classement_bannis),
    -- Tous les joueurs, tous âges (statistiques anonymes) : une partie = le résultat d'un joueur.
    'tous_parties_semaine', (select count(distinct partie) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi),
    'tous_questions_semaine', (select coalesce(sum(total), 0) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi),
    'tous_bonnes_semaine', (select coalesce(sum(bonnes), 0) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi),
    -- Temps passé (secondes) et questions dont la durée est connue (les parties d'avant la mesure n'en ont pas).
    'tous_duree_semaine', (select coalesce(sum(duree), 0) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi),
    'tous_questions_minutees_semaine', (select coalesce(sum(total) filter (where duree is not null), 0) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi),
    'tous_depuis', (select min(jouee_le) from public.stats_parties),
    'profils', (select count(*) from public.stats_profils),
    'profils_actifs_semaine', (select count(distinct profil) from public.stats_parties where (jouee_le at time zone 'Europe/Paris')::date >= lundi)
  ) into r;
  return r;
end $$;

-- Parties jouées par jour (heure de Paris), tous joueurs (statistiques anonymes), sur les p_jours derniers jours (366 au plus).
-- joueurs : joueurs du classement (16 ans et plus) ce jour-là, les seuls qu'on peut distinguer.
drop function if exists public.admin_par_jour(int);
create or replace function public.admin_par_jour(p_jours int default 28)
returns table (jour date, parties bigint, joueurs bigint, questions bigint, bonnes bigint, duree bigint, questions_minutees bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  debut timestamptz := now() - make_interval(days => least(greatest(p_jours, 1), 366));
begin
  perform public.admin_verifier();
  return query
    with s as (
      select (p.jouee_le at time zone 'Europe/Paris')::date as jour, count(distinct p.partie) as parties,
             sum(p.total)::bigint as questions, sum(p.bonnes)::bigint as bonnes,
             coalesce(sum(p.duree), 0)::bigint as duree, coalesce(sum(p.total) filter (where p.duree is not null), 0)::bigint as minutees
      from public.stats_parties p where p.jouee_le > debut group by 1
    ), c as (
      select (p.jouee_le at time zone 'Europe/Paris')::date as jour, count(distinct p.joueur) as joueurs
      from public.classement_parties p where p.jouee_le > debut group by 1
    )
    select coalesce(s.jour, c.jour), coalesce(s.parties, 0), coalesce(c.joueurs, 0), coalesce(s.questions, 0), coalesce(s.bonnes, 0),
           coalesce(s.duree, 0), coalesce(s.minutees, 0)
    from s full join c on c.jour = s.jour order by 1;
end $$;

-- Réussite par niveau et par thème, tous joueurs (statistiques anonymes), sur les p_semaines dernières semaines (52 au plus).
-- La semaine en cours compte depuis lundi (heure de Paris). joueurs : parties distinctes (le nombre de joueurs n'est pas connu).
drop function if exists public.admin_reussite(int);
create or replace function public.admin_reussite(p_semaines int default 8)
returns table (niveau smallint, theme text, joueurs bigint, parties bigint, questions bigint, bonnes bigint, duree bigint, questions_minutees bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_verifier();
  return query
    select p.niveau, p.theme, count(distinct p.partie), count(distinct p.partie), sum(p.total)::bigint, sum(p.bonnes)::bigint,
           coalesce(sum(p.duree), 0)::bigint, coalesce(sum(p.total) filter (where p.duree is not null), 0)::bigint
    from public.stats_parties p
    where (p.jouee_le at time zone 'Europe/Paris')::date >= public.classement_lundi() - 7 * (least(greatest(p_semaines, 1), 52) - 1)
    group by 1, 2 order by 1, 2;
end $$;

-- Tous les joueurs inscrits, avec leur semaine et leurs 8 semaines, les plus récents d'abord.
create or replace function public.admin_joueurs()
returns table (id uuid, pseudo text, avatar text, couleur text, pseudo_impose boolean, cree_le timestamptz, vu_le timestamptz,
               parties_semaine bigint, questions_semaine bigint, bonnes_semaine bigint, parties bigint, questions bigint, bonnes bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  lundi date := public.classement_lundi();
begin
  perform public.admin_verifier();
  return query
    select j.id, j.pseudo, j.avatar, j.couleur, j.pseudo_impose, j.cree_le, j.vu_le,
           count(distinct p.partie) filter (where p.semaine = lundi),
           coalesce(sum(p.total) filter (where p.semaine = lundi), 0)::bigint,
           coalesce(sum(p.bonnes) filter (where p.semaine = lundi), 0)::bigint,
           count(distinct p.partie), coalesce(sum(p.total), 0)::bigint, coalesce(sum(p.bonnes), 0)::bigint
    from public.classement_joueurs j left join public.classement_parties p on p.joueur = j.id
    group by j.id order by j.vu_le desc
    limit 2000;
end $$;

create or replace function public.admin_bannis() returns table (id uuid, pseudo text, banni_le timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_verifier();
  return query select b.id, b.pseudo, b.banni_le from public.classement_bannis b order by b.banni_le desc;
end $$;

-- Impose un pseudo : l'appareil du joueur ne peut plus le changer (p_pseudo vide : rend la main à l'appareil).
create or replace function public.admin_renommer(p_id uuid, p_pseudo text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_verifier();
  if coalesce(btrim(p_pseudo), '') = '' then
    update public.classement_joueurs set pseudo_impose = false where id = p_id;
  else
    update public.classement_joueurs set pseudo = btrim(p_pseudo), pseudo_impose = true where id = p_id;
  end if;
  return found;
end $$;

-- Efface les parties de la semaine d'un joueur (score suspect). Il reste inscrit.
create or replace function public.admin_effacer_semaine(p_id uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  n bigint;
begin
  perform public.admin_verifier();
  delete from public.classement_parties where joueur = p_id and semaine = public.classement_lundi();
  get diagnostics n = row_count;
  return n;
end $$;

-- Bannit un joueur : il est retiré avec toutes ses parties, et son appareil ne peut plus le réinscrire.
create or replace function public.admin_bannir(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_pseudo text;
begin
  perform public.admin_verifier();
  delete from public.classement_joueurs where id = p_id returning pseudo into v_pseudo;
  if v_pseudo is null then return false; end if;
  insert into public.classement_bannis (id, pseudo) values (p_id, v_pseudo) on conflict (id) do nothing;
  return true;
end $$;

-- Lève le bannissement : le joueur sera réinscrit à sa prochaine partie (sans ses anciens scores).
create or replace function public.admin_debannir(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_verifier();
  delete from public.classement_bannis where id = p_id;
  return found;
end $$;

-- Tous les profils de jeu, tous niveaux (sans prénom), avec leur semaine et leur total, les plus récents d'abord.
-- (Mois : depuis le 1er du mois, heure de Paris. Total : depuis le début, les parties étant gardées un an.)
drop function if exists public.admin_profils();
create or replace function public.admin_profils()
returns table (id uuid, avatar text, couleur text, niveau smallint, cree_le timestamptz, vu_le timestamptz,
               parties_semaine bigint, questions_semaine bigint, bonnes_semaine bigint,
               parties_mois bigint, questions_mois bigint, bonnes_mois bigint, parties bigint, questions bigint, bonnes bigint,
               duree_semaine bigint, duree_mois bigint, duree bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  lundi date := public.classement_lundi();
  premier date := date_trunc('month', now() at time zone 'Europe/Paris')::date;
begin
  perform public.admin_verifier();
  return query
    select f.id, f.avatar, f.couleur, f.niveau, f.cree_le, f.vu_le,
           count(distinct p.partie) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= lundi),
           coalesce(sum(p.total) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= lundi), 0)::bigint,
           coalesce(sum(p.bonnes) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= lundi), 0)::bigint,
           count(distinct p.partie) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= premier),
           coalesce(sum(p.total) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= premier), 0)::bigint,
           coalesce(sum(p.bonnes) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= premier), 0)::bigint,
           count(distinct p.partie), coalesce(sum(p.total), 0)::bigint, coalesce(sum(p.bonnes), 0)::bigint,
           coalesce(sum(p.duree) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= lundi), 0)::bigint,
           coalesce(sum(p.duree) filter (where (p.jouee_le at time zone 'Europe/Paris')::date >= premier), 0)::bigint,
           coalesce(sum(p.duree), 0)::bigint
    from public.stats_profils f left join public.stats_parties p on p.profil = f.id
    group by f.id order by f.vu_le desc
    limit 5000;
end $$;

-- Supprime un profil et ses parties (profil de test, ou valeurs absurdes).
create or replace function public.admin_supprimer_profil(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_verifier();
  delete from public.stats_parties where profil = p_id;
  delete from public.stats_profils where id = p_id;
  return found;
end $$;

revoke all on function public.admin_ok(), public.admin_verifier(), public.admin_resume(), public.admin_par_jour(int),
  public.admin_reussite(int), public.admin_joueurs(), public.admin_bannis(), public.admin_renommer(uuid, text),
  public.admin_effacer_semaine(uuid), public.admin_bannir(uuid), public.admin_debannir(uuid),
  public.admin_profils(), public.admin_supprimer_profil(uuid) from public, anon;
grant execute on function public.admin_ok(), public.admin_resume(), public.admin_par_jour(int),
  public.admin_reussite(int), public.admin_joueurs(), public.admin_bannis(), public.admin_renommer(uuid, text),
  public.admin_effacer_semaine(uuid), public.admin_bannir(uuid), public.admin_debannir(uuid),
  public.admin_profils(), public.admin_supprimer_profil(uuid) to authenticated;
