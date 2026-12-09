import { captureReactException } from "@sentry/nextjs";
import React from "react";
import { ErrorBoundary } from "react-error-boundary";

import { ErrorPage } from "./error-page";

export default function BookingPageErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <ErrorPage reset={resetErrorBoundary} error={error} message={`${error}`} displayDebug={true} />
      )}
      onError={(error, info) => {
        console.error(error);
        if (process.env.NEXT_PUBLIC_IS_E2E === "1") {
          console.error("[BookingPageErrorBoundary] component stack:", info.componentStack);
        }
        captureReactException(error, info);
      }}>
      {children}
    </ErrorBoundary>
  );
}
