import { useLocale } from "@kalo/lib/hooks/useLocale";
import { trpc } from "@kalo/trpc/react";
import { showToast } from "@kalo/ui/components/toast";
import type { NavigationItemType } from "./navigation/NavigationItem";

type BottomNavItemsProps = {
  publicPageUrl: string;
  isPlatformAdmin?: boolean;
};

export function useBottomNavItems({ publicPageUrl, isPlatformAdmin = false }: BottomNavItemsProps): NavigationItemType[] {
  const { t } = useLocale();
  const utils = trpc.useUtils();

  return [
    {
      name: "view_public_page",
      href: publicPageUrl,
      icon: "external-link",
      target: "__blank",
    },
    {
      name: "copy_public_page_link",
      href: "",
      onClick: (e: { preventDefault: () => void }) => {
        e.preventDefault();
        navigator.clipboard.writeText(publicPageUrl);
        showToast(t("link_copied"), "success");
      },
      icon: "copy",
    },
{
      name: "settings",
      href: "/settings/my-account/profile",
      icon: "settings",
    },
  ].filter(Boolean) as NavigationItemType[];
}
