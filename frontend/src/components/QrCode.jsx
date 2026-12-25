import { useEffect, useState } from "react";
import { t } from "../i18n";

/** QR code drawn as an SVG. The generator is loaded only when a QR is shown. */
export default function QrCode({ value, size = 196 }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    import("qrcode-generator").then(({ default: qrcode }) => {
      const qr = qrcode(0, "M");
      qr.addData(value);
      qr.make();
      if (alive) setSvg(qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
    });
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      className="mx-auto rounded-2xl border border-line bg-white p-3 shadow-card [&_svg]:size-full"
      style={{ width: size, height: size }}
      role="img"
      aria-label={t("QR code for {url}", { url: value })}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
