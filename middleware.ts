import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: { signIn: "/login" },
});

// Protect the dashboard and app APIs (auth + webhooks stay public).
export const config = {
  matcher: [
    "/team/:path*",
    "/run/:path*",
    "/history/:path*",
    "/settings/:path*",
    "/api/employees/:path*",
    "/api/runs/:path*",
    "/api/settings/:path*",
  ],
};
