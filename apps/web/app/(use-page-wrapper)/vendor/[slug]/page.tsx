import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@kalo/prisma";

type PageProps = { params: Promise<{ slug: string }> };

export default async function VendorPublicStorefrontPage({ params }: PageProps) {
  const { slug } = await params;
  const vendor = await prisma.vendorProfile.findFirst({
    where: { businessSlug: slug, isActive: true, isApproved: true },
    select: {
      userId: true,
      businessName: true,
      businessBio: true,
      logoUrl: true,
      coverImageUrl: true,
      locationText: true,
      currency: true,
      timezone: true,
      user: { select: { username: true, name: true } },
    },
  });

  const username = vendor?.user.username;
  if (!vendor || !username) notFound();

  const services = await prisma.eventType.findMany({
    where: { userId: vendor.userId, hidden: false, parentId: null },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      length: true,
      price: true,
      depositAmount: true,
      depositType: true,
    },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });

  const businessName = vendor.businessName || vendor.user.name || "Business";
  const currency = /^[A-Z]{3}$/.test(vendor.currency) ? vendor.currency : "KES";
  const formatPrice = (amount: number) => {
    try {
      return new Intl.NumberFormat("en-KE", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
    } catch {
      return `KES ${amount.toLocaleString("en-KE")}`;
    }
  };

  return (
    <main className="min-h-screen bg-default text-emphasis">
      {vendor.coverImageUrl ? (
        <div className="h-40 w-full overflow-hidden bg-subtle sm:h-56">
          <img src={vendor.coverImageUrl} alt="" className="h-full w-full object-cover" />
        </div>
      ) : (
        <div className="h-24 w-full bg-subtle sm:h-32" />
      )}
      <div className="mx-auto max-w-4xl space-y-8 px-4 pb-16 sm:px-6">
        <header className="-mt-10 flex flex-col gap-4 rounded-xl border border-subtle bg-default p-5 shadow-sm sm:-mt-12 sm:flex-row sm:items-center">
          {vendor.logoUrl ? (
            <img src={vendor.logoUrl} alt="" className="h-20 w-20 rounded-xl border border-subtle object-cover" />
          ) : (
            <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-xl bg-subtle text-2xl font-semibold">
              {businessName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold">{businessName}</h1>
            {vendor.businessBio && <p className="mt-2 max-w-2xl text-sm text-subtle">{vendor.businessBio}</p>}
            {vendor.locationText && <p className="mt-2 text-sm text-subtle">{vendor.locationText}</p>}
          </div>
        </header>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Available services</h2>
            <p className="mt-1 text-sm text-subtle">Choose a service to view real availability and complete your booking.</p>
          </div>
          {services.length === 0 ? (
            <div className="rounded-xl border border-subtle p-6 text-sm text-subtle">
              This business has not published any bookable services yet.
            </div>
          ) : (
            <div className="divide-y divide-subtle rounded-xl border border-subtle">
              {services.map((service) => (
                <article key={service.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{service.title}</h3>
                    {service.description && <p className="mt-1 text-sm text-subtle">{service.description}</p>}
                    <p className="mt-2 text-xs text-subtle">{service.length} minutes</p>
                    {service.depositAmount > 0 && (
                      <p className="mt-1 text-xs text-subtle">A deposit is required to secure this booking.</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <p className="font-semibold">{service.price > 0 ? formatPrice(service.price) : "Price on request"}</p>
                    <Link
                      href={`/${encodeURIComponent(username)}/${encodeURIComponent(service.slug)}`}
                      className="inline-flex items-center justify-center rounded-md bg-inverted px-4 py-2 text-sm font-medium text-inverted hover:opacity-80"
                    >
                      View availability
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <footer className="border-t border-subtle pt-5 text-xs text-subtle">
          Bookings are completed through Kalo's secure booking flow. WhatsApp and payment prompts are only shown when supported by the business configuration.
        </footer>
      </div>
    </main>
  );
}
