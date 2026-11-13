CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_person text NOT NULL DEFAULT '',
  national_id text NOT NULL DEFAULT '',
  economic_code text NOT NULL DEFAULT '',
  mobile text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  province text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  bank_name text NOT NULL DEFAULT '',
  account_holder text NOT NULL DEFAULT '',
  card_number text NOT NULL DEFAULT '',
  sheba text NOT NULL DEFAULT '',
  payment_terms text NOT NULL DEFAULT 'cash',
  categories text[] NOT NULL DEFAULT '{}',
  brands text NOT NULL DEFAULT '',
  rating smallint NOT NULL DEFAULT 3 CHECK (rating BETWEEN 1 AND 5),
  is_active boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.suppliers TO authenticated;
GRANT ALL ON public.suppliers TO service_role;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY suppliers_read ON public.suppliers FOR SELECT TO authenticated
  USING (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement','engineering','sales','factory','accountant']::app_role[]));
CREATE POLICY suppliers_insert ON public.suppliers FOR INSERT TO authenticated
  WITH CHECK (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement']::app_role[]));
CREATE POLICY suppliers_update ON public.suppliers FOR UPDATE TO authenticated
  USING (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement']::app_role[]))
  WITH CHECK (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement']::app_role[]));
CREATE POLICY suppliers_delete ON public.suppliers FOR DELETE TO authenticated USING (public.is_app_admin());

CREATE TABLE public.supplier_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  item_key text NOT NULL,
  item_title text NOT NULL,
  section text NOT NULL DEFAULT 'other',
  unit text NOT NULL,
  unit_price_toman numeric NOT NULL CHECK (unit_price_toman > 0),
  shipping_per_unit_toman numeric NOT NULL DEFAULT 0 CHECK (shipping_per_unit_toman >= 0),
  includes_vat boolean NOT NULL DEFAULT false,
  payment_terms text NOT NULL DEFAULT 'cash',
  quote_date date NOT NULL DEFAULT CURRENT_DATE,
  valid_until date NOT NULL,
  brand text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  selected_at timestamptz,
  selected_by uuid,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_until >= quote_date)
);
CREATE INDEX supplier_quotes_item_idx ON public.supplier_quotes(item_key, unit);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplier_quotes TO authenticated;
GRANT ALL ON public.supplier_quotes TO service_role;
ALTER TABLE public.supplier_quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY supplier_quotes_read ON public.supplier_quotes FOR SELECT TO authenticated
  USING (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement','engineering','sales','factory','accountant']::app_role[]));
CREATE POLICY supplier_quotes_insert ON public.supplier_quotes FOR INSERT TO authenticated
  WITH CHECK (selected_at IS NULL AND public.has_any_app_role(auth.uid(), ARRAY['admin','procurement','engineering','sales']::app_role[]));
CREATE POLICY supplier_quotes_update ON public.supplier_quotes FOR UPDATE TO authenticated
  USING (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement']::app_role[]))
  WITH CHECK (public.has_any_app_role(auth.uid(), ARRAY['admin','procurement']::app_role[]));
CREATE POLICY supplier_quotes_delete ON public.supplier_quotes FOR DELETE TO authenticated
  USING (public.is_app_admin() OR created_by = auth.uid());