-- IndusClip : schéma Supabase (tables ic_*). L'e-mail admin est masqué : remplacer ADMIN_EMAIL avant d'appliquer.
-- IndusClip : base de données (Supabase / Postgres)
-- Admin = le compte dont l'e-mail est défini ci-dessous.
create or replace function public.ic_is_admin() returns boolean language sql stable as $$
  select coalesce(auth.jwt()->>'email','') = 'ADMIN_EMAIL'
$$;

-- Réglages du site et ic_clips publics
create table if not exists public.ic_site_settings (key text primary key, value text, updated_at timestamptz default now());
create table if not exists public.ic_clips (
  id uuid primary key default gen_random_uuid(), title text not null, domain text not null, tag text, description text,
  video_url text not null, video_path text, published boolean default true, sort int default 0, created_at timestamptz default now());

-- Clients
create table if not exists public.ic_profiles (
  id uuid primary key references auth.users on delete cascade, prenom text, nom text, entreprise text, telephone text,
  offerts_restants int default 3, created_at timestamptz default now());

-- Commandes et suivi
create table if not exists public.ic_orders (
  id uuid primary key default gen_random_uuid(), client_id uuid references public.ic_profiles on delete cascade,
  titre text not null, formule text, nb_clips int default 1,
  statut text not null default 'recue' check (statut in ('recue','en_traitement','en_montage','a_valider','corrections','validee','annulee')),
  corrections_utilisees int default 0, echeance date, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.ic_order_events (
  id bigint generated always as identity primary key, order_id uuid references public.ic_orders on delete cascade,
  statut text, note text, par text default 'admin', at timestamptz default now());
create table if not exists public.ic_deliveries (
  id uuid primary key default gen_random_uuid(), order_id uuid references public.ic_orders on delete cascade,
  client_id uuid references public.ic_profiles on delete cascade, titre text, video_url text not null, video_path text,
  verdict text check (verdict in ('ok','corrections')), demande text, created_at timestamptz default now());

-- Demandes (messagerie) et ic_notifications
create table if not exists public.ic_tickets (
  id uuid primary key default gen_random_uuid(), client_id uuid references public.ic_profiles on delete cascade,
  categorie text not null, objet text not null check (char_length(objet) between 3 and 90),
  priorite int not null default 3, statut text not null default 'ouvert' check (statut in ('ouvert','repondu','resolu')),
  created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists public.ic_messages (
  id bigint generated always as identity primary key, ticket_id uuid references public.ic_tickets on delete cascade,
  auteur text not null check (auteur in ('client','admin')), corps text not null check (char_length(corps) between 1 and 2000),
  lu boolean default false, created_at timestamptz default now());
create table if not exists public.ic_notifications (
  id bigint generated always as identity primary key, client_id uuid references public.ic_profiles on delete cascade,
  titre text not null, lien text, lu boolean default false, created_at timestamptz default now());

-- Abonnements et paiements (remplis par Stripe)
create table if not exists public.ic_subscriptions (
  client_id uuid primary key references public.ic_profiles on delete cascade, formule text, statut text,
  prochaine_echeance date, stripe_customer text, stripe_subscription text, updated_at timestamptz default now());
create table if not exists public.ic_payments (
  id bigint generated always as identity primary key, client_id uuid references public.ic_profiles on delete cascade,
  date date default current_date, montant_ht numeric(10,2), libelle text, facture_url text);

-- Priorité automatique selon la catégorie (acheteurs en premier)
create or replace function public.ic_ticket_priorite() returns trigger language plpgsql as $$
begin
  new.priorite := case new.categorie when 'Commander' then 1 when 'Abonnement' then 1
    when 'Problème de paiement' then 2 when 'Réclamation' then 2 when 'Renseignement' then 3 else 4 end;
  return new;
end $$;
drop trigger if exists ic_t_ticket_prio on public.ic_tickets;
create trigger ic_t_ticket_prio before insert on public.ic_tickets for each row execute function public.ic_ticket_priorite();

-- Notification au client quand l'admin répond ou change le statut d'une commande
create or replace function public.ic_notif_reponse() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.auteur = 'admin' then
    insert into ic_notifications(client_id, titre, lien)
      select client_id, 'Nouvelle réponse : ' || objet, 'espace.html#messages' from ic_tickets where id = new.ticket_id;
    update ic_tickets set statut = 'repondu', updated_at = now() where id = new.ticket_id;
  else
    update ic_tickets set statut = 'ouvert', updated_at = now() where id = new.ticket_id;
  end if;
  return new;
end $$;
drop trigger if exists ic_t_notif_msg on public.ic_messages;
create trigger ic_t_notif_msg after insert on public.ic_messages for each row execute function public.ic_notif_reponse();

create or replace function public.ic_notif_commande() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.statut is distinct from old.statut then
    insert into ic_order_events(order_id, statut) values (new.id, new.statut);
    insert into ic_notifications(client_id, titre, lien) values (new.client_id,
      case new.statut when 'a_valider' then 'Votre clip est prêt : à vous de valider' when 'validee' then 'Commande validée, merci !'
        when 'en_montage' then 'Votre clip est en montage' when 'en_traitement' then 'Votre demande est prise en charge'
        when 'corrections' then 'Vos corrections sont en cours' else 'Votre commande a avancé' end, 'espace.html#commandes');
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists ic_t_notif_cmd on public.ic_orders;
create trigger ic_t_notif_cmd before update on public.ic_orders for each row execute function public.ic_notif_commande();

-- Profil créé automatiquement à l'inscription
create or replace function public.ic_nouveau_client() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'app','') <> 'indusclip' then return new; end if;
  insert into ic_profiles(id, prenom, nom, entreprise) values (new.id,
    new.raw_user_meta_data->>'prenom', new.raw_user_meta_data->>'nom', new.raw_user_meta_data->>'entreprise') on conflict do nothing;
  return new;
end $$;
drop trigger if exists ic_t_nouveau_client on auth.users;
create trigger ic_t_nouveau_client after insert on auth.users for each row execute function public.ic_nouveau_client();

-- Sécurité : chaque client ne voit que ses données, l'admin voit tout
alter table public.ic_site_settings enable row level security; alter table public.ic_clips enable row level security;
alter table public.ic_profiles enable row level security; alter table public.ic_orders enable row level security;
alter table public.ic_order_events enable row level security; alter table public.ic_deliveries enable row level security;
alter table public.ic_tickets enable row level security; alter table public.ic_messages enable row level security;
alter table public.ic_notifications enable row level security; alter table public.ic_subscriptions enable row level security;
alter table public.ic_payments enable row level security;

create policy "lecture publique réglages" on public.ic_site_settings for select using (true);
create policy "admin réglages" on public.ic_site_settings for all using (public.ic_is_admin()) with check (public.ic_is_admin());
create policy "lecture publique ic_clips" on public.ic_clips for select using (published or public.ic_is_admin());
create policy "admin ic_clips" on public.ic_clips for all using (public.ic_is_admin()) with check (public.ic_is_admin());

create policy "mon profil" on public.ic_profiles for select using (id = auth.uid() or public.ic_is_admin());
create policy "modifier mon profil" on public.ic_profiles for update using (id = auth.uid() or public.ic_is_admin());
create policy "mes commandes" on public.ic_orders for select using (client_id = auth.uid() or public.ic_is_admin());
create policy "admin commandes" on public.ic_orders for all using (public.ic_is_admin()) with check (public.ic_is_admin());
create policy "client valide" on public.ic_orders for update using (client_id = auth.uid()) with check (client_id = auth.uid() and statut in ('validee','corrections'));
create policy "historique" on public.ic_order_events for select using (public.ic_is_admin() or exists (select 1 from ic_orders o where o.id = order_id and o.client_id = auth.uid()));
create policy "mes livraisons" on public.ic_deliveries for select using (client_id = auth.uid() or public.ic_is_admin());
create policy "admin livraisons" on public.ic_deliveries for all using (public.ic_is_admin()) with check (public.ic_is_admin());
create policy "verdict client" on public.ic_deliveries for update using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "mes demandes" on public.ic_tickets for select using (client_id = auth.uid() or public.ic_is_admin());
create policy "nouvelle demande" on public.ic_tickets for insert with check (client_id = auth.uid());
create policy "admin demandes" on public.ic_tickets for update using (public.ic_is_admin());
create policy "ic_messages lus" on public.ic_messages for select using (public.ic_is_admin() or exists (select 1 from ic_tickets t where t.id = ticket_id and t.client_id = auth.uid()));
create policy "écrire client" on public.ic_messages for insert with check (auteur = 'client' and exists (select 1 from ic_tickets t where t.id = ticket_id and t.client_id = auth.uid()));
create policy "écrire admin" on public.ic_messages for insert with check (auteur = 'admin' and public.ic_is_admin());
create policy "mes ic_notifications" on public.ic_notifications for select using (client_id = auth.uid());
create policy "lire notification" on public.ic_notifications for update using (client_id = auth.uid());
create policy "mon abonnement" on public.ic_subscriptions for select using (client_id = auth.uid() or public.ic_is_admin());
create policy "mes paiements" on public.ic_payments for select using (client_id = auth.uid() or public.ic_is_admin());

-- Stockage des vidéos
insert into storage.buckets (id, name, public) values ('ic-clips', 'ic-clips', true) on conflict do nothing;
create policy "admin envoie vidéos" on storage.objects for insert with check (bucket_id = 'ic-clips' and public.ic_is_admin());
create policy "admin gère vidéos" on storage.objects for delete using (bucket_id = 'ic-clips' and public.ic_is_admin());

-- Correctif sécurité (migration indusclip_securite_fonctions)
create or replace function public.ic_is_admin() returns boolean language sql stable set search_path = public as $$
  select coalesce(auth.jwt()->>'email','') = 'ADMIN_EMAIL'
$$;
revoke execute on function public.ic_notif_commande() from anon, authenticated, public;
revoke execute on function public.ic_notif_reponse() from anon, authenticated, public;
revoke execute on function public.ic_nouveau_client() from anon, authenticated, public;
revoke execute on function public.ic_ticket_priorite() from anon, authenticated, public;
drop policy if exists "ic client valide" on public.ic_orders;
create or replace function public.ic_client_verdict(p_order uuid, p_statut text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_statut not in ('validee','corrections') then raise exception 'statut interdit'; end if;
  update ic_orders set statut = p_statut,
    corrections_utilisees = corrections_utilisees + case when p_statut = 'corrections' then 1 else 0 end
  where id = p_order and client_id = auth.uid() and statut = 'a_valider'
    and (p_statut = 'validee' or corrections_utilisees < 2);
  if not found then raise exception 'action impossible'; end if;
end $$;
revoke execute on function public.ic_client_verdict(uuid, text) from anon, public;
grant execute on function public.ic_client_verdict(uuid, text) to authenticated;

-- Admin lié à un compte précis (migration indusclip_admin_par_id_fixe) : remplacer ADMIN_UUID et ADMIN_EMAIL
create or replace function public.ic_is_admin() returns boolean language sql stable set search_path = public as $$
  select auth.uid() = 'ADMIN_UUID'::uuid and coalesce(auth.jwt()->>'email','') = 'ADMIN_EMAIL'
$$;

-- E-mails IndusClip (migration indusclip_emails_propres) : journal d'envoi + test « compte IndusClip ? » réservé au serveur
create table if not exists public.ic_email_log (
  id bigint generated always as identity primary key, email text not null, type text not null,
  ok boolean not null, erreur text, at timestamptz not null default now());
alter table public.ic_email_log enable row level security;
create policy "ic admin journal emails" on public.ic_email_log for select using (public.ic_is_admin());
create index if not exists ic_email_log_email_at on public.ic_email_log(email, type, at desc);
create or replace function public.ic_compte_indusclip(p_email text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u join public.ic_profiles p on p.id = u.id where lower(u.email) = lower(p_email))
$$;
revoke execute on function public.ic_compte_indusclip(text) from anon, authenticated, public;
grant execute on function public.ic_compte_indusclip(text) to service_role;
