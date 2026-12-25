import { Component } from "react";
import { reloadOnce } from "../lib/loadApp";
import { t } from "../i18n";
import { Button, Empty } from "./ui";

export default function LoadFailed({ onRetry }) {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-md items-center px-4">
      <Empty
        className="w-full"
        title={t("This page didn't load")}
        body={t("Check your connection and try again.")}
        action={<Button size="lg" onClick={onRetry}>{t("Try again")}</Button>}
      />
    </div>
  );
}

/** Shows a way out instead of a blank screen when a page's code can't be downloaded or crashes. */
export class PageBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("Page failed", error);
    if (/dynamically imported module|importing a module|preload CSS/i.test(error?.message || "")) reloadOnce();
  }

  render() {
    return this.state.failed ? <LoadFailed onRetry={() => window.location.reload()} /> : this.props.children;
  }
}
