import { useId } from "react";

export type AlertVariant = "success" | "warning" | "info" | "error";

type AlertBannerProps = {
  message: string;
  title?: string;
  type?: AlertVariant;
  onDismiss?: () => void;
};

const icons: Record<AlertVariant, string> = {
  success: "✓",
  warning: "!",
  info: "i",
  error: "×",
};

export function AlertBanner({
  message,
  title,
  type = "info",
  onDismiss,
}: AlertBannerProps) {
  const titleId = useId();
  const isUrgent = type === "error" || type === "warning";

  return (
    <div
      className={`alert-banner alert-${type}`}
      role={isUrgent ? "alert" : "status"}
      aria-labelledby={title ? titleId : undefined}
      aria-live={isUrgent ? "assertive" : "polite"}
    >
      <span className="alert-icon" aria-hidden="true">
        {icons[type]}
      </span>
      <div className="alert-copy">
        {title ? (
          <strong id={titleId} className="alert-title">
            {title}
          </strong>
        ) : null}
        <p>{message}</p>
      </div>
      {onDismiss ? (
        <button
          type="button"
          className="icon-button alert-dismiss"
          aria-label="Dismiss message"
          onClick={onDismiss}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
