-- =============================================================================
-- وصل (Wasl Chat) — حاويات التخزين وسياسات الوصول (Supabase Storage)
-- =============================================================================
-- نفّذ هذا الملف بعد schema.sql داخل Supabase SQL Editor.
-- هيكل مسارات الملفات داخل حاويات المحادثات:
--   {conversation_id}/{sender_user_id}/{filename}
-- هيكل مسارات الصور الرمزية:
--   {user_id}/{filename}
-- =============================================================================

-- دالة آمنة لتحويل النص إلى UUID دون رمي خطأ إذا كان المسار غير مطابق
create or replace function public.try_cast_uuid(p_value text)
returns uuid
language sql
immutable
as $$
  select case
    when p_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then p_value::uuid
    else null
  end;
$$;

-- 1. إنشاء حاويات التخزين مع قيود الحجم ونوع MIME
-- الصور الرمزية عامة للعرض السريع؛ جميع حاويات المحادثات خاصة (private) وتُعرض بروابط موقّعة (Signed URLs)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'avatars',
    'avatars',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'chat-images',
    'chat-images',
    false,
    10485760, -- 10 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'chat-videos',
    'chat-videos',
    false,
    52428800, -- 50 MB
    array['video/mp4', 'video/webm', 'video/quicktime']
  ),
  (
    'chat-voice-notes',
    'chat-voice-notes',
    false,
    15728640, -- 15 MB
    array['audio/webm', 'audio/mp4', 'audio/x-m4a', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/aac']
  ),
  (
    'chat-files',
    'chat-files',
    false,
    26214400, -- 25 MB
    array[
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/json',
      'application/zip',
      'application/x-zip-compressed',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- =============================================================================
-- 2. سياسات الوصول على storage.objects
-- =============================================================================

-- 2.1 حاوية الصور الرمزية (avatars)
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_owner_insert" on storage.objects;
create policy "avatars_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 2.2 حاويات المحادثات الخاصة (للأعضاء فقط)
drop policy if exists "chat_media_member_read" on storage.objects;
create policy "chat_media_member_read"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('chat-images', 'chat-videos', 'chat-voice-notes', 'chat-files')
    and public.is_conversation_member(public.try_cast_uuid((storage.foldername(name))[1]), auth.uid())
  );

drop policy if exists "chat_media_member_insert" on storage.objects;
create policy "chat_media_member_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('chat-images', 'chat-videos', 'chat-voice-notes', 'chat-files')
    and public.is_conversation_member(public.try_cast_uuid((storage.foldername(name))[1]), auth.uid())
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "chat_media_sender_delete" on storage.objects;
create policy "chat_media_sender_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('chat-images', 'chat-videos', 'chat-voice-notes', 'chat-files')
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_conversation_member(public.try_cast_uuid((storage.foldername(name))[1]), auth.uid())
  );
