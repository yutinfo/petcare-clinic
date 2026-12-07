import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/server/db/prisma";
import { withTenant } from "@/server/db/tenant-client";
import { decryptField, encryptField } from "@/server/crypto/field-crypto";
import { tenantSlugFromHost } from "@/server/tenancy";
import { loadOwnerClaims, loadStaffClaims } from "./claims";
import { consumeRecoveryCode, createStaffTotp, isRecoveryCodeFormat } from "./mfa";
import { verifyOwnerOtp } from "./otp";
import { STAFF_LOGIN_MAX, authClientIp, consumeAuthRateLimit } from "./rate-limit";

declare module "next-auth" {
  interface User {
    claims?: NonNullable<
      Awaited<ReturnType<typeof loadStaffClaims>> | Awaited<ReturnType<typeof loadOwnerClaims>>
    >;
  }
}

class StaffTotpError extends CredentialsSignin {
  code = "staff_totp_required";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      id: "staff",
      name: "พนักงาน",
      credentials: {
        email: { label: "อีเมล", type: "email" },
        password: { label: "รหัสผ่าน", type: "password" },
        totp: { label: "รหัส TOTP", type: "text" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        const tenantSlug = tenantSlugFromHost(request.headers.get("host"));
        if (!email || !password || !tenantSlug) return null;
        if (!(await consumeAuthRateLimit("staff-login", email, STAFF_LOGIN_MAX, authClientIp(request.headers)))) {
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || user.status !== "ACTIVE" || !user.passwordHash) return null;
        if (!(await bcrypt.compare(password, user.passwordHash))) return null;

        const claims = await loadStaffClaims(user.id, tenantSlug);
        if (!claims) return null;

        let encryptedSecret: string | undefined;
        let usedRecoveryCode = false;
        if (user.mfaEnabledAt) {
          const token = String(credentials?.totp ?? "").trim();
          if (!user.mfaSecret || !token) throw new StaffTotpError();

          if (/^\d{6}$/.test(token)) {
            const secret = decryptField(user.mfaSecret);
            const totp = createStaffTotp(email, secret);
            if (totp.validate({ token, window: 1 }) === null) throw new StaffTotpError();
            if (user.mfaSecret === secret) encryptedSecret = encryptField(secret);
          } else if (isRecoveryCodeFormat(token)) {
            if (!(await consumeRecoveryCode(user.id, token))) throw new StaffTotpError();
            usedRecoveryCode = true;
          } else {
            throw new StaffTotpError();
          }
        }

        // ใช้ค่า MFA ที่ตรวจแล้วเป็นเงื่อนไข เพื่อไม่เขียนทับรหัสที่เพิ่งเปลี่ยน
        const login = await prisma.user.updateMany({
          where: {
            id: user.id,
            status: "ACTIVE",
            passwordHash: user.passwordHash,
            mfaEnabledAt: user.mfaEnabledAt,
            mfaSecret: user.mfaSecret,
          },
          data: { lastLoginAt: new Date(), mfaSecret: encryptedSecret },
        });
        if (login.count !== 1) return null;

        if (usedRecoveryCode) {
          await withTenant(prisma, claims.tenantId, (tx) =>
            tx.auditLog.create({
              data: {
                tenantId: claims.tenantId,
                branchId: claims.branches[0]?.id ?? null,
                actorUserId: user.id,
                actorMemberId: claims.membershipId,
                action: "mfa.recovery_code_used",
                entityType: "User",
                entityId: user.id,
              },
            }),
          );
        }

        return {
          id: user.id,
          name: user.displayName,
          email: user.email,
          kind: "staff" as const,
          claims,
        };
      },
    }),
    Credentials({
      id: "owner",
      name: "เจ้าของสัตว์",
      credentials: {
        phone: { label: "เบอร์โทร", type: "text" },
        otp: { label: "OTP", type: "text" },
      },
      async authorize(credentials, request) {
        const phone = String(credentials?.phone ?? "").replace(/\D/g, "");
        const otp = String(credentials?.otp ?? "");
        const tenantSlug = tenantSlugFromHost(request.headers.get("host"));
        if (!tenantSlug || !phone || !otp) return null;
        if (!(await verifyOwnerOtp(phone, otp, authClientIp(request.headers)))) return null;

        const user = await prisma.user.findUnique({ where: { phone } });
        if (!user || user.status !== "ACTIVE") return null;
        const claims = await loadOwnerClaims(user.id, tenantSlug);
        if (!claims) return null;

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          name: user.displayName,
          email: user.email,
          kind: "owner" as const,
          claims,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (!user) return token;
      if (!user.claims) return null;
      return { ...token, ...user.claims, sub: user.id, kind: user.kind, name: user.name };
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: String(token.sub ?? ""),
        kind: token.kind ?? "staff",
        displayName: String(token.name ?? ""),
        tenantId: token.tenantId,
        tenantSlug: token.tenantSlug,
        tenantName: token.tenantName,
        membershipId: token.membershipId ?? null,
        ownerId: token.ownerId,
        defaultBranchCode: token.defaultBranchCode,
        permissions: token.permissions ?? [],
        branches: token.branches ?? [],
      };
      return session;
    },
  },
});