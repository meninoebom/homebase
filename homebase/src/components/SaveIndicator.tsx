import type { SaveStatus } from "../store/strategy";

const TEXT: Record<Exclude<SaveStatus, "idle">, string> = {
  saving: "saving",
  saved: "saved",
  error: "Couldn't save. Your edits are still here, so keep this page open.",
};

export function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === "idle") return null;

  return (
    <p
      className="layer-page__saved"
      role={status === "error" ? "alert" : undefined}
      style={status === "error" ? { color: "#a3230f" } : undefined}
    >
      {TEXT[status]}
    </p>
  );
}
