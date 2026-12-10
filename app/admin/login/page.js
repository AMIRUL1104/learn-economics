import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import LoginClient from "./LoginClient";

export default function AdminLoginPage() {
  if (isAdmin()) redirect("/admin");
  return <LoginClient />;
}
