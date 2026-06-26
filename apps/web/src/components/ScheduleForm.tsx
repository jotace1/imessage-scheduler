import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { SendHorizontal } from "lucide-react";
import { isValidPhoneNumber } from "@scheduler/shared";
import { ApiError, api, type FieldErrors } from "../lib/api";
import { cn } from "../lib/cn";

export function ScheduleForm() {
  const [recipient, setRecipient] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = recipient.trim().length > 0 && body.trim().length > 0 && !submitting;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});

    if (!isValidPhoneNumber(recipient)) {
      setErrors({ recipient: ["Enter a valid phone number"] });
      return;
    }

    setSubmitting(true);
    try {
      await api.createMessage(recipient, body);
      setRecipient("");
      setBody("");
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fieldErrors);
      } else {
        setErrors({ body: ["Something went wrong. Please try again."] });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="panel rounded-3xl p-6 sm:p-8">
      <div className="space-y-5">
        <div>
          <label htmlFor="recipient" className="mb-2 block text-sm font-semibold text-strong">
            Phone Number
          </label>
          <input
            id="recipient"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            placeholder="+1 (555) 000-0000"
            inputMode="tel"
            className={cn(
              "field h-12 w-full rounded-xl px-4 text-[15px] transition",
              errors.recipient && "border-rose-400 focus:border-rose-400",
            )}
          />
          {errors.recipient && (
            <p className="mt-1.5 text-sm text-rose-500">{errors.recipient[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="body" className="mb-2 block text-sm font-semibold text-strong">
            Message
          </label>
          <textarea
            id="body"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Enter your message here..."
            rows={4}
            className={cn(
              "field w-full resize-none rounded-xl px-4 py-3 text-[15px] transition",
              errors.body && "border-rose-400 focus:border-rose-400",
            )}
          />
          {errors.body && <p className="mt-1.5 text-sm text-rose-500">{errors.body[0]}</p>}
        </div>

        <motion.button
          type="submit"
          disabled={!canSubmit}
          whileTap={{ scale: 0.985 }}
          className={cn(
            "flex w-full items-center justify-center gap-2.5 rounded-2xl bg-brand-600 py-4 text-base font-semibold text-white transition hover:bg-brand-700",
            !canSubmit && "cursor-not-allowed opacity-60 hover:bg-brand-600",
          )}
        >
          <SendHorizontal className="h-5 w-5" />
          {submitting ? "Scheduling…" : "Schedule Message"}
        </motion.button>
      </div>
    </form>
  );
}
