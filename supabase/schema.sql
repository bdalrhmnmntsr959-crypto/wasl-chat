-- =============================================================================
-- وصل (Wasl Chat) — مخطط قاعدة البيانات الرئيسي (PostgreSQL / Supabase)
-- =============================================================================
-- نفّذ هذا الملف بالكامل داخل Supabase SQL Editor مرة واحدة.
-- آمن لإعادة التشغيل (Idempotent).
-- لا يحتوي هذا التطبيق على مكالمات صوتية أو فيديو (No WebRTC/Calls tables).
-- =============================================================================

-- 1. الامتدادات المطلوبة
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- 2. دالة تحديث updated_at تلقائياً
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 3. الجداول الأساسية (Relational Schema)
-- =============================================================================

-- 3.1 جدول المستخدمين (مرتبط بجدول auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) >= 2 and char_length(display_name) <= 60),
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 240),
  email text not null unique,
  status text not null default 'offline' check (status in ('online', 'away', 'offline')),
  last_seen_at timestamptz not null default now(),
  needs_onboarding boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_username_lower on public.users (lower(username));
create index if not exists idx_users_display_name_trgm on public.users using gin (display_name gin_trgm_ops);
create index if not exists idx_users_username_trgm on public.users using gin (username gin_trgm_ops);
create index if not exists idx_users_last_seen on public.users (last_seen_at desc);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- 3.2 جدول الأصدقاء وجهات الاتصال (Friendships / Contacts)
-- الترتيب المعياري (user_a_id < user_b_id) يمنع تكرار العلاقة بالاتجاه العكسي
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.users(id) on delete cascade,
  user_b_id uuid not null references public.users(id) on delete cascade,
  requester_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_friendships_distinct check (user_a_id <> user_b_id),
  constraint chk_friendships_order check (user_a_id < user_b_id),
  constraint chk_friendships_requester check (requester_id = user_a_id or requester_id = user_b_id),
  constraint uq_friendships_pair unique (user_a_id, user_b_id)
);

create index if not exists idx_friendships_user_a on public.friendships (user_a_id, status);
create index if not exists idx_friendships_user_b on public.friendships (user_b_id, status);

drop trigger if exists trg_friendships_updated_at on public.friendships;
create trigger trg_friendships_updated_at
  before update on public.friendships
  for each row execute function public.set_updated_at();

-- 3.3 جدول المحادثات الفردية (Conversations)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct' check (type in ('direct')),
  direct_pair_key text unique,
  last_message_id uuid,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_type text check (last_message_type in ('text', 'voice', 'image', 'video', 'file', 'link')),
  last_message_sender_id uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_conversations_last_message_at on public.conversations (last_message_at desc nulls last);

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- 3.4 جدول أعضاء المحادثة (Conversation Members)
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  primary key (conversation_id, user_id)
);

create index if not exists idx_conv_members_user on public.conversation_members (user_id);

-- 3.5 جدول الرسائل (Messages)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  type text not null default 'text' check (type in ('text', 'voice', 'image', 'video', 'file', 'link')),
  content text,
  file_url text,
  file_bucket text check (file_bucket in ('chat-images', 'chat-videos', 'chat-voice-notes', 'chat-files')),
  file_path text,
  file_name text,
  file_size bigint check (file_size is null or file_size > 0),
  mime_type text,
  audio_duration numeric(10, 2) check (audio_duration is null or audio_duration >= 0),
  link_preview jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_message_payload check (
    (type = 'text' and content is not null and char_length(trim(content)) > 0)
    or (type = 'link' and ((content is not null and char_length(trim(content)) > 0) or link_preview is not null))
    or (type in ('voice', 'image', 'video', 'file') and (file_path is not null or file_url is not null))
  )
);

create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at desc);
create index if not exists idx_messages_unread on public.messages (conversation_id, sender_id) where read_at is null;
create index if not exists idx_messages_sender on public.messages (sender_id);

drop trigger if exists trg_messages_updated_at on public.messages;
create trigger trg_messages_updated_at
  before update on public.messages
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 4. دوال مساعدة آمنة (Security Definer Helpers)
-- =============================================================================

