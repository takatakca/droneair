-- Client A / client B isolation. Any failed check raises and stops psql.
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'client'), ('00000000-0000-0000-0000-00000000000b', 'client');
INSERT INTO public.clients (id, name) VALUES
  ('10000000-0000-0000-0000-00000000000a', 'A'), ('10000000-0000-0000-0000-00000000000b', 'B');
INSERT INTO public.client_memberships (client_id, user_id) VALUES
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b');
INSERT INTO public.client_projects (client_id, title) VALUES
  ('10000000-0000-0000-0000-00000000000a', 'pa'), ('10000000-0000-0000-0000-00000000000b', 'pb');
INSERT INTO public.client_files (id, client_id, storage_path, display_name, is_visible_to_client, is_archived, upload_verified) VALUES
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'a/ok', 'ok', true, false, true),
  ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-00000000000a', 'a/hidden', 'h', false, false, true),
  ('20000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-00000000000a', 'a/archived', 'r', true, true, true),
  ('20000000-0000-0000-0000-0000000000a3', '10000000-0000-0000-0000-00000000000a', 'a/unverified', 'u', true, false, false),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'b/ok', 'ok', true, false, true);
INSERT INTO public.client_file_events (client_file_id, user_id, event_type) VALUES
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'download'),
  ('20000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'download');
INSERT INTO public.mission_requests (name, email, telephone, project_location, service_type, description)
  VALUES ('n', 'n@example.test', '0', 'x', 'y', 'z');

CREATE FUNCTION public.expect(label text, query text, wanted bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE got bigint;
BEGIN
  EXECUTE query INTO got;
  IF got IS DISTINCT FROM wanted THEN RAISE EXCEPTION '% : expected %, got %', label, wanted, got; END IF;
END $$;
-- Statements that must be refused (error) or change nothing.
CREATE FUNCTION public.expect_blocked(label text, statement text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  BEGIN
    EXECUTE statement;
    GET DIAGNOSTICS n = ROW_COUNT;
  EXCEPTION WHEN insufficient_privilege THEN RETURN;
  END;
  IF n <> 0 THEN RAISE EXCEPTION '% : % row(s) changed', label, n; END IF;
END $$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
SELECT public.expect('A clients', $q$SELECT count(*) FROM public.clients$q$, 1);
SELECT public.expect('A projects', $q$SELECT count(*) FROM public.client_projects WHERE title = 'pa'$q$, 1);
SELECT public.expect('A projects total', $q$SELECT count(*) FROM public.client_projects$q$, 1);
SELECT public.expect('A visible files only', $q$SELECT count(*) FROM public.client_files$q$, 1);
SELECT public.expect('A memberships', $q$SELECT count(*) FROM public.client_memberships$q$, 1);
SELECT public.expect('A roles', $q$SELECT count(*) FROM public.user_roles$q$, 1);
SELECT public.expect('A profiles', $q$SELECT count(*) FROM public.profiles$q$, 1);
SELECT public.expect('A events', $q$SELECT count(*) FROM public.client_file_events$q$, 1);
SELECT public.expect('A leads', $q$SELECT count(*) FROM public.mission_requests$q$, 0);
SELECT public.expect('A probes B membership', $q$SELECT count(*) FROM (SELECT 1 WHERE public.is_client_member('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b')) s$q$, 0);
SELECT public.expect_blocked('self-promote', $q$INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-00000000000a', 'admin')$q$);
SELECT public.expect_blocked('join B', $q$INSERT INTO public.client_memberships (client_id, user_id) VALUES ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')$q$);
SELECT public.expect_blocked('rename B', $q$UPDATE public.clients SET name = 'x'$q$);
SELECT public.expect_blocked('publish hidden file', $q$UPDATE public.client_files SET is_visible_to_client = true$q$);
SELECT public.expect_blocked('delete files', $q$DELETE FROM public.client_files$q$);
SELECT public.expect_blocked('change profile email', $q$UPDATE public.profiles SET email = 'x@example.test'$q$);
SELECT public.expect_blocked('edit B profile', $q$UPDATE public.profiles SET first_name = 'x' WHERE id = '00000000-0000-0000-0000-00000000000b'$q$);

SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
SELECT public.expect('B files', $q$SELECT count(*) FROM public.client_files WHERE storage_path = 'b/ok'$q$, 1);
SELECT public.expect('B files total', $q$SELECT count(*) FROM public.client_files$q$, 1);

RESET ROLE;
SET ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', false);
SELECT public.expect('anon clients', $q$SELECT count(*) FROM public.clients$q$, 0);
SELECT public.expect('anon files', $q$SELECT count(*) FROM public.client_files$q$, 0);
SELECT public.expect('anon profiles', $q$SELECT count(*) FROM public.profiles$q$, 0);
SELECT public.expect('anon leads', $q$SELECT count(*) FROM public.mission_requests$q$, 0);
SELECT public.expect_blocked('anon lead insert', $q$INSERT INTO public.mission_requests (name, email, telephone, project_location, service_type, description) VALUES ('n','n','0','x','y','z')$q$);
RESET ROLE;
\echo RLS_ISOLATION_PASS
