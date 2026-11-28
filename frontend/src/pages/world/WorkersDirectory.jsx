import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useWorkers } from "../../lib/queries";
import { SERVICES, getService, serviceLabel } from "../../lib/constants";
import { sameCity } from "../../lib/format";
import { Button, Chip, Empty, Input, Placeholder, Select } from "../../components/ui";
import { WorkerBadge } from "../../components/employer";
import { t, tn } from "../../i18n";

export default function WorkersDirectory() {
  const { me } = useAuth();
  const workers = useWorkers();
  const [q, setQ] = useState("");
  const [service, setService] = useState("");
  const [nearMe, setNearMe] = useState(Boolean(me.city));
  const [availableOnly, setAvailableOnly] = useState(false);

  const list = useMemo(() => {
    const text = q.trim().toLowerCase();
    return workers.data
      .filter((w) => w.uid !== me.uid)
      .filter((w) => !service || w.skills.some((s) => getService(s).id === service))
      .filter((w) => !nearMe || sameCity(w.city, me.city))
      .filter((w) => !availableOnly || w.available)
      .filter((w) => !text || [w.name, w.bio, w.city, ...w.skills.map((s) => serviceLabel(s)), ...w.skills].some((v) => String(v || "").toLowerCase().includes(text)))
      .sort((a, b) => Number(b.available) - Number(a.available) || b.rating * Math.log(b.totalRatings + 2) - a.rating * Math.log(a.totalRatings + 2));
  }, [workers.data, q, service, nearMe, availableOnly, me.uid, me.city]);

  const clear = () => {
    setQ("");
    setService("");
    setNearMe(false);
    setAvailableOnly(false);
  };

  return (
    <>
      <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_240px]">
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search by name or skill")} aria-label={t("Search workers")} />
        <Select value={service} onChange={(e) => setService(e.target.value)} aria-label={t("Type of work")}>
          <option value="">{t("All work")}</option>
          {SERVICES.filter((s) => s.id !== "Other").map((s) => <option key={s.id} value={s.id}>{t(s.label)}</option>)}
        </Select>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {me.city && <Chip on={nearMe} onClick={() => setNearMe((v) => !v)}>{t("In {city}", { city: me.city })}</Chip>}
        <Chip on={availableOnly} onClick={() => setAvailableOnly((v) => !v)}>{t("Available now")}</Chip>
        {!workers.loading && <span className="ml-auto font-mono text-[12px] text-muted">{tn(list.length, "{n} worker", "{n} workers")}</span>}
      </div>

      {workers.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Placeholder key={i} className="h-44" />)}</div>
      ) : list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((w) => <WorkerBadge key={w.uid} worker={w} />)}</div>
      ) : (
        <Empty
          title={t("No workers match")}
          body={nearMe ? t("Nobody matches in {city} yet. Try other cities.", { city: me.city }) : t("Try a different search or type of work.")}
          action={<Button variant="secondary" onClick={clear}>{t("Clear filters")}</Button>}
        />
      )}
    </>
  );
}