-- التحقق من عضوية مستخدم في محادثة دون التسبب في Infinite Recursion في RLS
create or replace function public.is_conversation_member(p_conversation_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = p_user_id
  );
$$;

-- توليد اسم مستخدم فريد وصالح من النص أو البريد
create or replace function public.generate_unique_username(p_seed text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix integer := 0;
begin
  v_base := lower(regexp_replace(coalesce(p_seed, 'user'), '[^a-z0-9_]+', '_', 'g'));
  v_base := trim(both '_' from v_base);
  if char_length(v_base) < 3 then
    v_base := 'user_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  end if;
  v_base := left(v_base, 18);

  v_candidate := v_base;
  while exists (select 1 from public.users where lower(username) = lower(v_candidate)) loop
    v_suffix := v_suffix + 1;
    v_candidate := left(v_base, 18) || '_' || floor(random() * 900 + 100)::int::text;
    if v_suffix > 20 then
      v_candidate := 'u_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
      exit;
    end if;
  end loop;

  return v_candidate;
end;
$$;

-- =============================================================================
-- 5. المشغلات (Triggers) للمصادقة وتحديث المحادثات
-- =============================================================================

-- إنشاء سجل public.users تلقائياً عند التسجيل عبر البريد أو Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_raw_name text;
  v_display_name text;
  v_raw_username text;
  v_username text;
  v_avatar text;
  v_provider text;
  v_needs_onboarding boolean := false;
begin
  v_provider := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
  v_raw_name := coalesce(
    nullif(trim(v_meta ->> 'display_name'), ''),
    nullif(trim(v_meta ->> 'full_name'), ''),
    nullif(trim(v_meta ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );
  v_display_name := left(v_raw_name, 60);
  if char_length(v_display_name) < 2 then
    v_display_name := 'مستخدم وصل';
  end if;

  v_raw_username := nullif(trim(lower(v_meta ->> 'username')), '');
  if v_raw_username is null or v_raw_username !~ '^[a-z0-9_]{3,24}$' then
    v_username := public.generate_unique_username(split_part(coalesce(new.email, 'user'), '@', 1));
    if v_provider = 'google' then
      v_needs_onboarding := true;
    end if;
  else
    if exists (select 1 from public.users where lower(username) = v_raw_username) then
      v_username := public.generate_unique_username(v_raw_username);
      v_needs_onboarding := true;
    else
      v_username := v_raw_username;
    end if;
  end if;

  v_avatar := coalesce(
    nullif(trim(v_meta ->> 'avatar_url'), ''),
    nullif(trim(v_meta ->> 'picture'), '')
  );

  insert into public.users (
    id,
    display_name,
    username,
    avatar_url,
    email,
    status,
    last_seen_at,
    needs_onboarding
  ) values (
    new.id,
    v_display_name,
    v_username,
    v_avatar,
    lower(new.email),
    'online',
    now(),
    v_needs_onboarding
  )
  on conflict (id) do update set
    email = excluded.email,
    avatar_url = coalesce(public.users.avatar_url, excluded.avatar_url);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- مزامنة البريد الإلكتروني إذا تغيّر في auth.users
create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    update public.users
    set email = lower(new.email)
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email on auth.users
  for each row execute function public.handle_auth_user_updated();

-- تحديث معاينة آخر رسالة في جدول conversations عند إدراج رسالة جديدة
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preview text;
begin
  v_preview := case new.type
    when 'text' then left(regexp_replace(coalesce(new.content, ''), '\s+', ' ', 'g'), 140)
    when 'voice' then 'رسالة صوتية'
    when 'image' then coalesce(nullif(left(trim(coalesce(new.content, '')), 100), ''), 'صورة')
    when 'video' then coalesce(nullif(left(trim(coalesce(new.content, '')), 100), ''), 'فيديو')
    when 'file' then coalesce(nullif(left(trim(coalesce(new.file_name, '')), 100), ''), 'ملف')
    when 'link' then coalesce(
      nullif(left(trim(coalesce(new.link_preview ->> 'title', '')), 120), ''),
      nullif(left(trim(coalesce(new.content, '')), 120), ''),
      'رابط'
    )
    else 'رسالة'
  end;

  update public.conversations
  set
    last_message_id = new.id,
    last_message_at = new.created_at,
    last_message_preview = v_preview,
    last_message_type = new.type,
    last_message_sender_id = new.sender_id,
    updated_at = now()
  where id = new.conversation_id;

  -- تحديث وقت القراءة للمرسل نفسه
  update public.conversation_members
  set last_read_at = greatest(last_read_at, new.created_at)
  where conversation_id = new.conversation_id
    and user_id = new.sender_id;

  return new;
end;
$$;

drop trigger if exists trg_messages_after_insert on public.messages;
create trigger trg_messages_after_insert
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- =============================================================================
-- 6. دوال API الداخلية (RPC Functions)
-- =============================================================================

-- 6.1 البحث عن المستخدمين بالاسم الظاهر أو اسم المستخدم (دون كشف البريد الإلكتروني)
create or replace function public.search_users(p_query text, p_limit integer default 20)
returns table (
  id uuid,
  display_name text,
  username text,
  avatar_url text,
  bio text,
  status text,
  last_seen_at timestamptz,
  friendship_id uuid,
  friendship_status text,
  friendship_requester_id uuid
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_q text := trim(both ' @' from coalesce(p_query, ''));
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_q) = 0 then
    return;
  end if;

  return query
  select
    u.id,
    u.display_name,
    u.username,
    u.avatar_url,
    u.bio,
    u.status,
    u.last_seen_at,
    f.id as friendship_id,
    f.status as friendship_status,
    f.requester_id as friendship_requester_id
  from public.users u
  left join public.friendships f
    on f.user_a_id = least(v_me, u.id)
   and f.user_b_id = greatest(v_me, u.id)
  where u.id <> v_me
    and (
      u.display_name ilike '%' || v_q || '%'
      or u.username ilike '%' || v_q || '%'
    )
  order by
    case when lower(u.username) = lower(v_q) then 0
         when lower(u.username) like lower(v_q) || '%' then 1
         when lower(u.display_name) like lower(v_q) || '%' then 2
         else 3
    end,
    u.last_seen_at desc
  limit least(greatest(p_limit, 1), 50);
end;
$$;

-- 6.2 إضافة صديق / جهة اتصال بنقرة واحدة (مع إنشاء أو استرجاع محادثة مباشرة اختيارياً)
create or replace function public.add_friend_one_click(p_target_user_id uuid)
returns table (
  friendship_id uuid,
  status text,
  conversation_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
  v_friendship_id uuid;
  v_status text;
  v_conv_id uuid;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if p_target_user_id is null or p_target_user_id = v_me then
    raise exception 'Invalid target user';
  end if;
  if not exists (select 1 from public.users where id = p_target_user_id) then
    raise exception 'User not found';
  end if;

  v_a := least(v_me, p_target_user_id);
  v_b := greatest(v_me, p_target_user_id);

  insert into public.friendships (user_a_id, user_b_id, requester_id, status)
  values (v_a, v_b, v_me, 'accepted')
  on conflict (user_a_id, user_b_id) do update
  set status = case
    when public.friendships.status = 'blocked' then public.friendships.status
    else 'accepted'
  end,
  updated_at = now()
  returning id, public.friendships.status into v_friendship_id, v_status;

  if v_status = 'accepted' then
    select public.get_or_create_direct_conversation(p_target_user_id) into v_conv_id;
  end if;

  return query select v_friendship_id, v_status, v_conv_id;
end;
$$;

-- 6.3 إنشاء أو استرجاع المحادثة الفردية بين مستخدمين (آمنة ضد Race Condition)
create or replace function public.get_or_create_direct_conversation(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_a uuid;
  v_b uuid;
  v_key text;
  v_conv_id uuid;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception 'Invalid conversation peer';
  end if;
  if not exists (select 1 from public.users where id = p_other_user_id) then
    raise exception 'Peer user not found';
  end if;

  -- التأكد من عدم وجود حظر
  if exists (
    select 1 from public.friendships
    where user_a_id = least(v_me, p_other_user_id)
      and user_b_id = greatest(v_me, p_other_user_id)
      and status = 'blocked'
  ) then
    raise exception 'Cannot start conversation with blocked user';
  end if;

  v_a := least(v_me, p_other_user_id);
  v_b := greatest(v_me, p_other_user_id);
  v_key := v_a::text || ':' || v_b::text;

  insert into public.conversations (type, direct_pair_key)
  values ('direct', v_key)
  on conflict (direct_pair_key) do nothing
  returning id into v_conv_id;

  if v_conv_id is null then
    select id into v_conv_id
    from public.conversations
    where direct_pair_key = v_key;
  end if;

  insert into public.conversation_members (conversation_id, user_id)
  values (v_conv_id, v_a), (v_conv_id, v_b)
  on conflict (conversation_id, user_id) do nothing;

  return v_conv_id;
end;
$$;

-- 6.4 جلب قائمة محادثات المستخدم الحالي مع بيانات الطرف الآخر وعدد الرسائل غير المقروءة
create or replace function public.get_user_conversations()
returns table (
  conversation_id uuid,
  type text,
  last_message_id uuid,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_type text,
  last_message_sender_id uuid,
  unread_count bigint,
  muted boolean,
  created_at timestamptz,
  peer_id uuid,
  peer_display_name text,
  peer_username text,
  peer_avatar_url text,
  peer_bio text,
  peer_status text,
  peer_last_seen_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id as conversation_id,
    c.type,
    c.last_message_id,
    c.last_message_at,
    c.last_message_preview,
    c.last_message_type,
    c.last_message_sender_id,
    (
      select count(*)
      from public.messages m
      where m.conversation_id = c.id
        and m.sender_id <> auth.uid()
        and m.read_at is null
    ) as unread_count,
    my_cm.muted,
    c.created_at,
    peer.id as peer_id,
    peer.display_name as peer_display_name,
    peer.username as peer_username,
    peer.avatar_url as peer_avatar_url,
    peer.bio as peer_bio,
    peer.status as peer_status,
    peer.last_seen_at as peer_last_seen_at
  from public.conversation_members my_cm
  join public.conversations c on c.id = my_cm.conversation_id
  join public.conversation_members peer_cm
    on peer_cm.conversation_id = c.id
   and peer_cm.user_id <> auth.uid()
  join public.users peer on peer.id = peer_cm.user_id
  where my_cm.user_id = auth.uid()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

-- 6.5 جلب قائمة الأصدقاء وطلبات الصداقة
create or replace function public.get_friends_list()
returns table (
  friendship_id uuid,
  status text,
  requester_id uuid,
  created_at timestamptz,
  peer_id uuid,
  peer_display_name text,
  peer_username text,
  peer_avatar_url text,
  peer_bio text,
  peer_status text,
  peer_last_seen_at timestamptz,
  conversation_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  select
    f.id as friendship_id,
    f.status,
    f.requester_id,
    f.created_at,
    peer.id as peer_id,
    peer.display_name as peer_display_name,
    peer.username as peer_username,
    peer.avatar_url as peer_avatar_url,
    peer.bio as peer_bio,
    peer.status as peer_status,
    peer.last_seen_at as peer_last_seen_at,
    c.id as conversation_id
  from public.friendships f
  join public.users peer
    on peer.id = case when f.user_a_id = auth.uid() then f.user_b_id else f.user_a_id end
  left join public.conversations c
    on c.direct_pair_key = f.user_a_id::text || ':' || f.user_b_id::text
  where (f.user_a_id = auth.uid() or f.user_b_id = auth.uid())
    and f.status <> 'blocked'
  order by f.updated_at desc;
$$;

-- 6.6 تحديد جميع رسائل الطرف الآخر كمقروءة داخل محادثة
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_updated integer;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_conversation_member(p_conversation_id, v_me) then
    raise exception 'Not a member of this conversation';
  end if;

  update public.messages
  set read_at = now()
  where conversation_id = p_conversation_id
    and sender_id <> v_me
    and read_at is null;

  get diagnostics v_updated = row_count;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = v_me;

  return v_updated;
end;
$$;

-- 6.7 تحديث حالة الاتصال وآخر ظهور
create or replace function public.update_my_presence(p_status text default 'online')
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if p_status not in ('online', 'away', 'offline') then
    raise exception 'Invalid status';
  end if;

  update public.users
  set
    status = p_status,
    last_seen_at = now()
  where id = auth.uid();
end;
$$;

-- 6.8 حذف صداقة (أو رفض طلب)
create or replace function public.remove_friendship(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  delete from public.friendships
  where id = p_friendship_id
    and (user_a_id = auth.uid() or user_b_id = auth.uid());

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

-- =============================================================================
-- 7. سياسات أمان مستوى الصف (Row Level Security — RLS)
-- =============================================================================

alter table public.users enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- 7.1 users: المستخدم يقرأ ويعدّل ملفه الشخصي فقط (حماية خصوصية البريد الإلكتروني)
-- البيانات العامة لبقية المستخدمين تُعرض عبر دوال RPC الآمنة أعلاه.
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
  on public.users for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
  on public.users for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 7.2 friendships
drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own"
  on public.friendships for select
  to authenticated
  using (auth.uid() = user_a_id or auth.uid() = user_b_id);

drop policy if exists "friendships_insert_own" on public.friendships;
create policy "friendships_insert_own"
  on public.friendships for insert
  to authenticated
  with check (
    requester_id = auth.uid()
    and (auth.uid() = user_a_id or auth.uid() = user_b_id)
  );

drop policy if exists "friendships_update_own" on public.friendships;
create policy "friendships_update_own"
  on public.friendships for update
  to authenticated
  using (auth.uid() = user_a_id or auth.uid() = user_b_id)
  with check (auth.uid() = user_a_id or auth.uid() = user_b_id);

drop policy if exists "friendships_delete_own" on public.friendships;
create policy "friendships_delete_own"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = user_a_id or auth.uid() = user_b_id);

-- 7.3 conversations
drop policy if exists "conversations_select_member" on public.conversations;
create policy "conversations_select_member"
  on public.conversations for select
  to authenticated
  using (public.is_conversation_member(id, auth.uid()));

-- 7.4 conversation_members
drop policy if exists "conv_members_select_member" on public.conversation_members;
create policy "conv_members_select_member"
  on public.conversation_members for select
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "conv_members_update_own" on public.conversation_members;
create policy "conv_members_update_own"
  on public.conversation_members for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 7.5 messages
drop policy if exists "messages_select_member" on public.messages;
create policy "messages_select_member"
  on public.messages for select
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "messages_insert_member" on public.messages;
create policy "messages_insert_member"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

-- تعديل الرسائل مباشرة متاح للمرسل فقط؛ تحديث حالة القراءة (read_at) يتم حصراً عبر دالة mark_conversation_read
drop policy if exists "messages_update_read_or_sender" on public.messages;
create policy "messages_update_read_or_sender"
  on public.messages for update
  to authenticated
  using (sender_id = auth.uid() and public.is_conversation_member(conversation_id, auth.uid()))
  with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "messages_delete_sender" on public.messages;
create policy "messages_delete_sender"
  on public.messages for delete
  to authenticated
  using (sender_id = auth.uid() and public.is_conversation_member(conversation_id, auth.uid()));

-- =============================================================================
-- 8. الصلاحيات (Grants) على دوال RPC
-- =============================================================================
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;
grant execute on function public.search_users(text, integer) to authenticated;
grant execute on function public.add_friend_one_click(uuid) to authenticated;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.get_user_conversations() to authenticated;
grant execute on function public.get_friends_list() to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.update_my_presence(text) to authenticated;
grant execute on function public.remove_friendship(uuid) to authenticated;

-- =============================================================================
-- 9. تفعيل البث اللحظي (Supabase Realtime)
-- =============================================================================
alter table public.messages replica identity full;
alter table public.friendships replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
    ) then
      alter publication supabase_realtime add table public.conversations;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'friendships'
    ) then
      alter publication supabase_realtime add table public.friendships;
    end if;
  end if;
end $$;
