# Greenhouse Price kiankesht

سلام شهابم هستم دکترای کشاورزی و سازنده گلخانه برا اینکه بدونی با کی داری حرف میرنی

من مبخوام ی چیزی طراحی کنم ک راحت بتونه هر کاربری توی شرکتم از طریق نرم افرار موبایلی یا تحت وب یا اصلا داخل سایت ابعاد گلخونه ای ک میخوادو وارد کنه و قیمت بروز رو بهش تحویل بده با کمترین میزان خطا

حالا تو بگو‌از کجا شروع کنیم ک هم خیلی سریع ب نتبحه برسیم هم برات لاحت ار باشه

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://greenhouse-price-kiankesht.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f46be02f-d1a1-47b5-be3a-b312c57e627a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

### Project location lookup

The site-plan tab uses OpenStreetMap reverse geocoding to resolve the UTM polygon center to country, province, city, and village.

If the map does not return a village, the four address fields remain editable so the project area can be corrected manually.

## Employee portal authentication

The portal has no public sign-up flow. In the Supabase project, disable **Authentication → Settings → Allow new users to sign up**; `supabase/config.toml` also disables sign-ups for local Supabase development. Employees are invited from **Users & Personnel** by an administrator. Configure Supabase Auth email delivery so invitation links can be sent.

Apply the SQL migration in `supabase/migrations/20261110210000_enterprise_portal.sql` before signing in. To bootstrap the first administrator, create or invite that account in the Supabase dashboard, then run this once in the Supabase SQL editor, replacing the email, username, and display name:

```sql
with account as (
  select id, email
  from auth.users
  where lower(email) = lower('admin@company.example')
)
insert into public.profiles (user_id, email, username, display_name)
select id, email, 'admin', 'مدیر سامانه'
from account
on conflict (user_id) do update
set email = excluded.email, username = excluded.username, display_name = excluded.display_name;

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where lower(email) = lower('admin@company.example')
on conflict (user_id) do update
set role = excluded.role, updated_at = now();
```

The portal roles include `admin`, `sales`, `engineering`, `factory`, and `procurement`. Only administrators can manage base prices, invite staff, or view the audit trail. Administrators also grant per-person edit and delete access for each applicable section in Users & Personnel.

### Operations modules

Apply `supabase/migrations/20261111230000_erp_operations.sql` after the portal migrations. It creates contract/payment, site-log, and shipping-manifest tables, role-scoped row-level security, and a private `site-log-photos` bucket. Contract and check amounts are stored in rial. Enter due/work dates as Jalali `YYYY/MM/DD`; the application converts them to Gregorian `date` values in Postgres and formats them back to Jalali.

Apply `supabase/migrations/20261203100000_per_user_record_edit_delete.sql` after the portal, operations, and workdesk tables are present. It adds per-user edit/delete grants, the vehicle plate field for shipping manifests, and matching database policies. Administrators assign these grants per section in Users & Personnel.

Apply `drizzle/migrations/0016_attendance_and_leaves.sql` after the portal and per-user permission tables are present. It creates the attendance, shift-setting, and leave-request tables, secure clock-in/clock-out functions, row-level policies, and adds attendance to the per-person module permission matrix.

Logistics reads the latest BOM snapshot saved in the current browser by the calculator. Known BOM kilogram quantities and configured kg-per-unit values are totalled; material weights not present in the BOM must be entered before a complete freight estimate is possible. Flatbed/khavar payload capacities are required inputs, not assumed company standards. The truck-count estimate is weight-based and does not replace a dispatcher’s load, axle, tie-down, or road-length approval. The packing list preserves its BOM snapshot for printing.

Daily site reports and photos are available to assigned internal roles under RLS. The current role model has no customer accounts, so a customer-facing timeline requires a separate authenticated customer-access design before it can be exposed externally.
