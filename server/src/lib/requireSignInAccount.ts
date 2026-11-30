import { APIError } from "better-auth/api";
import prisma from "./prisma";

export async function requireSignInAccount(email: string) {
  const account = await prisma.user.findFirst({
    where: { email: { equals: email.trim(), mode: "insensitive" } },
    select: { id: true },
  });

  if (!account) {
    throw new APIError("NOT_FOUND", {
      message: "Account not found",
      code: "ACCOUNT_NOT_FOUND",
    });
  }
}
