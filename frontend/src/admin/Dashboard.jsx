import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  MapPin,
  PawPrint,
  ShoppingBag,
} from "lucide-react";
import {
  useResource,
  ResourceState,
  records,
  urgent,
  statusOf,
  Badge,
} from "./ui";

export default function Dashboard({ user }) {
  const content = useResource("/api/studio");
  const stats = useResource("/admin/stats");
  const bookings = useResource("/api/admin/fetch_bookings");
  const queue = records(bookings.data)
    .filter((a) => statusOf(a) === "pending")
    .sort(
      (a, b) =>
        Number(urgent(b)) - Number(urgent(a)) ||
        (a.date + a.time).localeCompare(b.date + b.time),
    );
  return (
    <>
      <div className="za-welcome">
        <div>
          <p className="za-eyebrow">Overview</p>
          <h1>Hello, {user.name?.trim().split(" ")[0] || "there"}!</h1>
          <p>
            {bookings.data && !bookings.error
              ? queue.length === 1
                ? "One visit request needs your attention."
                : queue.length
                  ? queue.length + " visit requests need your attention."
                  : "You're caught up on visit requests."
              : "Review visit requests and manage the website."}
          </p>
          <a href="/admin/bookings" className="za-btn">
            Appointments <ArrowRight size={17} />
          </a>
        </div>
        <img src="/static/pets/friends.webp" alt="" />
      </div>
      <ResourceState resource={content}>
        <section className="za-metrics" aria-label="Published content">
          {[
            ["clinics", "Clinics", MapPin],
            ["guides", "Care guides", BookOpen],
            ["breeds", "Breed profiles", PawPrint],
            ["products", "Shop links", ShoppingBag],
          ].map(([key, label, Icon]) => (
            <a href={"/admin/" + key} key={key}>
              <span>
                <Icon size={19} /> {label}
              </span>
              <strong>
                {content.data?.[key].length} <ArrowRight size={18} />
              </strong>
            </a>
          ))}
        </section>
      </ResourceState>
      <div className="za-dashboard-grid">
        <section className="za-panel">
          <div className="za-panel-heading">
            <h2>Pending visits</h2>
            <a href="/admin/bookings?status=pending" className="za-text-btn">
              View all <ArrowRight size={16} />
            </a>
          </div>
          <ResourceState
            resource={bookings}
            empty={!queue.length}
            emptyText="No pending requests"
          >
            {queue.slice(0, 5).map((a) => (
              <a
                key={a._id}
                className="za-item"
                href={"/admin/bookings?status=pending"}
              >
                <span className="za-pet-mark">
                  <PawPrint size={18} />
                </span>
                <div>
                  <h3>{a.pet_name}</h3>
                  <p className="za-muted">
                    {a.owner_name} · {a.clinic_name}
                  </p>
                </div>
                <div>
                  <p>
                    {a.date} · {a.time}
                  </p>
                  <Badge status={urgent(a) ? "urgent" : "pending"} />
                </div>
              </a>
            ))}
          </ResourceState>
        </section>
        <section className="za-panel">
          <div className="za-panel-heading">
            <h2>Site visits</h2>
            <a href="/admin/analytics" className="za-text-btn">
              Analytics <ChartNoAxesCombined size={17} />
            </a>
          </div>
          <ResourceState resource={stats}>
            {[
              ["Past 24 hours", "visit_daily"],
              ["Past 30 days", "visit_monthly"],
              ["Past 365 days", "visit_yearly"],
            ].map(([period, key]) => (
              <div className="za-visits" key={key}>
                <span>{period}</span>
                <strong>{stats.data?.[key]?.toLocaleString("en-IN")}</strong>
              </div>
            ))}
          </ResourceState>
        </section>
      </div>
    </>
  );
}
export function Analytics() {
  const resource = useResource("/api/admin/analytics");
  const data = resource.data || {};
  const pages = data.page_stats || [],
    events = data.event_stats || [];
  return (
    <>
      <div className="za-page-heading">
        <div>
          <p className="za-eyebrow">Community activity</p>
          <h1>Analytics</h1>
          <p>Page visits and button clicks across the site.</p>
        </div>
        <button className="za-btn za-secondary" onClick={resource.reload}>
          Refresh
        </button>
      </div>
      <ResourceState resource={resource}>
        <div className="za-analytics-total">
          <span>Total recorded page visits</span>
          <strong>
            {Number(data.total_visits || 0).toLocaleString("en-IN")}
          </strong>
          <p>Each page load counts as one visit.</p>
        </div>
        <div className="za-dashboard-grid">
          {[
            ["Most visited pages", pages],
            ["Recorded interactions", events],
          ].map(([title, rows]) => (
            <section className="za-panel" key={title}>
              <div className="za-panel-heading">
                <h2>{title}</h2>
              </div>
              {rows.length ? (
                rows.map((row, i) => (
                  <div className="za-bar-row" key={i}>
                    <div>
                      <strong>
                        {typeof row._id === "object"
                          ? `${row._id?.type || "Event"} · ${row._id?.label || "Unlabelled"}`
                          : row._id || "Unknown page"}
                      </strong>
                      <span>{row.count}</span>
                    </div>
                    <div className="za-bar-track">
                      <span
                        style={{
                          width: `${Math.max(1, (100 * Number(row.count)) / Math.max(1, ...rows.map((x) => Number(x.count))))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="za-state">No activity recorded yet.</div>
              )}
            </section>
          ))}
        </div>
      </ResourceState>
    </>
  );
}
