import { t } from "../../i18n";
import { ButtonLink, Page } from "../../components/ui";

export default function NotFound() {
  return (
    <Page size="narrow" className="py-20 text-center">
      <p className="num text-sm text-muted">404</p>
      <h1 className="mt-2 text-[28px] font-semibold">{t("There's nothing at this address")}</h1>
      <p className="mt-2 text-muted">{t("The link may be old or mistyped.")}</p>
      <ButtonLink to="/" className="mt-6">{t("Go to home")}</ButtonLink>
    </Page>
  );
}
