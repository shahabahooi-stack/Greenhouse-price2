CREATE TABLE public.ai_review_gateway_state (id text PRIMARY KEY, status integer NOT NULL, message text NOT NULL, blocked boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.ai_review_gateway_state TO service_role;
ALTER TABLE public.ai_review_gateway_state ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ai_review_gateway_state IS 'Server-only persistent AI gateway denial state; no user inputs or pricing data stored.';