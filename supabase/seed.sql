-- =============================================================================
-- وصل (Wasl Chat) — ملاحظات بيانات الاختبار والتحقق
-- =============================================================================
-- لا تقم بإدراج صفوف مباشرة في auth.users يدوياً عبر SQL لتجنب تعارضات GoTrue.
-- بدلاً من ذلك:
--   1. افتح التطبيق في متصفحين (أو نافذة عادية + متصفح خفي).
--   2. أنشئ حسابين عبر صفحة /register أو زر Google OAuth:
--        - الحساب الأول:  sara@example.com  (@sara_dev)
--        - الحساب الثاني: omar@example.com  (@omar_design)
--   3. سيتم إنشاء صفوفهما تلقائياً في public.users بواسطة trigger: on_auth_user_created.
--   4. نفّذ الاستعلامات التالية في SQL Editor للتحقق من سلامة الجداول والسياسات:
-- =============================================================================

-- التحقق من الجداول
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('users', 'friendships', 'conversations', 'conversation_members', 'messages')
order by table_name;

-- التحقق من حاويات التخزين وحدود الحجم
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('avatars', 'chat-images', 'chat-videos', 'chat-voice-notes', 'chat-files')
order by id;

-- التحقق من تفعيل RLS على جميع الجداول
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('users', 'friendships', 'conversations', 'conversation_members', 'messages')
order by tablename;

-- التحقق من إدراج الجداول في قناة Supabase Realtime
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
order by tablename;
