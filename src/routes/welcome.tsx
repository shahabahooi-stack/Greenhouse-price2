import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/store/client";
import { KianKeshtLanding } from "@/components/landing/KianKeshtLanding";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "کیان کشت یاران توس | سامانهٔ مدیریت و مترهٔ گلخانه" },
      {
        name: "description",
        content:
          "پلتفرم یکپارچهٔ طراحی، متره، قیمت‌گذاری و مدیریت پروژه‌های گلخانه‌ای شرکت کیان کشت یاران توس.",
      },
      { property: "og:title", content: "کیان کشت یاران توس | دستیار گلخانه" },
      {
        property: "og:description",
        content: "سامانه متره و پیش‌فاکتور گلخانه شرکت کیان کشت یاران توس",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WelcomePage,
});

function WelcomePage() {
  const navigate = useNavigate();

  // کاربر واردشده مستقیم به پورتال می‌رود؛ لندینگ فقط برای بازدیدکنندهٔ مهمان است.
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) {
        void navigate({ to: "/", search: { module: "workdesk" } });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  return <KianKeshtLanding />;
}
