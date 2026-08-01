import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/auth";

export function SignOutButton({
  redirectTo,
  className,
}: {
  redirectTo: string;
  className?: string;
}) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo });
      }}
    >
      <Button type="submit" variant="outline" className={cn("w-full justify-start gap-2", className)}>
        <LogOut className="size-4" />
        Cerrar sesión
      </Button>
    </form>
  );
}
