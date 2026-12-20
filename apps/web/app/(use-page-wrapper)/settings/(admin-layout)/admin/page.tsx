import Link from "next/link";
import { _generateMetadata } from "app/_utils";

export const generateMetadata = async () =>
  await _generateMetadata(
    (t) => t("admin"),
    () => "Platform Owner Dashboard and organisation controls.",
    undefined,
    undefined,
    "/settings/admin"
  );

const adminSections = [
  {
    href: "/settings/platform",
    title: "Platform settings",
    description: "Configure platform fees, subscription plans, M-Pesa, SMTP and WhatsApp.",
  },
  {
    href: "/settings/admin/tenants",
    title: "Tenant lifecycle",
    description: "Review organisations and manage suspension, restoration and soft archival.",
  },
  {
    href: "/settings/admin/users",
    title: "Users",
    description: "Manage platform users and account access.",
  },
  {
    href: "/settings/admin/flags",
    title: "Feature flags",
    description: "Review and manage platform feature availability.",
  },
  {
    href: "/settings/admin/lockedSMS",
    title: "SMS restrictions",
    description: "Review accounts with restricted SMS sending.",
  },
];

export default function AdminPage() {
  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-emphasis text-xl font-semibold">Platform Owner Dashboard</h1>
        <p className="text-subtle mt-1 text-sm">Manage platform configuration, tenant access, users and operational controls.</p>
      </header>
      <div className="divide-subtle border-subtle divide-y rounded-lg border">
        {adminSections.map((section) => (
          <Link key={section.href} href={section.href} className="hover:bg-subtle flex items-center justify-between gap-4 p-4">
            <div>
              <h2 className="font-medium">{section.title}</h2>
              <p className="text-subtle mt-1 text-sm">{section.description}</p>
            </div>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
