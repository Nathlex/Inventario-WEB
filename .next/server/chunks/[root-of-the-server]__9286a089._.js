module.exports = {

"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)": ((__turbopack_context__) => {

var { m: module, e: exports } = __turbopack_context__;
{
const mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}}),
"[externals]/next/dist/compiled/next-server/pages-api-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/pages-api-turbo.runtime.dev.js, cjs)": ((__turbopack_context__) => {

var { m: module, e: exports } = __turbopack_context__;
{
const mod = __turbopack_context__.x("next/dist/compiled/next-server/pages-api-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/pages-api-turbo.runtime.dev.js"));

module.exports = mod;
}}),
"[externals]/next-auth [external] (next-auth, cjs)": ((__turbopack_context__) => {

var { m: module, e: exports } = __turbopack_context__;
{
const mod = __turbopack_context__.x("next-auth", () => require("next-auth"));

module.exports = mod;
}}),
"[externals]/next-auth/providers/azure-ad [external] (next-auth/providers/azure-ad, cjs)": ((__turbopack_context__) => {

var { m: module, e: exports } = __turbopack_context__;
{
const mod = __turbopack_context__.x("next-auth/providers/azure-ad", () => require("next-auth/providers/azure-ad"));

module.exports = mod;
}}),
"[project]/src/pages/api/auth/[...nextauth].ts [api] (ecmascript)": ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s({
    "authOptions": ()=>authOptions,
    "default": ()=>__TURBOPACK__default__export__
});
var __TURBOPACK__imported__module__$5b$externals$5d2f$next$2d$auth__$5b$external$5d$__$28$next$2d$auth$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/next-auth [external] (next-auth, cjs)");
var __TURBOPACK__imported__module__$5b$externals$5d2f$next$2d$auth$2f$providers$2f$azure$2d$ad__$5b$external$5d$__$28$next$2d$auth$2f$providers$2f$azure$2d$ad$2c$__cjs$29$__ = __turbopack_context__.i("[externals]/next-auth/providers/azure-ad [external] (next-auth/providers/azure-ad, cjs)");
;
;
const env = ("TURBOPACK compile-time value", "development");
const nextBasePath = process.env.NEXT_BASE_PATH;
const basePath = ("TURBOPACK compile-time falsy", 0) ? "TURBOPACK unreachable" : nextBasePath || "";
const AZURE_SCOPES = `openid email profile offline_access api://${process.env.AZURE_AD_CLIENT_ID}/acceso_backend`;
async function refreshAccessToken(token) {
    try {
        if (!token.refresh_token) {
            throw new Error("No hay refresh_token disponible");
        }
        const url = `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/oauth2/v2.0/token`;
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                client_id: process.env.AZURE_AD_CLIENT_ID,
                client_secret: process.env.AZURE_AD_CLIENT_SECRET,
                grant_type: "refresh_token",
                refresh_token: token.refresh_token,
                scope: AZURE_SCOPES
            })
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
            error: undefined
        };
    } catch  {
        return {
            ...token,
            error: "RefreshAccessTokenError"
        };
    }
}
const authOptions = {
    providers: [
        (0, __TURBOPACK__imported__module__$5b$externals$5d2f$next$2d$auth$2f$providers$2f$azure$2d$ad__$5b$external$5d$__$28$next$2d$auth$2f$providers$2f$azure$2d$ad$2c$__cjs$29$__["default"])({
            clientId: process.env.AZURE_AD_CLIENT_ID,
            clientSecret: process.env.AZURE_AD_CLIENT_SECRET,
            tenantId: process.env.AZURE_AD_TENANT_ID,
            authorization: {
                params: {
                    scope: AZURE_SCOPES
                }
            }
        })
    ],
    debug: ("TURBOPACK compile-time value", "development") === "development",
    session: {
        strategy: "jwt",
        maxAge: 24 * 60 * 60,
        updateAge: 60 * 60
    },
    pages: {
        signIn: basePath || "/inventarioit"
    },
    callbacks: {
        async redirect ({ url, baseUrl }) {
            try {
                const target = new URL(url);
                // si la redirección es interna, úsala; si no, manda al dashboard
                if (target.origin === baseUrl) {
                    return target.pathname === "/" ? `${baseUrl}${basePath}/dashboard` : url;
                }
            } catch  {
                // url relativa
                if (url.startsWith("/")) {
                    return url === "/" ? `${baseUrl}${basePath}/dashboard` : `${baseUrl}${basePath}${url}`;
                }
            }
            return `${baseUrl}${basePath}/dashboard`;
        },
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        async signIn ({ user, account, profile, email, credentials }) {
            const isAllowedToSignIn = true;
            if ("TURBOPACK compile-time truthy", 1) {
                return true;
            } else //TURBOPACK unreachable
            ;
        },
        async jwt ({ token, account, profile }) {
            if (account) {
                if (profile?.oid) token.sub = profile.oid;
                if (profile?.name) token.name = profile.name;
                if (profile?.picture) token.image = profile.picture;
                if (profile?.preferred_username) token.preferred_username = profile.preferred_username;
                return {
                    ...token,
                    id_token: account.id_token,
                    access_token: account.access_token,
                    refresh_token: account.refresh_token,
                    accessTokenExpires: account.expires_at ? account.expires_at * 1000 : Date.now() + 60 * 60 * 1000,
                    error: undefined
                };
            }
            if (token.accessTokenExpires && Date.now() < token.accessTokenExpires - 60_000) {
                return token;
            }
            return await refreshAccessToken(token);
        },
        async session ({ session, token }) {
            if (session.user) {
                session.user.id = token.sub;
                session.user.id_token = token?.id_token;
                session.user.preferred_username = token.preferred_username;
                session.user.access_token = token.access_token;
            }
            session.error = token.error;
            return session;
        }
    },
    events: {}
};
const __TURBOPACK__default__export__ = (0, __TURBOPACK__imported__module__$5b$externals$5d2f$next$2d$auth__$5b$external$5d$__$28$next$2d$auth$2c$__cjs$29$__["default"])(authOptions);
}),

};

//# sourceMappingURL=%5Broot-of-the-server%5D__9286a089._.js.map