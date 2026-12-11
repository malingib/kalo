import process from "node:process";
import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import { WEBSITE_URL } from "@kalo/lib/constants";
import { getSafeRedirectUrl } from "@kalo/lib/getSafeRedirectUrl";
import prisma from "@kalo/prisma";
import { IS_GOOGLE_LOGIN_ENABLED } from "@server/lib/constants";
import { jwtVerify } from "jose";
import type { GetServerSidePropsContext } from "next";
import { getCsrfToken } from "next-auth/react";

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const { req, query } = context;

  const session = await getServerSession({ req });

  const verifyJwt = (jwt: string) => {
    const secret = new TextEncoder().encode(process.env.CALENDSO_ENCRYPTION_KEY);

    return jwtVerify(jwt, secret, {
      issuer: WEBSITE_URL,
      audience: `${WEBSITE_URL}/auth/login`,
      algorithms: ["HS256"],
    });
  };

  let totpEmail: string | null = null;
  if (typeof context.query.totp === "string") {
    try {
      const decryptedJwt = await verifyJwt(context.query.totp);
      const email = decryptedJwt.payload?.email;
      if (typeof email !== "string" || !email.includes("@")) {
        return {
          redirect: {
            destination: "/auth/error?error=JWT%20Invalid%20Payload",
            permanent: false,
          },
        };
      }

      // A signed TOTP hand-off can outlive a user's security settings. Never
      // display a second-factor challenge unless the current account record
      // confirms that TOTP is enabled and an authenticator secret exists.
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() },
        select: { email: true, twoFactorEnabled: true, twoFactorSecret: true },
      });

      if (!user?.twoFactorEnabled) {
        return {
          redirect: {
            destination: `/auth/login?email=${encodeURIComponent(email)}`,
            permanent: false,
          },
        };
      }

      if (!user.twoFactorSecret) {
        return {
          redirect: {
            destination: "/auth/error?error=Two-factor%20configuration%20is%20incomplete",
            permanent: false,
          },
        };
      }

      totpEmail = user.email;
    } catch {
      return {
        redirect: {
          destination: "/auth/error?error=Invalid%20JWT%3A%20Please%20try%20again",
          permanent: false,
        },
      };
    }
  }

  if (session) {
    const { callbackUrl } = query;

    if (callbackUrl) {
      try {
        const destination = getSafeRedirectUrl(callbackUrl as string);
        if (destination) {
          return {
            redirect: {
              destination,
              permanent: false,
            },
          };
        }
      } catch (e) {
        console.warn(e);
      }
    }

    return {
      redirect: {
        destination: "/",
        permanent: false,
      },
    };
  }

  const userExists = await prisma.user.findFirst({ select: { id: true } });
  if (!userExists) {
    // Proceed to new onboarding to create first admin user
    return {
      redirect: {
        destination: "/auth/setup",
        permanent: false,
      },
    };
  }
  return {
    props: {
      csrfToken: await getCsrfToken(context),
      isGoogleLoginEnabled: IS_GOOGLE_LOGIN_ENABLED,
      isOutlookLoginEnabled: false,
      totpEmail,
    },
  };
}
