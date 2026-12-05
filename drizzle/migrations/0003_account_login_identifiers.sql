CREATE TABLE public.login_identifiers (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 username text UNIQUE,
 phone text UNIQUE NOT NULL
);
GRANT SELECT ON public.login_identifiers TO authenticated;
GRANT ALL ON public.login_identifiers TO service_role;
ALTER TABLE public.login_identifiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own login identifiers" ON public.login_identifiers FOR SELECT TO authenticated USING (user_id = auth.uid());
INSERT INTO public.login_identifiers(user_id, phone)
SELECT id, phone FROM public.profiles p WHERE phone ~ '^\+[1-9][0-9]{6,14}$' AND (SELECT count(*) FROM public.profiles p2 WHERE p2.phone = p.phone) = 1;
CREATE TABLE public.login_attempt_limits (
 key text PRIMARY KEY,
 window_start timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 1
);
GRANT ALL ON public.login_attempt_limits TO service_role;
ALTER TABLE public.login_attempt_limits ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.consume_login_attempt(_key text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
 INSERT INTO public.login_attempt_limits(key) VALUES (_key)
 ON CONFLICT(key) DO UPDATE SET
 attempts = CASE WHEN login_attempt_limits.window_start < now() - interval '15 minutes' THEN 1 ELSE login_attempt_limits.attempts + 1 END,
 window_start = CASE WHEN login_attempt_limits.window_start < now() - interval '15 minutes' THEN now() ELSE login_attempt_limits.window_start END
 RETURNING attempts INTO n;
 RETURN n <= 15;
END $$;
REVOKE ALL ON FUNCTION public.consume_login_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_login_attempt(text) TO service_role;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 _code text; _ref uuid;
 _given text := nullif(trim(NEW.raw_user_meta_data->>'invite_code'), '');
 _username text := nullif(lower(trim(NEW.raw_user_meta_data->>'username')), '');
 _phone text := NEW.raw_user_meta_data->>'phone';
 _name text := trim(NEW.raw_user_meta_data->>'first_name');
BEGIN
 IF _username IS NOT NULL THEN
  IF _username !~ '^[a-z][a-z0-9_]{2,29}$' OR _phone IS NULL OR _phone !~ '^\+[1-9][0-9]{6,14}$' OR _name IS NULL OR length(_name) NOT BETWEEN 1 AND 100 OR NEW.email <> _username || '@accounts.vwmarkets.invalid' THEN
   RAISE EXCEPTION 'Invalid account details';
  END IF;
 END IF;
 IF _given IS NOT NULL THEN
  SELECT id INTO _ref FROM public.profiles WHERE invite_code = _given;
  IF _ref IS NULL THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
 END IF;
 LOOP
  _code := lpad((floor(random() * 1000000))::int::text, 6, '0');
  EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE invite_code = _code);
 END LOOP;
 INSERT INTO public.profiles(id,email,first_name,middle_name,last_name,phone,country,invite_code,referred_by)
 VALUES(NEW.id,CASE WHEN _username IS NULL THEN NEW.email ELSE NULL END,_name,NEW.raw_user_meta_data->>'middle_name',NEW.raw_user_meta_data->>'last_name',_phone,NEW.raw_user_meta_data->>'country',_code,_ref);
 IF _username IS NOT NULL THEN
  INSERT INTO public.login_identifiers(user_id, username, phone) VALUES(NEW.id, _username, _phone);
 END IF;
 RETURN NEW;
END $$;