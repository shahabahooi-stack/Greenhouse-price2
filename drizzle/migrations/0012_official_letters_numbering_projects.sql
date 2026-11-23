-- شماره‌گذاری خودکار نامه‌های اداری با پیشوند KKY-1400 و دسته‌بندی بر اساس پروژه
ALTER TABLE public.official_letters
  ALTER COLUMN letter_number SET DEFAULT ('KKY-1400-' || nextval('public.official_letter_seq')::text);

ALTER TABLE public.official_letters
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS official_letters_project_idx ON public.official_letters (project_id);
