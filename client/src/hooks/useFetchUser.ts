import { authClient } from "@/lib/auth-client";

export default function useFetchUser() {
  const { data: sessionData } = authClient.useSession();

  return sessionData?.user.id;
}
