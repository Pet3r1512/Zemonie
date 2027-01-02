import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useTranslation } from "react-i18next";

interface EmailVerifyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  onSent: () => void;
}

export default function EmailVerifyDialog({
  open,
  onOpenChange,
  email,
  onSent,
}: EmailVerifyDialogProps) {
  const { t } = useTranslation();
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    setSending(true);
    try {
      authClient.sendVerificationEmail({
        email: email,
        callbackURL: `${window.location.origin}/dashboard/profile`,
      });
      toast.success(t("emailVerify.sent"));
      onSent();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("emailVerify.failed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="space-y-2 shadow-2xl sm:max-w-md dark:shadow-none">
        <DialogHeader>
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10">
            <Mail className="size-6 text-primary" />
          </div>
          <DialogTitle className="text-center font-display font-bold">
            {t("emailVerify.title")}
          </DialogTitle>
          <DialogDescription className="text-center">
            {t("emailVerify.desc", { email })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-row gap-2 justify-center">
          <Button variant="destructive" onClick={() => onOpenChange(false)} disabled={sending}>
            {t("emailVerify.cancel")}
          </Button>
          <Button onClick={handleSend} disabled={sending}>
            {sending ? t("emailVerify.sending") : t("emailVerify.sendNow")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
