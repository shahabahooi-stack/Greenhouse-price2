import { createFileRoute } from "@tanstack/react-router";
import { KianKeshtLanding } from "@/components/landing/KianKeshtLanding";

/**
 * Public introduction page. `/kiankesht` is listed in the root route's public
 * paths, so it opens without a portal session.
 */
export const Route = createFileRoute("/kiankesht")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "کیان کشت یاران توس | برآورد دقیق قیمت گلخانه" },
      {
        name: "description",
        content:
          "سامانهٔ متره، قیمت‌گذاری و پیش‌فاکتور گلخانه کیان کشت یاران توس: از ابعاد سازه تا سند رسمی، شفاف و قابل ردیابی.",
      },
      { name: "theme-color", content: "#080a14" },
      { property: "og:title", content: "کیان کشت یاران توس | برآورد دقیق قیمت گلخانه" },
      {
        property: "og:description",
        content: "مترهٔ شفاف، قیمت تاریخ‌دار و پیش‌فاکتور رسمی گلخانه در یک سامانه.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: KianKeshtLanding,
});
