import NextAuth, { type NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";

const env = process.env.NODE_ENV;
const nextBasePath = process.env.NEXT_BASE_PATH;
const basePath = env === "production" ? nextBasePath || "/inventarioit" : nextBasePath || "";
const AZURE_SCOPES = `openid email profile offline_access api://${process.env.AZURE_AD_CLIENT_ID}/acceso_backend`;

async function refreshAccessToken(token: any) {
  try {
    if (!token.refresh_token) {
      throw new Error("No hay refresh_token disponible");
    }

    const url = `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/oauth2/v2.0/token`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.AZURE_AD_CLIENT_ID as string,
        client_secret: process.env.AZURE_AD_CLIENT_SECRET as string,
        grant_type: "refresh_token",
        refresh_token: token.refresh_token,
        scope: AZURE_SCOPES,
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw refreshedTokens;
    }

    return {
      ...token,
      access_token: refreshedTokens.access_token,
      id_token: refreshedTokens.id_token ?? token.id_token,
      accessTokenExpires: Date.now() + Number(refreshedTokens.expires_in ?? 3600) * 1000,
      refresh_token: refreshedTokens.refresh_token ?? token.refresh_token,
      error: undefined,
    };
  } catch {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID as string,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET as string,
      tenantId: process.env.AZURE_AD_TENANT_ID as string,
      authorization: {
        params: {
        scope: AZURE_SCOPES,
        },
      },
    }),
  ],
  debug: process.env.NODE_ENV === "development",
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60,
    updateAge: 60 * 60,
  },
  pages: {
    signIn: basePath || "/inventarioit",
  },
  callbacks: {
    async redirect({ url, baseUrl }) {
      try {
        const target = new URL(url);
        // si la redirección es interna, úsala; si no, manda al dashboard
        if (target.origin === baseUrl) {
          return target.pathname === "/" ? `${baseUrl}${basePath}/dashboard` : url;
        }
      } catch {
        // url relativa
        if (url.startsWith("/")) {
          return url === "/" ? `${baseUrl}${basePath}/dashboard` : `${baseUrl}${basePath}${url}`;
        }
      }
      return `${baseUrl}${basePath}/dashboard`;
    },
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    async signIn({ user, account, profile, email, credentials }: any) {
      const isAllowedToSignIn = true;
      if (isAllowedToSignIn) {
        return true;
      } else {
        return false;
      }
    },
    async jwt({ token, account, profile }: any) {
      if (account) {
        if (profile?.oid) token.sub = profile.oid as string;
        if (profile?.name) token.name = profile.name as string;
        if ((profile as any)?.picture) token.image = (profile as any).picture;
        if ((profile as any)?.preferred_username) token.preferred_username = (profile as any).preferred_username;

        return {
          ...token,
          id_token: account.id_token,
          access_token: account.access_token,
          refresh_token: account.refresh_token,
          accessTokenExpires: account.expires_at
            ? account.expires_at * 1000
            : Date.now() + 60 * 60 * 1000,
          error: undefined,
        };
      }

      if (token.accessTokenExpires && Date.now() < token.accessTokenExpires - 60_000) {
        return token;
      }

      return await refreshAccessToken(token);
    },
    async session({ session, token }: any) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.id_token = token?.id_token as string;
        session.user.preferred_username = token.preferred_username as string;
        (session.user as any).access_token = token.access_token;
      }
      session.error = token.error;

      return session;
    },
  },
 
  events: {},
};

export default NextAuth(authOptions);
