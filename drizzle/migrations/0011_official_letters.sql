CREATE SEQUENCE IF NOT EXISTS public.official_letter_seq START 1001;
CREATE TABLE public.official_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_number text NOT NULL DEFAULT ('KK-' || nextval('public.official_letter_seq')::text),
  letter_date text NOT NULL DEFAULT '',
  recipient text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  attachments text NOT NULL DEFAULT '',
  signer_name text NOT NULL DEFAULT '',
  signer_title text NOT NULL DEFAULT '',
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT USAGE ON SEQUENCE public.official_letter_seq TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.official_letters TO authenticated;
GRANT ALL ON public.official_letters TO service_role;
ALTER TABLE public.official_letters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read letters" ON public.official_letters FOR SELECT TO authenticated USING (public.is_active_portal_staff());
CREATE POLICY "staff insert letters" ON public.official_letters FOR INSERT TO authenticated WITH CHECK (public.is_active_portal_staff() AND created_by = auth.uid());
CREATE POLICY "owner or admin update letters" ON public.official_letters FOR UPDATE TO authenticated USING (public.is_active_portal_staff() AND (created_by = auth.uid() OR public.is_app_admin())) WITH CHECK (public.is_active_portal_staff() AND (created_by = auth.uid() OR public.is_app_admin()));
CREATE POLICY "owner or admin delete letters" ON public.official_letters FOR DELETE TO authenticated USING (public.is_active_portal_staff() AND (created_by = auth.uid() OR public.is_app_admin()));