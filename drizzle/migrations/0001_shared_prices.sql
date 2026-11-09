CREATE TABLE public.shared_prices (
  id text PRIMARY KEY,
  prices jsonb NOT NULL DEFAULT '{}'::jsonb,
  timestamps jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.shared_prices TO anon, authenticated;
GRANT ALL ON public.shared_prices TO service_role;
ALTER TABLE public.shared_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read company prices" ON public.shared_prices FOR SELECT TO anon, authenticated USING (id = 'company');
CREATE POLICY "insert company prices" ON public.shared_prices FOR INSERT TO anon, authenticated WITH CHECK (id = 'company');
CREATE POLICY "update company prices" ON public.shared_prices FOR UPDATE TO anon, authenticated USING (id = 'company') WITH CHECK (id = 'company');
INSERT INTO public.shared_prices (id) VALUES ('company');