import { createFileRoute, redirect } from "@tanstack/react-router";

// The app has no public landing page: / sends everyone to sign-in, which forwards signed-in people on.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/login" });
  },
});
