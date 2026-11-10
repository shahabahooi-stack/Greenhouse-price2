CREATE TABLE public.invoice_number_counters (
  invoice_year integer PRIMARY KEY CHECK (invoice_year BETWEEN 1300 AND 1600),
  last_number integer NOT NULL CHECK (last_number >= 0)
);

ALTER TABLE public.invoice_number_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.invoice_number_counters FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.invoice_number_counters TO service_role;

CREATE OR REPLACE FUNCTION public.peek_invoice_number(p_year integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  next_number integer;
BEGIN
  IF p_year NOT BETWEEN 1300 AND 1600 THEN
    RAISE EXCEPTION 'Invalid Persian calendar year';
  END IF;

  SELECT last_number + 1
  INTO next_number
  FROM public.invoice_number_counters
  WHERE invoice_year = p_year;

  RETURN COALESCE(next_number, 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.allocate_invoice_number(p_year integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  allocated_number integer;
BEGIN
  IF p_year NOT BETWEEN 1300 AND 1600 THEN
    RAISE EXCEPTION 'Invalid Persian calendar year';
  END IF;

  INSERT INTO public.invoice_number_counters (invoice_year, last_number)
  VALUES (p_year, 1)
  ON CONFLICT (invoice_year) DO UPDATE
    SET last_number = public.invoice_number_counters.last_number + 1
  RETURNING last_number INTO allocated_number;

  RETURN allocated_number;
END;
$$;

REVOKE ALL ON FUNCTION public.peek_invoice_number(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.allocate_invoice_number(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.peek_invoice_number(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_invoice_number(integer) TO anon, authenticated;
