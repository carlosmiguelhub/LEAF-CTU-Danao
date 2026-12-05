import { redirect } from "next/navigation";
import { currentStudent } from "@/lib/auth/student";

/** "/" goes to My Forms when signed in, otherwise to sign-in. The installed app starts on /forms. */
export default async function Home() {
  redirect((await currentStudent()) ? "/forms" : "/login");
}
