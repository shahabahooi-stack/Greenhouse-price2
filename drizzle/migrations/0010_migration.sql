ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'marketing';

CREATE TABLE public.desk_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  assignee_id uuid NOT NULL,
  title text NOT NULL,
  priority text NOT NULL DEFAULT 'normal',
  due_date date,
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.desk_tasks TO authenticated;
GRANT ALL ON public.desk_tasks TO service_role;
ALTER TABLE public.desk_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "desk tasks readable by owner assignee admin" ON public.desk_tasks
  FOR SELECT TO authenticated
  USING (assignee_id = auth.uid() OR created_by = auth.uid() OR public.is_app_admin());
CREATE POLICY "active staff create desk tasks" ON public.desk_tasks
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND public.is_active_portal_staff());
CREATE POLICY "assignee creator admin update desk tasks" ON public.desk_tasks
  FOR UPDATE TO authenticated
  USING (assignee_id = auth.uid() OR created_by = auth.uid() OR public.is_app_admin())
  WITH CHECK (assignee_id = auth.uid() OR created_by = auth.uid() OR public.is_app_admin());
CREATE POLICY "creator admin delete desk tasks" ON public.desk_tasks
  FOR DELETE TO authenticated
  USING (created_by = auth.uid() OR public.is_app_admin());

CREATE INDEX desk_tasks_assignee_idx ON public.desk_tasks (assignee_id, done);