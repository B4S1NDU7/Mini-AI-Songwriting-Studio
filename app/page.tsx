import { Studio } from "@/components/Studio";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  return <Studio initialUser={user} />;
}
